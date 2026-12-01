import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FunnelStep } from './types'

const STEPS: Array<{ step: FunnelStep; label: string; shortLabel: string }> = [
  { step: 1, label: 'Séjour & Chambre', shortLabel: 'Séjour' },
  { step: 2, label: 'Coordonnées & Règlement', shortLabel: 'Infos' },
  { step: 3, label: 'Confirmation', shortLabel: 'Validé' },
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
      className="mb-8 grid grid-cols-3 divide-x divide-stone-200 border border-stone-200 bg-white"
    >
      {STEPS.map((item) => {
        const isDone = item.step < currentStep
        const isActive = item.step === currentStep
        const canClick = isDone && currentStep < 3

        return (
          <button
            aria-current={isActive ? 'step' : undefined}
            className={cn(
              'relative flex min-h-[52px] items-center gap-2.5 rounded-none px-3 py-3 text-left text-xs transition-colors duration-200 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309] sm:px-5',
              isActive
                ? 'bg-[#181513] text-white'
                : isDone
                  ? 'cursor-pointer bg-[#faf8f5] text-[#181513] hover:bg-stone-100'
                  : 'cursor-default bg-white text-[#57534e]',
            )}
            disabled={!canClick}
            key={item.step}
            onClick={() => canClick && onJumpToStep(item.step)}
            type="button"
          >
            <span
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center border text-[11px] font-semibold tabular-nums',
                isActive
                  ? 'border-[#fcd34d] bg-[#fcd34d] text-[#141210]'
                  : isDone
                    ? 'border-[#047857] bg-[#047857] text-white'
                    : 'border-stone-300 bg-[#faf8f5] text-[#57534e]',
              )}
            >
              {isDone ? <Check className="h-3.5 w-3.5" /> : item.step}
            </span>

            <span className="truncate font-medium tracking-[0.02em]">
              <span className="hidden sm:inline">{item.label}</span>
              <span className="sm:hidden">{item.shortLabel}</span>
            </span>

            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute inset-x-0 bottom-0 h-[2px]',
                isActive
                  ? 'bg-[#b45309]'
                  : isDone
                    ? 'bg-[#047857]'
                    : 'bg-transparent',
              )}
            />
          </button>
        )
      })}
    </nav>
  )
}
