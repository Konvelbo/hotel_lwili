export type AdminNotificationRouteKey =
  | 'reservations'
  | 'messages'
  | 'evenements'
  | 'paiements'
  | 'planning'
  | 'chambres'
  | 'equipe'
  | 'parametres'

export interface RawAuditEvent {
  id: string
  action: string
  entityType: string
  entityId: string
  beforeJson?: string
  afterJson?: string
  actorName?: string
  createdAt: number
}

export interface FormattedAdminNotification {
  id: string
  action: string
  title: string
  description: string
  routeKey: AdminNotificationRouteKey
  managerOnly: boolean
  createdAt: number
}

const PAYMENT_METHOD_LABELS_FR: Record<string, string> = {
  cash: 'Espèces',
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  card: 'Carte bancaire',
  bank_transfer: 'Virement',
  pay_on_arrival: 'À l’arrivée',
}

const ROOM_STATUS_LABELS_FR: Record<string, string> = {
  active: 'Disponible',
  occupied: 'Occupée',
  maintenance: 'Maintenance',
  out_of_service: 'Hors service',
}

const ROLE_LABELS_FR: Record<string, string> = {
  receptionist: 'Réceptionniste',
  manager: 'Gérant',
  super_admin: 'Super-Admin',
}

function parseJsonObject(raw?: string): Record<string, unknown> {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    return {}
  } catch {
    return {}
  }
}

function readString(obj: Record<string, unknown>, key: string): string {
  const val = obj[key]
  return typeof val === 'string' ? val.trim() : ''
}

function readNumber(obj: Record<string, unknown>, key: string): number | null {
  const val = obj[key]
  return typeof val === 'number' && Number.isFinite(val) ? val : null
}

