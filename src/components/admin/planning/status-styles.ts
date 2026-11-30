import type { BookingStatus } from '@/lib/booking/status-machine'

/** Couleurs des barres du Planning CSS Grid selon le statut (section 10). */
export const PLANNING_STATUS_STYLES: Record<
  BookingStatus,
  { barClass: string; badgeClass: string; dotClass: string }
> = {
  pending: {
    barClass: 'bg-amber-200 border-l-4 border-amber-600 text-amber-950 hover:bg-amber-300',
    badgeClass: 'border-amber-400 bg-amber-50 text-amber-900',
    dotClass: 'bg-amber-500',
  },
  confirmed: {
    barClass: 'bg-emerald-200 border-l-4 border-emerald-700 text-emerald-950 hover:bg-emerald-300',
    badgeClass: 'border-emerald-600/30 bg-emerald-50 text-emerald-900',
    dotClass: 'bg-emerald-600',
  },
  checked_in: {
    barClass: 'bg-sky-200 border-l-4 border-sky-700 text-sky-950 hover:bg-sky-300',
    badgeClass: 'border-sky-600/30 bg-sky-50 text-sky-900',
    dotClass: 'bg-sky-600',
  },
  checked_out: {
    barClass: 'bg-stone-200 border-l-4 border-stone-500 text-stone-800 hover:bg-stone-300',
    badgeClass: 'border-stone-300 bg-stone-100 text-stone-700',
    dotClass: 'bg-stone-500',
  },
  cancelled: {
    barClass: 'bg-rose-100 border-l-4 border-rose-500 text-rose-900 line-through opacity-70',
    badgeClass: 'border-rose-300 bg-rose-50 text-rose-800',
    dotClass: 'bg-rose-500',
  },
  expired: {
    barClass: 'bg-stone-100 border-l-4 border-stone-400 text-stone-500 line-through opacity-60',
    badgeClass: 'border-stone-300 bg-stone-50 text-stone-500',
    dotClass: 'bg-stone-400',
  },
  no_show: {
    barClass: 'bg-rose-200 border-l-4 border-rose-700 text-rose-950',
    badgeClass: 'border-rose-400 bg-rose-50 text-rose-900',
    dotClass: 'bg-rose-700',
  },
}

export const PLANNING_BLOCK_BAR_CLASS =
  'bg-violet-200 border-l-4 border-violet-700 text-violet-950 hover:bg-violet-300'
