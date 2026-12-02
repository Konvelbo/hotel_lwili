import { useEffect, useRef, useState } from 'react'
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
          'inline-flex h-9 items-center gap-2 rounded-none border px-3 text-xs font-medium uppercase tracking-[0.1em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fcd34d]',
          open
            ? 'border-white/50 bg-white/10 text-white'
            : 'border-white/20 text-stone-200 hover:border-white/45 hover:text-white',
        )}
        data-lwili-notifications-trigger="true"
        onClick={handleToggleOpen}
        type="button"
      >
        <span>Notifications</span>
        {unseenCount > 0 && (
          <span className="inline-flex min-w-[18px] items-center justify-center bg-white/15 px-1.5 py-0.5 text-xs font-semibold leading-none tabular-nums text-white">
            {unseenCount > 99 ? '99+' : unseenCount}
          </span>
        )}
      </button>

      {open && (
        <div
          aria-label="Journal des notifications"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[372px] max-w-[calc(100vw-2rem)] rounded-none border border-stone-200 bg-white text-[#181513] shadow-[0_18px_40px_-20px_rgba(20,18,16,0.28)]"
          data-lwili-notifications-panel="true"
          role="dialog"
        >
          {/* En-tête sobre */}
          <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#181513]">
                Notifications
              </p>
              <p className="mt-0.5 text-xs text-[#78716c]">
                Événements récents en temps réel
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <button
                className="font-medium text-[#57534e] underline decoration-stone-300 underline-offset-4 transition-colors hover:text-[#181513] hover:decoration-[#181513]"
                onClick={onToggleSound}
                type="button"
              >
                {soundMuted ? 'Son coupé' : 'Son actif'}
              </button>
              <button
                className="font-medium text-[#57534e] underline decoration-stone-300 underline-offset-4 transition-colors hover:text-[#181513] hover:decoration-[#181513]"
                onClick={onTestNotification}
                type="button"
              >
                Tester
              </button>
            </div>
          </div>

          {/* Liste chronologique épurée */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-stone-100">
            {events.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#78716c]">
                Aucun événement enregistré pour le moment.
              </div>
            ) : (
              events.slice(0, 20).map((evt) => {
                const isNew = evt.createdAt > lastReadAt
                return (
                  <button
                    className={cn(
                      'block w-full px-4 py-3 text-left transition-colors hover:bg-[#faf8f5] focus-visible:bg-[#faf8f5] focus-visible:outline-none',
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
                      <span className="flex items-center gap-2 text-sm font-medium leading-snug text-[#181513]">
                        {isNew && (
                          <span
                            aria-hidden="true"
                            className="inline-block h-1.5 w-1.5 shrink-0 bg-[#181513]"
                          />
                        )}
                        <span>{evt.title}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-[#78716c]">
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
                className="text-xs font-medium text-[#181513] underline decoration-stone-300 underline-offset-4 transition-colors hover:decoration-[#181513]"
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
