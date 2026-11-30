import { Phone, ShieldCheck } from 'lucide-react'
import { formatXof, type PricingQuote } from '@/lib/booking/pricing'
import {
  LWILI_HOTEL_CONFIG,
  type LwiliRoomTypeDef,
} from '@/lib/booking/lwili-catalog'
import type { BookingFunnelState } from './types'

interface BookingRecapSidebarProps {
  state: BookingFunnelState
  roomType: LwiliRoomTypeDef
  quote: PricingQuote | null
}

export function BookingRecapSidebar({
  state,
  roomType,
  quote,
}: BookingRecapSidebarProps) {
  return (
    <aside className="space-y-5 lg:sticky lg:top-28">
      <div className="border border-stone-200 bg-white">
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
                  Hébergement ({quote.nights} nuit{quote.nights > 1 ? 's' : ''})
                </span>
                <span className="font-medium text-[#181513]">
                  {formatXof(quote.roomsSubtotalXof)}
                </span>
              </div>
              {quote.extrasSubtotalXof > 0 && (
                <div className="flex justify-between border-b border-stone-100 pb-2.5 tabular-nums">
                  <span className="text-stone-500">Options</span>
                  <span className="font-medium text-[#181513]">
                    {formatXof(quote.extrasSubtotalXof)}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between pt-1 tabular-nums">
                <span className="text-sm font-semibold text-[#181513]">
                  Total estimé
                </span>
                <div className="text-right">
                  <span className="block text-lg font-bold text-[#b45309]">
                    {formatXof(quote.totalXof)}
                  </span>
                  <span className="text-[11px] text-stone-600">
                    ≈ {Math.round(quote.totalXof / 655.957)} €
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="space-y-2.5 border-t border-stone-200 bg-[#faf8f5] p-5 text-xs text-stone-600">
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
