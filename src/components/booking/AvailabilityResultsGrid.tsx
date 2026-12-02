import { Link } from '@tanstack/react-router'
import { useQuery } from 'convex/react'
import { ArrowRight, CheckCircle2, Users } from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/button'
import { RoomCardPhotoSlideshow } from '@/components/ui/room-auto-photo-carousel'
import { filterAvailableRooms } from '@/lib/booking/availability'
import {
  LWILI_HOTEL_CONFIG,
  LWILI_PHYSICAL_ROOMS,
  LWILI_ROOM_TYPES,
  getRateRulesForRoomType,
} from '@/lib/booking/lwili-catalog'
import { getAllEffectiveDemoLocks } from '@/lib/booking/local-demo-store'
import { calculateStayPricing, formatXof } from '@/lib/booking/pricing'
import { formatPublicAmenityFr } from '@/lib/booking/use-public-room-status'
import type { AvailabilitySearchValues } from './AvailabilitySearchBar'

interface AvailabilityResultsGridProps {
  search: AvailabilitySearchValues
  onReset: () => void
}

/**
 * Affiche EXCLUSIVEMENT les types de chambres réellement disponibles sur `[checkIn, checkOut)`
 * et compatibles avec le nombre d'adultes et d'enfants demandé, avec prix calculé en FCFA.
 * Connecté en direct à Convex (`publicCatalog:searchAvailability`) avec repli local hors ligne.
 */
