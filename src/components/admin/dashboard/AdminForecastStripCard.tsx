import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { ArrowUpRight, CalendarRange, Tag } from 'lucide-react'
import type { DailyOccupancyForecastPoint } from '@/lib/admin/kpi'
import { cn } from '@/lib/utils'

interface AdminForecastStripCardProps {
  portalSlug: string
  forecast14d: readonly DailyOccupancyForecastPoint[]
}

export function AdminForecastStripCard({
  portalSlug,
  forecast14d,
}: AdminForecastStripCardProps) {
  const [horizon, setHorizon] = useState<7 | 14>(14)
  const [selectedIso, setSelectedIso] = useState<string>(
    forecast14d[0]?.dateIso ?? '',
  )

  const visibleDays = forecast14d.slice(0, horizon)
  const selectedDay =
    visibleDays.find((d) => d.dateIso === selectedIso) ?? visibleDays[0]

  const avgForecastPct =
    visibleDays.length > 0
      ? Math.round(
          visibleDays.reduce((sum, d) => sum + d.occupancyPct, 0) /
            visibleDays.length,
        )
      : 0

  const quietDaysCount = visibleDays.filter((d) => d.occupancyPct < 40).length

  return (
    <section
      aria-labelledby="forecast-heading"
      className="border border-stone-200 bg-white"
    >
      {/* En-tête */}
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2
            id="forecast-heading"
            className="font-serif text-xl font-normal tracking-[-0.01em] text-[#181513]"
          >
            Prévision d’occupation à {horizon} jours
          </h2>
          <p className="mt-0.5 text-xs tabular-nums text-[#57534e]">
            Occupation moyenne projetée :{' '}
            <strong className="font-semibold text-[#181513]">
              {avgForecastPct} %
            </strong>
            {quietDaysCount > 0 && (
              <>
                {' · '}
                {quietDaysCount} jour{quietDaysCount > 1 ? 's' : ''} calme
                {quietDaysCount > 1 ? 's' : ''} (&lt; 40 %) à stimuler
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            aria-label="Horizon de prévision"
            className="inline-flex border border-stone-300 bg-[#faf8f5]"
            role="group"
          >
            {([7, 14] as const).map((days) => (
              <button
                aria-pressed={horizon === days}
                className={cn(
                  'h-9 cursor-pointer px-3.5 text-xs font-medium uppercase tracking-[0.08em] tabular-nums transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309]',
                  horizon === days
                    ? 'bg-[#181513] text-white'
                    : 'text-[#57534e] hover:text-[#181513]',
                )}
                key={days}
                onClick={() => setHorizon(days)}
                type="button"
              >
                {days} jours
              </button>
            ))}
          </div>

          <Link
            className="inline-flex h-9 items-center gap-1.5 border border-stone-300 bg-white px-3 text-xs font-medium text-[#181513] transition-colors hover:border-[#b45309] hover:text-[#b45309]"
            params={{ portalSlug }}
            to="/$portalSlug/admin/evenements"
          >
            <Tag className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Programmer une offre</span>
          </Link>

          <Link
            className="inline-flex h-9 items-center gap-1 border border-stone-300 bg-white px-3 text-xs font-medium text-[#181513] transition-colors hover:border-[#181513]"
            params={{ portalSlug }}
            to="/$portalSlug/admin/planning"
          >
            <CalendarRange className="h-3.5 w-3.5 text-[#57534e]" />
            <span>Planning</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Grille de colonnes prévisionnelles (bandeau glissant tactile sur mobile, grille complète dès sm) */}
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <p className="mb-2 text-xs text-[#57534e] sm:hidden">
          Faites glisser horizontalement pour parcourir les {horizon} jours et
          touchez une journée pour le détail.
        </p>
        <div
          className={cn(
            'flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2 sm:grid sm:overflow-visible sm:pb-0',
            horizon === 7
              ? 'sm:grid-cols-7'
              : 'sm:grid-cols-7 lg:grid-cols-14',
          )}
        >
          {visibleDays.map((day) => {
            const isSelected = selectedDay?.dateIso === day.dateIso
            const barColor =
              day.occupancyPct >= 75
                ? 'bg-[#b45309]'
                : day.occupancyPct >= 40
                  ? 'bg-[#181513]'
                  : 'bg-stone-400'

            return (
              <button
                aria-label={`${day.weekdayShort} ${day.shortDate} : ${day.occupancyPct} % d’occupation (${day.occupiedCount} sur ${day.sellableCount} chambres)`}
                className={cn(
                  'group flex min-w-[82px] shrink-0 snap-start cursor-pointer flex-col border p-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] sm:min-w-0',
                  isSelected
                    ? 'border-[#b45309] bg-[#faf8f5]'
                    : day.isWeekend
                      ? 'border-stone-200 bg-[#fbf9f6] hover:border-stone-400'
                      : 'border-stone-200 bg-white hover:border-stone-400',
                )}
                key={day.dateIso}
                onClick={() => setSelectedIso(day.dateIso)}
                onMouseEnter={() => setSelectedIso(day.dateIso)}
                type="button"
              >
                <div className="flex items-center justify-between gap-1 text-xs tabular-nums">
                  <span
                    className={cn(
                      'font-medium uppercase tracking-[0.04em]',
                      day.isToday ? 'text-[#b45309]' : 'text-[#57534e]',
                    )}
                  >
                    {day.weekdayShort}
                  </span>
                  <span className="font-semibold text-[#181513]">
                    {day.dayNum}
                  </span>
                </div>

                {/* Barre verticale 0px */}
                <div className="mt-2.5 flex h-20 w-full items-end border-b border-stone-200 bg-stone-100/80">
                  <div
                    className={cn(
                      'w-full transition-[height] duration-200',
                      barColor,
                    )}
                    style={{
                      height: `${Math.max(day.occupancyPct > 0 ? 8 : 0, day.occupancyPct)}%`,
                    }}
                  />
                </div>

                <div className="mt-2 flex items-baseline justify-between gap-1 tabular-nums">
                  <span className="text-xs font-semibold text-[#181513]">
                    {day.occupancyPct}%
                  </span>
                  <span className="text-xs text-[#57534e]">
                    {day.occupiedCount}/{day.sellableCount}
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        {/* Barre de détail du jour sélectionné */}
        {selectedDay && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 bg-[#faf8f5] px-4 py-3 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <span className="font-semibold text-[#181513]">
                {selectedDay.isToday ? 'Aujourd’hui · ' : ''}
                {selectedDay.weekdayShort} {selectedDay.shortDate}
              </span>
              <span className="text-[#57534e]">
                Occupation :{' '}
                <strong className="text-[#181513]">
                  {selectedDay.occupiedCount} / {selectedDay.sellableCount} ch. (
                  {selectedDay.occupancyPct} %)
                </strong>
              </span>
              <span className="text-[#57534e]">
                Arrivées :{' '}
                <strong className="text-[#047857]">
                  {selectedDay.arrivalsCount}
                </strong>
              </span>
              <span className="text-[#57534e]">
                Départs :{' '}
                <strong className="text-[#181513]">
                  {selectedDay.departuresCount}
                </strong>
              </span>
              {selectedDay.blockedCount > 0 && (
                <span className="text-[#57534e]">
                  Bloquées :{' '}
                  <strong className="text-[#b45309]">
                    {selectedDay.blockedCount}
                  </strong>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#57534e]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-[#b45309]" />
                <span>Forte (&ge; 75 %)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-[#181513]" />
                <span>Modérée (40–74 %)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-stone-400" />
                <span>Calme (&lt; 40 %)</span>
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
