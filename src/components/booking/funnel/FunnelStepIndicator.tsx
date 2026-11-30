import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FunnelStep } from './types'

const STEPS: Array<{ step: FunnelStep; label: string; shortLabel: string }> = [
  { step: 1, label: 'Dates & Hôtes', shortLabel: 'Dates' },
  { step: 2, label: 'Chambre & Options', shortLabel: 'Chambre' },
  { step: 3, label: 'Coordonnées', shortLabel: 'Infos' },
  { step: 4, label: 'Récapitulatif', shortLabel: 'Récap' },
  { step: 5, label: 'Paiement', shortLabel: 'Paiement' },
  { step: 6, label: 'Confirmation', shortLabel: 'Confirmé' },
]

interface FunnelStepIndicatorProps {
  currentStep: FunnelStep
  onJumpToStep: (step: FunnelStep) => void
}

export function FunnelStepIndicator({
  currentStep,
  onJumpToStep,
}: FunnelStepIndicatorProps) {
  return (
    <nav
      aria-label="Étapes de réservation"
      className="mb-8 grid grid-cols-3 gap-2 border border-stone-200 bg-white p-2 sm:grid-cols-6"
    >
      {STEPS.map((item) => {
        const isDone = item.step < currentStep
        const isActive = item.step === currentStep
        const canClick = isDone && currentStep < 6

        return (
          <button
            className={cn(
              'flex items-center gap-2 rounded-none border px-2.5 py-2 text-left text-xs transition-colors',
              isActive
                ? 'border-[#181513] bg-[#181513] text-white'
                : isDone
                  ? 'cursor-pointer border-emerald-700/30 bg-emerald-50 text-emerald-900 hover:border-emerald-700'
                  : 'cursor-default border-stone-200 bg-[#faf8f5] text-stone-400',
            )}
            disabled={!canClick}
            key={item.step}
            onClick={() => canClick && onJumpToStep(item.step)}
            type="button"
          >
            <span
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center border text-[10px] font-semibold tabular-nums',
                isActive
                  ? 'border-amber-400 bg-amber-400 text-[#141210]'
                  : isDone
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-stone-300 text-stone-400',
              )}
            >
              {isDone ? <Check className="h-3 w-3" /> : item.step}
            </span>
            <span className="truncate font-medium">
              <span className="hidden xl:inline">{item.label}</span>
              <span className="xl:hidden">{item.shortLabel}</span>
            </span>
          </button>
        )
      })}
    </nav>
  )
}