export function AvailabilityResultsGrid({
  search,
  onReset,
}: AvailabilityResultsGridProps) {
  const totalGuests = search.adults + search.children
  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
  const hasLiveConvex =
    convexUrl.startsWith('https://') &&
    !convexUrl.includes('placeholder') &&
    !convexUrl.includes('lwili.convex.cloud')

  const convexResults = useQuery(
    api.publicCatalog.searchAvailability,
    hasLiveConvex && search.checkIn && search.checkOut && search.checkOut > search.checkIn
      ? {
          hotelSlug: LWILI_HOTEL_CONFIG.slug,
          checkIn: search.checkIn,
          checkOut: search.checkOut,
          adults: search.adults,
          children: search.children,
        }
      : 'skip',
  )

  const matchingTypes = convexResults
    ? convexResults.map((entry) => {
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
              amenities:
                entry.roomType.amenityCodes.length > 0
                  ? entry.roomType.amenityCodes.map(formatPublicAmenityFr)
                  : catalogDef.amenities,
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
              amenities: entry.roomType.amenityCodes.map(formatPublicAmenityFr),
              carouselRoomIds: [entry.roomType.slug],
            }
        return {
          roomType,
          photos:
            entry.photoUrls && entry.photoUrls.length > 0
              ? entry.photoUrls
              : [roomType.image],
          freeCount: entry.availableCount,
          quote: entry.quote,
        }
      })
    : (() => {
        const activeLocks = getAllEffectiveDemoLocks()
        const availableRooms = filterAvailableRooms(
          LWILI_PHYSICAL_ROOMS,
          activeLocks,
          search.checkIn,
          search.checkOut,
        )

        return LWILI_ROOM_TYPES.map((roomType) => {
          const capacityOk =
            search.adults <= roomType.maxAdults &&
            search.children <= roomType.maxChildren &&
            totalGuests <= roomType.maxOccupancy

          const freeUnits = availableRooms.filter(
            (r) => r.roomTypeId === roomType.slug,
          )

          if (!capacityOk || freeUnits.length === 0) return null

          const quote = calculateStayPricing({
            checkIn: search.checkIn,
            checkOut: search.checkOut,
            adults: search.adults,
            children: search.children,
            basePriceXof: roomType.basePriceXof,
            rates: getRateRulesForRoomType(roomType),
            touristTaxPerNightXof: LWILI_HOTEL_CONFIG.touristTaxPerNightXof,
            depositPercent: LWILI_HOTEL_CONFIG.depositPercent,
          })

          return {
            roomType,
            photos: [roomType.image],
            freeCount: freeUnits.length,
            quote,
          }
        }).filter((item): item is NonNullable<typeof item> => item !== null)
      })()

  return (
    <section className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
      <div className="mb-6 flex flex-col justify-between gap-3 border-b border-stone-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#b45309]">
            Disponibilité vérifiée en temps réel
          </span>
          <h2 className="mt-1 font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
            {matchingTypes.length} chambre{matchingTypes.length > 1 ? 's' : ''}{' '}
            disponible{matchingTypes.length > 1 ? 's' : ''} du{' '}
            <span className="tabular-nums">{search.checkIn}</span> au{' '}
            <span className="tabular-nums">{search.checkOut}</span>
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Pour {search.adults} adulte{search.adults > 1 ? 's' : ''}
            {search.children > 0
              ? ` et ${search.children} enfant${search.children > 1 ? 's' : ''}`
              : ''}{' '}
            · Seules les chambres réellement libres sur toute la période sont
            affichées.
          </p>
        </div>

        <Button onClick={onReset} size="sm" variant="outline">
          Voir tout le catalogue
        </Button>
      </div>

      {matchingTypes.length === 0 ? (
        <div className="border border-stone-200 bg-white p-8 text-center">
          <p className="font-serif text-xl text-[#181513]">
            Aucun hébergement unique ne correspond exactement à ces critères.
          </p>
          <p className="mt-2 text-sm text-stone-600">
            Essayez d’autres dates, répartissez votre groupe sur deux chambres ou
            contactez notre réception sur WhatsApp pour une proposition sur
            mesure.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button onClick={onReset} variant="outline">
              Modifier ma recherche
            </Button>
            <Button asChild variant="terracotta">
              <Link to="/calendrier">Consulter le calendrier</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {matchingTypes.map(({ roomType, photos, freeCount, quote }, idx) => (
            <article
              className="flex flex-col overflow-hidden rounded-none border border-stone-200 bg-white shadow-sm transition-colors hover:border-[#181513]/40 sm:flex-row"
              key={roomType.slug}
            >
              <div className="relative h-56 w-full shrink-0 bg-stone-200 sm:h-auto sm:w-56">
                <RoomCardPhotoSlideshow
                  alt={roomType.nameFr}
                  intervalMs={3600}
                  photos={photos}
                  staggerDelayMs={(idx % 4) * 500}
                />
                <span className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 border border-emerald-700/20 bg-white/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-emerald-800 tabular-nums">
                  <CheckCircle2 className="h-3 w-3" />
                  {freeCount === 1
                    ? 'Disponible'
                    : `${freeCount} libres`}
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <h3 className="font-serif text-xl font-normal text-[#181513]">
                    {roomType.nameFr}
                  </h3>
                  <p className="mt-1 text-xs text-stone-500">
                    {roomType.subtitle} · {roomType.areaSqm} m²
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-stone-600">
                    <span className="inline-flex items-center gap-1 border border-stone-200 bg-[#faf8f5] px-2 py-0.5 tabular-nums">
                      <Users className="h-3 w-3 text-[#b45309]" />
                      Max {roomType.maxOccupancy} pers.
                    </span>
                    {roomType.amenities.slice(0, 3).map((am) => (
                      <span
                        className="border border-stone-200 bg-[#faf8f5] px-2 py-0.5"
                        key={am}
                      >
                        {am}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex items-end justify-between border-t border-stone-100 pt-4">
                  <div>
                    <span className="block text-[10px] uppercase tracking-[0.12em] text-stone-400 tabular-nums">
                      Total pour {quote.nights} nuit{quote.nights > 1 ? 's' : ''}
                    </span>
                    <span className="font-sans text-lg font-semibold tabular-nums text-[#181513]">
                      {formatXof(quote.totalXof)}
                    </span>
                    {quote.longStayDiscountXof > 0 && (
                      <span className="ml-2 text-[11px] font-medium text-emerald-700">
                        (-{quote.longStayDiscountPctApplied} % long séjour)
                      </span>
                    )}
                  </div>

                  <Button asChild size="sm" variant="terracotta">
                    <Link
                      search={{
                        chambre: roomType.slug,
                        checkIn: search.checkIn,
                        checkOut: search.checkOut,
                        adults: search.adults,
                        children: search.children,
                      }}
                      to="/reservation"
                    >
                      <span>Réserver</span>
                      <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
