import { describe, expect, it } from 'vitest'
import { formatAuditLogNotification } from '../convex/lib/adminNotificationFormatter'

const BASE_TIME = 1_760_000_000_000

describe('formatAuditLogNotification — événements temps réel admin', () => {
  it('formate une nouvelle réservation client publique avec détails lisibles', () => {
    const res = formatAuditLogNotification({
      id: 'log_1',
      action: 'public_create',
      entityType: 'booking',
      entityId: 'bk_1',
      afterJson: JSON.stringify({
        bookingCode: 'LWL-4821',
        guestName: 'Aminata Sawadogo',
        roomNumber: '101',
        nights: 3,
        totalXof: 144000,
      }),
      createdAt: BASE_TIME,
    })

    expect(res).not.toBeNull()
    expect(res?.title).toBe('Nouvelle réservation')
    expect(res?.description).toContain('LWL-4821')
    expect(res?.description).toContain('Aminata Sawadogo')
    expect(res?.description).toContain('Ch. 101')
    expect(res?.description).toContain('3 nuits')
    expect(res?.description).toContain('144 000 FCFA')
    expect(res?.routeKey).toBe('reservations')
    expect(res?.managerOnly).toBe(false)
  })

  it('formate une annulation client autonome', () => {
    const res = formatAuditLogNotification({
      id: 'log_2',
      action: 'guest_self_cancel',
      entityType: 'booking',
      entityId: 'bk_2',
      afterJson: JSON.stringify({
        status: 'cancelled',
        bookingCode: 'LWL-9012',
        guestName: 'Issa Ouedraogo',
        checkIn: '2026-12-10',
      }),
      createdAt: BASE_TIME,
    })

    expect(res).not.toBeNull()
    expect(res?.title).toBe('Réservation annulée')
    expect(res?.description).toContain('LWL-9012')
    expect(res?.description).toContain('Issa Ouedraogo')
    expect(res?.description).toContain('annulée par le client')
    expect(res?.routeKey).toBe('reservations')
    expect(res?.managerOnly).toBe(false)
  })

  it('formate un nouveau message visiteur et la suppression par un réceptionniste', () => {
    const received = formatAuditLogNotification({
      id: 'log_3',
      action: 'guest_message_received',
      entityType: 'guest_message',
      entityId: 'msg_1',
      afterJson: JSON.stringify({
        fullName: 'Kader Compaoré',
        subject: 'Navette aéroport',
        preview: 'Bonjour, proposez-vous un transfert depuis l’aéroport ?',
      }),
      createdAt: BASE_TIME,
    })

    expect(received?.title).toBe('Nouveau message')
    expect(received?.description).toContain('Kader Compaoré')
    expect(received?.description).toContain('Navette aéroport')
    expect(received?.routeKey).toBe('messages')

    const deleted = formatAuditLogNotification({
      id: 'log_4',
      action: 'delete_guest_message',
      entityType: 'guest_message',
      entityId: 'msg_1',
      beforeJson: JSON.stringify({
        fullName: 'Kader Compaoré',
        subject: 'Navette aéroport',
      }),
      actorName: 'Fatou Réception',
      createdAt: BASE_TIME,
    })

    expect(deleted?.title).toBe('Message supprimé')
    expect(deleted?.description).toContain('Fatou Réception')
    expect(deleted?.routeKey).toBe('messages')
  })

  it('distingue chaque transition de statut de réservation', () => {
    const cases: Array<[string, string]> = [
      ['confirmed', 'Réservation confirmée'],
      ['checked_in', 'Arrivée enregistrée'],
      ['checked_out', 'Départ enregistré'],
      ['cancelled', 'Réservation annulée'],
      ['no_show', 'Client non présenté'],
    ]

    for (const [status, expectedTitle] of cases) {
      const res = formatAuditLogNotification({
        id: `log_${status}`,
        action: 'transition_status',
        entityType: 'booking',
        entityId: 'bk_5',
        afterJson: JSON.stringify({
          status,
          bookingCode: 'LWL-7777',
          guestName: 'Moussa Traoré',
        }),
        actorName: 'Gérant',
        createdAt: BASE_TIME,
      })
      expect(res?.title).toBe(expectedTitle)
      expect(res?.description).toContain('LWL-7777')
      expect(res?.routeKey).toBe('reservations')
    }
  })

  it('formate les paiements manuels et en ligne vers l’onglet Paiements', () => {
    const manual = formatAuditLogNotification({
      id: 'log_pay_1',
      action: 'record_manual_payment',
      entityType: 'payment',
      entityId: 'pay_1',
      afterJson: JSON.stringify({
        bookingCode: 'LWL-3301',
        guestName: 'Aïcha Diallo',
        amountXof: 50000,
        method: 'orange_money',
      }),
      createdAt: BASE_TIME,
    })

    expect(manual?.title).toBe('Paiement encaissé')
    expect(manual?.description).toContain('50 000 FCFA')
    expect(manual?.description).toContain('Orange Money')
    expect(manual?.routeKey).toBe('paiements')

    const online = formatAuditLogNotification({
      id: 'log_pay_2',
      action: 'confirm_online_payment',
      entityType: 'payment',
      entityId: 'pay_2',
      afterJson: JSON.stringify({
        bookingCode: 'LWL-3302',
        guestName: 'Paul Zongo',
        amountXof: 96000,
        method: 'card',
      }),
      createdAt: BASE_TIME,
    })

    expect(online?.title).toBe('Paiement en ligne reçu')
    expect(online?.description).toContain('96 000 FCFA')
    expect(online?.description).toContain('Carte bancaire')
    expect(online?.routeKey).toBe('paiements')
  })

  it('réserve les événements de sécurité à la direction et ne divulgue jamais de slug secret', () => {
    const secretSlug = 'lwili-secret-slug-xyz999'
    const rotated = formatAuditLogNotification({
      id: 'log_sec_1',
      action: 'rotate_admin_portal_slug',
      entityType: 'hotel',
      entityId: 'h_1',
      beforeJson: JSON.stringify({ adminPortalSlug: 'old-slug-111' }),
      afterJson: JSON.stringify({ adminPortalSlug: secretSlug }),
      createdAt: BASE_TIME,
    })

    expect(rotated?.managerOnly).toBe(true)
    expect(rotated?.title).toBe('Lien du portail renouvelé')
    expect(rotated?.description).not.toContain(secretSlug)
    expect(rotated?.description).not.toContain('old-slug-111')
    expect(rotated?.routeKey).toBe('equipe')

    const pendingStaff = formatAuditLogNotification({
      id: 'log_sec_2',
      action: 'register_pending_staff_account',
      entityType: 'membership',
      entityId: 'm_1',
      afterJson: JSON.stringify({
        fullName: 'Nouvel Employé',
        email: 'staff@lwili.bf',
      }),
      createdAt: BASE_TIME,
    })

    expect(pendingStaff?.managerOnly).toBe(true)
    expect(pendingStaff?.title).toBe('Demande d’accès équipe')
  })

  it('ignore les actions techniques mineures pour éviter tout bruit sonore inutile', () => {
    expect(
      formatAuditLogNotification({
        id: 'log_noise_1',
        action: 'update_housekeeping',
        entityType: 'room',
        entityId: 'r_1',
        createdAt: BASE_TIME,
      }),
    ).toBeNull()

    expect(
      formatAuditLogNotification({
        id: 'log_noise_2',
        action: 'update_invoice_dgi_metadata',
        entityType: 'payment',
        entityId: 'p_1',
        createdAt: BASE_TIME,
      }),
    ).toBeNull()
  })
})
