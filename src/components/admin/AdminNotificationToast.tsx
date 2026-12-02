import { toast } from 'sonner'

export interface AdminToastOptions {
  title: string
  description?: string
  timestamp?: number
  actionLabel?: string
  onAction?: () => void
  duration?: number
}

function formatToastHour(ts?: number): string {
  const date = new Date(ts ?? Date.now())
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Ouagadougou',
    }).format(date)
  } catch {
    return date.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    })
  }
}

/**
 * Affiche une notification admin simple et sobre en bas à droite :
 * surface blanche 0px, filet neutre 1px, typographie contrastée, sans icône
 * ni couleur vive superflue.
 */
export function showAdminNotificationToast({
  title,
  description,
  timestamp,
  actionLabel,
  onAction,
  duration = 8000,
}: AdminToastOptions): string | number {
  const timeLabel = formatToastHour(timestamp)

  return toast.custom(
    (toastId) => (
      <div
        aria-live="polite"
        className="w-[352px] max-w-[calc(100vw-2rem)] rounded-none border border-stone-200 bg-white px-4 py-3.5 font-sans text-[#181513] shadow-[0_12px_28px_-14px_rgba(20,18,16,0.2)] transition-colors hover:border-stone-300"
        data-lwili-admin-toast="true"
        role="status"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-medium leading-snug text-[#181513]">
            {title}
          </p>
          <div className="mt-0.5 flex shrink-0 items-center gap-2">
            <span className="text-xs leading-none tabular-nums text-[#78716c]">
              {timeLabel}
            </span>
            <button
              aria-label="Fermer la notification"
              className="inline-flex h-5 w-5 items-center justify-center text-sm leading-none text-[#78716c] transition-colors hover:text-[#181513] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#181513]"
              onClick={() => toast.dismiss(toastId)}
              type="button"
            >
              ×
            </button>
          </div>
        </div>

        {description && (
          <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
            {description}
          </p>
        )}

        {actionLabel && onAction && (
          <div className="mt-2.5 flex justify-end">
            <button
              className="text-xs font-medium text-[#181513] underline decoration-stone-300 underline-offset-4 transition-colors hover:decoration-[#181513] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181513]"
              onClick={() => {
                toast.dismiss(toastId)
                onAction()
              }}
              type="button"
            >
              {actionLabel}
            </button>
          </div>
        )}
      </div>
    ),
    {
      position: 'bottom-right',
      duration,
      unstyled: true,
      className: 'bg-transparent! border-0! shadow-none! p-0!',
    },
  )
}
