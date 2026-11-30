import { useState } from 'react'
import { fr } from 'date-fns/locale'
import { ArrowRight, CalendarDays, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  addDaysIso,
  countNights,
  formatIsoDateUtc,
  getTodayInOuagadougou,
  parseIsoDateUtc,
} from '@/lib/booking/dates'
import type { BookingFunnelState } from './types'

interface Step1DatesGuestsProps {
  state: BookingFunnelState
  onUpdate: (patch: Partial<BookingFunnelState>) => void
  onNext: () => void
}

export function Step1DatesGuests({
  state,
  onUpdate,
  onNext,
}: Step1DatesGuestsProps) {
  const todayIso = getTodayInOuagadougou()
  const [error, setError] = useState<string | null>(null)

  const selectedRange = {
    from: state.checkIn ? parseIsoDateUtc(state.checkIn) : undefined,
    to: state.checkOut ? parseIsoDateUtc(state.checkOut) : undefined,
  }

  let nightsCount = 0
  try {
    nightsCount = countNights(state.checkIn, state.checkOut)
  } catch {
    nightsCount = 0
  }

  const handleContinue = () => {
    try {
      if (state.checkIn < todayIso) {
        setError("La date d'arrivée ne peut pas être antérieure à aujourd'hui.")
        return
      }
      countNights(state.checkIn, state.checkOut)
      setError(null)
      onNext()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Veuillez choisir des dates valides.',
      )
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
          Choisissez vos dates et le nombre de voyageurs
        </h2>
        <p className="mt-1.5 text-xs text-stone-600">
          Les dates antérieures sont indisponibles. Arrivée dès 14h00, départ
          jusqu’à 12h00 (heure de Ouagadougou).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="funnel-checkin"
          >
            <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Date d'arrivée</span>
          </label>
          <input
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="funnel-checkin"
            min={todayIso}
            onChange={(e) => {
              const nextIn = e.target.value
              const patch: Partial<BookingFunnelState> = { checkIn: nextIn }
              if (nextIn && state.checkOut <= nextIn) {
                patch.checkOut = addDaysIso(nextIn, 1)
              }
              onUpdate(patch)
              setError(null)
            }}
            type="date"
            value={state.checkIn}
          />
        </div>

        <div>
          <label
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="funnel-checkout"
          >
            <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Date de départ</span>
          </label>
          <input
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="funnel-checkout"
            min={addDaysIso(state.checkIn || todayIso, 1)}
            onChange={(e) => {
              onUpdate({ checkOut: e.target.value })
              setError(null)
            }}
            type="date"
            value={state.checkOut}
          />
        </div>
      </div>

      {/* Calendrier interactif grisant les dates passées */}
      <div className="overflow-x-auto border border-stone-200 bg-[#faf8f5] p-4">
        <Calendar
          disabled={{ before: parseIsoDateUtc(todayIso) }}
          locale={fr}
          mode="range"
          numberOfMonths={1}
          onSelect={(range) => {
            if (!range?.from) return
            const fromIso = formatIsoDateUtc(range.from)
            const toIso = range.to
              ? formatIsoDateUtc(range.to)
              : addDaysIso(fromIso, 1)
            onUpdate({
              checkIn: fromIso,
              checkOut: toIso > fromIso ? toIso : addDaysIso(fromIso, 1),
            })
            setError(null)
          }}
          selected={selectedRange}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="funnel-adults"
          >
            <Users className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Adultes</span>
          </label>
          <select
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="funnel-adults"
            onChange={(e) => onUpdate({ adults: Number(e.target.value) })}
            value={state.adults}
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n} adulte{n > 1 ? 's' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="funnel-children"
          >
            Enfants
          </label>
          <select
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="funnel-children"
            onChange={(e) => onUpdate({ children: Number(e.target.value) })}
            value={state.children}
          >
            {[0, 1, 2].map((n) => (
              <option key={n} value={n}>
                {n === 0 ? 'Aucun enfant' : `${n} enfant${n > 1 ? 's' : ''}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p className="border-l-2 border-rose-600 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between border-t border-stone-200 pt-5">
        <span className="text-xs text-stone-500 tabular-nums">
          {nightsCount > 0
            ? `Durée sélectionnée : ${nightsCount} nuit${nightsCount > 1 ? 's' : ''}`
            : 'Choisissez au moins 1 nuit'}
        </span>
        <Button onClick={handleContinue} type="button" variant="terracotta">
          <span>Choisir la chambre</span>
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
