import { useMemo, useState } from 'react'
import { useAction } from 'convex/react'
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Send,
  User,
  Users,
  X,
} from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/button'
import { formatUserError } from '@/lib/format-error'

export interface BroadcastTeamMember {
  membershipId: Id<'memberships'>
  userId: Id<'users'>
  fullName: string
  email: string
  phone: string
  role: 'receptionist' | 'manager' | 'super_admin'
  status: 'active' | 'pending' | 'blocked'
  isCurrentUser: boolean
}

interface AdminTeamBroadcastCardProps {
  hotelId: Id<'hotels'>
  hotelName: string
  members: BroadcastTeamMember[]
}

function isValidEmail(email: string): boolean {
  const cleaned = email.trim().toLowerCase()
  return (
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) &&
    !cleaned.endsWith('@clerk.local')
  )
}

function cleanPhoneDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '')
}

function buildWhatsAppText(params: {
  hotelName: string
  subject: string
  message: string
  recipientName?: string
}): string {
  const subjectLine = params.subject.trim()
  const body = params.message.trim()
  const greeting = params.recipientName
    ? `Bonjour ${params.recipientName},`
    : `Bonjour l’équipe ${params.hotelName},`
  const header = subjectLine ? `*${subjectLine}*\n\n` : ''
  return `${greeting}\n\n${header}${body}\n\n— Direction ${params.hotelName}`
}

function buildWhatsAppHref(phone: string | null, text: string): string {
  const encoded = encodeURIComponent(text)
  if (phone) {
    const digits = cleanPhoneDigits(phone)
    if (digits.length >= 8) {
      return `https://wa.me/${digits}?text=${encoded}`
    }
  }
  return `https://wa.me/?text=${encoded}`
}

