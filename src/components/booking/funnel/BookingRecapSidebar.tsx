import { useState } from 'react'
import { ChevronDown, Phone, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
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

export function BookingRecapSidebar({
  state,
  roomType,
  quote,
  currentStep = 1,
  hasSelectedRoom = true,
}: BookingRecapSidebarProps) {
  const [showNightDetails, setShowNightDetails] = useState(false)

  return (
    <aside className="space-y-5 lg:sticky lg:top-28">
      <div className="border border-stone-200 bg-white">
        {hasSelectedRoom && (
          <>
            <div className="relative h-44 w-full bg-stone-200">
              <img
                alt={roomType.nameFr}
                className="h-full w-full object-cover"
                src={roomType.image}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <span className="block text-[11px] uppercase tracking-[0.12em] text-amber-300">
                  Votre sélection
                </span>
                <h3 className="font-serif text-lg font-normal leading-snug">
                  {roomType.nameFr}
                </h3>
              </div>
            </div>

            <div className="space-y-3 p-5 text-xs">
              <div className="flex justify-between border-b border-stone-100 pb-2.5 tabular-nums">
                <span className="text-stone-500">Dates</span>
                <span className="font-medium text-[#181513]">
                  {state.checkIn} → {state.checkOut}
                </span>
              </div>
              <div className="flex justify-between border-b border-stone-100 pb-2.5 tabular-nums">
                <span className="text-stone-500">Voyageurs</span>
                <span className="font-medium text-[#181513]">
                  {state.adults} adulte{state.adults > 1 ? 's' : ''}
                  {state.children > 0
                    ? `, ${state.children} enfant${state.children > 1 ? 's' : ''}`
                    : ''}
                </span>
              </div>

              {quote && (
                <>
                  <div className="flex justify-between border-b border-stone-100 pb-2.5 tabular-nums">
                    <span className="text-stone-500">
                      Hébergement ({quote.nights} nuit
                      {quote.nights > 1 ? 's' : ''})
                    </span>
                    <span className="font-medium text-[#181513]">
                      {formatXof(quote.roomsSubtotalXof)}
                    </span>
                  </div>

                  {quote.longStayDiscountXof > 0 && (
                    <div className="flex justify-between border-b border-stone-100 pb-2.5 text-emerald-700 tabular-nums">
                      <span>
                        Remise long séjour (−{quote.longStayDiscountPctApplied}{' '}
                        %)
                      </span>
                      <span className="font-medium">
                        − {formatXof(quote.longStayDiscountXof)}
                      </span>
                    </div>
                  )}

                  {quote.extrasBreakdown.map((extra) => (
                    <div
                      className="flex justify-between border-b border-stone-100 pb-2.5 tabular-nums"
                      key={extra.code}
                    >
                      <span className="text-stone-500">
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
                    <div className="flex justify-between border-b border-stone-100 pb-2.5 tabular-nums">
                      <span className="text-stone-500">
                        Taxe de séjour ({quote.nights} nuit
                        {quote.nights > 1 ? 's' : ''})
                      </span>
                      <span className="font-medium text-[#181513]">
                        {formatXof(quote.taxesXof)}
                      </span>
                    </div>
                  )}

                  {/* Détail nuit par nuit dépliable (remplace l'ancienne étape 4 redondante) */}
                  {quote.nightlyBreakdown.length > 0 && (
                    <div className="border-b border-stone-100 pb-2.5">
                      <button
                        aria-expanded={showNightDetails}
                        className="flex w-full cursor-pointer items-center justify-between text-[11px] font-medium uppercase tracking-[0.1em] text-[#b45309] hover:text-[#92400e]"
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
                        <div className="mt-2 space-y-1.5 border-t border-stone-100 pt-2">
                          {quote.nightlyBreakdown.map((night) => (
                            <div
                              className="flex items-center justify-between text-[11px] text-stone-600 tabular-nums"
                              key={night.date}
                            >
                              <span>
                                {night.date}
                                {night.isWeekend && (
                                  <span className="ml-1.5 border border-amber-400/40 bg-amber-50 px-1 py-0.5 text-[10px] text-amber-900">
                                    Week-end
                                  </span>
                                )}
                              </span>
                              <span className="font-medium text-[#181513]">
                                {formatXof(night.priceXof)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {currentStep >= 2 && (
                    <div className="flex justify-between border-b border-stone-100 pb-2.5">
                      <span className="text-stone-500">Règlement</span>
                      <span className="max-w-[60%] text-right font-medium text-[#181513]">
                        {PAYMENT_CHOICE_LABELS[state.paymentChoice]}
                      </span>
                    </div>
                  )}

                  <div className="flex items-baseline justify-between pt-1 tabular-nums">
                    <span className="text-sm font-semibold text-[#181513]">
                      Total TTC
                    </span>
                    <div className="text-right">
                      <span className="block text-lg font-bold text-[#b45309]">
                        {formatXof(quote.totalXof)}
                      </span>
                      <span className="text-[11px] text-stone-600">
                        ≈ {Math.round(quote.totalXof / 655.957)} € (indicatif)
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        <div
          className={cn(
            'space-y-2.5 bg-[#faf8f5] p-5 text-xs text-stone-600',
            hasSelectedRoom && 'border-t border-stone-200',
          )}
        >
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
            <span>Réservation directe sans commission · Meilleur tarif garanti.</span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
            <span>
              Annulation gratuite jusqu’à {LWILI_HOTEL_CONFIG.freeCancelHours}h
              avant l’arrivée.
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
            <span>Sécurité 24/7, Wi-Fi Fibre &amp; continuité eau/électricité.</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border border-stone-200 bg-white px-5 py-4 text-xs">
        <span className="text-stone-500">Réception 24h/24</span>
        <a
          className="inline-flex items-center gap-1.5 font-semibold tabular-nums text-[#181513] hover:text-[#b45309]"
          href={`tel:${LWILI_HOTEL_CONFIG.phone.replace(/\s+/g, '')}`}
        >
          <Phone className="h-3.5 w-3.5 text-[#b45309]" />
          <span>{LWILI_HOTEL_CONFIG.phone}</span>
        </a>
      </div>
    </aside>
  )
}
