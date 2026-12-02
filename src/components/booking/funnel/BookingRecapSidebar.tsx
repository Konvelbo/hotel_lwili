import { useState } from 'react'
import {
  BadgeCheck,
  CalendarCheck2,
  ChevronDown,
  Phone,
  Wifi,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { parseIsoDateUtc } from '@/lib/booking/dates'
import { formatXof, type PricingQuote } from '@/lib/booking/pricing'
import {
  LWILI_HOTEL_CONFIG,
  type LwiliRoomTypeDef,
} from '@/lib/booking/lwili-catalog'
import {
  PAYMENT_CHOICE_LABELS,
  type BookingFunnelState,
  type FunnelStep,
} from './types'

interface BookingRecapSidebarProps {
  state: BookingFunnelState
  roomType: LwiliRoomTypeDef
  quote: PricingQuote | null
  currentStep?: FunnelStep
  hasSelectedRoom?: boolean
}

function formatReadableDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'UTC',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parseIsoDateUtc(iso))
  } catch {
    return iso
  }
}

export function BookingRecapSidebar({
  state,
  roomType,
  quote,
  currentStep = 1,
  hasSelectedRoom = true,
}: BookingRecapSidebarProps) {
  const [showNightDetails, setShowNightDetails] = useState(false)

  return (
    <aside className="space-y-4 lg:sticky lg:top-28">
      <div className="border border-stone-200 bg-white">
        {hasSelectedRoom && (
          <>
            <div className="relative h-48 w-full overflow-hidden bg-stone-200">
              <img
                alt={roomType.nameFr}
                className="h-full w-full object-cover"
                src={roomType.image}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c0a09]/85 via-[#0c0a09]/25 to-transparent" />
              <div className="absolute inset-x-5 bottom-4 text-white">
                <h3 className="font-serif text-xl font-normal leading-snug text-balance">
                  {roomType.nameFr}
                </h3>
                <p className="mt-1 text-xs text-stone-200">
                  {roomType.bedConfig} · {roomType.areaSqm} m²
                </p>
              </div>
            </div>

            <div className="divide-y divide-stone-200 px-5 py-2 text-xs">
              <div className="flex items-baseline justify-between gap-3 py-3 tabular-nums">
                <span className="text-[#57534e]">Dates du séjour</span>
                <span className="text-right font-medium text-[#181513]">
                  {formatReadableDate(state.checkIn)} –{' '}
                  {formatReadableDate(state.checkOut)}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-3 py-3 tabular-nums">
                <span className="text-[#57534e]">Voyageurs</span>
                <span className="font-medium text-[#181513]">
                  {state.adults} adulte{state.adults > 1 ? 's' : ''}
                  {state.children > 0
                    ? `, ${state.children} enfant${state.children > 1 ? 's' : ''}`
                    : ''}
                </span>
              </div>

              {quote && (
                <>
                  <div className="flex items-baseline justify-between gap-3 py-3 tabular-nums">
                    <span className="text-[#57534e]">
                      Hébergement ({quote.nights} nuit
                      {quote.nights > 1 ? 's' : ''})
                    </span>
                    <span className="text-right font-medium text-[#181513]">
                      {quote.eventDiscountXof > 0 &&
                        quote.roomsBaseSubtotalXof > quote.roomsSubtotalXof && (
                          <span className="mr-2 font-normal text-[#78716c] line-through">
                            {formatXof(quote.roomsBaseSubtotalXof)}
                          </span>
                        )}
                      {formatXof(quote.roomsSubtotalXof)}
                    </span>
                  </div>

                  {quote.eventDiscountXof > 0 && (
                    <div className="flex items-baseline justify-between gap-3 py-3 text-[#047857] tabular-nums">
                      <span>
                        {quote.appliedEventLabel ?? 'Offre événementielle'}
                      </span>
                      <span className="shrink-0 font-semibold">
                        − {formatXof(quote.eventDiscountXof)}
                      </span>
                    </div>
                  )}

                  {quote.eventSurchargeXof > 0 && (
                    <div className="flex items-baseline justify-between gap-3 py-3 text-[#92400e] tabular-nums">
                      <span>
                        {quote.appliedEventLabel ?? 'Tarif événement'}
                      </span>
                      <span className="shrink-0 font-semibold">
                        + {formatXof(quote.eventSurchargeXof)}
                      </span>
                    </div>
                  )}

                  {quote.promoDiscountXof > 0 && (
                    <div className="flex items-baseline justify-between gap-3 py-3 text-[#047857] tabular-nums">
                      <span>Code promo ({state.promoCode.trim()})</span>
                      <span className="shrink-0 font-semibold">
                        − {formatXof(quote.promoDiscountXof)}
                      </span>
                    </div>
                  )}

                  {quote.longStayDiscountXof > 0 && (
                    <div className="flex items-baseline justify-between gap-3 py-3 text-[#047857] tabular-nums">
                      <span>
                        Remise long séjour (−{quote.longStayDiscountPctApplied}{' '}
                        %)
                      </span>
                      <span className="font-semibold">
                        − {formatXof(quote.longStayDiscountXof)}
                      </span>
                    </div>
                  )}

                  {quote.extrasBreakdown.map((extra) => (
                    <div
                      className="flex items-baseline justify-between gap-3 py-3 tabular-nums"
                      key={extra.code}
                    >
                      <span className="text-[#57534e]">
                        {extra.quantity > 1
                          ? `${extra.label} × ${extra.quantity}`
                          : extra.label}
                      </span>
                      <span className="font-medium text-[#181513]">
                        {extra.totalXof === 0
                          ? 'Offert'
                          : formatXof(extra.totalXof)}
                      </span>
                    </div>
                  ))}

                  {quote.taxesXof > 0 && (
                    <div className="flex items-baseline justify-between gap-3 py-3 tabular-nums">
                      <span className="text-[#57534e]">
                        Taxe de séjour ({quote.nights} nuit
                        {quote.nights > 1 ? 's' : ''})
                      </span>
                      <span className="font-medium text-[#181513]">
                        {formatXof(quote.taxesXof)}
                      </span>
                    </div>
                  )}

                  {quote.nightlyBreakdown.length > 0 && (
                    <div className="py-3">
                      <button
                        aria-expanded={showNightDetails}
                        className="flex min-h-[36px] w-full cursor-pointer items-center justify-between text-[11px] font-medium uppercase tracking-[0.11em] text-[#b45309] transition-colors hover:text-[#92400e]"
                        onClick={() => setShowNightDetails((prev) => !prev)}
                        type="button"
                      >
                        <span>Détail nuit par nuit</span>
                        <ChevronDown
                          className={cn(
                            'h-3.5 w-3.5 transition-transform duration-200',
                            showNightDetails && 'rotate-180',
                          )}
                        />
                      </button>
                      {showNightDetails && (
                        <div className="mt-2 space-y-2 border-t border-stone-100 pt-2.5">
                          {quote.nightlyBreakdown.map((night) => (
                            <div
                              className="flex items-center justify-between text-[11px] text-[#57534e] tabular-nums"
                              key={night.date}
                            >
                                <span>
                                  {formatReadableDate(night.date)}
                                  {night.isWeekend && (
                                    <span className="ml-1.5 border border-amber-400/50 bg-amber-50 px-1.5 py-0.5 text-[11px] text-[#92400e]">
                                      Week-end
                                    </span>
                                  )}
                                  {night.eventName && (
                                    <span className="ml-1.5 border border-stone-200 bg-[#faf8f5] px-1.5 py-0.5 text-[11px] text-[#181513]">
                                      {night.eventName}
                                    </span>
                                  )}
                                </span>
                                <span className="font-medium text-[#181513]">
                                  {night.basePriceXof !== undefined &&
                                    night.basePriceXof > night.priceXof && (
                                      <span className="mr-1.5 font-normal text-[#78716c] line-through">
                                        {formatXof(night.basePriceXof)}
                                      </span>
                                    )}
                                  {formatXof(night.priceXof)}
                                </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {currentStep >= 2 && (
                    <div className="flex items-baseline justify-between gap-3 py-3">
                      <span className="text-[#57534e]">Règlement</span>
                      <span className="max-w-[60%] text-right font-medium text-[#181513]">
                        {PAYMENT_CHOICE_LABELS[state.paymentChoice]}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>

            {quote && (
              <div className="border-t border-stone-200 bg-[#faf8f5] px-5 py-4 tabular-nums">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-semibold text-[#181513]">
                    Total TTC
                  </span>
                  <div className="text-right">
                    <span className="block text-xl font-bold text-[#b45309]">
                      {formatXof(quote.totalXof)}
                    </span>
                    <span className="text-xs text-[#57534e]">
                      ≈ {Math.round(quote.totalXof / 655.957)} € (indicatif)
                    </span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        <div
          className={cn(
            'space-y-3 bg-white px-5 py-4 text-xs leading-relaxed text-[#57534e]',
            hasSelectedRoom && 'border-t border-stone-200',
          )}
        >
          <div className="flex items-start gap-2.5">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
            <span>
              Réservation directe sans commission · Meilleur tarif garanti.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
            <span>
              Annulation gratuite jusqu’à {LWILI_HOTEL_CONFIG.freeCancelHours}h
              avant l’arrivée.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-[#181513]" />
            <span>
              Sécurité 24/7, Wi-Fi Fibre et continuité eau/électricité.
            </span>
          </div>
        </div>
      </div>

      <div className="flex min-h-[52px] items-center justify-between border border-stone-200 bg-white px-5 py-3 text-xs">
        <span className="font-medium text-[#57534e]">Réception 24h/24</span>
        <a
          className="inline-flex items-center gap-2 font-semibold tabular-nums text-[#181513] transition-colors hover:text-[#b45309]"
          href={`tel:${LWILI_HOTEL_CONFIG.phone.replace(/\s+/g, '')}`}
        >
          <Phone className="h-3.5 w-3.5 text-[#b45309]" />
          <span>{LWILI_HOTEL_CONFIG.phone}</span>
        </a>
      </div>
    </aside>
  )
}