function formatXofCompact(amount: number): string {
  const rounded = Math.round(amount)
  const digits = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${digits} FCFA`
}

function joinParts(parts: Array<string | null | undefined>): string {
  return parts
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter((p) => p.length > 0)
    .join(' · ')
}

function truncateText(text: string, maxLen = 110): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxLen) return clean
  return `${clean.slice(0, maxLen).trim()}…`
}

/**
 * Convertit une entrée `auditLogs` en notification admin simple, sobre et lisible.
 * Retourne `null` pour les opérations mineures/techniques qui ne doivent pas sonner.
 * Ne divulgue jamais de secret, slug de portail ou code complet.
 */
export function formatAuditLogNotification(
  raw: RawAuditEvent,
): FormattedAdminNotification | null {
  const before = parseJsonObject(raw.beforeJson)
  const after = parseJsonObject(raw.afterJson)
  const actor = raw.actorName?.trim() || ''

  const make = (
    title: string,
    description: string,
    routeKey: AdminNotificationRouteKey,
    managerOnly = false,
  ): FormattedAdminNotification => ({
    id: raw.id,
    action: raw.action,
    title,
    description: truncateText(description || 'Événement enregistré.'),
    routeKey,
    managerOnly,
    createdAt: raw.createdAt,
  })

  switch (raw.action) {
    // ─── RÉSERVATIONS CLIENT & AUTOMATISATIONS ───────────────────────────────
    case 'public_create': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const roomNumber = readString(after, 'roomNumber')
      const nights = readNumber(after, 'nights')
      const total = readNumber(after, 'totalXof')
      return make(
        'Nouvelle réservation',
        joinParts([
          code,
          guestName,
          roomNumber ? `Ch. ${roomNumber}` : '',
          nights ? `${nights} nuit${nights > 1 ? 's' : ''}` : '',
          total ? formatXofCompact(total) : '',
        ]),
        'reservations',
      )
    }

    case 'guest_self_cancel': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const checkIn = readString(after, 'checkIn')
      return make(
        'Réservation annulée',
        joinParts([
          code,
          guestName,
          checkIn ? `arrivée ${checkIn}` : '',
          'annulée par le client',
        ]),
        'reservations',
      )
    }

    case 'guest_confirm_late_arrival': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const note = readString(after, 'lateArrivalNote')
      return make(
        'Arrivée tardive confirmée',
        joinParts([code, guestName, note]),
        'reservations',
      )
    }

    case 'auto_expire_hold': {
      const code = readString(after, 'bookingCode')
      return make(
        'Option expirée',
        joinParts([code, 'Chambre libérée automatiquement']),
        'reservations',
      )
    }

    case 'auto_no_show_release': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const roomNumber = readString(after, 'roomNumber')
      return make(
        'No-Show automatique',
        joinParts([
          code,
          guestName,
          roomNumber ? `Ch. ${roomNumber}` : '',
          'chambre libérée',
        ]),
        'reservations',
      )
    }

    case 'no_show_reminder_sent': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      return make(
        'Relance d’arrivée envoyée',
        joinParts([code, guestName, 'délai de grâce J+1']),
        'reservations',
      )
    }

    // ─── MESSAGES VISITEURS ──────────────────────────────────────────────────
    case 'guest_message_received': {
      const fullName = readString(after, 'fullName')
      const subject = readString(after, 'subject')
      const preview = readString(after, 'preview')
      return make(
        'Nouveau message',
        joinParts([fullName, subject, preview]),
        'messages',
      )
    }

    case 'delete_guest_message': {
      const fullName = readString(before, 'fullName')
      const subject = readString(before, 'subject')
      return make(
        'Message supprimé',
        joinParts([fullName, subject, actor ? `par ${actor}` : '']),
        'messages',
      )
    }

    // ─── RÉSERVATIONS ADMIN & PLANNING ───────────────────────────────────────
    case 'admin_manual_create': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const roomNumber = readString(after, 'roomNumber')
      const total = readNumber(after, 'totalXof')
      return make(
        'Réservation enregistrée',
        joinParts([
          code,
          guestName,
          roomNumber ? `Ch. ${roomNumber}` : '',
          total ? formatXofCompact(total) : '',
        ]),
        'reservations',
      )
    }

    case 'transition_status': {
      const nextStatus = readString(after, 'status')
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const titleByStatus: Record<string, string> = {
        confirmed: 'Réservation confirmée',
        checked_in: 'Arrivée enregistrée',
        checked_out: 'Départ enregistré',
        cancelled: 'Réservation annulée',
        no_show: 'Client non présenté',
        expired: 'Option expirée',
      }
      return make(
        titleByStatus[nextStatus] ?? 'Statut de réservation modifié',
        joinParts([code, guestName, actor ? `par ${actor}` : '']),
        'reservations',
      )
    }

    case 'admin_update_booking': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const roomNumber = readString(after, 'roomNumber')
      const checkIn = readString(after, 'checkIn')
      const checkOut = readString(after, 'checkOut')
      return make(
        'Réservation modifiée',
        joinParts([
          code,
          guestName,
          roomNumber ? `Ch. ${roomNumber}` : '',
          checkIn && checkOut ? `${checkIn} → ${checkOut}` : '',
        ]),
        'reservations',
      )
    }

    case 'staff_confirm_late_arrival': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      return make(
        'Arrivée tardive maintenue',
        joinParts([code, guestName, actor ? `par ${actor}` : '']),
        'reservations',
      )
    }

    case 'staff_send_no_show_reminder': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const recipient = readString(after, 'recipient')
      return make(
        'Relance d’arrivée envoyée',
        joinParts([code, guestName || recipient]),
        'reservations',
      )
    }

    case 'create_block': {
      const roomNumber = readString(after, 'roomNumber')
      const startDate = readString(after, 'startDate')
      const endDate = readString(after, 'endDate')
      const reason = readString(after, 'reason')
      return make(
        'Chambre bloquée',
        joinParts([
          roomNumber ? `Ch. ${roomNumber}` : '',
          startDate && endDate ? `${startDate} → ${endDate}` : '',
          reason,
        ]),
        'planning',
      )
    }

    case 'delete_block': {
      const roomNumber = readString(before, 'roomNumber')
      const startDate = readString(before, 'startDate')
      const endDate = readString(before, 'endDate')
      return make(
        'Blocage levé',
        joinParts([
          roomNumber ? `Ch. ${roomNumber}` : '',
          startDate && endDate ? `${startDate} → ${endDate}` : 'Dates libérées',
        ]),
        'planning',
      )
    }

    // ─── PAIEMENTS & FACTURATION ─────────────────────────────────────────────
    case 'record_manual_payment': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const amount = readNumber(after, 'amountXof')
      const methodKey = readString(after, 'method')
      const method = PAYMENT_METHOD_LABELS_FR[methodKey] ?? methodKey
      return make(
        'Paiement encaissé',
        joinParts([
          code,
          guestName,
          amount ? formatXofCompact(amount) : '',
          method,
        ]),
        'paiements',
      )
    }

    case 'confirm_online_payment': {
      const code = readString(after, 'bookingCode')
      const guestName = readString(after, 'guestName')
      const amount = readNumber(after, 'amountXof')
      const methodKey = readString(after, 'method')
      const method = PAYMENT_METHOD_LABELS_FR[methodKey] ?? methodKey
      return make(
        'Paiement en ligne reçu',
        joinParts([
          code,
          guestName,
          amount ? formatXofCompact(amount) : '',
          method,
        ]),
        'paiements',
      )
    }

    case 'send_payment_invoice_email': {
      const invoiceNumber = readString(after, 'invoiceNumber')
      const bookingCode = readString(after, 'bookingCode')
      const overrideEmail = readString(after, 'overrideEmail')
      return make(
        'Facture envoyée',
        joinParts([invoiceNumber, bookingCode, overrideEmail]),
        'paiements',
      )
    }

    // ─── CHAMBRES, TARIFS & SAISONS ──────────────────────────────────────────
    case 'create_room': {
      const roomNumber = readString(after, 'roomNumber')
      const floor = readString(after, 'floor')
      return make(
        'Chambre ajoutée',
        joinParts([roomNumber ? `Ch. ${roomNumber}` : '', floor]),
        'chambres',
      )
    }

    case 'create_room_with_details': {
      const nameFr = readString(after, 'nameFr')
      const weekdayPrice = readNumber(after, 'weekdayPrice')
      return make(
        'Chambre ajoutée',
        joinParts([nameFr, weekdayPrice ? formatXofCompact(weekdayPrice) : '']),
        'chambres',
      )
    }

    case 'update_room_status': {
      const roomNumber = readString(after, 'roomNumber')
      const statusKey = readString(after, 'status')
      const statusLabel = ROOM_STATUS_LABELS_FR[statusKey] ?? statusKey
      return make(
        'Statut de chambre modifié',
        joinParts([roomNumber ? `Ch. ${roomNumber}` : '', statusLabel]),
        'chambres',
      )
    }

    case 'mark_category_occupied':
    case 'mark_category_free': {
      const nameFr = readString(after, 'nameFr') || readString(after, 'slug')
      return make(
        raw.action === 'mark_category_occupied'
          ? 'Chambre marquée occupée'
          : 'Chambre libérée',
        joinParts([nameFr, actor ? `par ${actor}` : '']),
        'chambres',
      )
    }

    case 'publish_room_type':
    case 'hide_room_type': {
      const nameFr = readString(after, 'nameFr')
      return make(
        raw.action === 'publish_room_type'
          ? 'Chambre publiée'
          : 'Chambre masquée',
        joinParts([nameFr || 'Catalogue vitrine', actor ? `par ${actor}` : '']),
        'chambres',
      )
    }

    case 'update_room_type_details': {
      const nameFr = readString(after, 'nameFr')
      return make(
        'Fiche chambre mise à jour',
        joinParts([nameFr, actor ? `par ${actor}` : '']),
        'chambres',
      )
    }

    case 'update_rate':
    case 'create_rate': {
      const weekday = readNumber(after, 'weekday')
      const weekend = readNumber(after, 'weekend')
      return make(
        'Tarif mis à jour',
        joinParts([
          weekday ? `Semaine ${formatXofCompact(weekday)}` : '',
          weekend ? `Week-end ${formatXofCompact(weekend)}` : '',
        ]),
        'chambres',
      )
    }

    case 'create_season': {
      const name = readString(after, 'name')
      const startDate = readString(after, 'startDate')
      const endDate = readString(after, 'endDate')
      return make(
        'Saison enregistrée',
        joinParts([name, startDate && endDate ? `${startDate} → ${endDate}` : '']),
        'chambres',
      )
    }

    case 'delete_season': {
      const name = readString(before, 'name')
      return make(
        'Saison supprimée',
        joinParts([name, actor ? `par ${actor}` : '']),
        'chambres',
      )
    }

    // ─── ÉVÉNEMENTS TARIFAIRES & PROMOTIONS ──────────────────────────────────
    case 'create_pricing_event': {
      const name = readString(after, 'name')
      const badge = readString(after, 'badge')
      const startDate = readString(after, 'startDate')
      const endDate = readString(after, 'endDate')
      return make(
        'Événement programmé',
        joinParts([
          name,
          badge,
          startDate && endDate ? `${startDate} → ${endDate}` : '',
        ]),
        'evenements',
      )
    }

    case 'update_pricing_event': {
      const name = readString(after, 'name')
      const badge = readString(after, 'badge')
      return make(
        'Événement mis à jour',
        joinParts([name, badge, actor ? `par ${actor}` : '']),
        'evenements',
      )
    }

    case 'activate_pricing_event':
    case 'pause_pricing_event': {
      const name = readString(after, 'name')
      const badge = readString(after, 'badge')
      return make(
        raw.action === 'activate_pricing_event'
          ? 'Événement activé'
          : 'Événement mis en pause',
        joinParts([name, badge]),
        'evenements',
      )
    }

    case 'delete_pricing_event': {
      const name = readString(before, 'name')
      const badge = readString(before, 'badge')
      return make(
        'Événement supprimé',
        joinParts([name, badge, actor ? `par ${actor}` : '']),
        'evenements',
      )
    }

    // ─── ÉQUIPE, SÉCURITÉ & PARAMÈTRES (DIRECTION UNIQUEMENT) ────────────────
    case 'register_pending_staff_account': {
      const fullName = readString(after, 'fullName')
      const email = readString(after, 'email')
      return make(
        'Demande d’accès équipe',
        joinParts([fullName, email, 'en attente de validation']),
        'equipe',
        true,
      )
    }

    case 'activate_staff_via_invite_code': {
      const fullName = readString(after, 'fullName') || actor
      const roleKey = readString(after, 'role')
      const role = ROLE_LABELS_FR[roleKey] ?? roleKey
      return make(
        'Compte équipe activé',
        joinParts([fullName, role]),
        'equipe',
        true,
      )
    }

    case 'create_employee_invite_code': {
      const roleKey = readString(after, 'roleGranted')
      const role = ROLE_LABELS_FR[roleKey] ?? roleKey
      const hint = readString(after, 'codeHint')
      return make(
        'Invitation équipe créée',
        joinParts([role, hint]),
        'equipe',
        true,
      )
    }

    case 'revoke_employee_invite_code': {
      const hint = readString(before, 'codeHint') || readString(after, 'codeHint')
      return make(
        'Invitation révoquée',
        joinParts([hint || 'Code personnel annulé']),
        'equipe',
        true,
      )
    }

    case 'block_staff_member':
    case 'reactivate_staff_member': {
      const targetName =
        readString(after, 'memberName') || readString(after, 'targetEmail')
      return make(
        raw.action === 'block_staff_member'
          ? 'Accès membre bloqué'
          : 'Accès membre réactivé',
        joinParts([targetName, actor ? `par ${actor}` : '']),
        'equipe',
        true,
      )
    }

    case 'reject_pending_staff_member':
    case 'delete_blocked_staff_member': {
      const memberName = readString(after, 'memberName')
      return make(
        raw.action === 'reject_pending_staff_member'
          ? 'Demande d’accès refusée'
          : 'Membre supprimé',
        joinParts([memberName, actor ? `par ${actor}` : '']),
        'equipe',
        true,
      )
    }

    case 'update_staff_role': {
      const memberName = readString(after, 'memberName')
      const roleKey = readString(after, 'role')
      const role = ROLE_LABELS_FR[roleKey] ?? roleKey
      return make(
        'Rôle d’équipe modifié',
        joinParts([memberName, role]),
        'equipe',
        true,
      )
    }

    case 'rotate_admin_portal_slug':
    case 'rotate_admin_portal_slug_cron': {
      return make(
        'Lien du portail renouvelé',
        'Ancienne adresse valide pendant 1 heure',
        'equipe',
        true,
      )
    }

    case 'revoke_previous_admin_portal_now': {
      return make(
        'Ancien lien révoqué',
        'L’ancienne adresse du portail a été coupée',
        'equipe',
        true,
      )
    }

    case 'update_owner_security_email': {
      return make(
        'Email de sécurité mis à jour',
        'Destinataire des liens d’accès actualisé',
        'equipe',
        true,
      )
    }

    case 'update_hotel_settings': {
      return make(
        'Paramètres enregistrés',
        joinParts(['Configuration de l’établissement', actor ? `par ${actor}` : '']),
        'parametres',
        true,
      )
    }

    default:
      return null
  }
}
