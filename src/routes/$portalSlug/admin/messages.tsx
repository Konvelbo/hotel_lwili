import { useEffect, useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import {
  Check,
  CheckCheck,
  Clock,
  Inbox,
  Mail,
  MailOpen,
  MessageCircle,
  MessageSquare,
  Phone,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react'
import { api } from '../../../../convex/_generated/api'
import type { Id } from '../../../../convex/_generated/dataModel'
import { showAdminNotificationToast } from '@/components/admin/AdminNotificationToast'
import { Button } from '@/components/ui/button'
import { useAdminStore } from '@/lib/admin/admin-store'
import { playMessageNotificationSound } from '@/lib/admin/notification-sound'
import { formatUserError } from '@/lib/format-error'
import { buildWhatsAppUrl } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/$portalSlug/admin/messages')({
  component: AdminMessagesPage,
})

type MessageFilter = 'all' | 'unread' | 'read'

function formatMessageDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Ouagadougou',
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toLocaleString('fr-FR')
  }
}

function AdminMessagesPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const hotelId = store.hotelId as Id<'hotels'> | undefined

  const messagesData = useQuery(
    api.messages.listHotelMessages,
    hotelId && store.isConvexConnected ? { hotelId } : 'skip',
  )
  const setStatusMut = useMutation(api.messages.setGuestMessageStatus)
  const markAllReadMut = useMutation(api.messages.markAllMessagesRead)
  const deleteMessageMut = useMutation(api.messages.deleteGuestMessage)

  const [filter, setFilter] = useState<MessageFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [markingAll, setMarkingAll] = useState(false)

  const allMessages = messagesData?.messages ?? []
  const unreadCount = messagesData?.unreadCount ?? 0
  const totalCount = messagesData?.totalCount ?? 0
  const readCount = Math.max(0, totalCount - unreadCount)

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allMessages.filter((msg) => {
      if (filter === 'unread' && msg.status !== 'unread') return false
      if (filter === 'read' && msg.status !== 'read') return false
      if (!q) return true
      return (
        msg.fullName.toLowerCase().includes(q) ||
        msg.email.toLowerCase().includes(q) ||
        msg.phone.toLowerCase().includes(q) ||
        msg.subject.toLowerCase().includes(q) ||
        msg.message.toLowerCase().includes(q)
      )
    })
  }, [allMessages, filter, searchQuery])

  // Garde toujours un message sélectionné valide quand la liste change
  useEffect(() => {
    if (filteredMessages.length === 0) {
      setSelectedId(null)
      return
    }
    if (!selectedId || !filteredMessages.some((m) => m.id === selectedId)) {
      setSelectedId(filteredMessages[0].id)
    }
  }, [filteredMessages, selectedId])

  const selectedMessage = useMemo(
    () => filteredMessages.find((m) => m.id === selectedId) ?? null,
    [filteredMessages, selectedId],
  )

  const handleSelectMessage = async (msg: (typeof allMessages)[number]) => {
    setSelectedId(msg.id)
    setConfirmDeleteId(null)
    if (msg.status === 'unread' && hotelId) {
      try {
        await setStatusMut({
          hotelId,
          messageId: msg.id as Id<'guestMessages'>,
          status: 'read',
        })
      } catch {
        // silencieux à l'ouverture
      }
    }
  }

  const handleToggleReadStatus = async (msg: (typeof allMessages)[number]) => {
    if (!hotelId) return
    setBusyId(msg.id)
    try {
      const nextStatus = msg.status === 'read' ? 'unread' : 'read'
      await setStatusMut({
        hotelId,
        messageId: msg.id as Id<'guestMessages'>,
        status: nextStatus,
      })
      showAdminNotificationToast({
        title:
          nextStatus === 'read'
            ? 'Message marqué comme lu'
            : 'Message replacé en non lu',
        duration: 4500,
      })
    } catch (err) {
      showAdminNotificationToast({
        title: 'Action impossible',
        description: formatUserError(
          err,
          'Impossible de modifier le statut du message.',
        ),
        duration: 6000,
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleMarkAllRead = async () => {
    if (!hotelId || unreadCount === 0) return
    setMarkingAll(true)
    try {
      await markAllReadMut({ hotelId })
      showAdminNotificationToast({
        title: 'Messages marqués comme lus',
        description: 'Tous les messages non lus ont été traités.',
        duration: 4500,
      })
    } catch (err) {
      showAdminNotificationToast({
        title: 'Action impossible',
        description: formatUserError(
          err,
          'Impossible de marquer tous les messages comme lus.',
        ),
        duration: 6000,
      })
    } finally {
      setMarkingAll(false)
    }
  }

  const handleDeleteMessage = async (msgId: string) => {
    if (!hotelId) return
    setBusyId(msgId)
    try {
      await deleteMessageMut({
        hotelId,
        messageId: msgId as Id<'guestMessages'>,
      })
      setConfirmDeleteId(null)
    } catch (err) {
      showAdminNotificationToast({
        title: 'Suppression impossible',
        description: formatUserError(err, 'Impossible de supprimer ce message.'),
        duration: 6000,
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleTestSound = async () => {
    const played = await playMessageNotificationSound({ force: true })
    showAdminNotificationToast({
      title: 'Notification sonore testée',
      description: played
        ? 'Le signal sonore est actif pour chaque événement important (réservations, annulations, messages).'
        : 'Vérifiez que le volume du navigateur n’est pas coupé.',
      duration: 6000,
    })
  }

  return (
    <div className="space-y-6">
      {/* En-tête de section */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <nav
            aria-label="Fil d'Ariane"
            className="mb-2 flex items-center gap-2 text-xs text-[#57534e]"
          >
            <Link
              className="transition-colors hover:text-[#181513]"
              params={{ portalSlug }}
              to="/$portalSlug/admin"
            >
              Administration
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#181513]">Messages</span>
          </nav>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.015em] text-[#181513]">
            Messages des visiteurs
          </h1>
          <p className="mt-1 text-xs text-[#57534e] sm:text-sm">
            Messages envoyés en direct depuis la messagerie de la vitrine ·
            Réception &amp; Direction
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            className="h-10"
            onClick={handleTestSound}
            size="sm"
            type="button"
            variant="outline"
          >
            <Volume2 className="mr-2 h-4 w-4 text-[#b45309]" />
            <span>Tester le son</span>
          </Button>
          {unreadCount > 0 && (
            <Button
              className="h-10"
              disabled={markingAll}
              onClick={handleMarkAllRead}
              size="sm"
              type="button"
              variant="terracotta"
            >
              <CheckCheck className="mr-2 h-4 w-4" />
              <span>
                {markingAll ? 'Mise à jour…' : 'Tout marquer comme lu'}
              </span>
            </Button>
          )}
        </div>
      </div>

      {/* Bandeau indicateurs en grille hairline 0px */}
      <div className="grid grid-cols-1 divide-y divide-stone-200 border border-stone-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <span className="block text-xs font-medium uppercase tracking-[0.11em] text-[#57534e]">
            Total reçus
          </span>
          <span className="mt-1 block font-serif text-2xl font-normal tabular-nums text-[#181513]">
            {totalCount}
          </span>
        </div>
        <div className="p-4 sm:p-5">
          <span className="block text-xs font-medium uppercase tracking-[0.11em] text-[#b45309]">
            Non lus
          </span>
          <span className="mt-1 block font-serif text-2xl font-normal tabular-nums text-[#b45309]">
            {unreadCount}
          </span>
        </div>
        <div className="p-4 sm:p-5">
          <span className="block text-xs font-medium uppercase tracking-[0.11em] text-[#047857]">
            Lus / traités
          </span>
          <span className="mt-1 block font-serif text-2xl font-normal tabular-nums text-[#047857]">
            {readCount}
          </span>
        </div>
      </div>

      {/* Barre de filtres & recherche */}
      <div className="flex flex-col justify-between gap-3 border border-stone-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'all', label: `Tous (${totalCount})` },
              { key: 'unread', label: `Non lus (${unreadCount})` },
              { key: 'read', label: `Lus (${readCount})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key
            return (
              <button
                key={tab.key}
                className={cn(
                  'h-10 cursor-pointer rounded-none border px-4 text-xs font-medium uppercase tracking-[0.1em] tabular-nums transition-colors',
                  active
                    ? 'border-[#181513] bg-[#181513] text-white'
                    : 'border-stone-300 bg-[#faf8f5] text-[#57534e] hover:border-[#181513] hover:text-[#181513]',
                )}
                onClick={() => setFilter(tab.key)}
                type="button"
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#57534e]" />
          <input
            aria-label="Rechercher un message"
            className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] pl-9 pr-3 text-sm text-[#181513] placeholder:text-[#57534e]/80 focus:border-[#b45309] focus:bg-white focus:outline-none"
            placeholder="Nom, email, objet, texte…"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Boîte de réception maître-détail */}
      {messagesData === undefined && store.isConvexConnected ? (
        <div className="border border-stone-200 bg-white p-12 text-center text-xs uppercase tracking-[0.14em] text-[#57534e]">
          Chargement des messages…
        </div>
      ) : filteredMessages.length === 0 ? (
        <div className="border border-stone-200 bg-white p-12 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center border border-stone-200 bg-[#faf8f5] text-[#b45309]">
            <Inbox className="h-5 w-5" />
          </div>
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            {allMessages.length === 0
              ? 'Aucun message pour le moment'
              : 'Aucun message ne correspond à ce filtre'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#57534e] sm:text-sm">
            Dès qu’un visiteur enverra un message depuis la chat-box de la
            vitrine, il apparaîtra ici instantanément avec une alerte sonore.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Colonne gauche : liste des messages */}
          <div className="divide-y divide-stone-200 border border-stone-200 bg-white lg:col-span-5">
            {filteredMessages.map((msg) => {
              const isSelected = selectedMessage?.id === msg.id
              const isUnread = msg.status === 'unread'
              return (
                <button
                  key={msg.id}
                  className={cn(
                    'flex w-full cursor-pointer flex-col gap-1.5 border-l-[3px] p-4 text-left transition-colors',
                    isSelected
                      ? 'border-l-[#b45309] bg-[#faf8f5]'
                      : isUnread
                        ? 'border-l-[#b45309]/60 bg-amber-50/30 hover:bg-[#faf8f5]'
                        : 'border-l-transparent bg-white hover:bg-stone-50',
                  )}
                  onClick={() => handleSelectMessage(msg)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {isUnread && (
                        <span
                          aria-label="Non lu"
                          className="h-2 w-2 shrink-0 bg-[#b45309]"
                        />
                      )}
                      <span
                        className={cn(
                          'truncate text-sm text-[#181513]',
                          isUnread ? 'font-semibold' : 'font-medium',
                        )}
                      >
                        {msg.fullName}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-[#57534e]">
                      {formatMessageDate(msg.createdAt)}
                    </span>
                  </div>

                  <p
                    className={cn(
                      'truncate text-xs text-[#181513]',
                      isUnread ? 'font-semibold' : 'font-normal',
                    )}
                  >
                    {msg.subject}
                  </p>

                  <p className="line-clamp-2 text-xs leading-relaxed text-[#57534e]">
                    {msg.message}
                  </p>
                </button>
              )
            })}
          </div>

          {/* Colonne droite : lecture complète + actions réception */}
          <div className="border border-stone-200 bg-white lg:col-span-7">
            {selectedMessage ? (
              <div className="flex h-full flex-col">
                {/* En-tête du message sélectionné */}
                <div className="border-b border-stone-200 bg-[#faf8f5] p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 border px-2.5 py-0.5 text-xs font-medium uppercase tracking-[0.1em]',
                        selectedMessage.status === 'unread'
                          ? 'border-[#b45309]/35 bg-amber-50 text-[#b45309]'
                          : 'border-emerald-700/25 bg-emerald-50 text-emerald-900',
                      )}
                    >
                      {selectedMessage.status === 'unread' ? (
                        <MessageSquare className="h-3.5 w-3.5" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {selectedMessage.status === 'unread' ? 'Non lu' : 'Lu'}
                      </span>
                    </span>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534e]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-[#b45309]" />
                        <span>{formatMessageDate(selectedMessage.createdAt)}</span>
                      </span>
                      {selectedMessage.sourcePath && (
                        <span className="border border-stone-200 bg-white px-2 py-0.5 font-mono text-xs text-[#57534e]">
                          Page : {selectedMessage.sourcePath}
                        </span>
                      )}
                    </div>
                  </div>

                  <h2 className="mt-4 font-serif text-2xl font-normal text-[#181513]">
                    {selectedMessage.subject}
                  </h2>

                  {/* Coordonnées de l'expéditeur */}
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-stone-200/80 pt-3.5 text-xs text-[#57534e] sm:text-sm">
                    <span className="font-semibold text-[#181513]">
                      {selectedMessage.fullName}
                    </span>
                    <a
                      className="inline-flex items-center gap-1.5 text-[#181513] underline decoration-stone-300 underline-offset-4 transition-colors hover:text-[#b45309]"
                      href={`mailto:${selectedMessage.email}?subject=${encodeURIComponent(`Re: ${selectedMessage.subject}`)}`}
                    >
                      <Mail className="h-3.5 w-3.5 text-[#b45309]" />
                      <span>{selectedMessage.email}</span>
                    </a>
                    {selectedMessage.phone && (
                      <a
                        className="inline-flex items-center gap-1.5 tabular-nums text-[#181513] transition-colors hover:text-[#b45309]"
                        href={`tel:${selectedMessage.phone.replace(/\s+/g, '')}`}
                      >
                        <Phone className="h-3.5 w-3.5 text-[#b45309]" />
                        <span>{selectedMessage.phone}</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Corps du message */}
                <div className="flex-1 p-6">
                  <div className="border border-stone-200/80 bg-[#faf8f5] p-5 text-sm leading-relaxed whitespace-pre-wrap text-[#181513]">
                    {selectedMessage.message}
                  </div>
                </div>

                {/* Barre d'actions (Répondre, Marquer lu/non lu, Supprimer) */}
                <div className="flex flex-col justify-between gap-3 border-t border-stone-200 bg-[#faf8f5] px-6 py-4 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm" variant="terracotta">
                      <a
                        href={`mailto:${selectedMessage.email}?subject=${encodeURIComponent(`Re: ${selectedMessage.subject}`)}`}
                      >
                        <Mail className="mr-2 h-3.5 w-3.5" />
                        <span>Répondre par email</span>
                      </a>
                    </Button>

                    {selectedMessage.phone && (
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={buildWhatsAppUrl(
                            `Bonjour ${selectedMessage.fullName}, suite à votre message « ${selectedMessage.subject} » sur le site de la Résidence Hôtel Lwili :`,
                            selectedMessage.phone,
                          )}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          <MessageCircle className="mr-2 h-3.5 w-3.5 text-emerald-700" />
                          <span>WhatsApp</span>
                        </a>
                      </Button>
                    )}

                    <Button
                      disabled={busyId === selectedMessage.id}
                      onClick={() => handleToggleReadStatus(selectedMessage)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <MailOpen className="mr-2 h-3.5 w-3.5" />
                      <span>
                        {selectedMessage.status === 'read'
                          ? 'Marquer non lu'
                          : 'Marquer lu'}
                      </span>
                    </Button>
                  </div>

                  {/* Suppression définitive (accessible au réceptionniste & gérant) */}
                  <div className="flex items-center gap-2">
                    {confirmDeleteId === selectedMessage.id ? (
                      <>
                        <Button
                          className="h-9"
                          disabled={busyId === selectedMessage.id}
                          onClick={() => setConfirmDeleteId(null)}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          Annuler
                        </Button>
                        <Button
                          className="h-9 bg-rose-700 text-white hover:bg-rose-800"
                          disabled={busyId === selectedMessage.id}
                          onClick={() => handleDeleteMessage(selectedMessage.id)}
                          size="sm"
                          type="button"
                          variant="destructive"
                        >
                          <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                          <span>
                            {busyId === selectedMessage.id
                              ? 'Suppression…'
                              : 'Confirmer suppression'}
                          </span>
                        </Button>
                      </>
                    ) : (
                      <Button
                        className="h-9 border-rose-300 text-rose-800 hover:border-rose-700 hover:bg-rose-700 hover:text-white"
                        disabled={busyId === selectedMessage.id}
                        onClick={() => setConfirmDeleteId(selectedMessage.id)}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                        <span>Supprimer</span>
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
