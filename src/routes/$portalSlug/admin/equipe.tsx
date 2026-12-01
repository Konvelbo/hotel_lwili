import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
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

export const Route = createFileRoute('/$portalSlug/admin/equipe')({
  component: AdminEquipePage,
})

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
  if (diffMs <= 0) return 'Expiré'
  const hours = Math.ceil(diffMs / (60 * 60 * 1000))
  if (hours < 24) return `${hours} h restante${hours > 1 ? 's' : ''}`
  const days = Math.ceil(hours / 24)
  return `${days} jour${days > 1 ? 's' : ''} restant${days > 1 ? 's' : ''}`
}

function AdminEquipePage() {
  const { portalSlug } = Route.useParams()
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

  const rotateWeeklyMut = useMutation(api.team.rotateWeeklyCodeNow)
  const createInviteMut = useMutation(api.team.createIndividualInviteCode)
  const revokeCodeMut = useMutation(api.team.revokeAccessCode)
  const setMemberStatusMut = useMutation(api.team.setMemberActiveStatus)
  const updateRoleMut = useMutation(api.team.updateMemberRole)
  const updateOwnerEmailMut = useMutation(api.team.updateOwnerSecurityEmail)

  const [memberFilter, setMemberFilter] = useState<'active' | 'blocked' | 'all'>(
    'active',
  )
  const [freshCodeBanner, setFreshCodeBanner] = useState<{
    kind: 'weekly' | 'individual'
    code: string
    label: string
    expiresAt: number
    emailSentTo?: string
  } | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  // Formulaire édition email destinataire du propriétaire
  const [editingOwnerEmail, setEditingOwnerEmail] = useState(false)
  const [ownerEmailDraft, setOwnerEmailDraft] = useState('')

  // Formulaire code nominatif individuel
  const [inviteLabel, setInviteLabel] = useState('')
  const [inviteRole, setInviteRole] = useState<'receptionist' | 'manager'>(
    'receptionist',
  )

  if (!isManager) {
    return (
      <div className="mx-auto max-w-xl border border-amber-300 bg-white p-8">
        <div className="flex items-center gap-2 text-[#b45309]">
          <ShieldAlert className="h-5 w-5" />
          <span className="text-xs font-medium uppercase tracking-[0.14em]">
            Accès réservé à la direction
          </span>
        </div>
        <h1 className="mt-2 font-serif text-2xl font-normal text-[#181513]">
          Gestion de l’équipe réservée au propriétaire
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          Seul le propriétaire ou un gérant peut consulter la liste des accès,
          renouveler les codes hebdomadaires ou bloquer un compte employé.
        </p>
      </div>
    )
  }

  if (!hotelId || overview === undefined) {
    return (
      <div className="border border-stone-200 bg-white p-8 text-xs uppercase tracking-[0.14em] text-stone-500">
        Chargement de l’équipe et des codes de sécurité...
      </div>
    )
  }

  const portalFullUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/${overview.adminPortalSlug || portalSlug}/admin`
      : `/${overview.adminPortalSlug || portalSlug}/admin`

  const buildShareMessage = (code: string, expiresAt: number, label?: string) => {
    const expiry = formatFrDate(expiresAt)
    const intro = label
      ? `Bonjour ${label}, voici votre code d’accès admin ${overview.hotelName}`
      : `Bonjour l’équipe ${overview.hotelName}, voici le nouveau code d’accès admin de la semaine`
    return `${intro} (valide jusqu’au ${expiry}) :\n\nCode : ${code}\nPortail privé : ${portalFullUrl}`
  }

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 2200)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleRotateWeekly = async () => {
    setActionError(null)
    setBusyKey('rotate-weekly')
    try {
      const res = await rotateWeeklyMut({ hotelId })
      setFreshCodeBanner({
        kind: 'weekly',
        code: res.code,
        label: 'Code hebdomadaire (7 jours)',
        expiresAt: res.expiresAt,
        emailSentTo: res.emailSentTo,
      })
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Impossible de renouveler le code hebdomadaire.',
      )
    } finally {
      setBusyKey(null)
    }
  }

  const handleCreateIndividualInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionError(null)
    setBusyKey('create-invite')
    try {
      const res = await createInviteMut({
        hotelId,
        label: inviteLabel,
        roleGranted: inviteRole,
      })
      setInviteLabel('')
      setFreshCodeBanner({
        kind: 'individual',
        code: res.code,
        label: res.label,
        expiresAt: res.expiresAt,
      })
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Impossible de générer ce code nominatif.',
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

  const handleRevokePendingCode = async (codeId: Id<'staffAccessCodes'>) => {
    setActionError(null)
    setBusyKey(`revoke-${codeId}`)
    try {
      await revokeCodeMut({ hotelId, codeId })
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Impossible d’annuler ce code.',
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
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#b45309]">
            Sécurité &amp; Contrôle d’accès
          </span>
          <h1 className="mt-1 font-serif text-3xl font-normal text-[#181513]">
            Équipe &amp; Codes d’accès
          </h1>
          <p className="mt-1 text-xs text-stone-600">
            Un code de sécurité est généré tous les 7 jours et envoyé uniquement
            par email au propriétaire. Bloquez un ancien employé en 1 clic pour
            couper immédiatement son accès sur tous ses appareils.
          </p>
        </div>
      </div>

      {actionError && (
        <div className="border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {actionError}
        </div>
      )}

      {/* Encart temporaire affichant 1 seule fois un nouveau code fraîchement généré */}
      {freshCodeBanner && (
        <section className="border-2 border-[#b45309] bg-amber-50 p-6 text-[#181513]">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#b45309]">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {freshCodeBanner.kind === 'weekly'
                    ? 'Nouveau code hebdomadaire actif (affiché une seule fois)'
                    : `Code nominatif généré pour ${freshCodeBanner.label}`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <code className="border border-[#181513] bg-white px-4 py-2 font-mono text-2xl font-bold tracking-[0.18em] text-[#181513]">
                  {freshCodeBanner.code}
                </code>
                <span className="text-xs text-stone-700">
                  Valide jusqu’au{' '}
                  <strong>{formatFrDate(freshCodeBanner.expiresAt)}</strong>
                </span>
              </div>
              {freshCodeBanner.emailSentTo && (
                <p className="text-xs text-stone-700">
                  Envoyé également par email à la direction :{' '}
                  <strong>{freshCodeBanner.emailSentTo}</strong>. Les autres
                  employés devront saisir ce nouveau code pour accéder à l’admin.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  void handleCopyText(
                    'fresh-code',
                    buildShareMessage(
                      freshCodeBanner.code,
                      freshCodeBanner.expiresAt,
                      freshCodeBanner.kind === 'individual'
                        ? freshCodeBanner.label
                        : undefined,
                    ),
                  )
                }
                size="sm"
                type="button"
                variant="outline"
              >
                {copiedKey === 'fresh-code' ? (
                  <>
                    <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-700" />
                    <span>Message copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="mr-1.5 h-3.5 w-3.5" />
                    <span>Copier code + lien</span>
                  </>
                )}
              </Button>

              <a
                className="inline-flex h-9 items-center gap-1.5 bg-[#059669] px-3.5 text-xs font-medium uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#047857]"
                href={`https://wa.me/?text=${encodeURIComponent(
                  buildShareMessage(
                    freshCodeBanner.code,
                    freshCodeBanner.expiresAt,
                    freshCodeBanner.kind === 'individual'
                      ? freshCodeBanner.label
                      : undefined,
                  ),
                )}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>Transférer sur WhatsApp</span>
              </a>

              <button
                className="cursor-pointer border border-stone-300 bg-white px-3 text-xs text-stone-600 hover:bg-stone-100"
                onClick={() => setFreshCodeBanner(null)}
                type="button"
              >
                Fermer
              </button>
            </div>
          </div>
        </section>
      )}

      {/* BLOC 1 : Code de sécurité hebdomadaire (7 jours · envoyé uniquement au chef) */}
      <section className="border border-stone-800 bg-[#141210] p-6 text-white">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-amber-300">
              <KeyRound className="h-4 w-4" />
              <span>Code de sécurité hebdomadaire (tous les 7 jours)</span>
            </div>

            {overview.activeWeeklyCode ? (
              <div className="flex flex-wrap items-center gap-3">
                <code className="border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-base tracking-[0.14em] text-amber-200">
                  {overview.activeWeeklyCode.codeHint}
                </code>
                <span className="inline-flex items-center gap-1.5 border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[11px] text-emerald-300">
                  <Clock className="h-3 w-3" />
                  <span>
                    {formatDaysRemaining(overview.activeWeeklyCode.expiresAt)} ·
                    expire le {formatFrDate(overview.activeWeeklyCode.expiresAt)}
                  </span>
                </span>
              </div>
            ) : (
              <p className="text-xs text-amber-200">
                Aucun code hebdomadaire actif — cliquez sur « Générer et envoyer
                maintenant ».
              </p>
            )}

            {/* Destinataire email du propriétaire */}
            <div className="space-y-1.5 pt-1 text-xs text-stone-300">
              {!editingOwnerEmail ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-amber-300" />
                  <span>
                    Email du propriétaire (destinataire exclusif) :{' '}
                    <strong className="text-white">
                      {overview.ownerSecurityEmail}
                    </strong>
                  </span>
                  <button
                    className="cursor-pointer border border-white/20 px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-stone-300 hover:border-amber-300 hover:text-amber-200"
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
                    className="h-9 w-64 rounded-none border border-white/25 bg-white/10 px-3 text-xs text-white placeholder:text-stone-400 focus:border-amber-300 focus:outline-none"
                    onChange={(e) => setOwnerEmailDraft(e.target.value)}
                    placeholder="direction@hotellwili.bf"
                    required
                    type="email"
                    value={ownerEmailDraft}
                  />
                  <Button
                    disabled={busyKey === 'owner-email'}
                    size="sm"
                    type="submit"
                    variant="terracotta"
                  >
                    Enregistrer
                  </Button>
                  <button
                    className="cursor-pointer border border-white/20 px-2.5 py-1.5 text-[11px] text-stone-300 hover:text-white"
                    onClick={() => setEditingOwnerEmail(false)}
                    type="button"
                  >
                    Annuler
                  </button>
                </form>
              )}

              {overview.activeWeeklyCode && (
                <p className="text-[11px] text-stone-400">
                  Statut email :{' '}
                  {overview.activeWeeklyCode.emailStatus === 'sent' ? (
                    <span className="text-emerald-400">
                      Envoyé le{' '}
                      {formatFrDate(overview.activeWeeklyCode.emailSentAt)} à{' '}
                      {overview.activeWeeklyCode.emailSentTo}
                    </span>
                  ) : overview.activeWeeklyCode.emailStatus === 'failed' ? (
                    <span className="text-rose-400">
                      Échec d’envoi ({overview.activeWeeklyCode.emailError || 'vérifiez le domaine expéditeur Resend'})
                    </span>
                  ) : (
                    <span className="text-amber-300">
                      Envoi programmé vers {overview.activeWeeklyCode.emailSentTo}
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busyKey === 'rotate-weekly'}
              onClick={() => void handleRotateWeekly()}
              size="sm"
              type="button"
              variant="terracotta"
            >
              <RefreshCw
                className={
                  busyKey === 'rotate-weekly'
                    ? 'mr-1.5 h-3.5 w-3.5 animate-spin'
                    : 'mr-1.5 h-3.5 w-3.5'
                }
              />
              <span>Renouveler &amp; envoyer par mail</span>
            </Button>
          </div>
        </div>
      </section>

      {/* BLOC 2 : Liste des employés reliés à leur code + Blocage instantané 1 clic */}
      <section className="border border-stone-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-stone-200 px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#b45309]" />
            <h2 className="font-serif text-xl font-normal text-[#181513]">
              Comptes de l’équipe ({overview.members.length})
            </h2>
          </div>

          <div className="flex border border-stone-200 bg-[#faf8f5] text-[11px] uppercase tracking-[0.09em]">
            <button
              className={
                memberFilter === 'active'
                  ? 'cursor-pointer bg-[#181513] px-3 py-1.5 font-medium text-white'
                  : 'cursor-pointer px-3 py-1.5 text-stone-600 hover:text-[#181513]'
              }
              onClick={() => setMemberFilter('active')}
              type="button"
            >
              Actifs ({activeMembersCount})
            </button>
            <button
              className={
                memberFilter === 'blocked'
                  ? 'cursor-pointer bg-[#181513] px-3 py-1.5 font-medium text-white'
                  : 'cursor-pointer px-3 py-1.5 text-stone-600 hover:text-[#181513]'
              }
              onClick={() => setMemberFilter('blocked')}
              type="button"
            >
              Bloqués ({blockedMembersCount})
            </button>
            <button
              className={
                memberFilter === 'all'
                  ? 'cursor-pointer bg-[#181513] px-3 py-1.5 font-medium text-white'
                  : 'cursor-pointer px-3 py-1.5 text-stone-600 hover:text-[#181513]'
              }
              onClick={() => setMemberFilter('all')}
              type="button"
            >
              Tous
            </button>
          </div>
        </div>

        {filteredMembers.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-stone-500">
            {memberFilter === 'blocked'
              ? 'Aucun compte employé bloqué pour le moment.'
              : 'Aucun employé dans cette catégorie.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-[#faf8f5] text-[10px] font-medium uppercase tracking-[0.12em] text-stone-500">
                  <th className="px-6 py-3">Employé (Nom · Email · Tél.)</th>
                  <th className="px-4 py-3">Rôle</th>
                  <th className="px-4 py-3">Code relié</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredMembers.map((member) => (
                  <tr
                    className={
                      member.isActive ? 'bg-white' : 'bg-rose-50/35 text-stone-500'
                    }
                    key={member.membershipId}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <strong className="text-sm font-medium text-[#181513]">
                          {member.fullName}
                        </strong>
                        {member.isCurrentUser && (
                          <span className="border border-amber-400/50 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[#b45309]">
                            Vous
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-600">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3 w-3 text-stone-400" />
                          <span>{member.email}</span>
                        </span>
                        {member.phone && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Phone className="h-3 w-3 text-stone-400" />
                            <span>{member.phone}</span>
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      {member.isCurrentUser || member.role === 'super_admin' ? (
                        <span className="inline-flex items-center gap-1 border border-stone-300 bg-[#faf8f5] px-2 py-1 text-[11px] font-medium text-[#181513]">
                          <ShieldCheck className="h-3 w-3 text-[#b45309]" />
                          <span>
                            {member.role === 'super_admin'
                              ? 'Super-Admin'
                              : 'Propriétaire / Gérant'}
                          </span>
                        </span>
                      ) : (
                        <select
                          aria-label={`Rôle de ${member.fullName}`}
                          className="h-8 rounded-none border border-stone-300 bg-[#faf8f5] px-2 text-xs text-[#181513]"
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
                            member.role === 'manager' ? 'manager' : 'receptionist'
                          }
                        >
                          <option value="receptionist">Réceptionniste</option>
                          <option value="manager">Gérant / Propriétaire</option>
                        </select>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      {member.lastAccessCodeHint ? (
                        <div className="space-y-1">
                          <code className="border border-stone-200 bg-[#faf8f5] px-2 py-0.5 font-mono text-[11px] text-[#181513]">
                            {member.lastAccessCodeHint}
                          </code>
                          <p className="text-[10px] text-stone-500">
                            Validé le {formatFrDate(member.lastCodeVerifiedAt)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[11px] text-stone-400">
                          Initialisation
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      {!member.isActive ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-rose-800">
                            <Ban className="h-3 w-3" />
                            <span>Bloqué</span>
                          </span>
                          {member.revokedAt && (
                            <p className="text-[10px] text-stone-400">
                              Le {formatFrDate(member.revokedAt)}
                            </p>
                          )}
                        </div>
                      ) : member.isVerifiedForCurrentCycle ? (
                        <span className="inline-flex items-center gap-1 border border-emerald-700/25 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Actif · Semaine validée</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 border border-amber-400/50 bg-amber-50 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-amber-900">
                          <Clock className="h-3 w-3" />
                          <span>En attente du code 7j</span>
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      {member.isCurrentUser ? (
                        <span className="text-[11px] text-stone-400">
                          Propriétaire connecté
                        </span>
                      ) : member.isActive ? (
                        <button
                          className="inline-flex cursor-pointer items-center gap-1.5 border border-rose-300 bg-white px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-rose-700 transition-colors hover:bg-rose-700 hover:text-white disabled:opacity-60"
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
                          className="inline-flex cursor-pointer items-center gap-1.5 border border-emerald-700 bg-white px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-emerald-800 transition-colors hover:bg-emerald-700 hover:text-white disabled:opacity-60"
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

      {/* BLOC 3 : Codes nominatifs individuels (usage unique, ex. pour nommer un Gérant) + Historique */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-4 border border-stone-200 bg-white p-6 lg:col-span-7">
          <div>
            <h2 className="font-serif text-xl font-normal text-[#181513]">
              Codes nominatifs à usage unique (optionnel)
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              Utile pour inviter un second <strong>Gérant / Propriétaire</strong>{' '}
              ou donner un code personnel à usage unique (valide 7 jours) à un
              nouvel employé.
            </p>
          </div>

          <form
            className="grid grid-cols-1 gap-3 sm:grid-cols-12"
            onSubmit={handleCreateIndividualInvite}
          >
            <div className="sm:col-span-5">
              <label className="mb-1 block text-[10px] uppercase tracking-[0.1em] text-stone-500">
                Nom / poste de l’employé
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513]"
                onChange={(e) => setInviteLabel(e.target.value)}
                placeholder="Ex. Moussa — Réception nuit"
                required
                type="text"
                value={inviteLabel}
              />
            </div>

            <div className="sm:col-span-4">
              <label className="mb-1 block text-[10px] uppercase tracking-[0.1em] text-stone-500">
                Rôle attribué
              </label>
              <select
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513]"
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
                className="h-10 w-full"
                disabled={busyKey === 'create-invite'}
                type="submit"
                variant="terracotta"
              >
                <Plus className="mr-1.5 h-4 w-4" />
                <span>Générer</span>
              </Button>
            </div>
          </form>

          {overview.pendingInvites.length > 0 && (
            <div className="border-t border-stone-200 pt-4">
              <h3 className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">
                Codes nominatifs en attente d’activation (
                {overview.pendingInvites.length})
              </h3>
              <div className="divide-y divide-stone-100 border border-stone-200">
                {overview.pendingInvites.map((invite) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                    key={invite.id}
                  >
                    <div>
                      <strong className="text-[#181513]">{invite.label}</strong>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-stone-500">
                        <code className="bg-[#faf8f5] px-1.5 py-0.5 font-mono text-[#181513]">
                          {invite.codeHint}
                        </code>
                        <span>
                          {invite.roleGranted === 'manager'
                            ? 'Gérant / Propriétaire'
                            : 'Réceptionniste'}
                        </span>
                        <span>· Expire le {formatFrDate(invite.expiresAt)}</span>
                      </div>
                    </div>
                    <button
                      className="inline-flex cursor-pointer items-center gap-1 border border-stone-300 px-2.5 py-1 text-[10px] uppercase tracking-[0.08em] text-rose-700 hover:border-rose-400 hover:bg-rose-50"
                      disabled={busyKey === `revoke-${invite.id}`}
                      onClick={() => void handleRevokePendingCode(invite.id)}
                      type="button"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Annuler</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Historique des cycles hebdomadaires */}
        <section className="border border-stone-200 bg-white p-6 lg:col-span-5">
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            Historique des codes 7 jours
          </h2>
          <p className="mt-1 text-xs text-stone-600">
            Traçabilité des rotations automatiques et manuelles envoyées à la
            direction.
          </p>

          <div className="mt-4 divide-y divide-stone-100 text-xs">
            {overview.recentWeeklyCodes.length === 0 ? (
              <p className="py-4 text-stone-500">Aucun cycle enregistré.</p>
            ) : (
              overview.recentWeeklyCodes.map((entry) => (
                <div
                  className="flex items-center justify-between gap-2 py-2.5"
                  key={entry.id}
                >
                  <div>
                    <code className="font-mono text-[#181513]">
                      {entry.codeHint}
                    </code>
                    <p className="mt-0.5 text-[10px] text-stone-500">
                      Créé le {formatFrDate(entry.createdAt)}
                      {entry.emailSentTo ? ` · ${entry.emailSentTo}` : ''}
                    </p>
                  </div>
                  <span
                    className={
                      entry.status === 'active'
                        ? 'border border-emerald-700/25 bg-emerald-50 px-2 py-0.5 text-[10px] uppercase text-emerald-800'
                        : entry.status === 'revoked'
                          ? 'border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] uppercase text-rose-700'
                          : 'border border-stone-200 bg-stone-50 px-2 py-0.5 text-[10px] uppercase text-stone-500'
                    }
                  >
                    {entry.status === 'active'
                      ? 'Actif'
                      : entry.status === 'revoked'
                        ? 'Remplacé'
                        : 'Expiré'}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
