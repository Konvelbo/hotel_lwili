import { useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react'
import { api } from '../../../../convex/_generated/api'
import type { Id } from '../../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/button'
import { useAdminStore } from '@/lib/admin/admin-store'
import { formatUserError } from '@/lib/format-error'

export const Route = createFileRoute('/$portalSlug/admin/equipe')({
  component: AdminEquipePage,
})

const EVENT_LABELS_FR: Record<string, string> = {
  rotate_admin_portal_slug: 'Adresse secrète renouvelée (grâce 1 h)',
  rotate_admin_portal_slug_cron: 'Renouvellement auto 7 jours (grâce 1 h)',
  revoke_previous_admin_portal_now: 'Ancienne URL coupée en urgence',
  resend_admin_portal_email: 'Lien actif envoyé par email à l’équipe active',
  create_employee_invite_code: 'Code personnel généré pour un employé',
  send_employee_invite_email: 'Code personnel envoyé par email à l’employé',
  revoke_employee_invite_code: 'Code personnel en attente annulé',
  activate_staff_via_invite_code: 'Employé activé avec son code personnel',
  block_staff_member: 'Accès employé bloqué',
  reactivate_staff_member: 'Accès employé réactivé',
  delete_blocked_staff_member: 'Membre bloqué supprimé définitivement',
  update_staff_role: 'Rôle employé modifié',
  update_owner_security_email: 'Email de direction mis à jour',
  bootstrap_first_owner: 'Compte Propriétaire initialisé',
}

function formatFrDate(ts: number | null | undefined): string {
  if (!ts) return '—'
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toISOString().slice(0, 16)
  }
}

function formatDaysRemaining(expiresAt: number): string {
  const diffMs = expiresAt - Date.now()
  if (diffMs <= 0) return 'Renouvellement imminent'
  const hours = Math.ceil(diffMs / (60 * 60 * 1000))
  if (hours < 24) return `${hours} h restante${hours > 1 ? 's' : ''}`
  const days = Math.ceil(hours / 24)
  return `${days} jour${days > 1 ? 's' : ''} restant${days > 1 ? 's' : ''}`
}

