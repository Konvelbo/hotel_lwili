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
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react'
import { api } from '../../../../convex/_generated/api'
import type { Id } from '../../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/button'
import { useAdminStore } from '@/lib/admin/admin-store'

export const Route = createFileRoute('/$portalSlug/admin/equipe')({
  component: AdminEquipePage,
})

const EVENT_LABELS_FR: Record<string, string> = {
  rotate_admin_portal_slug: 'Adresse secrète renouvelée manuellement',
  rotate_admin_portal_slug_cron: 'Renouvellement automatique (7 jours)',
  resend_admin_portal_email: 'Lien actif renvoyé par email à la direction',
  activate_staff_via_portal_url: 'Nouvel employé rejoint via le lien actif',
  block_staff_member: 'Accès employé bloqué',
  reactivate_staff_member: 'Accès employé réactivé',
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
  const resendEmailMut = useMutation(api.team.resendCurrentPortalLinkEmail)
  const setMemberStatusMut = useMutation(api.team.setMemberActiveStatus)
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
          Seul le propriétaire ou un gérant peut consulter la liste des accès,
          renouveler l’adresse privée de la semaine ou bloquer un compte
          employé.
        </p>
      </div>
    )
  }

  if (!hotelId || overview === undefined) {
    return (
      <div className="border border-stone-200 bg-white p-8 text-xs uppercase tracking-[0.14em] text-[#57534e]">
        Chargement de l’équipe et de l’adresse privée...
      </div>
    )
  }

  const activeSlug = overview.adminPortalSlug || portalSlug
  const portalFullUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/${activeSlug}/admin`
      : `/${activeSlug}/admin`

  const whatsappShareText = `Bonjour l’équipe ${overview.hotelName}, voici le lien d’accès admin valide jusqu’au ${formatFrDate(overview.adminPortalExpiresAt)} :\n${portalFullUrl}`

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
      const res = await rotatePortalMut({ hotelId })
      setActionNotice(
        `Nouvelle adresse /${res.newAdminPortalSlug}/admin activée pour 7 jours et envoyée à ${res.emailSentTo}. L’ancienne adresse renvoie désormais une 404.`,
      )
      navigate({
        to: '/$portalSlug/admin/equipe',
        params: { portalSlug: res.newAdminPortalSlug },
        replace: true,
      })
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Impossible de renouveler l’adresse privée.',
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
      const res = await resendEmailMut({ hotelId })
      setActionNotice(
        `Le lien actif vient d’être renvoyé par email à ${res.emailSentTo}.`,
      )
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Impossible d’envoyer l’email pour le moment.',
      )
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
      setActionNotice('Email de direction mis à jour pour les prochains envois.')
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Adresse email invalide.',
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleToggleMember = async (
    membershipId: Id<'memberships'>,
    nextActive: boolean,
  ) => {
    setActionError(null)
    setBusyKey(`member-${membershipId}`)
    try {
      await setMemberStatusMut({
        hotelId,
        membershipId,
        isActive: nextActive,
      })
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le statut de ce membre.',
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
        err instanceof Error
          ? err.message
          : 'Impossible de modifier le rôle de ce membre.',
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

  return (
    <div className="space-y-8">
      {/* En-tête sobre sans kicker (fil d'Ariane + titre Lora) */}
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
          Équipe &amp; accès au portail
        </h1>
        <p className="mt-1.5 max-w-[68ch] text-sm leading-relaxed text-[#57534e]">
          L’adresse privée du portail change automatiquement tous les 7 jours et
          est envoyée uniquement à votre email de direction. L’ancienne URL
          devient immédiatement une page 404.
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

      {/* BLOC 1 : Adresse privée renouvelée tous les 7 jours */}
      <section className="border border-stone-800 bg-[#141210] p-6 text-white sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-xs font-medium uppercase tracking-[0.12em] text-[#fcd34d]">
              <KeyRound className="h-4 w-4" />
              <span>Adresse privée active (cycle de 7 jours)</span>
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

            {/* Email propriétaire destinataire exclusif */}
            <div className="space-y-2 border-t border-white/10 pt-4 text-xs text-stone-200">
              {!editingOwnerEmail ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Mail className="h-4 w-4 text-[#fcd34d]" />
                  <span>
                    Email destinataire (direction uniquement) :{' '}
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
              href={`https://wa.me/?text=${encodeURIComponent(whatsappShareText)}`}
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
              <span>Renvoyer par mail</span>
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
              <span>Renouveler l’URL maintenant</span>
            </Button>
          </div>
        </div>
      </section>

      {/* BLOC 2 & 3 : Liste de l'équipe + Journal de sécurité */}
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
                : 'Aucun membre dans cette vue. Partagez l’adresse active de la semaine à un employé pour qu’il crée son compte.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-[#fbf9f6] text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                    <th className="px-6 py-3.5">Identité (Nom · Email · Tél.)</th>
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
                        <p className="mt-1 text-[11px] text-[#57534e] tabular-nums">
                          Inscrit le {formatFrDate(member.createdAt)}
                        </p>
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
                        ) : (
                          <button
                            className="inline-flex h-10 cursor-pointer items-center gap-1.5 border border-[#047857] bg-white px-3.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#047857] transition-colors hover:bg-[#047857] hover:text-white disabled:opacity-60"
                            disabled={busyKey === `member-${member.membershipId}`}
                            onClick={() =>
                              void handleToggleMember(member.membershipId, true)
                            }
                            type="button"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Réactiver</span>
                          </button>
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
            Rotations d’adresse 7 jours, arrivées d’employés et blocages.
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
