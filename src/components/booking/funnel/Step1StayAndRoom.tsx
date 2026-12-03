import { useEffect, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { fr } from 'date-fns/locale'
import {
  AlertCircle,
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react'
import { api } from '../../../../convex/_generated/api'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { cn } from '@/lib/utils'
import { filterAvailableRooms } from '@/lib/booking/availability'
import {
  addDaysIso,
  countNights,
  formatIsoDateUtc,
  getTodayInOuagadougou,
  parseIsoDateUtc,
} from '@/lib/booking/dates'
import {
  LWILI_EXTRAS,
  LWILI_HOTEL_CONFIG,
  LWILI_PHYSICAL_ROOMS,
  type LwiliRoomTypeDef,
} from '@/lib/booking/lwili-catalog'
import { getAllEffectiveDemoLocks } from '@/lib/booking/local-demo-store'
import { formatXof, type PricingQuote } from '@/lib/booking/pricing'
import type { BookingFunnelState } from './types'

interface Step1StayAndRoomProps {
  state: BookingFunnelState
  roomType: LwiliRoomTypeDef
  quote: PricingQuote | null
  hasSelectedRoom: boolean
  onUpdate: (patch: Partial<BookingFunnelState>) => void
  onNext: () => void
}

function formatShortFrenchDate(iso: string): string {
  try {
    const d = parseIsoDateUtc(iso)
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'UTC',
      day: '2-digit',
      month: 'short',
    }).format(d)
  } catch {
    return iso
  }
}