export function AdminTeamBroadcastCard({
  hotelId,
  hotelName,
  members,
}: AdminTeamBroadcastCardProps) {
  const sendBroadcastEmail = useAction(api.notifications.sendTeamBroadcastEmail)

  const [mode, setMode] = useState<'all' | 'selected'>('all')
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [includeSenderCopy, setIncludeSenderCopy] = useState(false)

  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')

  const [sendingEmail, setSendingEmail] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Uniquement les membres ACTIFS (les comptes bloqués ou en attente sont exclus)
  const activeMembers = useMemo(
    () => members.filter((m) => m.status === 'active'),
    [members],
  )
  const otherActiveMembers = useMemo(
    () => activeMembers.filter((m) => !m.isCurrentUser),
    [activeMembers],
  )

  const selectedMembers = useMemo(() => {
    const set = new Set(selectedUserIds)
    return activeMembers.filter((m) => set.has(String(m.userId)))
  }, [activeMembers, selectedUserIds])

  const selectedWithEmail = useMemo(
    () => selectedMembers.filter((m) => isValidEmail(m.email)),
    [selectedMembers],
  )
  const selectedWithPhone = useMemo(
    () => selectedMembers.filter((m) => cleanPhoneDigits(m.phone).length >= 8),
    [selectedMembers],
  )

  const globalEmailCount = useMemo(() => {
    const base = otherActiveMembers.filter((m) => isValidEmail(m.email)).length
    return includeSenderCopy ? base + 1 : base
  }, [otherActiveMembers, includeSenderCopy])

  const effectiveEmailTargetCount =
    mode === 'all'
      ? globalEmailCount
      : selectedWithEmail.length +
        (includeSenderCopy &&
        !selectedMembers.some((m) => m.isCurrentUser)
          ? 1
          : 0)

  const hasContent =
    subject.trim().length >= 2 && message.trim().length >= 2

  const toggleMemberSelection = (userId: Id<'users'>) => {
    const idStr = String(userId)
    setSelectedUserIds((prev) =>
      prev.includes(idStr)
        ? prev.filter((item) => item !== idStr)
        : [...prev, idStr],
    )
    setError(null)
  }

  const selectAllOtherActive = () => {
    setSelectedUserIds(otherActiveMembers.map((m) => String(m.userId)))
    setError(null)
  }

  const clearSelection = () => {
    setSelectedUserIds([])
  }

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setNotice(null)

    if (subject.trim().length < 2) {
      setError('Veuillez saisir un objet pour votre message.')
      return
    }
    if (message.trim().length < 2) {
      setError('Veuillez rédiger votre message avant d’envoyer.')
      return
    }
    if (mode === 'selected' && selectedMembers.length === 0) {
      setError('Sélectionnez au moins un membre actif destinataire.')
      return
    }

    setSendingEmail(true)
    try {
      const res = await sendBroadcastEmail({
        hotelId,
        mode,
        targetUserIds:
          mode === 'selected'
            ? selectedMembers.map((m) => m.userId)
            : undefined,
        includeSenderCopy,
        subject: subject.trim(),
        message: message.trim(),
      })

      const targetSummary =
        res.sentCount === 1
          ? res.sentTo[0]
          : `${res.sentCount}/${res.totalCount} destinataires`
      const failSuffix =
        res.failed.length > 0
          ? ` (${res.failed.length} échec${res.failed.length > 1 ? 's' : ''})`
          : ''

      setNotice(
        `Email envoyé avec succès à ${targetSummary}${failSuffix}. Le message n’a pas été conservé en base de données.`,
      )
    } catch (err) {
      setError(
        formatUserError(
          err,
          'Impossible d’envoyer ce message par email pour le moment.',
        ),
      )
    } finally {
      setSendingEmail(false)
    }
  }

  const handleCopyMessage = async () => {
    if (!message.trim() && !subject.trim()) return
    const singleRecipient =
      mode === 'selected' && selectedMembers.length === 1
        ? selectedMembers[0].fullName
        : undefined
    const formatted = buildWhatsAppText({
      hotelName,
      subject,
      message,
      recipientName: singleRecipient,
    })
    try {
      await navigator.clipboard.writeText(formatted)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      // ignore clipboard errors
    }
  }

  const globalWhatsAppText = buildWhatsAppText({
    hotelName,
    subject,
    message,
  })

  const singleSelectedMember =
    mode === 'selected' && selectedMembers.length === 1
      ? selectedMembers[0]
      : null
  const singleSelectedHasPhone = Boolean(
    singleSelectedMember &&
      cleanPhoneDigits(singleSelectedMember.phone).length >= 8,
  )

  return (
    <section className="border border-stone-200 bg-white p-6">
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-4 lg:flex-row lg:items-end">
        <div>
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            Communication équipe (Email &amp; WhatsApp)
          </h2>
          <p className="mt-1 max-w-[70ch] text-xs leading-relaxed text-[#57534e]">
            Envoyez une consigne ou une réorganisation à toute l’équipe active
            ou à des membres précis. Les messages sont envoyés en direct et ne
            sont jamais enregistrés en base de données.
          </p>
        </div>

        {/* Sélecteur de portée : Global vs Individuel */}
        <div
          aria-label="Portée du message"
          className="inline-flex shrink-0 divide-x divide-stone-200 border border-stone-300 bg-[#faf8f5] text-[11px] font-medium uppercase tracking-[0.09em]"
          role="group"
        >
          <button
            className={
              mode === 'all'
                ? 'inline-flex min-h-[44px] cursor-pointer items-center gap-2 bg-[#181513] px-4 text-white'
                : 'inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-4 text-[#57534e] transition-colors hover:text-[#181513]'
            }
            onClick={() => {
              setMode('all')
              setError(null)
            }}
            type="button"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Global (toute l’équipe)</span>
          </button>
          <button
            className={
              mode === 'selected'
                ? 'inline-flex min-h-[44px] cursor-pointer items-center gap-2 bg-[#b45309] px-4 text-white'
                : 'inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-4 text-[#57534e] transition-colors hover:text-[#181513]'
            }
            onClick={() => {
              setMode('selected')
              setError(null)
            }}
            type="button"
          >
            <User className="h-3.5 w-3.5" />
            <span>
              Individuel
              {selectedMembers.length > 0 ? ` (${selectedMembers.length})` : ''}
            </span>
          </button>
        </div>
      </div>

      <form className="mt-5 space-y-5" onSubmit={handleSendEmail}>
        {/* Bloc destinataires */}
        {mode === 'all' ? (
          <div className="flex flex-col justify-between gap-3 border border-stone-200 bg-[#faf8f5] px-4 py-3 text-xs text-[#57534e] sm:flex-row sm:items-center">
            <div className="space-y-0.5">
              <p className="font-medium text-[#181513]">
                Destinataires : Toute l’équipe active (
                <span className="tabular-nums">
                  {otherActiveMembers.length}
                </span>{' '}
                membre{otherActiveMembers.length > 1 ? 's' : ''} actif
                {otherActiveMembers.length > 1 ? 's' : ''})
              </p>
              <p>
                Par mail : envoi automatique à tous les comptes actifs (bloqués
                et en attente exclus). Sur WhatsApp : prêt à publier dans votre
                groupe d’équipe.
              </p>
            </div>
            <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 border border-stone-300 bg-white px-3 py-2 text-xs text-[#181513]">
              <input
                checked={includeSenderCopy}
                className="h-4 w-4 accent-[#b45309]"
                onChange={(e) => setIncludeSenderCopy(e.target.checked)}
                type="checkbox"
              />
              <span>M’envoyer aussi une copie</span>
            </label>
          </div>
        ) : (
          <div className="border border-stone-200 bg-[#faf8f5] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                Sélectionnez le ou les membres actifs destinataires (
                <span className="tabular-nums text-[#181513]">
                  {selectedMembers.length}
                </span>
                )
              </span>
              <div className="flex items-center gap-3 text-xs">
                {otherActiveMembers.length > 0 && (
                  <button
                    className="cursor-pointer font-medium text-[#b45309] underline hover:text-[#92400e]"
                    onClick={selectAllOtherActive}
                    type="button"
                  >
                    Tout cocher
                  </button>
                )}
                {selectedMembers.length > 0 && (
                  <button
                    className="cursor-pointer text-[#57534e] underline hover:text-[#181513]"
                    onClick={clearSelection}
                    type="button"
                  >
                    Tout décocher
                  </button>
                )}
              </div>
            </div>

            {activeMembers.length === 0 ? (
              <p className="text-xs text-[#57534e]">
                Aucun membre actif disponible pour le moment.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {activeMembers.map((member) => {
                  const checked = selectedUserIds.includes(
                    String(member.userId),
                  )
                  const hasPhone = cleanPhoneDigits(member.phone).length >= 8
                  return (
                    <label
                      className={
                        checked
                          ? 'flex cursor-pointer items-start gap-3 border border-[#b45309] bg-white p-3 text-xs transition-colors'
                          : 'flex cursor-pointer items-start gap-3 border border-stone-200 bg-white p-3 text-xs transition-colors hover:border-stone-400'
                      }
                      key={member.membershipId}
                    >
                      <input
                        checked={checked}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[#b45309]"
                        onChange={() => toggleMemberSelection(member.userId)}
                        type="checkbox"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-medium text-[#181513]">
                            {member.fullName}
                          </span>
                          {member.isCurrentUser && (
                            <span className="border border-stone-300 bg-[#faf8f5] px-1.5 py-0.5 text-[10px] uppercase tracking-[0.06em] text-[#57534e]">
                              Vous
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-[#57534e]">
                          {member.email}
                        </p>
                        <p className="text-[11px] tabular-nums text-[#57534e]">
                          {hasPhone ? (
                            <span className="inline-flex items-center gap-1 text-[#047857]">
                              <Phone className="h-3 w-3" />
                              <span>{member.phone}</span>
                            </span>
                          ) : (
                            <span>Sans numéro WhatsApp</span>
                          )}
                        </p>
                      </div>
                    </label>
                  )
                })}
              </div>
            )}

            <div className="mt-3 flex items-center justify-end border-t border-stone-200 pt-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#57534e] hover:text-[#181513]">
                <input
                  checked={includeSenderCopy}
                  className="h-4 w-4 accent-[#b45309]"
                  onChange={(e) => setIncludeSenderCopy(e.target.checked)}
                  type="checkbox"
                />
                <span>Recevoir aussi une copie par mail</span>
              </label>
            </div>
          </div>
        )}

        {/* Champs façon email : Objet + Message */}
        <div className="space-y-4">
          <div>
            <label
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
              htmlFor="team-broadcast-subject"
            >
              Objet *
            </label>
            <input
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
              id="team-broadcast-subject"
              maxLength={180}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ex : Planning de la semaine / Consignes réception"
              required
              type="text"
              value={subject}
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                className="block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
                htmlFor="team-broadcast-message"
              >
                Message *
              </label>
              <span className="text-[11px] tabular-nums text-[#57534e]">
                {message.length} / 6 000
              </span>
            </div>
            <textarea
              className="min-h-[140px] w-full resize-y rounded-none border border-stone-300 bg-[#faf8f5] p-3.5 text-sm leading-relaxed text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
              id="team-broadcast-message"
              maxLength={6000}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Rédigez votre message pour l’équipe (changements de quarts, consignes d’accueil, réunion...)"
              required
              rows={5}
              value={message}
            />
          </div>
        </div>

        {error && (
          <div
            className="border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-[#9f1239]"
            role="alert"
          >
            {error}
          </div>
        )}

        {notice && (
          <div className="flex items-center justify-between gap-3 border border-[#047857]/30 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#047857]" />
              <span>{notice}</span>
            </span>
            <button
              aria-label="Fermer la notification"
              className="cursor-pointer text-[#57534e] hover:text-[#181513]"
              onClick={() => setNotice(null)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Barre d'actions : Envoi Email + Envoi WhatsApp (Global groupe OU Individuel direct) + Copier */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              className="h-11"
              disabled={
                sendingEmail ||
                !hasContent ||
                (mode === 'selected' && selectedMembers.length === 0)
              }
              size="sm"
              type="submit"
              variant="terracotta"
            >
              {sendingEmail ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  <span>Envoi en cours...</span>
                </>
              ) : (
                <>
                  <Send className="mr-1.5 h-3.5 w-3.5" />
                  <span>
                    {mode === 'all'
                      ? `Envoyer par mail (Global · ${effectiveEmailTargetCount})`
                      : singleSelectedMember
                        ? `Envoyer par mail à ${singleSelectedMember.fullName}`
                        : `Envoyer par mail (${effectiveEmailTargetCount})`}
                  </span>
                </>
              )}
            </Button>

            {/* WhatsApp : Global (groupe d'équipe) OU Individuel (chat direct si 1 personne avec n°) */}
            {mode === 'all' ? (
              hasContent ? (
                <a
                  className="inline-flex h-11 items-center gap-2 bg-[#047857] px-4 text-xs font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#065f46]"
                  href={buildWhatsAppHref(null, globalWhatsAppText)}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Envoyer au groupe WhatsApp</span>
                </a>
              ) : (
                <button
                  className="inline-flex h-11 cursor-not-allowed items-center gap-2 bg-[#047857]/45 px-4 text-xs font-medium uppercase tracking-[0.1em] text-white"
                  disabled
                  type="button"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Envoyer au groupe WhatsApp</span>
                </button>
              )
            ) : singleSelectedMember ? (
              hasContent ? (
                <a
                  className="inline-flex h-11 items-center gap-2 bg-[#047857] px-4 text-xs font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#065f46]"
                  href={buildWhatsAppHref(
                    singleSelectedHasPhone ? singleSelectedMember.phone : null,
                    buildWhatsAppText({
                      hotelName,
                      subject,
                      message,
                      recipientName: singleSelectedMember.fullName,
                    }),
                  )}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>
                    {singleSelectedHasPhone
                      ? `WhatsApp direct · ${singleSelectedMember.fullName}`
                      : 'Partager sur WhatsApp'}
                  </span>
                </a>
              ) : (
                <button
                  className="inline-flex h-11 cursor-not-allowed items-center gap-2 bg-[#047857]/45 px-4 text-xs font-medium uppercase tracking-[0.1em] text-white"
                  disabled
                  type="button"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>WhatsApp · {singleSelectedMember.fullName}</span>
                </button>
              )
            ) : null}

            <Button
              className="h-11"
              disabled={!message.trim() && !subject.trim()}
              onClick={() => void handleCopyMessage()}
              size="sm"
              type="button"
              variant="outline"
            >
              {copied ? (
                <>
                  <Check className="mr-1.5 h-4 w-4 text-[#047857]" />
                  <span>Message copié</span>
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-4 w-4" />
                  <span>Copier</span>
                </>
              )}
            </Button>
          </div>

          {(subject || message) && (
            <button
              className="h-10 cursor-pointer px-2 text-xs text-[#57534e] underline hover:text-[#181513]"
              onClick={() => {
                setSubject('')
                setMessage('')
                setError(null)
                setNotice(null)
              }}
              type="button"
            >
              Effacer le brouillon
            </button>
          )}
        </div>

        {/* En mode Individuel avec plusieurs membres sélectionnés : boutons WhatsApp directs par personne */}
        {mode === 'selected' && selectedMembers.length > 1 && (
          <div className="border-t border-stone-200 pt-4">
            <p className="mb-2.5 text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
              Envoi WhatsApp direct aux membres sélectionnés (
              <span className="tabular-nums">{selectedWithPhone.length}</span>{' '}
              avec numéro)
            </p>
            <div className="flex flex-wrap gap-2">
              {selectedWithPhone.map((member) => {
                const personalText = buildWhatsAppText({
                  hotelName,
                  subject,
                  message,
                  recipientName: member.fullName,
                })
                return hasContent ? (
                  <a
                    className="inline-flex h-10 items-center gap-1.5 border border-[#047857] bg-emerald-50 px-3 text-xs font-medium text-[#047857] transition-colors hover:bg-[#047857] hover:text-white"
                    href={buildWhatsAppHref(member.phone, personalText)}
                    key={member.membershipId}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{member.fullName}</span>
                  </a>
                ) : (
                  <span
                    className="inline-flex h-10 items-center gap-1.5 border border-stone-200 bg-[#faf8f5] px-3 text-xs text-[#57534e]"
                    key={member.membershipId}
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{member.fullName}</span>
                  </span>
                )
              })}
              {selectedMembers.length > selectedWithPhone.length && (
                <span className="inline-flex h-10 items-center gap-1.5 px-2 text-xs text-[#57534e]">
                  <Mail className="h-3.5 w-3.5" />
                  <span>
                    {selectedMembers.length - selectedWithPhone.length} sans
                    numéro (email uniquement)
                  </span>
                </span>
              )}
            </div>
          </div>
        )}
      </form>
    </section>
  )
}
