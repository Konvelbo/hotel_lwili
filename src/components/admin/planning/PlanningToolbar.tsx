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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="h-9 px-3 text-[11px]"
            onClick={onResetToday}
            variant="outline"
          >
            Aujourd’hui
          </Button>
          <div className="flex items-center">
            <Button
              aria-label="Période précédente"
              className="h-9 w-9 border border-stone-300"
              onClick={() => onShiftDays(-7)}
              size="icon"
              variant="ghost"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              aria-label="Période suivante"
              className="h-9 w-9 border border-l-0 border-stone-300"
              onClick={() => onShiftDays(7)}
              size="icon"
              variant="ghost"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <span className="ml-1 text-xs font-medium tabular-nums text-stone-600">
            À partir du <strong className="text-[#181513]">{startDateIso}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-stone-300">
            {([14, 30] as const).map((n) => (
              <button
                className={cn(
                  'h-9 cursor-pointer px-3 text-xs font-medium uppercase tracking-[0.08em] tabular-nums transition-colors',
                  daysCount === n
                    ? 'bg-[#181513] text-white'
                    : 'bg-white text-stone-600 hover:bg-stone-100',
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
            className="h-9 px-3.5 text-[11px]"
            onClick={onOpenNewBooking}
            variant="terracotta"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            <span>Réservation rapide</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-[11px] text-stone-600">
        <div className="flex flex-wrap items-center gap-4">
          {legend.map((item) => (
            <span className="inline-flex items-center gap-1.5" key={item.label}>
              <span className={cn('inline-block h-2.5 w-2.5', item.cls)} />
              <span>{item.label}</span>
            </span>
          ))}
        </div>
        <span className="text-stone-400">
          Cliquez sur une case vide pour réserver ou bloquer · Cliquez sur une barre pour agir
        </span>
      </div>
    </div>
  )
}
