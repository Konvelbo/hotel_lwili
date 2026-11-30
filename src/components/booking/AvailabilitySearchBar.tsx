import { useState } from 'react'
import { CalendarDays, Search, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  addDaysIso,
  countNights,
  getTodayInOuagadougou,
} from '@/lib/booking/dates'
import { cn } from '@/lib/utils'

export interface AvailabilitySearchValues {
  checkIn: string
  checkOut: string
  adults: number
  children: number
}

interface AvailabilitySearchBarProps {
  initialValues?: Partial<AvailabilitySearchValues>
  onSearch: (values: AvailabilitySearchValues) => void
  onReset?: () => void
  hasActiveSearch?: boolean
  submitLabel?: string
  variant?: 'light' | 'dark'
  className?: string
}

/**
 * Barre de recherche de disponibilité réelle (dates d'arrivée/départ, adultes, enfants).
 * Strict 0px border-radius (`rounded-none`), pensée mobile d'abord.
 */
export function AvailabilitySearchBar({
  initialValues,
  onSearch,
  onReset,
  hasActiveSearch = false,
  submitLabel = 'Vérifier les disponibilités',
  variant = 'light',
  className,
}: AvailabilitySearchBarProps) {
  const today = getTodayInOuagadougou()
  const [checkIn, setCheckIn] = useState(
    initialValues?.checkIn || addDaysIso(today, 1),
  )
  const [checkOut, setCheckOut] = useState(
    initialValues?.checkOut || addDaysIso(today, 3),
  )
  const [adults, setAdults] = useState(initialValues?.adults ?? 2)
  const [children, setChildren] = useState(initialValues?.children ?? 0)
  const [error, setError] = useState<string | null>(null)

  const handleCheckInChange = (nextCheckIn: string) => {
    setCheckIn(nextCheckIn)
    setError(null)
    if (nextCheckIn && checkOut <= nextCheckIn) {
      setCheckOut(addDaysIso(nextCheckIn, 1))
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    try {
      if (checkIn < today) {
        setError("La date d'arrivée ne peut pas être dans le passé.")
        return
      }
      countNights(checkIn, checkOut)
      setError(null)
      onSearch({ checkIn, checkOut, adults, children })
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Plage de dates invalide.',
      )
    }
  }

  const isDark = variant === 'dark'
  const inputClass = isDark
    ? 'h-11 w-full rounded-none border border-white/15 bg-stone-950 px-3 text-sm text-white tabular-nums [color-scheme:dark] focus:border-amber-400 focus:outline-none'
    : 'h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] tabular-nums [color-scheme:light] focus:border-[#b45309] focus:outline-none'
  const labelClass = isDark
    ? 'mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-300'
    : 'mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600'

  return (
    <form
      className={cn(
        'rounded-none border p-4 sm:p-5 font-sans',
        isDark
          ? 'border-white/15 bg-[#1a1715]/95 text-white'
          : 'border-stone-200 bg-white text-[#181513] shadow-sm',
        className,
      )}
      onSubmit={handleSubmit}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-3">
          <label className={labelClass} htmlFor="avail-checkin">
            <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Arrivée</span>
          </label>
          <input
            className={inputClass}
            id="avail-checkin"
            min={today}
            onChange={(e) => handleCheckInChange(e.target.value)}
            required
            type="date"
            value={checkIn}
          />
        </div>

        <div className="lg:col-span-3">
          <label className={labelClass} htmlFor="avail-checkout">
            <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Départ</span>
          </label>
          <input
            className={inputClass}
            id="avail-checkout"
            min={addDaysIso(checkIn || today, 1)}
            onChange={(e) => {
              setCheckOut(e.target.value)
              setError(null)
            }}
            required
            type="date"
            value={checkOut}
          />
        </div>

        <div className="lg:col-span-2">
          <label className={labelClass} htmlFor="avail-adults">
            <Users className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Adultes</span>
          </label>
          <select
            className={inputClass}
            id="avail-adults"
            onChange={(e) => setAdults(Number(e.target.value))}
            value={adults}
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n} adulte{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-1">
          <label className={labelClass} htmlFor="avail-children">
            <span>Enfants</span>
          </label>
          <select
            className={inputClass}
            id="avail-children"
            onChange={(e) => setChildren(Number(e.target.value))}
            value={children}
          >
            {[0, 1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 lg:col-span-3">
          <Button
            className="h-11 flex-1 rounded-none px-4"
            type="submit"
            variant="terracotta"
          >
            <Search className="mr-2 h-4 w-4 shrink-0" />
            <span className="truncate">{submitLabel}</span>
          </Button>
          {hasActiveSearch && onReset && (
            <Button
              className="h-11 rounded-none px-3"
              onClick={onReset}
              type="button"
              variant="outline"
            >
              Effacer
            </Button>
          )}
        </div>
      </div>

      {error && (
        <p className="mt-3 border-l-2 border-rose-600 bg-rose-50 px-3 py-1.5 text-xs text-rose-800">
          {error}
        </p>
      )}
    </form>
  )
}
