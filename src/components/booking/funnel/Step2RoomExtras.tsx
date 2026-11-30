import { useEffect } from 'react'
import { useQuery } from 'convex/react'
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Plus, Minus } from 'lucide-react'
import { api } from '../../../../convex/_generated/api'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { filterAvailableRooms } from '@/lib/booking/availability'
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

interface Step2RoomExtrasProps {
  state: BookingFunnelState
  onUpdate: (patch: Partial<BookingFunnelState>) => void
  onBack: () => void
  onNext: () => void
}

export function Step2RoomExtras({
  state,
  onUpdate,
  onBack,
  onNext,
}: Step2RoomExtrasProps) {
  const totalGuests = state.adults + state.children
  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
  const hasLiveConvex =
    convexUrl.startsWith('https://') &&
    !convexUrl.includes('placeholder') &&
    !convexUrl.includes('lwili.convex.cloud')

  const convexAvailability = useQuery(
    api.publicCatalog.searchAvailability,
    hasLiveConvex && state.checkIn && state.checkOut && state.checkOut > state.checkIn
      ? {
          hotelSlug: LWILI_HOTEL_CONFIG.slug,
          checkIn: state.checkIn,
          checkOut: state.checkOut,
          adults: state.adults,
          children: state.children,
        }
      : 'skip',
  )

  const eligibleRoomTypes = convexAvailability
    ? convexAvailability
        .map((entry) => {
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

  const setExtraQuantity = (code: string, qty: number, maxQty = 4) => {
    const next = { ...state.selectedExtras, [code]: Math.max(0, Math.min(maxQty, qty)) }
    onUpdate({ selectedExtras: next })
  }

  const selectedIsValid = eligibleRoomTypes.some(
    (item) => item.roomType.slug === state.roomTypeSlug,
  )

  // Auto-sélectionne la première catégorie éligible si la catégorie par défaut ne correspond pas (ex. 3 adultes)
  useEffect(() => {
    if (!selectedIsValid && eligibleRoomTypes.length > 0) {
      onUpdate({ roomTypeSlug: eligibleRoomTypes[0].roomType.slug })
    }
  }, [selectedIsValid, eligibleRoomTypes, onUpdate])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
          Sélectionnez votre hébergement et vos options
        </h2>
        <p className="mt-1.5 text-xs text-stone-600">
          Seules les chambres réellement libres du {state.checkIn} au{' '}
          {state.checkOut} pour {totalGuests} personne{totalGuests > 1 ? 's' : ''}{' '}
          sont proposées.
        </p>
      </div>

      {eligibleRoomTypes.length === 0 ? (
        <div className="border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
          Aucune chambre individuelle ne peut accueillir {totalGuests} personnes
          sur ces dates. Revenez à l’étape 1 pour ajuster les dates ou le nombre
          de voyageurs.
        </div>
      ) : (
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
                onClick={() => onUpdate({ roomTypeSlug: roomType.slug })}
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
                    <h3 className="font-serif text-lg font-normal text-[#181513]">
                      {roomType.nameFr}
                    </h3>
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

      {/* Options supplémentaires */}
      <div className="border-t border-stone-200 pt-6">
        <h3 className="font-serif text-lg font-normal text-[#181513]">
          Options complémentaires (facultatif)
        </h3>
        <div className="mt-3 space-y-2.5">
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
                  <p className="text-xs text-stone-500">{extra.descriptionFr}</p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <span className="text-xs font-semibold tabular-nums text-[#181513]">
                    {extra.priceXof === 0 ? 'Offert' : formatXof(extra.priceXof)}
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
      </div>

      {/* Code promo optionnel */}
      <div>
        <label
          className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
          htmlFor="funnel-promo"
        >
          Code promotionnel (facultatif)
        </label>
        <input
          className="h-10 w-full max-w-xs rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs uppercase tracking-[0.12em] text-[#181513] focus:border-[#b45309] focus:outline-none"
          id="funnel-promo"
          onChange={(e) => onUpdate({ promoCode: e.target.value.toUpperCase() })}
          placeholder="Ex : LWILI10"
          type="text"
          value={state.promoCode}
        />
      </div>

      <div className="flex items-center justify-between border-t border-stone-200 pt-5">
        <Button onClick={onBack} type="button" variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" />
          <span>Dates</span>
        </Button>
        <Button
          disabled={!selectedIsValid}
          onClick={onNext}
          type="button"
          variant="terracotta"
        >
          <span>Vos coordonnées</span>
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
