import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import { formatPricingEventBadge } from '@/lib/booking/pricing'
import type { PublicPricingEventItem } from '@/lib/booking/use-public-pricing-events'
import { cn } from '@/lib/utils'

interface VitrineEventBannerProps {
  events: PublicPricingEventItem[]
  /** Si fourni (ex. sur /reservation), applique directement le code au champ promo */
  onApplyPromoCode?: (code: string) => void
  className?: string
}

function formatShortFrDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, d)))
  } catch {
    return iso
  }
}

/**
 * Bandeau éditorial sobre affichant l'événement promotionnel en cours ou à venir
 * lorsque le gérant a coché « Afficher sur le site vitrine ».
 */
export function VitrineEventBanner({
  events,
  onApplyPromoCode,
  className,
}: VitrineEventBannerProps) {
  const featured =
    events.find(
      (e) => e.showOnVitrine && e.status === 'active' && e.adjustmentKind !== 'surcharge_percent',
    ) ??
    events.find(
      (e) => e.showOnVitrine && e.adjustmentKind !== 'surcharge_percent',
    ) ??
    events.find((e) => e.showOnVitrine)

  if (!featured) return null

  const badge = formatPricingEventBadge(
    featured.adjustmentKind,
    featured.adjustmentValue,
  )
  const isDiscount = featured.adjustmentKind !== 'surcharge_percent'
  const dateRange = `${formatShortFrDate(featured.startDate)} – ${formatShortFrDate(featured.endDate)}`

  return (
    <section
      aria-label="Offre événementielle en cours"
      className={cn(
        'border border-stone-200 bg-white px-5 py-4 font-sans text-[#181513]',
        className,
      )}
      data-lwili-event-banner="true"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="border border-[#181513] bg-[#181513] px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
              {badge}
            </span>
            <p className="font-serif text-base font-normal text-[#181513] sm:text-lg">
              {featured.name}
            </p>
            <span className="text-xs tabular-nums text-[#78716c]">
              {dateRange}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-[#57534e]">
            {featured.description ||
              (featured.triggerMode === 'promo_code' && featured.promoCode
                ? `Utilisez le code ${featured.promoCode} lors de votre réservation directe.`
                : isDiscount
                  ? 'Tarif préférentiel appliqué automatiquement sur les nuits de cette période.'
                  : 'Tarif spécial événement appliqué sur cette période.')}
            {featured.minNights > 1
              ? ` · Séjour min. ${featured.minNights} nuits.`
              : ''}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {featured.triggerMode === 'promo_code' && featured.promoCode ? (
            onApplyPromoCode ? (
              <button
                className="inline-flex h-10 cursor-pointer items-center gap-2 border border-[#181513] bg-[#181513] px-4 text-xs font-medium uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#b45309] hover:border-[#b45309]"
                onClick={() => onApplyPromoCode(featured.promoCode!)}
                type="button"
              >
                <span>Code : {featured.promoCode}</span>
                <span>· Appliquer</span>
              </button>
            ) : (
              <Link
                className="inline-flex h-10 items-center gap-2 border border-[#181513] bg-[#181513] px-4 text-xs font-medium uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#b45309] hover:border-[#b45309]"
                search={{
                  promo: featured.promoCode,
                  checkIn: featured.startDate,
                }}
                to="/reservation"
              >
                <span>Code : {featured.promoCode}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )
          ) : (
            !onApplyPromoCode && (
              <Link
                className="inline-flex h-10 items-center gap-1.5 border border-stone-300 bg-[#faf8f5] px-4 text-xs font-medium uppercase tracking-[0.08em] text-[#181513] transition-colors hover:border-[#181513] hover:bg-white"
                search={{ checkIn: featured.startDate }}
                to="/reservation"
              >
                <span>Réserver sur ces dates</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )
          )}
        </div>
      </div>
    </section>
  )
}
