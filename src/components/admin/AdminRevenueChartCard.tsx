import { useMemo, useState, type CSSProperties } from 'react'
import { Tabs } from '@base-ui/react/tabs'
import NumberFlow, { NumberFlowGroup } from '@number-flow/react'
import {
  areaY,
  barY,
  d3Curve,
  defineChart,
  group,
  lineY,
} from '@tanstack/charts'
import { crosshair } from '@tanstack/charts/crosshair'
import { Chart } from '@tanstack/charts/react/tooltip'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scalePoint } from '@tanstack/charts/scales/point'
import { tooltip } from '@tanstack/charts/tooltip'
import { curveMonotoneX } from 'd3-shape'
import {
  BarChart3,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { formatXof } from '@/lib/booking/pricing'
import {
  buildAdminRevenueSeries,
  formatCompactXofAxis,
  type RevenueGranularity,
  type RevenuePoint,
} from '@/lib/admin/revenue-series'
import type { AdminBookingItem, AdminPaymentRecord } from '@/lib/admin/types'

interface AdminRevenueChartCardProps {
  bookings: readonly AdminBookingItem[]
  payments: readonly AdminPaymentRecord[]
  todayIso: string
}

const GRANULARITY_OPTIONS: readonly {
  value: RevenueGranularity
  label: string
}[] = [
  { value: 'day', label: 'Jour' },
  { value: 'week', label: 'Semaine' },
  { value: 'month', label: 'Mois' },
  { value: 'year', label: 'Année' },
]

const CHART_SURFACE_STYLE: CSSProperties = {
  color: '#181513',
  ['--ts-chart-tooltip-background' as string]: '#ffffff',
  ['--ts-chart-tooltip-color' as string]: '#181513',
  ['--ts-chart-tooltip-border' as string]: '1px solid #181513',
  ['--ts-chart-tooltip-border-radius' as string]: '0px',
  ['--ts-chart-tooltip-shadow' as string]:
    '0 14px 28px -10px rgba(24, 21, 19, 0.18)',
  ['--ts-chart-tooltip-padding' as string]: '12px 14px',
  ['--ts-chart-tooltip-font' as string]:
    "12px/1.45 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  ['--ts-chart-tooltip-max-width' as string]: '280px',
}

interface GroupedRevenueBarRow {
  barKey: string
  label: string
  series: 'Réservé' | 'Encaissé'
  amountXof: number
  point: RevenuePoint
}

function renderRevenueTooltip(datum: RevenuePoint) {
  const remaining = Math.max(0, datum.bookedXof - datum.collectedXof)
  return (
    <div className="min-w-[215px] space-y-2 text-xs text-[#181513]">
      <p className="border-b border-stone-200 pb-1.5 font-semibold text-[#181513]">
        {datum.fullLabel}
      </p>
      <div className="space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#57534e]">
            <span className="h-2 w-2 bg-[#b45309]" />
            <span>Réservé ({datum.bookingsCount})</span>
          </span>
          <strong className="font-semibold text-[#181513]">
            {formatXof(datum.bookedXof)}
          </strong>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-[#57534e]">
            <span className="h-2 w-2 bg-[#047857]" />
            <span>Encaissé ({datum.paymentsCount})</span>
          </span>
          <strong className="font-semibold text-[#047857]">
            {formatXof(datum.collectedXof)}
          </strong>
        </div>
        {remaining > 0 && (
          <div className="flex items-center justify-between gap-4 border-t border-stone-200 pt-1.5 text-[11px] text-[#57534e]">
            <span>Solde à encaisser</span>
            <span className="font-medium text-[#92400e]">
              {formatXof(remaining)}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

function resolveNiceUpperBound(points: readonly RevenuePoint[]): number {
  let maxVal = 0
  for (const pt of points) {
    if (pt.bookedXof > maxVal) maxVal = pt.bookedXof
    if (pt.collectedXof > maxVal) maxVal = pt.collectedXof
  }
  if (maxVal <= 0) return 100_000
  return Math.ceil((maxVal * 1.15) / 10_000) * 10_000
}

export function AdminRevenueChartCard({
  bookings,
  payments,
  todayIso,
}: AdminRevenueChartCardProps) {
  const [granularity, setGranularity] = useState<RevenueGranularity>('month')
  const [chartMode, setChartMode] = useState<'area' | 'bar'>('area')
  const [focusedPoint, setFocusedPoint] = useState<RevenuePoint | null>(null)

  const series = useMemo(
    () => buildAdminRevenueSeries(bookings, payments, granularity, todayIso),
    [bookings, payments, granularity, todayIso],
  )

  const upperBound = useMemo(
    () => resolveNiceUpperBound(series.points),
    [series.points],
  )

  const groupedBarRows = useMemo<GroupedRevenueBarRow[]>(() => {
    const rows: GroupedRevenueBarRow[] = []
    for (const pt of series.points) {
      rows.push({
        barKey: `${pt.key}-booked`,
        label: pt.label,
        series: 'Réservé',
        amountXof: pt.bookedXof,
        point: pt,
      })
      rows.push({
        barKey: `${pt.key}-collected`,
        label: pt.label,
        series: 'Encaissé',
        amountXof: pt.collectedXof,
        point: pt,
      })
    }
    return rows
  }, [series.points])

  const areaChartDefinition = useMemo(() => {
    const smoothCurve = d3Curve(curveMonotoneX)
    const domainLabels = series.points.map((p) => p.label)
    return defineChart({
      marks: [
        areaY(series.points, {
          id: 'booked-area',
          x: 'label',
          y: 'bookedXof',
          fill: 'url(#lwili-revenue-terracotta)',
          fillOpacity: 1,
          curve: smoothCurve,
        }),
        lineY(series.points, {
          id: 'booked-line',
          x: 'label',
          y: 'bookedXof',
          key: 'key',
          stroke: '#b45309',
          strokeWidth: 2.25,
          lineCap: 'butt',
          points: true,
          curve: smoothCurve,
        }),
        lineY(series.points, {
          id: 'collected-line',
          x: 'label',
          y: 'collectedXof',
          key: (row) => `${row.key}-collected`,
          stroke: '#047857',
          strokeWidth: 2,
          strokeDasharray: '5 3',
          lineCap: 'butt',
          points: true,
          curve: smoothCurve,
        }),
        crosshair({
          x: {
            stroke: '#b45309',
            strokeOpacity: 0.45,
            strokeWidth: 1,
            strokeDasharray: '3 3',
          },
          y: false,
        }),
      ],
      scales: {
        x: {
          scale: () => scalePoint<string>().domain(domainLabels).padding(0.24),
        },
        y: {
          scale: () => scaleLinear().domain([0, upperBound]),
          nice: true,
          grid: true,
          axis: {
            ticks: {
              count: 4,
              format: (val: number) => formatCompactXofAxis(val),
            },
          },
        },
      },
      gradients: [
        {
          id: 'lwili-revenue-terracotta',
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1,
          stops: [
            { offset: 0, color: '#b45309', opacity: 0.24 },
            { offset: 1, color: '#b45309', opacity: 0.02 },
          ],
        },
      ],
      clip: true,
      theme: {
        foreground: '#181513',
        muted: '#57534e',
        grid: '#d6d3d1',
        background: 'transparent',
        palette: ['#b45309', '#047857'],
      },
      focus: 'group-x',
      maxFocusDistance: Number.POSITIVE_INFINITY,
      svgAnimation: true,
      tooltip: { use: tooltip },
    })
  }, [series.points, upperBound])

  const barChartDefinition = useMemo(() => {
    const domainLabels = series.points.map((p) => p.label)
    return defineChart({
      marks: [
        barY(groupedBarRows, {
          id: 'revenue-bars',
          x: 'label',
          y: 'amountXof',
          z: 'series',
          key: 'barKey',
          layout: group({ padding: 0.14 }),
          fill: (row) => (row.series === 'Réservé' ? '#b45309' : '#047857'),
          radius: 0,
          maxThickness: 22,
        }),
        crosshair({
          x: {
            band: {
              fill: '#b45309',
              fillOpacity: 0.07,
              radius: 0,
            },
          },
          y: false,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand<string>().domain(domainLabels).padding(0.26),
        },
        y: {
          scale: () => scaleLinear().domain([0, upperBound]),
          nice: true,
          grid: true,
          axis: {
            ticks: {
              count: 4,
              format: (val: number) => formatCompactXofAxis(val),
            },
          },
        },
      },
      theme: {
        foreground: '#181513',
        muted: '#57534e',
        grid: '#d6d3d1',
        background: 'transparent',
        palette: ['#b45309', '#047857'],
      },
      focus: 'group-x',
      maxFocusDistance: Number.POSITIVE_INFINITY,
      svgAnimation: true,
      tooltip: { use: tooltip },
    })
  }, [groupedBarRows, series.points, upperBound])

  const displayedBookedXof = focusedPoint
    ? focusedPoint.bookedXof
    : series.totalBookedXof
  const displayedCollectedXof = focusedPoint
    ? focusedPoint.collectedXof
    : series.totalCollectedXof
  const displayedContextLabel = focusedPoint
    ? focusedPoint.fullLabel
    : series.periodSummaryLabel

  const collectionRatePct =
    displayedBookedXof > 0
      ? Math.min(
          100,
          Math.round((displayedCollectedXof / displayedBookedXof) * 100),
        )
      : displayedCollectedXof > 0
        ? 100
        : 0

  const hasAnyRevenue =
    series.totalBookedXof > 0 || series.totalCollectedXof > 0

  return (
    <section
      aria-label="Analyse des revenus"
      className="border border-stone-200 bg-white"
    >
      {/* En-tête analytique + sélecteur de période (@base-ui/react Tabs) + bascule Courbe/Barres */}
      <div className="flex flex-col justify-between gap-4 px-5 py-5 sm:px-6 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-serif text-xl font-normal tracking-[-0.01em] text-[#181513] sm:text-2xl">
            Évolution des revenus
          </h2>
          <p className="mt-1 text-xs text-[#57534e]">
            {displayedContextLabel} · montants en francs CFA (XOF)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Tabs.Root
            onValueChange={(next) => {
              setFocusedPoint(null)
              setGranularity(next as RevenueGranularity)
            }}
            value={granularity}
          >
            <Tabs.List
              aria-label="Période des revenus"
              className="inline-flex divide-x divide-stone-300 border border-stone-300 bg-[#faf8f5]"
            >
              {GRANULARITY_OPTIONS.map((option) => (
                <Tabs.Tab
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center px-3.5 text-xs font-medium uppercase tracking-[0.09em] text-[#57534e] transition-colors hover:bg-stone-100 hover:text-[#181513] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309] data-[active]:bg-[#181513] data-[active]:text-white sm:px-4"
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.Root>

          <div
            aria-label="Type de graphique"
            className="inline-flex divide-x divide-stone-300 border border-stone-300 bg-[#faf8f5]"
            role="group"
          >
            <button
              aria-pressed={chartMode === 'area'}
              className={
                chartMode === 'area'
                  ? 'inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 bg-[#b45309] px-3 text-xs font-medium text-white transition-colors'
                  : 'inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-3 text-xs font-medium text-[#57534e] transition-colors hover:text-[#181513]'
              }
              onClick={() => setChartMode('area')}
              title="Vue courbe"
              type="button"
            >
              <TrendingUp className="h-4 w-4" />
              <span className="hidden sm:inline">Courbe</span>
            </button>
            <button
              aria-pressed={chartMode === 'bar'}
              className={
                chartMode === 'bar'
                  ? 'inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 bg-[#b45309] px-3 text-xs font-medium text-white transition-colors'
                  : 'inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 px-3 text-xs font-medium text-[#57534e] transition-colors hover:text-[#181513]'
              }
              onClick={() => setChartMode('bar')}
              title="Vue barres"
              type="button"
            >
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Barres</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bandeau métriques animées (@number-flow/react) — séparation tonale 1px sans cartes imbriquées */}
      <NumberFlowGroup>
        <div className="grid grid-cols-1 divide-y divide-stone-200 border-y border-stone-200 bg-[#fbf9f6] md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                <span className="h-2.5 w-2.5 shrink-0 bg-[#b45309]" />
                <span>
                  {focusedPoint ? 'Réservé (sélection)' : 'Revenus réservés'}
                </span>
              </span>
              {!focusedPoint && series.deltaBookedPct !== null && (
                <span
                  className={
                    series.deltaBookedPct >= 0
                      ? 'inline-flex items-center gap-1 text-xs font-medium tabular-nums text-[#047857]'
                      : 'inline-flex items-center gap-1 text-xs font-medium tabular-nums text-[#9f1239]'
                  }
                >
                  {series.deltaBookedPct >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {series.deltaBookedPct >= 0 ? '+' : ''}
                    {series.deltaBookedPct} %
                  </span>
                </span>
              )}
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#181513]">
              <NumberFlow
                locales="fr-FR"
                suffix=" FCFA"
                value={displayedBookedXof}
              />
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-[#57534e]">
              {focusedPoint
                ? `${focusedPoint.bookingsCount} réservation${focusedPoint.bookingsCount > 1 ? 's' : ''}`
                : `${series.totalBookingsCount} réservation${series.totalBookingsCount > 1 ? 's' : ''} sur la période`}
            </p>
          </div>

          <div className="px-5 py-4 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                <span className="h-2.5 w-2.5 shrink-0 bg-[#047857]" />
                <span>
                  {focusedPoint ? 'Encaissé (sélection)' : 'Revenus encaissés'}
                </span>
              </span>
              <span className="text-xs font-medium tabular-nums text-[#047857]">
                {collectionRatePct} % encaissé
              </span>
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#047857]">
              <NumberFlow
                locales="fr-FR"
                suffix=" FCFA"
                value={displayedCollectedXof}
              />
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-[#57534e]">
              {focusedPoint
                ? `${focusedPoint.paymentsCount} paiement${focusedPoint.paymentsCount > 1 ? 's' : ''} validé${focusedPoint.paymentsCount > 1 ? 's' : ''}`
                : `${series.totalPaymentsCount} paiement${series.totalPaymentsCount > 1 ? 's' : ''} confirmé${series.totalPaymentsCount > 1 ? 's' : ''}`}
            </p>
          </div>

          <div className="px-5 py-4 sm:px-6">
            <span className="block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
              {series.currentBucketLabel}
            </span>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#181513]">
              <NumberFlow
                locales="fr-FR"
                suffix=" FCFA"
                value={series.currentPeriodBookedXof}
              />
            </p>
            <p className="mt-0.5 text-xs tabular-nums text-[#57534e]">
              Encaissé :{' '}
              <strong className="font-medium text-[#181513]">
                {formatXof(series.currentPeriodCollectedXof)}
              </strong>
            </p>
          </div>
        </div>
      </NumberFlowGroup>

      {/* Surface graphique interactive (@tanstack/charts) */}
      <div className="px-3 pt-5 pb-4 sm:px-6" style={CHART_SURFACE_STYLE}>
        {chartMode === 'area' ? (
          <Chart
            ariaLabel={`Graphique en courbe des revenus par ${GRANULARITY_OPTIONS.find((g) => g.value === granularity)?.label.toLowerCase() ?? 'période'}`}
            definition={areaChartDefinition}
            height={290}
            idPrefix={`lwili-revenue-area-${granularity}`}
            initialWidth={760}
            onFocusChange={(point) => {
              setFocusedPoint(point ? point.datum : null)
            }}
            renderTooltipBody={({ primaryPoint, points }) => {
              const activePoint = primaryPoint ?? points[0]
              if (!activePoint) return null
              return renderRevenueTooltip(activePoint.datum)
            }}
          />
        ) : (
          <Chart
            ariaLabel={`Graphique en barres des revenus par ${GRANULARITY_OPTIONS.find((g) => g.value === granularity)?.label.toLowerCase() ?? 'période'}`}
            definition={barChartDefinition}
            height={290}
            idPrefix={`lwili-revenue-bar-${granularity}`}
            initialWidth={760}
            onFocusChange={(point) => {
              setFocusedPoint(point ? point.datum.point : null)
            }}
            renderTooltipBody={({ primaryPoint, points }) => {
              const activePoint = primaryPoint ?? points[0]
              if (!activePoint) return null
              return renderRevenueTooltip(activePoint.datum.point)
            }}
          />
        )}
      </div>

      {/* Légende & indication état vide */}
      <div className="flex flex-col justify-between gap-2 border-t border-stone-200 bg-[#faf8f5] px-5 py-3 text-xs text-[#57534e] sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 bg-[#b45309]" />
            <span>Revenus réservés (confirmés &amp; séjours)</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 bg-[#047857]" />
            <span>Revenus encaissés (caisse &amp; en ligne)</span>
          </span>
        </div>
        {!hasAnyRevenue && (
          <span>
            Aucun revenu enregistré sur cette période — les chiffres
            s’actualisent en direct dès qu’une réservation ou un paiement est
            validé.
          </span>
        )}
      </div>
    </section>
  )
}
