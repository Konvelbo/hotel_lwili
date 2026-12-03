import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface PlanningToolbarProps {
  startDateIso: string
  daysCount: 14 | 30
  onChangeDaysCount: (days: 14 | 30) => void
  onShiftDays: (delta: number) => void
  onResetToday: () => void
  onOpenNewBooking: () => void
}

export function PlanningToolbar({
  startDateIso,
  daysCount,
  onChangeDaysCount,
  onShiftDays,
  onResetToday,
  onOpenNewBooking,
}: PlanningToolbarProps) {
  const legend = [
    { label: 'En attente', cls: 'bg-amber-500' },
    { label: 'Confirmée', cls: 'bg-emerald-600' },
    { label: 'Arrivé', cls: 'bg-sky-600' },
    { label: 'Terminée', cls: 'bg-stone-500' },
    { label: 'Bloquée', cls: 'bg-violet-600' },
  ]

  return (
    <div className="space-y-3 border border-stone-200 bg-white p-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="h-10 px-3 text-xs"
            onClick={onResetToday}
            variant="outline"
          >
            Aujourd’hui
          </Button>
          <div className="flex items-center">
            <Button
              aria-label="Période précédente"
              className="h-10 w-10 border border-stone-300"
              onClick={() => onShiftDays(-7)}
              size="icon"
              variant="ghost"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              aria-label="Période suivante"
              className="h-10 w-10 border border-l-0 border-stone-300"
              onClick={() => onShiftDays(7)}
              size="icon"
              variant="ghost"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <span className="text-xs font-medium tabular-nums text-[#57534e]">
            À partir du <strong className="text-[#181513]">{startDateIso}</strong>
          </span>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="grid grid-cols-2 border border-stone-300 sm:flex">
            {([14, 30] as const).map((n) => (
              <button
                className={cn(
                  'h-10 cursor-pointer px-3 text-xs font-medium uppercase tracking-[0.08em] tabular-nums transition-colors',
                  daysCount === n
                    ? 'bg-[#181513] text-white'
                    : 'bg-white text-[#57534e] hover:bg-stone-100',
                )}
                key={n}
                onClick={() => onChangeDaysCount(n)}
                type="button"
              >
                {n} jours
              </button>
            ))}
          </div>

          <Button
            className="h-10 w-full px-3.5 text-xs sm:w-auto"
            onClick={onOpenNewBooking}
            variant="terracotta"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            <span>Réservation rapide</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-[#57534e]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {legend.map((item) => (
            <span className="inline-flex items-center gap-1.5" key={item.label}>
              <span className={cn('inline-block h-2.5 w-2.5', item.cls)} />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
        <span className="text-[#57534e]">
          Touchez une case vide pour réserver ou bloquer · Touchez une barre pour agir
        </span>
      </div>
    </div>
  )
}
