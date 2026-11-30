import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatXof, type PricingQuote } from '@/lib/booking/pricing'
import {
  LWILI_HOTEL_CONFIG,
  type LwiliRoomTypeDef,
} from '@/lib/booking/lwili-catalog'
import type { BookingFunnelState } from './types'

interface Step4SummaryProps {
  state: BookingFunnelState
  roomType: LwiliRoomTypeDef
  quote: PricingQuote
  onBack: () => void
  onNext: () => void
}

export function Step4Summary({
  state,
  roomType,
  quote,
  onBack,
  onNext,
}: Step4SummaryProps) {
  const approxEur = Math.round(quote.totalXof / 655.957)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
          Récapitulatif détaillé de votre séjour
        </h2>
        <p className="mt-1.5 text-xs text-stone-600">
          Prix figé au moment de la réservation · Devise officielle : XOF (FCFA)
          sans frais cachés.
        </p>
      </div>

      {/* Informations séjour & voyageur */}
      <div className="grid grid-cols-1 gap-4 border border-stone-200 bg-[#faf8f5] p-4 sm:grid-cols-2">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600">
            Séjour &amp; Hébergement
          </span>
          <p className="mt-1 font-serif text-lg text-[#181513]">
            {roomType.nameFr}
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-stone-600">
            Du <strong>{state.checkIn}</strong> au{' '}
            <strong>{state.checkOut}</strong> ({quote.nights} nuit
            {quote.nights > 1 ? 's' : ''})
          </p>
          <p className="mt-0.5 text-xs text-stone-600">
            {state.adults} adulte{state.adults > 1 ? 's' : ''}
            {state.children > 0
              ? ` · ${state.children} enfant${state.children > 1 ? 's' : ''}`
              : ''}{' '}
            · Arrivée estimée {state.estimatedArrivalTime}
          </p>
        </div>

        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600">
            Voyageur principal
          </span>
          <p className="mt-1 text-sm font-semibold text-[#181513]">
            {state.guestName}
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-stone-600">
            WhatsApp : {state.guestPhone}
          </p>
          <p className="mt-0.5 text-xs text-stone-600">{state.guestEmail}</p>
          {state.specialRequests && (
            <p className="mt-1.5 border-l-2 border-amber-500 pl-2 text-xs italic text-stone-600">
              « {state.specialRequests} »
            </p>
          )}
        </div>
      </div>

      {/* Détail nuit par nuit */}
      <div className="border border-stone-200 bg-white">
        <div className="border-b border-stone-200 bg-[#faf8f5] px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600">
          Détail nuit par nuit
        </div>
        <div className="divide-y divide-stone-100 px-4 text-xs">
          {quote.nightlyBreakdown.map((night) => (
            <div
              className="flex items-center justify-between py-2.5 tabular-nums"
              key={night.date}
            >
              <span className="text-stone-700">
                Nuit du <strong>{night.date}</strong>
                {night.isWeekend && (
                  <span className="ml-2 border border-amber-400/40 bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-900">
                    Tarif week-end
                  </span>
                )}
              </span>
              <span className="font-medium text-[#181513]">
                {formatXof(night.priceXof)}
              </span>
            </div>
          ))}

          {quote.longStayDiscountXof > 0 && (
            <div className="flex items-center justify-between py-2.5 text-emerald-700 tabular-nums">
              <span>
                Remise long séjour (−{quote.longStayDiscountPctApplied} %)
              </span>
              <span>− {formatXof(quote.longStayDiscountXof)}</span>
            </div>
          )}

          {quote.extrasBreakdown.map((extra) => (
            <div
              className="flex items-center justify-between py-2.5 text-stone-700 tabular-nums"
              key={extra.code}
            >
              <span>
                {extra.quantity > 1
                  ? `${extra.label} × ${extra.quantity}`
                  : extra.label}
              </span>
              <span>
                {extra.totalXof === 0 ? 'Offert' : formatXof(extra.totalXof)}
              </span>
            </div>
          ))}

          {quote.taxesXof > 0 && (
            <div className="flex items-center justify-between py-2.5 text-stone-600 tabular-nums">
              <span>Taxe de séjour ({quote.nights} nuits)</span>
              <span>{formatXof(quote.taxesXof)}</span>
            </div>
          )}

          <div className="flex items-baseline justify-between py-3.5 text-sm font-semibold text-[#181513] tabular-nums">
            <span>Total TTC</span>
            <div className="text-right">
              <span className="block text-lg">{formatXof(quote.totalXof)}</span>
              <span className="text-[11px] font-normal text-stone-600">
                ≈ {approxEur} € (indicatif)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Politique d'annulation */}
      <div className="flex items-start gap-3 border border-emerald-700/20 bg-emerald-50/70 p-4 text-xs text-emerald-950">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <div>
          <strong className="font-semibold">
            Annulation gratuite jusqu’à {LWILI_HOTEL_CONFIG.freeCancelHours}h
            avant l’arrivée
          </strong>
          <p className="mt-0.5 text-emerald-900/80">
            Au-delà de ce délai, une pénalité de{' '}
            {LWILI_HOTEL_CONFIG.lateCancelPenaltyPct} % s’applique selon les
            conditions figées de votre réservation.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-stone-200 pt-5">
        <Button onClick={onBack} type="button" variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" />
          <span>Coordonnées</span>
        </Button>
        <Button onClick={onNext} type="button" variant="terracotta">
          <span>Choisir le paiement</span>
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