function AdminEquipePage() {
  const { portalSlug } = Route.useParams()
  const navigate = useNavigate()
  const store = useAdminStore()
  const hotelId = store.hotelId as Id<'hotels'> | undefined
  const isManager =
    !store.currentUserRole ||
    store.currentUserRole === 'manager' ||
    store.currentUserRole === 'super_admin'

  const overview = useQuery(
    api.team.getTeamOverview,
    hotelId && isManager ? { hotelId } : 'skip',
  )

  const rotatePortalMut = useMutation(api.team.rotateWeeklyPortalSlugNow)
  const revokePreviousMut = useMutation(api.team.revokePreviousPortalNow)
  const resendEmailMut = useMutation(api.team.resendCurrentPortalLinkEmail)
  const createInviteMut = useMutation(api.team.createEmployeeInviteCode)
  const sendInviteEmailMut = useMutation(api.team.sendEmployeeInviteByEmail)
  const revokeInviteMut = useMutation(api.team.revokeEmployeeInviteCode)
  const setMemberStatusMut = useMutation(api.team.setMemberActiveStatus)
  const removeBlockedMut = useMutation(api.team.removeBlockedTeamMember)
  const updateRoleMut = useMutation(api.team.updateMemberRole)
  const updateOwnerEmailMut = useMutation(api.team.updateOwnerSecurityEmail)

  const [memberFilter, setMemberFilter] = useState<'active' | 'blocked' | 'all'>(
    'active',
  )
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const [editingOwnerEmail, setEditingOwnerEmail] = useState(false)
  const [ownerEmailDraft, setOwnerEmailDraft] = useState('')

  // Création d'un code personnel attribué à un nouvel employé
  const [inviteLabel, setInviteLabel] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState<'receptionist' | 'manager'>(
    'receptionist',
  )
  const [freshInvite, setFreshInvite] = useState<{
    id: Id<'staffAccessCodes'>
    code: string
    label: string
    roleGranted: 'receptionist' | 'manager'
    expiresAt: number
    emailSentTo: string | null
  } | null>(null)
  const [freshInviteEmailDraft, setFreshInviteEmailDraft] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] =
    useState<Id<'memberships'> | null>(null)

  if (!isManager) {
    return (
      <div className="mx-auto max-w-xl border border-stone-200 bg-white p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center border border-amber-300 bg-amber-50 text-[#b45309]">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h1 className="font-serif text-2xl font-normal text-[#181513]">
          Accès réservé à la direction
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
          Seul le propriétaire ou un gérant peut générer des codes personnels
          d’employés, renouveler l’adresse privée ou bloquer un compte.
        </p>
      </div>
    )
  }

  if (!hotelId || overview === undefined) {
    return (
      <div className="border border-stone-200 bg-white p-8 text-xs uppercase tracking-[0.14em] text-[#57534e]">
        Chargement de l’équipe et des accès...
      </div>
    )
  }

  const activeSlug = overview.adminPortalSlug || portalSlug
  const portalOrigin =
    typeof window !== 'undefined' ? window.location.origin : undefined
  const portalFullUrl = portalOrigin
    ? `${portalOrigin}/${activeSlug}/admin`
    : `/${activeSlug}/admin`

  const whatsappUrlShareText = `Bonjour l’équipe ${overview.hotelName}, voici le lien d’accès admin valide jusqu’au ${formatFrDate(overview.adminPortalExpiresAt)} :\n${portalFullUrl}`

  const buildInviteShareText = (invite: {
    code: string
    label: string
    expiresAt: number
  }) =>
    `Bonjour ${invite.label}, voici votre accès privé ${overview.hotelName} (valide jusqu’au ${formatFrDate(invite.expiresAt)}) :\n\n1. Ouvrez le portail : ${portalFullUrl}\n2. Cliquez sur « Créer un compte » (Email + Mot de passe)\n3. Saisissez votre code personnel : ${invite.code}\n4. Saisissez votre nom au complet\n5. Entrez votre numéro de téléphone puis validez`

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 2200)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleRotatePortal = async () => {
    setActionError(null)
    setActionNotice(null)
    setBusyKey('rotate-portal')
    try {
      const res = await rotatePortalMut({
        hotelId,
        portalBaseUrl: portalOrigin,
      })
      setActionNotice(
        `Nouvelle adresse /${res.newAdminPortalSlug}/admin activée pour 7 jours et envoyée automatiquement par email à ${res.recipientCount > 1 ? `${res.recipientCount} membres actifs (direction + équipe)` : res.emailSentTo}. L’ancienne adresse reste accessible encore 1 heure avant de basculer en 404.`,
      )
      navigate({
        to: '/$portalSlug/admin/equipe',
        params: { portalSlug: res.newAdminPortalSlug },
        replace: true,
      })
    } catch (err) {
      setActionError(
        formatUserError(err, 'Impossible de renouveler l’adresse privée.'),
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleRevokePreviousNow = async () => {
    setActionError(null)
    setBusyKey('revoke-prev')
    try {
      await revokePreviousMut({ hotelId })
      setActionNotice(
        'L’ancienne URL a été coupée immédiatement et renvoie désormais une 404.',
      )
    } catch (err) {
      setActionError(
        formatUserError(err, 'Impossible de couper l’ancienne adresse.'),
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleResendEmail = async () => {
    setActionError(null)
    setActionNotice(null)
    setBusyKey('resend-email')
    try {
      const res = await resendEmailMut({
        hotelId,
        portalBaseUrl: portalOrigin,
      })
      setActionNotice(
        `Le lien actif vient d’être envoyé par email à ${res.recipientCount > 1 ? `${res.recipientCount} membres actifs (direction + équipe)` : res.emailSentTo}.`,
      )
    } catch (err) {
      setActionError(
        formatUserError(err, 'Impossible d’envoyer l’email pour le moment.'),
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionError(null)
    setActionNotice(null)
    setBusyKey('create-invite')
    try {
      const res = await createInviteMut({
        hotelId,
        label: inviteLabel,
        roleGranted: inviteRole,
        recipientEmail: inviteEmail.trim() || undefined,
      })
      setInviteLabel('')
      setInviteEmail('')
      setFreshInvite({
        id: res.id,
        code: res.code,
        label: res.label,
        roleGranted: res.roleGranted,
        expiresAt: res.expiresAt,
        emailSentTo: null,
      })
      setFreshInviteEmailDraft(res.recipientEmail || '')
    } catch (err) {
      setActionError(
        formatUserError(err, 'Impossible de générer ce code employé.'),
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleSendFreshInviteEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!freshInvite) return
    const targetEmail = freshInviteEmailDraft.trim()
    if (!targetEmail || !targetEmail.includes('@')) {
      setActionError(
        'Saisissez une adresse email valide pour envoyer ce code personnel.',
      )
      return
    }

    setActionError(null)
    setActionNotice(null)
    setBusyKey('send-fresh-invite-email')
    try {
      const res = await sendInviteEmailMut({
        hotelId,
        codeId: freshInvite.id,
        plainCode: freshInvite.code,
        recipientEmail: targetEmail,
        portalBaseUrl: portalOrigin,
      })
      setFreshInvite((prev) =>
        prev ? { ...prev, emailSentTo: res.emailSentTo } : prev,
      )
      setActionNotice(
        `Le code personnel (${freshInvite.code}) et les 5 étapes d’activation ont été envoyés par email à ${res.emailSentTo}.`,
      )
    } catch (err) {
      setActionError(
        formatUserError(
          err,
          'Impossible d’envoyer le code personnel par email.',
        ),
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleRevokeInvite = async (codeId: Id<'staffAccessCodes'>) => {
    setActionError(null)
    setBusyKey(`revoke-${codeId}`)
    try {
      await revokeInviteMut({ hotelId, codeId })
    } catch (err) {
      setActionError(formatUserError(err, 'Impossible d’annuler ce code.'))
    } finally {
      setBusyKey(null)
    }
  }

  const handleSaveOwnerEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionError(null)
    setBusyKey('owner-email')
    try {
      await updateOwnerEmailMut({ hotelId, email: ownerEmailDraft })
      setEditingOwnerEmail(false)
      setActionNotice(
        'Email de direction mis à jour pour les prochains envois.',
      )
    } catch (err) {
      setActionError(formatUserError(err, 'Adresse email invalide.'))
    } finally {
      setBusyKey(null)
    }
  }

  const handleToggleMember = async (
    membershipId: Id<'memberships'>,
    nextActive: boolean,
  ) => {
    setActionError(null)
    setConfirmDeleteId(null)
    setBusyKey(`member-${membershipId}`)
    try {
      await setMemberStatusMut({
        hotelId,
        membershipId,
        isActive: nextActive,
      })
    } catch (err) {
      setActionError(
        formatUserError(err, 'Impossible de modifier le statut de ce membre.'),
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleDeleteBlockedMember = async (membershipId: Id<'memberships'>) => {
    setActionError(null)
    setActionNotice(null)
    setBusyKey(`delete-${membershipId}`)
    try {
      const res = await removeBlockedMut({ hotelId, membershipId })
      setConfirmDeleteId(null)
      setActionNotice(
        `${res.deletedName} a été supprimé définitivement de l’équipe. Un nouveau code personnel sera obligatoire pour le réinviter.`,
      )
    } catch (err) {
      setActionError(
        formatUserError(err, 'Impossible de supprimer ce membre bloqué.'),
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleChangeRole = async (
    membershipId: Id<'memberships'>,
    nextRole: 'receptionist' | 'manager',
  ) => {
    setActionError(null)
    setBusyKey(`role-${membershipId}`)
    try {
      await updateRoleMut({ hotelId, membershipId, role: nextRole })
    } catch (err) {
      setActionError(
        formatUserError(err, 'Impossible de modifier le rôle de ce membre.'),
      )
    } finally {
      setBusyKey(null)
    }
  }

  const activeMembersCount = overview.members.filter((m) => m.isActive).length
  const blockedMembersCount = overview.members.filter((m) => !m.isActive).length
  const filteredMembers = overview.members.filter((m) => {
    if (memberFilter === 'active') return m.isActive
    if (memberFilter === 'blocked') return !m.isActive
    return true
  })

  const graceRemainingMin = overview.previousAdminPortalValidUntil
    ? Math.max(
        1,
        Math.ceil(
          (overview.previousAdminPortalValidUntil - Date.now()) / (60 * 1000),
        ),
      )
    : null

  return (
    <div className="space-y-8">
      <div>
        <nav
          aria-label="Fil d'Ariane"
          className="mb-2 flex items-center gap-2 text-xs text-[#57534e]"
        >
          <Link
            className="transition-colors hover:text-[#181513]"
            params={{ portalSlug: activeSlug }}
            to="/$portalSlug/admin"
          >
            Administration
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-[#181513]">Équipe &amp; Accès</span>
        </nav>
        <h1 className="font-serif text-3xl font-normal tracking-[-0.015em] text-[#181513] text-balance">
          Équipe &amp; double sécurité du portail
        </h1>
        <p className="mt-1.5 max-w-[70ch] text-sm leading-relaxed text-[#57534e]">
          1) L’adresse privée change automatiquement tous les 7 jours (avec 1
          heure de transition avant la 404) et est envoyée par mail à la
          direction ainsi qu’à tous les membres actifs. 2) Tout nouvel employé
          doit saisir un code personnel à usage unique généré ci-dessous pour
          rejoindre l’équipe.
        </p>
      </div>

      {actionError && (
        <div
          className="border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-[#9f1239]"
          role="alert"
        >
          {actionError}
        </div>
      )}

      {actionNotice && (
        <div className="flex items-center justify-between gap-3 border border-[#047857]/30 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
          <span>{actionNotice}</span>
          <button
            className="cursor-pointer font-medium underline hover:text-[#181513]"
            onClick={() => setActionNotice(null)}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Encart temporaire affichant 1 seule fois le code personnel fraîchement généré */}
      {freshInvite && (
        <section className="border-2 border-[#b45309] bg-amber-50 p-6 text-[#181513]">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#b45309]">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  Code personnel généré pour {freshInvite.label} (affiché une
                  seule fois)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <code className="border border-[#181513] bg-white px-4 py-2 font-mono text-2xl font-bold tracking-[0.16em] text-[#181513]">
                  {freshInvite.code}
                </code>
                <span className="text-xs text-[#57534e]">
                  Rôle :{' '}
                  <strong className="text-[#181513]">
                    {freshInvite.roleGranted === 'manager'
                      ? 'Gérant / Propriétaire'
                      : 'Réceptionniste'}
                  </strong>{' '}
                  · Expire le {formatFrDate(freshInvite.expiresAt)}
                </span>
              </div>
              <p className="text-xs text-[#57534e]">
                Envoyez ce code avec le lien actif à l’employé (WhatsApp, copie
                ou email). Dès qu’il aura créé son compte et validé son code, sa
                fiche apparaîtra dans « Membres de l’équipe ».
              </p>

              {/* Envoi direct du code personnel par email */}
              <form
                className="flex flex-col gap-2 border-t border-amber-200/80 pt-3 sm:flex-row sm:items-center"
                onSubmit={handleSendFreshInviteEmail}
              >
                <div className="relative flex-1 sm:max-w-xs">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#57534e]" />
                  <input
                    aria-label="Adresse email de l’employé"
                    className="h-11 w-full rounded-none border border-stone-300 bg-white pr-3 pl-9 text-xs text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:outline-none"
                    onChange={(e) => setFreshInviteEmailDraft(e.target.value)}
                    placeholder="email.employe@gmail.com"
                    required
                    type="email"
                    value={freshInviteEmailDraft}
                  />
                </div>
                <Button
                  className="h-11"
                  disabled={busyKey === 'send-fresh-invite-email'}
                  size="sm"
                  type="submit"
                  variant="terracotta"
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  <span>
                    {busyKey === 'send-fresh-invite-email'
                      ? 'Envoi en cours...'
                      : freshInvite.emailSentTo
                        ? 'Renvoyer par mail'
                        : 'Envoyer par mail'}
                  </span>
                </Button>
                {freshInvite.emailSentTo && (
                  <span className="inline-flex items-center gap-1.5 border border-[#047857]/30 bg-emerald-50 px-2.5 py-1.5 text-xs text-[#047857]">
                    <Check className="h-3.5 w-3.5" />
                    <span>Envoyé à {freshInvite.emailSentTo}</span>
                  </span>
                )}
              </form>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                className="h-11 bg-white"
                onClick={() =>
                  void handleCopy(
                    'fresh-invite',
                    buildInviteShareText(freshInvite),
                  )
                }
                size="sm"
                type="button"
                variant="outline"
              >
                {copiedKey === 'fresh-invite' ? (
                  <>
                    <Check className="mr-1.5 h-4 w-4 text-[#047857]" />
                    <span>Message copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 h-4 w-4" />
                    <span>Copier lien + code</span>
                  </>
                )}
              </Button>

              <a
                className="inline-flex h-11 items-center gap-2 bg-[#047857] px-4 text-xs font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#065f46]"
                href={`https://wa.me/?text=${encodeURIComponent(
                  buildInviteShareText(freshInvite),
                )}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                <MessageCircle className="h-4 w-4" />
                <span>Envoyer WhatsApp</span>
              </a>

              <button
                className="h-11 cursor-pointer border border-stone-300 bg-white px-3.5 text-xs text-[#57534e] hover:text-[#181513]"
                onClick={() => {
                  setFreshInvite(null)
                  setFreshInviteEmailDraft('')
                }}
                type="button"
              >
                Fermer
              </button>
            </div>
          </div>
        </section>
      )}

      {/* BLOC 1 : Adresse privée renouvelée tous les 7 jours (+ délai de grâce 1 heure) */}
      <section className="border border-stone-800 bg-[#141210] p-6 text-white sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-xs font-medium uppercase tracking-[0.12em] text-[#fcd34d]">
              <KeyRound className="h-4 w-4" />
              <span>Couche 1 · Adresse privée active (cycle de 7 jours)</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <code className="border border-white/20 bg-white/5 px-3.5 py-2 font-mono text-sm tracking-[0.06em] text-[#fcd34d] sm:text-base">
                /{activeSlug}/admin
              </code>
              <span className="inline-flex items-center gap-1.5 border border-emerald-400/35 bg-emerald-400/10 px-3 py-1.5 text-xs text-emerald-300 tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {formatDaysRemaining(overview.adminPortalExpiresAt)} · expire
                  le {formatFrDate(overview.adminPortalExpiresAt)}
                </span>
              </span>
            </div>

            {overview.previousAdminPortalSlug && graceRemainingMin !== null && (
              <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-400/35 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-100">
                <span>
                  Ancienne URL{' '}
                  <code className="font-mono text-[#fcd34d]">
                    /{overview.previousAdminPortalSlug}/admin
                  </code>{' '}
                  en délai de grâce : bascule en 404 dans{' '}
                  <strong className="tabular-nums">
                    {graceRemainingMin} min
                  </strong>
                  .
                </span>
                <button
                  className="h-8 cursor-pointer border border-rose-400/60 bg-rose-950/60 px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-rose-200 transition-colors hover:bg-rose-800 hover:text-white disabled:opacity-60"
                  disabled={busyKey === 'revoke-prev'}
                  onClick={() => void handleRevokePreviousNow()}
                  type="button"
                >
                  Couper immédiatement
                </button>
              </div>
            )}

            <div className="space-y-2 border-t border-white/10 pt-4 text-xs text-stone-200">
              {!editingOwnerEmail ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Mail className="h-4 w-4 text-[#fcd34d]" />
                  <span>
                    Email direction :{' '}
                    <strong className="text-white">
                      {overview.ownerSecurityEmail}
                    </strong>
                  </span>
                  <button
                    className="h-8 cursor-pointer border border-white/25 px-2.5 text-[11px] font-medium uppercase tracking-[0.1em] text-stone-200 transition-colors hover:border-[#fcd34d] hover:text-[#fcd34d]"
                    onClick={() => {
                      setOwnerEmailDraft(overview.ownerSecurityEmail)
                      setEditingOwnerEmail(true)
                    }}
                    type="button"
                  >
                    Modifier
                  </button>
                </div>
              ) : (
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={handleSaveOwnerEmail}
                >
                  <input
                    className="h-10 w-64 rounded-none border border-white/25 bg-white/10 px-3 text-xs text-white placeholder:text-stone-400 focus:border-[#fcd34d] focus:outline-none"
                    onChange={(e) => setOwnerEmailDraft(e.target.value)}
                    placeholder="direction@hotellwili.bf"
                    required
                    type="email"
                    value={ownerEmailDraft}
                  />
                  <Button
                    className="h-10"
                    disabled={busyKey === 'owner-email'}
                    size="sm"
                    type="submit"
                    variant="terracotta"
                  >
                    Enregistrer
                  </Button>
                  <button
                    className="h-10 cursor-pointer border border-white/25 px-3 text-xs text-stone-200 hover:text-white"
                    onClick={() => setEditingOwnerEmail(false)}
                    type="button"
                  >
                    Annuler
                  </button>
                </form>
              )}

              <p className="text-xs text-stone-200">
                Diffusion automatique par mail :{' '}
                <strong className="text-[#fcd34d] tabular-nums">
                  {overview.activeEmailRecipients.length} membre
                  {overview.activeEmailRecipients.length > 1 ? 's' : ''} actif
                  {overview.activeEmailRecipients.length > 1 ? 's' : ''}
                </strong>{' '}
                <span className="text-stone-400">
                  (direction + équipe active · les comptes bloqués sont exclus)
                </span>
              </p>

              <p className="text-xs text-stone-300">
                Dernier envoi email :{' '}
                {overview.adminPortalEmailStatus === 'sent' ? (
                  <span className="text-emerald-400">
                    Envoyé le {formatFrDate(overview.adminPortalEmailSentAt)} à{' '}
                    {overview.adminPortalEmailSentTo}
                  </span>
                ) : overview.adminPortalEmailStatus === 'failed' ? (
                  <span className="text-rose-300">
                    Échec ({overview.adminPortalEmailError || 'erreur Resend'})
                  </span>
                ) : (
                  <span className="text-[#fcd34d]">
                    En attente de confirmation vers{' '}
                    {overview.adminPortalEmailSentTo}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 lg:max-w-sm lg:justify-end">
            <Button
              className="h-11 border-white/25 bg-white/5 text-white hover:bg-white hover:text-[#141210]"
              onClick={() => void handleCopy('portal-url', portalFullUrl)}
              size="sm"
              type="button"
              variant="outline"
            >
              {copiedKey === 'portal-url' ? (
                <>
                  <Check className="mr-1.5 h-4 w-4 text-emerald-400" />
                  <span>Lien copié</span>
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-4 w-4" />
                  <span>Copier le lien</span>
                </>
              )}
            </Button>

            <a
              className="inline-flex h-11 items-center gap-2 bg-[#047857] px-4 text-xs font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#065f46]"
              href={`https://wa.me/?text=${encodeURIComponent(whatsappUrlShareText)}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Transférer WhatsApp</span>
            </a>

            <Button
              className="h-11 border-white/25 bg-white/5 text-white hover:bg-white hover:text-[#141210]"
              disabled={busyKey === 'resend-email'}
              onClick={() => void handleResendEmail()}
              size="sm"
              type="button"
              variant="outline"
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              <span>Envoyer à l’équipe par mail</span>
            </Button>

            <Button
              className="h-11"
              disabled={busyKey === 'rotate-portal'}
              onClick={() => void handleRotatePortal()}
              size="sm"
              type="button"
              variant="terracotta"
            >
              <RefreshCw
                className={
                  busyKey === 'rotate-portal'
                    ? 'mr-1.5 h-4 w-4 animate-spin'
                    : 'mr-1.5 h-4 w-4'
                }
              />
              <span>Renouveler l’URL (grâce 1 h)</span>
            </Button>
          </div>
        </div>
      </section>

      {/* BLOC 2 : Couche 2 — Créer un code personnel par employé + Codes en attente */}
      <section className="border border-stone-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-stone-200 pb-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-serif text-xl font-normal text-[#181513]">
              Couche 2 · Attribuer un code personnel à un nouvel employé
            </h2>
            <p className="mt-1 max-w-[68ch] text-xs leading-relaxed text-[#57534e]">
              Sans un code personnel généré ici, personne ne peut créer de
              compte admin même en trouvant l’URL. Chaque code est nominatif,
              valable 7 jours et à usage unique.
            </p>
          </div>
        </div>

        <form
          className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-12"
          onSubmit={handleCreateInvite}
        >
          <div className="sm:col-span-4">
            <label
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
              htmlFor="invite-employee-label"
            >
              Nom / poste de l’employé *
            </label>
            <input
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
              id="invite-employee-label"
              onChange={(e) => setInviteLabel(e.target.value)}
              placeholder="Ex : Aminata Ouédraogo — Réception"
              required
              type="text"
              value={inviteLabel}
            />
          </div>

          <div className="sm:col-span-3">
            <label
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
              htmlFor="invite-employee-email"
            >
              Email employé (optionnel)
            </label>
            <input
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
              id="invite-employee-email"
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="aminata@gmail.com"
              type="email"
              value={inviteEmail}
            />
          </div>

          <div className="sm:col-span-2">
            <label
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
              htmlFor="invite-employee-role"
            >
              Rôle attribué
            </label>
            <select
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
              id="invite-employee-role"
              onChange={(e) =>
                setInviteRole(e.target.value as 'receptionist' | 'manager')
              }
              value={inviteRole}
            >
              <option value="receptionist">Réceptionniste</option>
              <option value="manager">Gérant / Propriétaire</option>
            </select>
          </div>

          <div className="flex items-end sm:col-span-3">
            <Button
              className="h-11 w-full"
              disabled={busyKey === 'create-invite'}
              type="submit"
              variant="terracotta"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              <span>Générer le code</span>
            </Button>
          </div>
        </form>

        {overview.pendingInvites.length > 0 && (
          <div className="mt-6 border-t border-stone-200 pt-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.11em] text-[#57534e]">
              Codes attribués en attente d’activation (
              {overview.pendingInvites.length})
            </h3>
            <div className="divide-y divide-stone-200 border border-stone-200">
              {overview.pendingInvites.map((invite) => (
                <div
                  className="flex flex-wrap items-center justify-between gap-3 bg-[#faf8f5] px-4 py-3 text-xs"
                  key={invite.id}
                >
                  <div>
                    <strong className="text-sm font-medium text-[#181513]">
                      {invite.label}
                    </strong>
                    <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-[#57534e]">
                      <code className="border border-stone-300 bg-white px-2 py-0.5 font-mono text-[11px] text-[#181513]">
                        {invite.codeHint}
                      </code>
                      <span>
                        {invite.roleGranted === 'manager'
                          ? 'Gérant / Propriétaire'
                          : 'Réceptionniste'}
                      </span>
                      <span className="tabular-nums">
                        · Expire le {formatFrDate(invite.expiresAt)}
                      </span>
                      {invite.emailSentTo && invite.emailStatus === 'sent' && (
                        <span className="inline-flex items-center gap-1 text-[#047857]">
                          <Mail className="h-3 w-3" />
                          <span>Envoyé à {invite.emailSentTo}</span>
                        </span>
                      )}
                      {invite.emailSentTo && invite.emailStatus === 'failed' && (
                        <span className="text-[#9f1239]">
                          · Échec mail ({invite.emailSentTo})
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 border border-rose-300 bg-white px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#9f1239] transition-colors hover:bg-[#9f1239] hover:text-white disabled:opacity-60"
                    disabled={busyKey === `revoke-${invite.id}`}
                    onClick={() => void handleRevokeInvite(invite.id)}
                    type="button"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Annuler ce code</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* BLOC 3 & 4 : Liste des employés reliés à leur code + Journal de sécurité */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="border border-stone-200 bg-white xl:col-span-8">
          <div className="flex flex-col justify-between gap-3 border-b border-stone-200 px-6 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <Users className="h-4 w-4 text-[#b45309]" />
              <h2 className="font-serif text-xl font-normal text-[#181513]">
                Membres de l’équipe ({overview.members.length})
              </h2>
            </div>

            <div className="flex divide-x divide-stone-200 border border-stone-200 bg-[#faf8f5] text-[11px] font-medium uppercase tracking-[0.09em]">
              <button
                className={
                  memberFilter === 'active'
                    ? 'min-h-[38px] cursor-pointer bg-[#181513] px-3.5 text-white'
                    : 'min-h-[38px] cursor-pointer px-3.5 text-[#57534e] hover:text-[#181513]'
                }
                onClick={() => setMemberFilter('active')}
                type="button"
              >
                Actifs ({activeMembersCount})
              </button>
              <button
                className={
                  memberFilter === 'blocked'
                    ? 'min-h-[38px] cursor-pointer bg-[#181513] px-3.5 text-white'
                    : 'min-h-[38px] cursor-pointer px-3.5 text-[#57534e] hover:text-[#181513]'
                }
                onClick={() => setMemberFilter('blocked')}
                type="button"
              >
                Bloqués ({blockedMembersCount})
              </button>
              <button
                className={
                  memberFilter === 'all'
                    ? 'min-h-[38px] cursor-pointer bg-[#181513] px-3.5 text-white'
                    : 'min-h-[38px] cursor-pointer px-3.5 text-[#57534e] hover:text-[#181513]'
                }
                onClick={() => setMemberFilter('all')}
                type="button"
              >
                Tous
              </button>
            </div>
          </div>

          {filteredMembers.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#57534e]">
              {memberFilter === 'blocked'
                ? 'Aucun employé bloqué pour le moment.'
                : 'Aucun membre dans cette catégorie.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-[#fbf9f6] text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                    <th className="px-6 py-3.5">Identité (Nom · Email · Tél.)</th>
                    <th className="px-4 py-3.5">Code attribué</th>
                    <th className="px-4 py-3.5">Rôle</th>
                    <th className="px-4 py-3.5">Statut</th>
                    <th className="px-6 py-3.5 text-right">Contrôle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {filteredMembers.map((member) => (
                    <tr
                      className={
                        member.isActive ? 'bg-white' : 'bg-rose-50/40'
                      }
                      key={member.membershipId}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <strong className="text-sm font-medium text-[#181513]">
                            {member.fullName}
                          </strong>
                          {member.isCurrentUser && (
                            <span className="border border-[#b45309]/40 bg-amber-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#92400e]">
                              Vous
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534e]">
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-[#57534e]" />
                            <span>{member.email}</span>
                          </span>
                          {member.phone && (
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              <Phone className="h-3.5 w-3.5 text-[#57534e]" />
                              <span>{member.phone}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        {member.assignedCodeHint ? (
                          <div className="space-y-1">
                            <code className="border border-stone-200 bg-[#faf8f5] px-2 py-0.5 font-mono text-[11px] text-[#181513]">
                              {member.assignedCodeHint}
                            </code>
                            {member.assignedCodeLabel && (
                              <p className="text-[11px] text-[#57534e]">
                                Attribué à : {member.assignedCodeLabel}
                              </p>
                            )}
                            <p className="text-[11px] text-[#57534e] tabular-nums">
                              Confirmé le {formatFrDate(member.assignedAt)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-[#57534e]">
                            Compte fondateur
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {member.isCurrentUser || member.role === 'super_admin' ? (
                          <span className="inline-flex items-center gap-1.5 border border-stone-300 bg-[#faf8f5] px-2.5 py-1.5 text-xs font-medium text-[#181513]">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#b45309]" />
                            <span>
                              {member.role === 'super_admin'
                                ? 'Super-Admin'
                                : 'Propriétaire / Gérant'}
                            </span>
                          </span>
                        ) : (
                          <select
                            aria-label={`Rôle de ${member.fullName}`}
                            className="h-10 rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513] focus:border-[#b45309] focus:outline-none"
                            disabled={
                              !member.isActive ||
                              busyKey === `role-${member.membershipId}`
                            }
                            onChange={(e) =>
                              void handleChangeRole(
                                member.membershipId,
                                e.target.value as 'receptionist' | 'manager',
                              )
                            }
                            value={
                              member.role === 'manager'
                                ? 'manager'
                                : 'receptionist'
                            }
                          >
                            <option value="receptionist">Réceptionniste</option>
                            <option value="manager">Gérant / Propriétaire</option>
                          </select>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        {member.isActive ? (
                          <span className="inline-flex items-center gap-1.5 border border-[#047857]/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[#047857]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Actif</span>
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-[#9f1239]">
                              <Ban className="h-3.5 w-3.5" />
                              <span>Bloqué</span>
                            </span>
                            {member.revokedAt && (
                              <p className="text-[11px] text-[#57534e] tabular-nums">
                                Le {formatFrDate(member.revokedAt)}
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4 text-right">
                        {member.isCurrentUser ? (
                          <span className="text-xs text-[#57534e]">
                            Propriétaire connecté
                          </span>
                        ) : member.isActive ? (
                          <button
                            className="inline-flex h-10 cursor-pointer items-center gap-1.5 border border-rose-300 bg-white px-3.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#9f1239] transition-colors hover:bg-[#9f1239] hover:text-white disabled:opacity-60"
                            disabled={busyKey === `member-${member.membershipId}`}
                            onClick={() =>
                              void handleToggleMember(member.membershipId, false)
                            }
                            type="button"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            <span>Bloquer l’accès</span>
                          </button>
                        ) : confirmDeleteId === member.membershipId ? (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              className="inline-flex h-10 cursor-pointer items-center gap-1.5 bg-[#9f1239] px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#881337] disabled:opacity-60"
                              disabled={
                                busyKey === `delete-${member.membershipId}`
                              }
                              onClick={() =>
                                void handleDeleteBlockedMember(
                                  member.membershipId,
                                )
                              }
                              type="button"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>
                                {busyKey === `delete-${member.membershipId}`
                                  ? 'Suppression...'
                                  : 'Confirmer'}
                              </span>
                            </button>
                            <button
                              className="inline-flex h-10 cursor-pointer items-center border border-stone-300 bg-white px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#57534e] hover:text-[#181513]"
                              onClick={() => setConfirmDeleteId(null)}
                              type="button"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <button
                              className="inline-flex h-10 cursor-pointer items-center gap-1.5 border border-[#047857] bg-white px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#047857] transition-colors hover:bg-[#047857] hover:text-white disabled:opacity-60"
                              disabled={
                                busyKey === `member-${member.membershipId}`
                              }
                              onClick={() =>
                                void handleToggleMember(
                                  member.membershipId,
                                  true,
                                )
                              }
                              type="button"
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>Réactiver</span>
                            </button>
                            <button
                              className="inline-flex h-10 cursor-pointer items-center gap-1.5 border border-rose-300 bg-white px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#9f1239] transition-colors hover:bg-[#9f1239] hover:text-white disabled:opacity-60"
                              disabled={
                                busyKey === `delete-${member.membershipId}`
                              }
                              onClick={() =>
                                setConfirmDeleteId(member.membershipId)
                              }
                              type="button"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Supprimer</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Journal de sécurité récent */}
        <section className="border border-stone-200 bg-white p-6 xl:col-span-4">
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            Journal de sécurité
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
            Rotations d’adresse, codes attribués et blocages d’employés.
          </p>

          <div className="mt-4 divide-y divide-stone-200 text-xs">
            {overview.securityEvents.length === 0 ? (
              <p className="py-6 text-[#57534e]">
                Aucun événement récent enregistré.
              </p>
            ) : (
              overview.securityEvents.map((ev) => (
                <div className="py-3" key={ev.id}>
                  <p className="font-medium text-[#181513]">
                    {EVENT_LABELS_FR[ev.action] || ev.action}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#57534e] tabular-nums">
                    {ev.actor} · {formatFrDate(ev.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
