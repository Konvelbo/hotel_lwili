import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import type {
  AdminNotificationRouteKey,
  FormattedAdminNotification,
} from '../../../convex/lib/adminNotificationFormatter'
import { cn } from '@/lib/utils'

interface AdminNotificationsMenuProps {
  events: FormattedAdminNotification[]
  lastReadAt: number
  soundMuted: boolean
  onMarkAllRead: () => void
  onToggleSound: () => void
  onTestNotification: () => void
  onSelectEvent: (routeKey: AdminNotificationRouteKey) => void
}

function formatEventTime(ts: number): string {
  const now = Date.now()
  const diffMin = Math.floor((now - ts) / 60_000)
  if (diffMin < 1) return 'À l’instant'
  if (diffMin < 60) return `Il y a ${diffMin} min`
  const date = new Date(ts)
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Ouagadougou',
    }).format(date)
  } catch {
    return date.toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  }
}

export function AdminNotificationsMenu({
  events,
  lastReadAt,
  soundMuted,
  onMarkAllRead,
  onToggleSound,
  onTestNotification,
  onSelectEvent,
}: AdminNotificationsMenuProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  const unseenCount = events.filter((e) => e.createdAt > lastReadAt).length

  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handlePointerDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handlePointerDown)
    }
  }, [open])

  const handleToggleOpen = () => {
    setOpen((prev) => !prev)
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unseenCount > 0
            ? `Notifications (${unseenCount} nouvelles)`
            : 'Notifications'
        }
        className={cn(
          'relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-none border text-xs font-medium uppercase tracking-[0.1em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fcd34d] sm:h-9 sm:w-auto sm:px-3',
          open
            ? 'border-white/50 bg-white/10 text-white'
            : 'border-white/20 text-stone-200 hover:border-white/45 hover:text-white',
        )}
        data-lwili-notifications-trigger="true"
        onClick={handleToggleOpen}
        type="button"
      >
        <Bell className="h-4 w-4 shrink-0 sm:h-3.5 sm:w-3.5" />
        <span className="hidden sm:inline">Notifications</span>
        {unseenCount > 0 && (
          <span className="absolute -top-1 -right-1 inline-flex min-w-[20px] items-center justify-center bg-[#b45309] px-1 py-0.5 text-xs font-semibold leading-none tabular-nums text-white sm:static sm:min-w-[18px] sm:bg-white/15 sm:px-1.5">
            {unseenCount > 99 ? '99+' : unseenCount}
          </span>
        )}
      </button>

      {open && (
        <div
          aria-label="Journal des notifications"
          className="fixed inset-x-3 top-[68px] z-50 w-auto rounded-none border border-stone-200 bg-white text-[#181513] shadow-[0_18px_40px_-20px_rgba(20,18,16,0.28)] sm:absolute sm:inset-x-auto sm:top-[calc(100%+8px)] sm:right-0 sm:w-[372px] sm:max-w-[calc(100vw-2rem)]"
          data-lwili-notifications-panel="true"
          role="dialog"
        >
          {/* En-tête sobre */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#181513]">
                Notifications
              </p>
              <p className="mt-0.5 text-xs text-[#57534e]">
                Événements récents en temps réel
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <button
                className="min-h-[36px] cursor-pointer font-medium text-[#57534e] underline decoration-stone-300 underline-offset-4 transition-colors hover:text-[#181513] hover:decoration-[#181513]"
                onClick={onToggleSound}
                type="button"
              >
                {soundMuted ? 'Son coupé' : 'Son actif'}
              </button>
              <button
                className="min-h-[36px] cursor-pointer font-medium text-[#57534e] underline decoration-stone-300 underline-offset-4 transition-colors hover:text-[#181513] hover:decoration-[#181513]"
                onClick={onTestNotification}
                type="button"
              >
                Tester
              </button>
            </div>
          </div>

          {/* Liste chronologique épurée */}
          <div className="max-h-[min(65vh,380px)] divide-y divide-stone-100 overflow-y-auto">
            {events.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#57534e]">
                Aucun événement enregistré pour le moment.
              </div>
            ) : (
              events.slice(0, 20).map((evt) => {
                const isNew = evt.createdAt > lastReadAt
                return (
                  <button
                    className={cn(
                      'block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-[#faf8f5] focus-visible:bg-[#faf8f5] focus-visible:outline-none',
                      isNew ? 'bg-[#faf8f5]/70' : 'bg-white',
                    )}
                    key={evt.id}
                    onClick={() => {
                      onMarkAllRead()
                      setOpen(false)
                      onSelectEvent(evt.routeKey)
                    }}
                    type="button"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-sm font-medium leading-snug text-[#181513]">
                        {isNew && (
                          <span
                            aria-hidden="true"
                            className="inline-block h-1.5 w-1.5 shrink-0 bg-[#181513]"
                          />
                        )}
                        <span className="truncate">{evt.title}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-[#57534e]">
                        {formatEventTime(evt.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#57534e]">
                      {evt.description}
                    </p>
                  </button>
                )
              })
            )}
          </div>

          {/* Pied discret */}
          {events.length > 0 && unseenCount > 0 && (
            <div className="flex justify-end border-t border-stone-200 bg-[#faf8f5] px-4 py-2.5">
              <button
                className="min-h-[36px] cursor-pointer text-xs font-medium text-[#181513] underline decoration-stone-300 underline-offset-4 transition-colors hover:decoration-[#181513]"
                onClick={onMarkAllRead}
                type="button"
              >
                Tout marquer comme lu
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