export function Step1StayAndRoom({
  state,
  roomType,
  quote,
  hasSelectedRoom,
  onUpdate,
  onNext,
}: Step1StayAndRoomProps) {
  const todayIso = getTodayInOuagadougou()
  const [dateError, setDateError] = useState<string | null>(null)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [pendingRangeFrom, setPendingRangeFrom] = useState<string | null>(null)
  const [optionsOpen, setOptionsOpen] = useState(() => {
    const hasExtras = Object.values(state.selectedExtras).some((q) => q > 0)
    return hasExtras || state.promoCode.trim().length > 0
  })

  const closeCalendar = () => {
    setCalendarOpen(false)
    setPendingRangeFrom(null)
  }

  const calendarPopoverRef = useRef<HTMLDivElement>(null)
  const totalGuests = state.adults + state.children

  let nightsCount = 0
  try {
    nightsCount = countNights(state.checkIn, state.checkOut)
  } catch {
    nightsCount = 0
  }

  const datesAreValid =
    Boolean(state.checkIn) &&
    Boolean(state.checkOut) &&
    state.checkIn >= todayIso &&
    nightsCount > 0

  useEffect(() => {
    if (!calendarOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (
        calendarPopoverRef.current &&
        !calendarPopoverRef.current.contains(e.target as Node)
      ) {
        setCalendarOpen(false)
        setPendingRangeFrom(null)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCalendarOpen(false)
        setPendingRangeFrom(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [calendarOpen])

  const convexUrl = import.meta.env.VITE_CONVEX_URL || ''
  const hasLiveConvex =
    convexUrl.startsWith('https://') &&
    !convexUrl.includes('placeholder') &&
    !convexUrl.includes('lwili.convex.cloud')

  const convexAvailability = useQuery(
    api.publicCatalog.searchAvailability,
    hasLiveConvex && hasSelectedRoom && datesAreValid
      ? {
          hotelSlug: LWILI_HOTEL_CONFIG.slug,
          checkIn: state.checkIn,
          checkOut: state.checkOut,
          adults: state.adults,
          children: state.children,
        }
      : 'skip',
  )

  const isCheckingConvex =
    hasLiveConvex &&
    hasSelectedRoom &&
    datesAreValid &&
    convexAvailability === undefined

  const capacityExceeded =
    state.adults > roomType.maxAdults ||
    state.children > roomType.maxChildren ||
    totalGuests > roomType.maxOccupancy

  const availabilityInfo = (() => {
    if (!hasSelectedRoom || !datesAreValid) {
      return { isAvailable: false, freeCount: 0 }
    }
    if (isCheckingConvex) {
      return { isAvailable: !capacityExceeded, freeCount: 0 }
    }
    if (convexAvailability) {
      const match = convexAvailability.find(
        (entry) => entry.roomType.slug === roomType.slug,
      )
      return {
        isAvailable: Boolean(match && match.availableCount > 0),
        freeCount: match?.availableCount ?? 0,
      }
    }
    const activeLocks = getAllEffectiveDemoLocks()
    const freePhysicalRooms = filterAvailableRooms(
      LWILI_PHYSICAL_ROOMS,
      activeLocks,
      state.checkIn,
      state.checkOut,
      roomType.slug,
    )
    return {
      isAvailable: !capacityExceeded && freePhysicalRooms.length > 0,
      freeCount: freePhysicalRooms.length,
    }
  })()

  const selectedExtrasCount = Object.values(state.selectedExtras).reduce(
    (sum, qty) => sum + (qty > 0 ? 1 : 0),
    0,
  )
  const hasPromo = state.promoCode.trim().length > 0

  const setExtraQuantity = (code: string, qty: number, maxQty = 4) => {
    const next = {
      ...state.selectedExtras,
      [code]: Math.max(0, Math.min(maxQty, qty)),
    }
    onUpdate({ selectedExtras: next })
  }

  const selectedRange = pendingRangeFrom
    ? {
        from: parseIsoDateUtc(pendingRangeFrom),
        to: undefined,
      }
    : {
        from: state.checkIn ? parseIsoDateUtc(state.checkIn) : undefined,
        to: state.checkOut ? parseIsoDateUtc(state.checkOut) : undefined,
      }

  const handleCalendarDayClick = (day: Date) => {
    const clickedIso = formatIsoDateUtc(day)
    if (clickedIso < todayIso) return

    if (!pendingRangeFrom) {
      // Premier clic : fixe la nouvelle date d'arrivée sans fermer le calendrier
      setPendingRangeFrom(clickedIso)
      onUpdate({
        checkIn: clickedIso,
        checkOut: addDaysIso(clickedIso, 1),
      })
      setDateError(null)
      return
    }

    if (clickedIso > pendingRangeFrom) {
      // Second clic après l'arrivée : complète la plage et garde le calendrier ouvert
      onUpdate({
        checkIn: pendingRangeFrom,
        checkOut: clickedIso,
      })
      setPendingRangeFrom(null)
      setDateError(null)
    } else {
      // Second clic antérieur ou identique : redémarre la sélection sur ce jour
      setPendingRangeFrom(clickedIso)
      onUpdate({
        checkIn: clickedIso,
        checkOut: addDaysIso(clickedIso, 1),
      })
      setDateError(null)
    }
  }

  const handleContinue = () => {
    try {
      if (!hasSelectedRoom) {
        setDateError('Veuillez d’abord sélectionner une chambre.')
        return
      }
      if (state.checkIn < todayIso) {
        setDateError(
          "La date d'arrivée ne peut pas être antérieure à aujourd'hui.",
        )
        return
      }
      countNights(state.checkIn, state.checkOut)
      if (!availabilityInfo.isAvailable) {
        setDateError(
          'Cette chambre n’est pas disponible pour ces dates ou ce nombre de voyageurs.',
        )
        return
      }
      setDateError(null)
      onNext()
    } catch (err) {
      setDateError(
        err instanceof Error
          ? err.message
          : 'Veuillez choisir des dates valides.',
      )
    }
  }

  const chambresSearch = {
    ...(datesAreValid
      ? {
          checkIn: state.checkIn,
          checkOut: state.checkOut,
          adults: state.adults,
          children: state.children,
        }
      : {}),
  }

  return (
    <div className="space-y-8">
      {/* En-tête éditorial sobre */}
      <div className="border-b border-stone-200 pb-6">
        <h2 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] text-balance sm:text-3xl">
          Votre séjour &amp; hébergement
        </h2>
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[#57534e]">
          Arrivée dès 14h00, départ jusqu’à 12h00 (heure de Ouagadougou).
          Disponibilité et tarifs vérifiés en temps réel.
        </p>
      </div>

      {/* 1. HÉBERGEMENT SÉLECTIONNÉ (surface sable épurée, sans double cadre noir) */}
      {!hasSelectedRoom ? (
        <div className="border border-stone-200 bg-[#faf8f5] px-4 py-8 text-center sm:px-6 sm:py-10">
          <BedDouble className="mx-auto h-7 w-7 text-[#b45309]" />
          <h3 className="mt-4 font-serif text-2xl font-normal text-[#181513]">
            Choisissez d’abord votre chambre
          </h3>
          <p className="mx-auto mt-2 max-w-[54ch] text-sm leading-relaxed text-[#57534e]">
            Parcourez nos bungalows en terre cuite, suites et chambres de charme
            puis sélectionnez l’hébergement souhaité pour finaliser votre séjour.
          </p>
          <div className="mt-6 flex justify-center">
            <Button
              asChild
              className="h-auto min-h-11 w-full max-w-full whitespace-normal px-4 py-3 text-center leading-snug sm:w-auto sm:whitespace-nowrap sm:px-6"
              variant="terracotta"
            >
              <Link search={chambresSearch} to="/chambres">
                <span>Explorer nos chambres &amp; suites</span>
                <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-normal text-[#181513]">
                Hébergement retenu
              </h3>
              <p className="mt-0.5 text-xs text-[#57534e]">
                Vérifié en direct selon vos dates et votre nombre de voyageurs.
              </p>
            </div>

            <Link
              className="inline-flex h-10 cursor-pointer items-center gap-2 border border-stone-300 bg-[#faf8f5] px-3.5 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:border-[#181513] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]"
              search={chambresSearch}
              to="/chambres"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#b45309]" />
              <span>Changer de chambre</span>
            </Link>
          </div>

          <div
            className={cn(
              'flex flex-col gap-5 border p-4 transition-colors sm:flex-row sm:items-center sm:p-5',
              !isCheckingConvex && !availabilityInfo.isAvailable && datesAreValid
                ? 'border-amber-500/70 bg-amber-50/50'
                : 'border-stone-200 bg-[#faf8f5]',
            )}
          >
            <div className="h-40 w-full shrink-0 overflow-hidden bg-stone-200 sm:h-28 sm:w-44">
              <img
                alt={roomType.nameFr}
                className="h-full w-full object-cover"
                src={roomType.image}
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h4
                  className="font-serif text-xl font-normal leading-snug text-[#181513]"
                  data-testid="selected-room-title"
                >
                  {roomType.nameFr}
                </h4>
                {isCheckingConvex ? (
                  <span className="inline-flex items-center gap-1.5 border border-stone-300 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#57534e]">
                    <Loader2 className="h-3 w-3 animate-spin text-[#b45309]" />
                    <span>Vérification</span>
                  </span>
                ) : availabilityInfo.isAvailable ? (
                  <span className="inline-flex items-center gap-1.5 border border-[#047857]/30 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#047857] tabular-nums">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>
                      {availabilityInfo.freeCount} disponible
                      {availabilityInfo.freeCount > 1 ? 's' : ''}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#9f1239]">
                    <AlertCircle className="h-3 w-3" />
                    <span>Indisponible</span>
                  </span>
                )}
              </div>

              <p className="text-xs leading-relaxed text-[#57534e]">
                {roomType.bedConfig} · {roomType.areaSqm} m² · Jusqu’à{' '}
                {roomType.maxOccupancy} voyageurs
              </p>
            </div>

            {quote && (
              <div className="border-t border-stone-200 pt-3 text-left sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5 sm:text-right">
                <span className="block text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534e] tabular-nums">
                  {quote.nights} nuit{quote.nights > 1 ? 's' : ''}
                </span>
                <span className="mt-0.5 block text-lg font-semibold tabular-nums text-[#181513]">
                  {formatXof(quote.roomsSubtotalXof)}
                </span>
              </div>
            )}
          </div>

          {!isCheckingConvex && !availabilityInfo.isAvailable && datesAreValid && (
            <div className="flex flex-col gap-4 border border-amber-500/50 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
                <span>
                  {capacityExceeded ? (
                    <>
                      <strong>{roomType.nameFr}</strong> accueille au maximum{' '}
                      {roomType.maxOccupancy} personne
                      {roomType.maxOccupancy > 1 ? 's' : ''} (
                      {roomType.maxAdults} adulte
                      {roomType.maxAdults > 1 ? 's' : ''}
                      {roomType.maxChildren > 0
                        ? `, ${roomType.maxChildren} enfant${roomType.maxChildren > 1 ? 's' : ''}`
                        : ''}
                      ). Ajustez le nombre de voyageurs ou sélectionnez un autre
                      hébergement.
                    </>
                  ) : (
                    <>
                      <strong>{roomType.nameFr}</strong> n’est plus libre du{' '}
                      <strong>{formatShortFrenchDate(state.checkIn)}</strong> au{' '}
                      <strong>{formatShortFrenchDate(state.checkOut)}</strong>.
                      Modifiez vos dates ou choisissez une autre chambre
                      disponible.
                    </>
                  )}
                </span>
              </div>
              <Button
                asChild
                className="h-auto min-h-9 w-full max-w-full whitespace-normal px-4 py-2 text-center leading-snug sm:w-auto sm:shrink-0 sm:whitespace-nowrap"
                size="sm"
                variant="terracotta"
              >
                <Link search={chambresSearch} to="/chambres">
                  <span>Voir d’autres chambres</span>
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5 shrink-0" />
                </Link>
              </Button>
            </div>
          )}
        </section>
      )}

      {/* 2. DATES & VOYAGEURS (barre architecturale unifiée 44px) */}
      {hasSelectedRoom && (
        <section
          className="space-y-4 border-t border-stone-200 pt-7"
          ref={calendarPopoverRef}
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h3 className="font-serif text-xl font-normal text-[#181513]">
              Dates &amp; voyageurs
            </h3>
            {nightsCount > 0 ? (
              <div
                aria-live="polite"
                className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-none border border-[#141210] bg-[#141210] px-4 py-2 text-xs text-white tabular-nums sm:text-sm"
                data-funnel-stay-summary="true"
              >
                <CalendarDays
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-[#fcd34d]"
                />
                <span className="font-medium text-white">
                  {formatShortFrenchDate(state.checkIn)} –{' '}
                  {formatShortFrenchDate(state.checkOut)}
                </span>
                <span aria-hidden="true" className="text-stone-500">
                  ·
                </span>
                <span className="font-semibold text-[#fcd34d]">
                  {nightsCount} nuit{nightsCount > 1 ? 's' : ''}
                </span>
                <span aria-hidden="true" className="text-stone-500">
                  ·
                </span>
                <span className="font-medium text-stone-100">
                  {totalGuests} voyageur{totalGuests > 1 ? 's' : ''}
                </span>
              </div>
            ) : (
              <div
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-none border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-[#9f1239]"
                data-funnel-stay-summary="true"
              >
                <AlertCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                <span>Sélectionnez au moins 1 nuit</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <label
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                htmlFor="funnel-checkin"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
                <span>Arrivée</span>
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
                id="funnel-checkin"
                min={todayIso}
                onChange={(e) => {
                  const nextIn = e.target.value
                  const patch: Partial<BookingFunnelState> = { checkIn: nextIn }
                  if (nextIn && state.checkOut <= nextIn) {
                    patch.checkOut = addDaysIso(nextIn, 1)
                  }
                  onUpdate(patch)
                  setPendingRangeFrom(null)
                  setDateError(null)
                }}
                type="date"
                value={state.checkIn}
              />
            </div>

            <div>
              <label
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                htmlFor="funnel-checkout"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
                <span>Départ</span>
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
                id="funnel-checkout"
                min={addDaysIso(state.checkIn || todayIso, 1)}
                onChange={(e) => {
                  onUpdate({ checkOut: e.target.value })
                  setPendingRangeFrom(null)
                  setDateError(null)
                }}
                type="date"
                value={state.checkOut}
              />
            </div>

            <div>
              <label
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                htmlFor="funnel-adults"
              >
                <Users className="h-3.5 w-3.5 text-[#b45309]" />
                <span>Adultes</span>
              </label>
              <select
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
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
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                htmlFor="funnel-children"
              >
                Enfants
              </label>
              <select
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
                id="funnel-children"
                onChange={(e) => onUpdate({ children: Number(e.target.value) })}
                value={state.children}
              >
                {[0, 1, 2].map((n) => (
                  <option key={n} value={n}>
                    {n === 0
                      ? 'Aucun enfant'
                      : `${n} enfant${n > 1 ? 's' : ''}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="relative">
            <button
              aria-expanded={calendarOpen}
              className={cn(
                'inline-flex h-10 cursor-pointer items-center gap-2 border px-3.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]',
                calendarOpen
                  ? 'border-[#181513] bg-white text-[#181513]'
                  : 'border-stone-200 bg-[#faf8f5] text-[#181513] hover:border-[#181513] hover:bg-white',
              )}
              data-funnel-calendar-toggle="true"
              onClick={() => {
                if (calendarOpen) {
                  closeCalendar()
                } else {
                  setPendingRangeFrom(null)
                  setCalendarOpen(true)
                }
              }}
              type="button"
            >
              <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
              <span>
                {calendarOpen
                  ? 'Masquer le calendrier visuel'
                  : 'Choisir sur le calendrier'}
              </span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 text-[#57534e] transition-transform duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]',
                  calendarOpen && 'rotate-180',
                )}
              />
            </button>

            {/* Dropdown calendrier animé en douceur (ouverture & fermeture fluides, jamais auto-fermé au clic d'un jour) */}
            <div
              aria-hidden={!calendarOpen}
              className={cn(
                'grid transition-[grid-template-rows,opacity,visibility] duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)]',
                calendarOpen
                  ? 'visible grid-rows-[1fr] opacity-100'
                  : 'invisible pointer-events-none grid-rows-[0fr] opacity-0',
              )}
              data-funnel-calendar-dropdown="true"
              data-open={calendarOpen ? 'true' : 'false'}
            >
              <div className="overflow-hidden">
                <div
                  className={cn(
                    'relative z-20 mt-3 border border-stone-300 bg-[#faf8f5] p-4 shadow-[0_20px_25px_-5px_rgba(0,0,0,0.12)] transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform',
                    calendarOpen
                      ? 'translate-y-0 scale-100 opacity-100'
                      : '-translate-y-2.5 scale-[0.985] opacity-0',
                  )}
                >
                  <div className="mb-3 flex items-center justify-between gap-3 border-b border-stone-200 pb-2.5">
                    <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]">
                      {pendingRangeFrom
                        ? `Arrivée le ${formatShortFrenchDate(pendingRangeFrom)} · sélectionnez votre date de départ`
                        : 'Cliquez sur votre arrivée puis votre départ'}
                    </span>
                    <button
                      aria-label="Fermer le calendrier"
                      className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-stone-300 bg-white text-[#181513] transition-colors hover:border-[#181513]"
                      onClick={closeCalendar}
                      tabIndex={calendarOpen ? 0 : -1}
                      type="button"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <Calendar
                      defaultMonth={
                        state.checkIn ? parseIsoDateUtc(state.checkIn) : undefined
                      }
                      disabled={{ before: parseIsoDateUtc(todayIso) }}
                      locale={fr}
                      mode="range"
                      numberOfMonths={1}
                      onDayClick={handleCalendarDayClick}
                      onSelect={() => {}}
                      selected={selectedRange}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-3">
                    <span className="text-xs font-medium tabular-nums text-[#57534e]">
                      {pendingRangeFrom ? (
                        <>
                          Arrivée :{' '}
                          <strong className="text-[#181513]">
                            {formatShortFrenchDate(pendingRangeFrom)}
                          </strong>{' '}
                          (en attente du départ)
                        </>
                      ) : nightsCount > 0 ? (
                        <>
                          Séjour :{' '}
                          <strong className="text-[#181513]">
                            {formatShortFrenchDate(state.checkIn)} –{' '}
                            {formatShortFrenchDate(state.checkOut)}
                          </strong>{' '}
                          · {nightsCount} nuit{nightsCount > 1 ? 's' : ''}
                        </>
                      ) : (
                        'Sélectionnez vos dates'
                      )}
                    </span>
                    <button
                      className="inline-flex h-9 cursor-pointer items-center border border-[#141210] bg-[#141210] px-4 text-xs font-medium uppercase tracking-[0.08em] text-white transition-colors hover:border-[#b45309] hover:bg-[#b45309]"
                      onClick={closeCalendar}
                      tabIndex={calendarOpen ? 0 : -1}
                      type="button"
                    >
                      Valider ces dates
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. OPTIONS COMPLÉMENTAIRES & CODE PROMO (filet horizontal, cibles 44px) */}
      {hasSelectedRoom && (
        <section className="border-y border-stone-200">
          <button
            aria-expanded={optionsOpen}
            className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 py-4 text-left transition-colors hover:text-[#b45309] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]"
            onClick={() => setOptionsOpen((prev) => !prev)}
            type="button"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-stone-200 bg-[#faf8f5] text-[#b45309]">
                <SlidersHorizontal className="h-4 w-4" />
              </div>
              <div>
                <span className="block text-sm font-medium text-[#181513]">
                  Options de confort &amp; code promotionnel
                </span>
                <span className="block text-xs text-[#57534e]">
                  Navette aéroport, petit-déjeuner sahélien, lit bébé (facultatif)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {(selectedExtrasCount > 0 || hasPromo) && (
                <span className="border border-[#b45309]/40 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-[#92400e] tabular-nums">
                  {selectedExtrasCount > 0
                    ? `${selectedExtrasCount} option${selectedExtrasCount > 1 ? 's' : ''}`
                    : ''}
                  {selectedExtrasCount > 0 && hasPromo ? ' · ' : ''}
                  {hasPromo ? state.promoCode : ''}
                </span>
              )}
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-[#57534e] transition-transform duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]',
                  optionsOpen && 'rotate-180',
                )}
              />
            </div>
          </button>

          <div
            aria-hidden={!optionsOpen}
            className={cn(
              'grid transition-[grid-template-rows,opacity,visibility] duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)]',
              optionsOpen
                ? 'visible grid-rows-[1fr] opacity-100'
                : 'invisible pointer-events-none grid-rows-[0fr] opacity-0',
            )}
          >
            <div className="overflow-hidden">
              <div
                className={cn(
                  'space-y-4 border-t border-stone-200 pb-6 pt-5 transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)]',
                  optionsOpen
                    ? 'translate-y-0 opacity-100'
                    : '-translate-y-2 opacity-0',
                )}
              >
              <div className="divide-y divide-stone-200 border border-stone-200 bg-[#faf8f5]">
                {LWILI_EXTRAS.map((extra) => {
                  const qty = state.selectedExtras[extra.code] ?? 0
                  const isToggle = extra.selectionMode === 'toggle'
                  const isIncluded = qty > 0
                  return (
                    <div
                      className={cn(
                        'flex flex-col justify-between gap-3 p-4 transition-colors sm:flex-row sm:items-center',
                        isIncluded ? 'bg-white' : 'bg-[#faf8f5]',
                      )}
                      key={extra.code}
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-[#181513]">
                          {extra.labelFr}
                        </p>
                        <p className="text-xs text-[#57534e]">
                          {extra.descriptionFr}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <span className="text-xs font-semibold tabular-nums text-[#181513]">
                          {extra.priceXof === 0
                            ? 'Offert'
                            : formatXof(extra.priceXof)}
                        </span>

                        {isToggle ? (
                          <button
                            aria-label={
                              isIncluded
                                ? `Retirer ${extra.labelFr}`
                                : `Ajouter ${extra.labelFr}`
                            }
                            aria-pressed={isIncluded}
                            className={cn(
                              'inline-flex h-11 min-w-[108px] cursor-pointer items-center justify-center gap-1.5 rounded-none border px-3 text-xs font-medium uppercase tracking-[0.08em] transition-colors',
                              isIncluded
                                ? 'border-[#b45309] bg-[#b45309] text-white hover:bg-[#92400e]'
                                : 'border-stone-300 bg-white text-[#181513] hover:border-[#181513]',
                            )}
                            onClick={() =>
                              setExtraQuantity(
                                extra.code,
                                isIncluded ? 0 : 1,
                                1,
                              )
                            }
                            type="button"
                          >
                            {isIncluded ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Inclus</span>
                              </>
                            ) : (
                              <span>Ajouter</span>
                            )}
                          </button>
                        ) : (
                          <div className="flex items-center border border-stone-300 bg-white">
                            <button
                              aria-label={`Retirer ${extra.labelFr}`}
                              className="flex h-11 w-11 cursor-pointer items-center justify-center text-[#181513] transition-colors hover:bg-[#faf8f5]"
                              onClick={() =>
                                setExtraQuantity(extra.code, qty - 1)
                              }
                              type="button"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-9 text-center text-xs font-semibold tabular-nums text-[#181513]">
                              {qty}
                            </span>
                            <button
                              aria-label={`Ajouter ${extra.labelFr}`}
                              className="flex h-11 w-11 cursor-pointer items-center justify-center text-[#181513] transition-colors hover:bg-[#faf8f5]"
                              onClick={() =>
                                setExtraQuantity(extra.code, qty + 1)
                              }
                              type="button"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="pt-1">
                <label
                  className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                  htmlFor="funnel-promo"
                >
                  Code promotionnel (facultatif)
                </label>
                <input
                  className="h-11 w-full max-w-xs rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs uppercase tracking-[0.12em] text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  id="funnel-promo"
                  onChange={(e) =>
                    onUpdate({ promoCode: e.target.value.toUpperCase() })
                  }
                  placeholder="Ex : SIAO15"
                  type="text"
                  value={state.promoCode}
                />
                {hasPromo && quote && (
                  <div className="mt-2 max-w-md text-xs">
                    {quote.promoApplied ? (
                      <p className="font-medium text-[#047857]">
                        {quote.appliedEventLabel
                          ? `${quote.appliedEventLabel} appliqué`
                          : 'Code promotionnel appliqué'}{' '}
                        — économie de{' '}
                        <span className="tabular-nums">
                          {formatXof(
                            quote.eventDiscountXof + quote.promoDiscountXof,
                          )}
                        </span>
                        .
                      </p>
                    ) : quote.promoReasonRejected ? (
                      <p className="text-[#9f1239]">
                        {quote.promoReasonRejected}
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        </section>
      )}

      {dateError && (
        <div
          className="flex items-start gap-2.5 border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-[#9f1239]"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{dateError}</span>
        </div>
      )}

      {/* Action suivante */}
      {hasSelectedRoom && (
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-medium text-[#57534e] tabular-nums">
            {nightsCount > 0
              ? `${roomType.nameFr} · ${nightsCount} nuit${nightsCount > 1 ? 's' : ''}`
              : 'Ajustez vos dates pour continuer'}
          </span>
          <Button
            className="h-auto min-h-12 w-full max-w-full whitespace-normal px-5 py-3 text-center sm:w-auto sm:whitespace-nowrap sm:px-7"
            disabled={
              !datesAreValid ||
              isCheckingConvex ||
              !availabilityInfo.isAvailable
            }
            onClick={handleContinue}
            type="button"
            variant="terracotta"
          >
            <span>Coordonnées &amp; règlement</span>
            <ArrowRight className="ml-2 h-4 w-4 shrink-0" />
          </Button>
        </div>
      )}
    </div>
  )
}
