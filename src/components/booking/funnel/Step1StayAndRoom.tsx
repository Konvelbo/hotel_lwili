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
  const [optionsOpen, setOptionsOpen] = useState(() => {
    const hasExtras = Object.values(state.selectedExtras).some((q) => q > 0)
    return hasExtras || state.promoCode.trim().length > 0
  })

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

  // Fermer le calendrier déroulant sur clic extérieur ou touche Échap
  useEffect(() => {
    if (!calendarOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (
        calendarPopoverRef.current &&
        !calendarPopoverRef.current.contains(e.target as Node)
      ) {
        setCalendarOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCalendarOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [calendarOpen])

  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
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

  // Vérification de disponibilité STRICTEMENT pour la chambre choisie (sans JAMAIS l'écraser par une autre)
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
    // Repli local uniquement si Convex n'est pas connecté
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

  const selectedRange = {
    from: state.checkIn ? parseIsoDateUtc(state.checkIn) : undefined,
    to: state.checkOut ? parseIsoDateUtc(state.checkOut) : undefined,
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
    <div className="space-y-7">
      {/* En-tête d'étape */}
      <div>
        <h2 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
          Votre séjour &amp; hébergement
        </h2>
        <p className="mt-1.5 text-xs text-stone-600">
          Arrivée dès 14h00, départ jusqu’à 12h00 (heure de Ouagadougou).
          Disponibilité vérifiée en temps réel.
        </p>
      </div>

      {/* 1. CHAMBRE CHOISIE (carte unique épurée — zéro liste encombrante sur /reservation) */}
      {!hasSelectedRoom ? (
        <div className="border border-stone-200 bg-[#faf8f5] p-6 text-center">
          <BedDouble className="mx-auto h-7 w-7 text-[#b45309]" />
          <h3 className="mt-3 font-serif text-xl font-normal text-[#181513]">
            Choisissez d’abord votre chambre
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-stone-600">
            Parcourez nos bungalows en terre cuite, suites et chambres de charme
            puis cliquez sur « Réserver cette chambre » pour finaliser votre
            séjour ici.
          </p>
          <div className="mt-5">
            <Button asChild variant="terracotta">
              <Link search={chambresSearch} to="/chambres">
                <span>Voir nos chambres &amp; suites</span>
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-normal text-[#181513]">
                Chambre sélectionnée
              </h3>
              <p className="text-xs text-stone-500">
                Vérifiée en direct sur vos dates et votre nombre de voyageurs.
              </p>
            </div>

            <Link
              className="inline-flex cursor-pointer items-center gap-1.5 border border-stone-300 bg-[#faf8f5] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:border-[#181513] hover:bg-white"
              search={chambresSearch}
              to="/chambres"
            >
              <RefreshCw className="h-3 w-3 text-[#b45309]" />
              <span>Changer de chambre</span>
            </Link>
          </div>

          <div
            className={cn(
              'flex flex-col gap-4 border p-4 sm:flex-row sm:items-center',
              !isCheckingConvex && !availabilityInfo.isAvailable && datesAreValid
                ? 'border-amber-500/60 bg-amber-50/40'
                : 'border-[#181513] bg-[#faf8f5] ring-1 ring-[#181513]',
            )}
          >
            <img
              alt={roomType.nameFr}
              className="h-32 w-full shrink-0 object-cover sm:h-24 sm:w-36"
              src={roomType.image}
            />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4
                  className="font-serif text-lg font-normal text-[#181513]"
                  data-testid="selected-room-title"
                >
                  {roomType.nameFr}
                </h4>
                {isCheckingConvex ? (
                  <span className="inline-flex items-center gap-1 border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-600">
                    <Loader2 className="h-3 w-3 animate-spin text-[#b45309]" />
                    Vérification…
                  </span>
                ) : availabilityInfo.isAvailable ? (
                  <span className="inline-flex items-center gap-1 border border-emerald-700/20 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-emerald-800 tabular-nums">
                    <CheckCircle2 className="h-3 w-3" />
                    {availabilityInfo.freeCount} libre
                    {availabilityInfo.freeCount > 1 ? 's' : ''}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 border border-rose-700/25 bg-rose-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-rose-800">
                    <AlertCircle className="h-3 w-3" />
                    Indisponible
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-stone-600">
                {roomType.bedConfig} · {roomType.areaSqm} m² · Max{' '}
                {roomType.maxOccupancy} pers.
              </p>
            </div>
            {quote && (
              <div className="text-left sm:text-right">
                <span className="block text-[11px] uppercase tracking-[0.1em] text-stone-600 tabular-nums">
                  {quote.nights} nuit{quote.nights > 1 ? 's' : ''}
                </span>
                <span className="text-base font-semibold tabular-nums text-[#181513]">
                  {formatXof(quote.roomsSubtotalXof)}
                </span>
              </div>
            )}
          </div>

          {!isCheckingConvex && !availabilityInfo.isAvailable && datesAreValid && (
            <div className="flex flex-col gap-3 border border-amber-500/40 bg-amber-50 p-4 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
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
                      ). Ajustez le nombre de voyageurs ou choisissez une autre
                      chambre.
                    </>
                  ) : (
                    <>
                      <strong>{roomType.nameFr}</strong> n’est plus libre du{' '}
                      <strong>{state.checkIn}</strong> au{' '}
                      <strong>{state.checkOut}</strong>. Ajustez vos dates ou
                      choisissez une autre chambre disponible.
                    </>
                  )}
                </span>
              </div>
              <Button
                asChild
                className="shrink-0"
                size="sm"
                variant="terracotta"
              >
                <Link search={chambresSearch} to="/chambres">
                  <span>Voir d’autres chambres</span>
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          )}
        </div>
      )}

      {/* 2. DATES & VOYAGEURS (compact + calendrier visuel déroulant au clic) */}
      {hasSelectedRoom && (
        <div
          className="space-y-3 border-t border-stone-200 pt-6"
          ref={calendarPopoverRef}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div>
              <label
                className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
                htmlFor="funnel-checkin"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
                <span>Arrivée</span>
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
                  setDateError(null)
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
                <span>Départ</span>
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="funnel-checkout"
                min={addDaysIso(state.checkIn || todayIso, 1)}
                onChange={(e) => {
                  onUpdate({ checkOut: e.target.value })
                  setDateError(null)
                }}
                type="date"
                value={state.checkOut}
              />
            </div>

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
                    {n === 0
                      ? 'Aucun enfant'
                      : `${n} enfant${n > 1 ? 's' : ''}`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bouton compact d'ouverture du calendrier visuel */}
          <div className="relative">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                aria-expanded={calendarOpen}
                className="inline-flex cursor-pointer items-center gap-2 border border-stone-200 bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-[#181513] hover:text-[#181513]"
                onClick={() => setCalendarOpen((prev) => !prev)}
                type="button"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[#b45309]" />
                <span>
                  {calendarOpen
                    ? 'Masquer le calendrier'
                    : 'Choisir sur le calendrier'}
                </span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 transition-transform duration-200',
                    calendarOpen && 'rotate-180',
                  )}
                />
              </button>

              <span className="text-xs text-stone-500 tabular-nums">
                {nightsCount > 0
                  ? `${nightsCount} nuit${nightsCount > 1 ? 's' : ''} · ${totalGuests} voyageur${totalGuests > 1 ? 's' : ''}`
                  : 'Sélectionnez au moins 1 nuit'}
              </span>
            </div>

            {calendarOpen && (
              <div className="relative z-20 mt-2.5 border border-stone-300 bg-[#faf8f5] p-4 shadow-lg">
                <div className="mb-2 flex items-center justify-between border-b border-stone-200 pb-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600">
                    Sélectionnez votre arrivée puis votre départ
                  </span>
                  <button
                    aria-label="Fermer le calendrier"
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-stone-200 bg-white text-stone-600 hover:border-[#181513] hover:text-[#181513]"
                    onClick={() => setCalendarOpen(false)}
                    type="button"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <Calendar
                    disabled={{ before: parseIsoDateUtc(todayIso) }}
                    locale={fr}
                    mode="range"
                    numberOfMonths={1}
                    onSelect={(range) => {
                      if (!range?.from) return
                      const fromIso = formatIsoDateUtc(range.from)
                      const hasDistinctEnd =
                        Boolean(range.to) &&
                        formatIsoDateUtc(range.to!) > fromIso
                      const toIso = hasDistinctEnd
                        ? formatIsoDateUtc(range.to!)
                        : addDaysIso(fromIso, 1)

                      onUpdate({
                        checkIn: fromIso,
                        checkOut: toIso,
                      })
                      setDateError(null)
                      if (hasDistinctEnd) {
                        setCalendarOpen(false)
                      }
                    }}
                    selected={selectedRange}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. OPTIONS COMPLÉMENTAIRES & CODE PROMO (accordéon replié par défaut) */}
      {hasSelectedRoom && (
        <div className="border border-stone-200 bg-[#faf8f5]">
          <button
            aria-expanded={optionsOpen}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-stone-100/70"
            onClick={() => setOptionsOpen((prev) => !prev)}
            type="button"
          >
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#b45309]" />
              <div>
                <span className="block text-sm font-medium text-[#181513]">
                  Options complémentaires &amp; code promo
                </span>
                <span className="block text-xs text-stone-500">
                  Navette aéroport, petit-déjeuner, lit bébé… (facultatif)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {(selectedExtrasCount > 0 || hasPromo) && (
                <span className="border border-[#b45309]/30 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-[#b45309] tabular-nums">
                  {selectedExtrasCount > 0
                    ? `${selectedExtrasCount} option${selectedExtrasCount > 1 ? 's' : ''}`
                    : ''}
                  {selectedExtrasCount > 0 && hasPromo ? ' · ' : ''}
                  {hasPromo ? state.promoCode : ''}
                </span>
              )}
              <ChevronDown
                className={cn(
                  'h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200',
                  optionsOpen && 'rotate-180',
                )}
              />
            </div>
          </button>

          {optionsOpen && (
            <div className="space-y-4 border-t border-stone-200 bg-white p-4">
              <div className="space-y-2.5">
                {LWILI_EXTRAS.map((extra) => {
                  const qty = state.selectedExtras[extra.code] ?? 0
                  const isToggle = extra.selectionMode === 'toggle'
                  const isIncluded = qty > 0
                  return (
                    <div
                      className={cn(
                        'flex flex-col justify-between gap-3 border p-3.5 transition-colors sm:flex-row sm:items-center',
                        isToggle && isIncluded
                          ? 'border-[#181513] bg-[#faf8f5]'
                          : 'border-stone-200 bg-white',
                      )}
                      key={extra.code}
                    >
                      <div>
                        <p className="text-sm font-medium text-[#181513]">
                          {extra.labelFr}
                        </p>
                        <p className="text-xs text-stone-500">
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
                              'inline-flex h-8 w-[94px] cursor-pointer items-center justify-center gap-1.5 rounded-none border text-xs font-medium transition-colors',
                              isIncluded
                                ? 'border-[#b45309] bg-[#b45309] text-white hover:bg-[#92400e]'
                                : 'border-stone-300 bg-[#faf8f5] text-[#181513] hover:border-[#181513] hover:bg-stone-100',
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
                          <div className="flex items-center border border-stone-300 bg-[#faf8f5]">
                            <button
                              aria-label={`Retirer ${extra.labelFr}`}
                              className="flex h-8 w-8 cursor-pointer items-center justify-center hover:bg-stone-200"
                              onClick={() =>
                                setExtraQuantity(extra.code, qty - 1)
                              }
                              type="button"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs font-medium tabular-nums">
                              {qty}
                            </span>
                            <button
                              aria-label={`Ajouter ${extra.labelFr}`}
                              className="flex h-8 w-8 cursor-pointer items-center justify-center hover:bg-stone-200"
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

              <div className="border-t border-stone-100 pt-3">
                <label
                  className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
                  htmlFor="funnel-promo"
                >
                  Code promotionnel (facultatif)
                </label>
                <input
                  className="h-10 w-full max-w-xs rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs uppercase tracking-[0.12em] text-[#181513] focus:border-[#b45309] focus:outline-none"
                  id="funnel-promo"
                  onChange={(e) =>
                    onUpdate({ promoCode: e.target.value.toUpperCase() })
                  }
                  placeholder="Ex : LWILI10"
                  type="text"
                  value={state.promoCode}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {dateError && (
        <p className="border-l-2 border-rose-600 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          {dateError}
        </p>
      )}

      {/* Action suivante */}
      {hasSelectedRoom && (
        <div className="flex flex-col gap-3 border-t border-stone-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-stone-500 tabular-nums">
            {nightsCount > 0
              ? `${roomType.nameFr} · ${nightsCount} nuit${nightsCount > 1 ? 's' : ''}`
              : 'Ajustez vos dates pour continuer'}
          </span>
          <Button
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
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
