import { ArrowLeft, Banknote, Clock, CreditCard, Lock, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatXof, type PricingQuote } from '@/lib/booking/pricing'
import { LWILI_HOTEL_CONFIG } from '@/lib/booking/lwili-catalog'
import type { PaymentChoice } from './types'

interface Step5PaymentChoiceProps {
  selectedChoice: PaymentChoice
  quote: PricingQuote
  isSubmitting: boolean
  submitError: string | null
  onSelectChoice: (choice: PaymentChoice) => void
  onBack: () => void
  onConfirm: () => void
}

export function Step5PaymentChoice({
  selectedChoice,
  quote,
  isSubmitting,
  submitError,
  onSelectChoice,
  onBack,
  onConfirm,
}: Step5PaymentChoiceProps) {
  const options: Array<{
    value: PaymentChoice
    title: string
    badge: string
    amountLabel: string
    description: string
    icon: typeof Banknote
    holdNote?: string
  }> = [
    {
      value: 'pay_on_arrival',
      title: 'Payer à l’arrivée à la réception',
      badge: 'Recommandé · V1',
      amountLabel: '0 FCFA maintenant',
      description:
        'Réservez sans avance bancaire. Règlement sur place en espèces (FCFA/EUR), Mobile Money au guichet ou carte.',
      icon: Banknote,
    },
    {
      value: 'online_deposit',
      title: `Acompte en ligne (${quote.depositPercent} %)`,
      badge: 'Mobile Money · Orange / Moov',
      amountLabel: `${formatXof(quote.depositRequiredXof)} maintenant`,
      description: `Solde de ${formatXof(quote.balanceDueXof)} payable à l'arrivée. Intégration CinetPay / PayDunya.`,
      icon: Smartphone,
      holdNote: `Verrouillage garanti de la chambre pendant ${LWILI_HOTEL_CONFIG.holdDurationMinutes} minutes le temps du règlement.`,
    },
    {
      value: 'online_full',
      title: 'Paiement intégral en ligne (100 %)',
      badge: 'Mobile Money ou Carte',
      amountLabel: formatXof(quote.totalXof),
      description:
        'Réglez l’intégralité de votre séjour à l’avance pour un check-in express à votre arrivée à Dapoya.',
      icon: CreditCard,
      holdNote: `Verrouillage temporaire de ${LWILI_HOTEL_CONFIG.holdDurationMinutes} minutes pendant la validation du paiement.`,
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
          Choisissez votre mode de règlement
        </h2>
        <p className="mt-1.5 text-xs text-stone-600">
          Aucune donnée de carte bancaire n’est stockée sur nos serveurs.
        </p>
      </div>

      <div className="space-y-3">
        {options.map((opt) => {
          const Icon = opt.icon
          const isSelected = selectedChoice === opt.value
          return (
            <button
              className={cn(
                'flex w-full cursor-pointer items-start gap-4 rounded-none border p-4 text-left transition-colors',
                isSelected
                  ? 'border-[#181513] bg-[#faf8f5] ring-1 ring-[#181513]'
                  : 'border-stone-200 bg-white hover:border-stone-400',
              )}
              key={opt.value}
              onClick={() => onSelectChoice(opt.value)}
              type="button"
            >
              <div
                className={cn(
                  'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center border',
                  isSelected
                    ? 'border-[#b45309] bg-[#b45309] text-white'
                    : 'border-stone-200 bg-[#faf8f5] text-stone-600',
                )}
              >
                <Icon className="h-5 w-5" />
              </div>

              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-lg font-normal text-[#181513]">
                      {opt.title}
                    </span>
                    <span className="border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-stone-700">
                      {opt.badge}
                    </span>
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-[#b45309]">
                    {opt.amountLabel}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  {opt.description}
                </p>
                {opt.holdNote && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
                    <Clock className="h-3.5 w-3.5 text-[#b45309]" />
                    <span>{opt.holdNote}</span>
                  </p>
                )}
              </div>
            </button>
          )
        })}
      </div>

      {submitError && (
        <p className="border-l-2 border-rose-600 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {submitError}
        </p>
      )}

      <div className="flex flex-col gap-3 border-t border-stone-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button
          disabled={isSubmitting}
          onClick={onBack}
          type="button"
          variant="outline"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          <span>Récapitulatif</span>
        </Button>

        <Button
          disabled={isSubmitting}
          onClick={onConfirm}
          type="button"
          variant="terracotta"
        >
          <Lock className="mr-2 h-4 w-4" />
          <span>
            {isSubmitting
              ? 'Verrouillage de la chambre...'
              : 'Confirmer ma réservation'}
          </span>
        </Button>
      </div>
    </div>
  )
}
