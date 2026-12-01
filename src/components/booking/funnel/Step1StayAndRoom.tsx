import { useEffect, useRef, useState } from 'react'
import { useQuery } from 'convex/react'
import { fr } from 'date-fns/locale'
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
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
  LWILI_ROOM_TYPES,
  getRateRulesForRoomType,
} from '@/lib/booking/lwili-catalog'
import { getAllEffectiveDemoLocks } from '@/lib/booking/local-demo-store'
import { calculateStayPricing, formatXof } from '@/lib/booking/pricing'
import type { BookingFunnelState } from './types'

interface Step1StayAndRoomProps {
  state: BookingFunnelState
  isRoomPreselected: boolean
  onUpdate: (patch: Partial<BookingFunnelState>) => void
  onNext: () => void
}

export function Step1StayAndRoom({
  state,
  isRoomPreselected,
  onUpdate,
  onNext,
}: Step1StayAndRoomProps) {
  const todayIso = getTodayInOuagadougou()
  const [dateError, setDateError] = useState<string | null>(null)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [showRoomPicker, setShowRoomPicker] = useState(!isRoomPreselected)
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
    hasLiveConvex && datesAreValid
      ? {
          hotelSlug: LWILI_HOTEL_CONFIG.slug,
          checkIn: state.checkIn,
          checkOut: state.checkOut,
          adults: state.adults,
          children: state.children,
        }
      : 'skip',
  )

  const eligibleRoomTypes = !datesAreValid
    ? []
    : convexAvailability
      ? convexAvailability.map((entry) => {
          const catalogDef = LWILI_ROOM_TYPES.find(
            (rt) => rt.slug === entry.roomType.slug,
          )
          const roomType = catalogDef
            ? {
                ...catalogDef,
                nameFr: entry.roomType.nameFr,
                image: entry.coverImageUrl || catalogDef.image,
                basePriceXof: entry.roomType.basePriceXof,
                maxAdults: entry.roomType.maxAdults,
                maxChildren: entry.roomType.maxChildren,
                maxOccupancy: entry.roomType.maxOccupancy,
                areaSqm: entry.roomType.areaSqm,
                bedConfig: entry.roomType.bedConfigFr,
              }
            : {
                slug: entry.roomType.slug,
                nameFr: entry.roomType.nameFr,
                shortName: entry.roomType.nameFr,
                subtitle:
                  entry.roomType.rulesFr || entry.roomType.descriptionFr,
                image: entry.coverImageUrl || '/images/hero_slide_01.webp',
                maxAdults: entry.roomType.maxAdults,
                maxChildren: entry.roomType.maxChildren,
                maxOccupancy: entry.roomType.maxOccupancy,
                areaSqm: entry.roomType.areaSqm,
                bedConfig: entry.roomType.bedConfigFr,
                basePriceXof: entry.roomType.basePriceXof,
                weekendPriceXof: entry.roomType.basePriceXof,
                breakfastIncluded: entry.roomType.breakfastIncluded,
                amenities: entry.roomType.amenityCodes,
                carouselRoomIds: [entry.roomType.slug],
              }
          return {
            roomType,
            freeCount: entry.availableCount,
            quote: entry.quote,
          }
        })
      : (() => {
          const activeLocks = getAllEffectiveDemoLocks()
          const freePhysicalRooms = filterAvailableRooms(
            LWILI_PHYSICAL_ROOMS,
            activeLocks,
            state.checkIn,
            state.checkOut,
          )

          return LWILI_ROOM_TYPES.map((rt) => {
            const freeCount = freePhysicalRooms.filter(
              (r) => r.roomTypeId === rt.slug,
            ).length
            const capacityOk =
              state.adults <= rt.maxAdults &&
              state.children <= rt.maxChildren &&
              totalGuests <= rt.maxOccupancy

            if (!capacityOk || freeCount === 0) return null

            const quote = calculateStayPricing({
              checkIn: state.checkIn,
              checkOut: state.checkOut,
              adults: state.adults,
              children: state.children,
              basePriceXof: rt.basePriceXof,
              rates: getRateRulesForRoomType(rt),
              touristTaxPerNightXof: LWILI_HOTEL_CONFIG.touristTaxPerNightXof,
              depositPercent: LWILI_HOTEL_CONFIG.depositPercent,
            })

            return { roomType: rt, freeCount, quote }
          }).filter((item): item is NonNullable<typeof item> => item !== null)
        })()

  const selectedEntry = eligibleRoomTypes.find(
    (item) => item.roomType.slug === state.roomTypeSlug,
  )
  const preselectedUnavailable =
    isRoomPreselected && datesAreValid && !selectedEntry

  // Si la chambre présélectionnée n'est plus libre ou si la sélection actuelle ne correspond plus,
  // bascule automatiquement vers la première chambre disponible (et ouvre la liste pour transparence).
  useEffect(() => {
    if (!datesAreValid) return
    if (!selectedEntry && eligibleRoomTypes.length > 0) {
      if (isRoomPreselected) {
        setShowRoomPicker(true)
      }
      onUpdate({ roomTypeSlug: eligibleRoomTypes[0].roomType.slug })
    }
  }, [datesAreValid, selectedEntry, eligibleRoomTypes, isRoomPreselected, onUpdate])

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
      if (state.checkIn < todayIso) {
        setDateError(
          "La date d'arrivée ne peut pas être antérieure à aujourd'hui.",
        )
        return
      }
      countNights(state.checkIn, state.checkOut)
      if (!selectedEntry) {
        setDateError(
          'Veuillez sélectionner un hébergement disponible pour ces dates.',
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

      {/* 1. DATES & VOYAGEURS (compact + calendrier visuel déroulant au clic) */}
      <div className="space-y-3" ref={calendarPopoverRef}>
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
                  {n === 0 ? 'Aucun enfant' : `${n} enfant${n > 1 ? 's' : ''}`}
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

      {/* 2. CHAMBRE SÉLECTIONNÉE (mode compact si pré-choisie depuis /chambres, sinon liste complète) */}
      <div className="border-t border-stone-200 pt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-lg font-normal text-[#181513]">
              {!showRoomPicker && selectedEntry
                ? 'Hébergement présélectionné'
                : 'Choisissez votre hébergement'}
            </h3>
            <p className="text-xs text-stone-500">
              {!showRoomPicker && selectedEntry
                ? 'Disponibilité confirmée pour vos dates et votre nombre de voyageurs.'
                : `Chambres libres du ${state.checkIn} au ${state.checkOut} pour ${totalGuests} personne${totalGuests > 1 ? 's' : ''}.`}
            </p>
          </div>

          {eligibleRoomTypes.length > 1 && selectedEntry && (
            <button
              className="inline-flex cursor-pointer items-center gap-1.5 border border-stone-300 bg-[#faf8f5] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:border-[#181513] hover:bg-white"
              onClick={() => setShowRoomPicker((prev) => !prev)}
              type="button"
            >
              <RefreshCw className="h-3 w-3 text-[#b45309]" />
              <span>
                {showRoomPicker ? 'Réduire la liste' : 'Changer de chambre'}
              </span>
            </button>
          )}
        </div>

        {preselectedUnavailable && eligibleRoomTypes.length > 0 && (
          <div className="mb-3 flex items-start gap-2.5 border border-amber-500/40 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
            <span>
              La catégorie initialement choisie n’est pas disponible sur ces
              dates ou pour {totalGuests} voyageurs. Nous avons présélectionné
              l’alternative libre ci-dessous.
            </span>
          </div>
        )}

        {eligibleRoomTypes.length === 0 ? (
          <div className="border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-900">
            Aucune chambre individuelle n’est disponible du{' '}
            <strong>{state.checkIn}</strong> au{' '}
            <strong>{state.checkOut}</strong> pour {totalGuests} personne
            {totalGuests > 1 ? 's' : ''}. Ajustez vos dates ou le nombre de
            voyageurs ci-dessus.
          </div>
        ) : !showRoomPicker && selectedEntry ? (
          /* Carte compacte unique quand la chambre vient de /chambres */
          <div className="flex flex-col gap-4 border border-[#181513] bg-[#faf8f5] p-4 ring-1 ring-[#181513] sm:flex-row sm:items-center">
            <img
              alt={selectedEntry.roomType.nameFr}
              className="h-28 w-full shrink-0 object-cover sm:h-24 sm:w-32"
              src={selectedEntry.roomType.image}
            />
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-serif text-lg font-normal text-[#181513]">
                  {selectedEntry.roomType.nameFr}
                </h4>
                <span className="inline-flex items-center gap-1 border border-emerald-700/20 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-emerald-800 tabular-nums">
                  <CheckCircle2 className="h-3 w-3" />
                  {selectedEntry.freeCount} libre
                  {selectedEntry.freeCount > 1 ? 's' : ''}
                </span>
              </div>
              <p className="mt-1 text-xs text-stone-600">
                {selectedEntry.roomType.bedConfig} ·{' '}
                {selectedEntry.roomType.areaSqm} m² · Max{' '}
                {selectedEntry.roomType.maxOccupancy} pers.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <span className="block text-[11px] uppercase tracking-[0.1em] text-stone-600 tabular-nums">
                {selectedEntry.quote.nights} nuit
                {selectedEntry.quote.nights > 1 ? 's' : ''}
              </span>
              <span className="text-base font-semibold tabular-nums text-[#181513]">
                {formatXof(selectedEntry.quote.roomsSubtotalXof)}
              </span>
            </div>
          </div>
        ) : (
          /* Liste complète des catégories disponibles */
          <div className="space-y-3">
            {eligibleRoomTypes.map(({ roomType, freeCount, quote }) => {
              const isSelected = state.roomTypeSlug === roomType.slug
              return (
                <button
                  className={cn(
                    'flex w-full cursor-pointer flex-col gap-4 rounded-none border p-4 text-left transition-colors sm:flex-row sm:items-center',
                    isSelected
                      ? 'border-[#181513] bg-[#faf8f5] ring-1 ring-[#181513]'
                      : 'border-stone-200 bg-white hover:border-stone-400',
                  )}
                  key={roomType.slug}
                  onClick={() => {
                    onUpdate({ roomTypeSlug: roomType.slug })
                    setDateError(null)
                  }}
                  type="button"
                >
                  <img
                    alt={roomType.nameFr}
                    className="h-28 w-full shrink-0 object-cover sm:h-24 sm:w-32"
                    loading="lazy"
                    src={roomType.image}
                  />
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-serif text-lg font-normal text-[#181513]">
                        {roomType.nameFr}
                      </h4>
                      <span className="inline-flex items-center gap-1 border border-emerald-700/20 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-emerald-800 tabular-nums">
                        <CheckCircle2 className="h-3 w-3" />
                        {freeCount} libre{freeCount > 1 ? 's' : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-stone-600">
                      {roomType.bedConfig} · {roomType.areaSqm} m² · Max{' '}
                      {roomType.maxOccupancy} pers.
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="block text-[11px] uppercase tracking-[0.1em] text-stone-600 tabular-nums">
                      {quote.nights} nuit{quote.nights > 1 ? 's' : ''}
                    </span>
                    <span className="text-base font-semibold tabular-nums text-[#181513]">
                      {formatXof(quote.roomsSubtotalXof)}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* 3. OPTIONS COMPLÉMENTAIRES & CODE PROMO (accordéon replié par défaut) */}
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
                            setExtraQuantity(extra.code, isIncluded ? 0 : 1, 1)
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
                            onClick={() => setExtraQuantity(extra.code, qty - 1)}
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
                            onClick={() => setExtraQuantity(extra.code, qty + 1)}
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

      {dateError && (
        <p className="border-l-2 border-rose-600 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          {dateError}
        </p>
      )}

      {/* Action suivante */}
      <div className="flex flex-col gap-3 border-t border-stone-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-xs text-stone-500 tabular-nums">
          {selectedEntry
            ? `${selectedEntry.roomType.shortName} · ${nightsCount} nuit${nightsCount > 1 ? 's' : ''}`
            : 'Ajustez vos dates pour voir les chambres libres'}
        </span>
        <Button
          disabled={!datesAreValid || !selectedEntry}
          onClick={handleContinue}
          type="button"
          variant="terracotta"
        >
          <span>Coordonnées &amp; règlement</span>
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
