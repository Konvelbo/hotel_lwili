import { useMemo, useState, type CSSProperties } from 'react'
import { Tabs } from '@base-ui/react/tabs'
import NumberFlow, { NumberFlowGroup } from '@number-flow/react'
import {
  areaY,
  barY,
  d3Curve,
  defineChart,
  lineY,
} from '@tanstack/charts'
import { crosshair } from '@tanstack/charts/crosshair'
import { decorative } from '@tanstack/charts/mark/decorative'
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

type RevenueMetric = 'booked' | 'collected'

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
}

function renderRevenueTooltip(
  datum: RevenuePoint,
  activeMetric: RevenueMetric,
) {
  const remaining = Math.max(0, datum.bookedXof - datum.collectedXof)
  return (
    <div className="w-[258px] border border-stone-700 bg-[#141210] px-4 py-3 font-sans text-xs text-white shadow-[0_18px_36px_-10px_rgba(20,18,16,0.45)]">
      <p className="border-b border-white/15 pb-2 font-semibold tracking-[0.01em] text-[#faf8f5]">
        {datum.fullLabel}
      </p>
      <div className="mt-2.5 space-y-1.5 tabular-nums">
        <div
          className={
            activeMetric === 'booked'
              ? 'flex items-center justify-between gap-3 bg-white/[0.07] px-2 py-1.5'
              : 'flex items-center justify-between gap-3 px-2 py-1'
          }
        >
          <span className="inline-flex items-center gap-2 text-stone-300">
            <span className="h-2.5 w-2.5 shrink-0 bg-[#d97706]" />
            <span>Réservé ({datum.bookingsCount})</span>
          </span>
          <strong className="whitespace-nowrap font-semibold text-white">
            {formatXof(datum.bookedXof)}
          </strong>
        </div>
        <div
          className={
            activeMetric === 'collected'
              ? 'flex items-center justify-between gap-3 bg-white/[0.07] px-2 py-1.5'
              : 'flex items-center justify-between gap-3 px-2 py-1'
          }
        >
          <span className="inline-flex items-center gap-2 text-stone-300">
            <span className="h-2.5 w-2.5 shrink-0 bg-[#34d399]" />
            <span>Encaissé ({datum.paymentsCount})</span>
          </span>
          <strong className="whitespace-nowrap font-semibold text-[#6ee7b7]">
            {formatXof(datum.collectedXof)}
          </strong>
        </div>
        {remaining > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-white/15 px-2 pt-2 text-[11px] text-stone-300">
            <span>Solde à encaisser</span>
            <span className="whitespace-nowrap font-semibold text-[#fcd34d]">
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
  const [activeMetric, setActiveMetric] = useState<RevenueMetric>('booked')
  const [focusedPoint, setFocusedPoint] = useState<RevenuePoint | null>(null)

  const series = useMemo(
    () => buildAdminRevenueSeries(bookings, payments, granularity, todayIso),
    [bookings, payments, granularity, todayIso],
  )

  const upperBound = useMemo(
    () => resolveNiceUpperBound(series.points),
    [series.points],
  )

  const activeColor = activeMetric === 'booked' ? '#b45309' : '#047857'
  const secondaryColor = activeMetric === 'booked' ? '#047857' : '#b45309'
  const activeField: 'bookedXof' | 'collectedXof' =
    activeMetric === 'booked' ? 'bookedXof' : 'collectedXof'
  const secondaryField: 'bookedXof' | 'collectedXof' =
    activeMetric === 'booked' ? 'collectedXof' : 'bookedXof'

  const areaChartDefinition = useMemo(() => {
    const smoothCurve = d3Curve(curveMonotoneX)
    const domainLabels = series.points.map((p) => p.label)
    const gradientId =
      activeMetric === 'booked'
        ? 'lwili-revenue-terracotta'
        : 'lwili-revenue-emerald'

    return defineChart({
      marks: [
        decorative(
          areaY(series.points, {
            id: 'primary-revenue-area',
            x: 'label',
            y: activeField,
            fill: `url(#${gradientId})`,
            fillOpacity: 1,
            curve: smoothCurve,
          }),
        ),
        decorative(
          lineY(series.points, {
            id: 'secondary-revenue-line',
            x: 'label',
            y: secondaryField,
            stroke: secondaryColor,
            strokeWidth: 1.5,
            strokeOpacity: 0.5,
            strokeDasharray: '4 4',
            lineCap: 'butt',
            curve: smoothCurve,
          }),
        ),
        lineY(series.points, {
          id: 'primary-revenue-line',
          x: 'label',
          y: activeField,
          key: 'key',
          stroke: activeColor,
          strokeWidth: 2.25,
          lineCap: 'butt',
          points: true,
          curve: smoothCurve,
        }),
        crosshair({
          x: {
            stroke: activeColor,
            strokeOpacity: 0.45,
            strokeWidth: 1,
            strokeDasharray: '3 3',
          },
          y: false,
        }),
      ],
      scales: {
        x: {
          scale: scalePoint<string>().domain(domainLabels).padding(0.28),
          axis: {
            line: { stroke: '#d6d3d1', strokeWidth: 1 },
          },
        },
        y: {
          scale: scaleLinear().domain([0, upperBound]),
          nice: true,
          grid: { stroke: '#e7e5e4', strokeWidth: 1 },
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
          id: gradientId,
          x1: 0,
          y1: 0,
          x2: 0,
          y2: 1,
          stops: [
            { offset: 0, color: activeColor, opacity: 0.24 },
            { offset: 1, color: activeColor, opacity: 0.02 },
          ],
        },
      ],
      margin: { top: 14 },
      clip: true,
      theme: {
        foreground: '#181513',
        muted: '#57534e',
        grid: '#e7e5e4',
        background: 'transparent',
        palette: [activeColor, secondaryColor],
      },
      focus: 'nearest-x',
      focusRing: {
        radius: 5,
        fill: '#ffffff',
        stroke: activeColor,
        strokeWidth: 2.5,
      },
      maxFocusDistance: Number.POSITIVE_INFINITY,
      svgAnimation: true,
      tooltip: {
        use: tooltip,
        placement: ['right', 'left'],
        offset: 18,
        anchor: (points, { plot }) => {
          const primary = points[0]
          if (!primary) return null
          const minY = plot.y + 76
          const maxY = Math.max(minY, plot.y + plot.height - 76)
          return {
            x: primary.x,
            y: Math.max(minY, Math.min(primary.y, maxY)),
          }
        },
      },
    })
  }, [
    activeColor,
    activeField,
    activeMetric,
    secondaryColor,
    secondaryField,
    series.points,
    upperBound,
  ])

  const barChartDefinition = useMemo(() => {
    const domainLabels = series.points.map((p) => p.label)
    const maxThickness = granularity === 'year' ? 52 : 36

    return defineChart({
      marks: [
        crosshair({
          x: {
            band: {
              fill: '#181513',
              fillOpacity: 0.045,
              radius: 0,
            },
          },
          y: false,
        }),
        barY(series.points, {
          id: 'revenue-bars',
          x: 'label',
          y: activeField,
          key: 'key',
          fill: activeColor,
          fillOpacity: 0.9,
          radius: 0,
          maxThickness,
          states: [
            {
              when: { focus: 'primary' },
              style: { fillOpacity: 1 },
            },
            {
              when: { focus: 'unmatched' },
              style: { fillOpacity: 0.45 },
            },
          ],
        }),
      ],
      scales: {
        x: {
          scale: scaleBand<string>().domain(domainLabels).padding(0.32),
          axis: {
            line: { stroke: '#d6d3d1', strokeWidth: 1 },
          },
        },
        y: {
          scale: scaleLinear().domain([0, upperBound]),
          nice: true,
          grid: { stroke: '#e7e5e4', strokeWidth: 1 },
          axis: {
            ticks: {
              count: 4,
              format: (val: number) => formatCompactXofAxis(val),
            },
          },
        },
      },
      margin: { top: 14 },
      theme: {
        foreground: '#181513',
        muted: '#57534e',
        grid: '#e7e5e4',
        background: 'transparent',
        palette: [activeColor],
      },
      focus: 'nearest-x',
      focusRing: false,
      maxFocusDistance: Number.POSITIVE_INFINITY,
      svgAnimation: true,
      tooltip: {
        use: tooltip,
        placement: ['right', 'left'],
        offset: Math.round(maxThickness / 2) + 12,
        anchor: (points, { plot }) => {
          const primary = points[0]
          if (!primary) return null
          const minY = plot.y + 76
          const maxY = Math.max(minY, plot.y + plot.height - 76)
          return {
            x: primary.x,
            y: Math.max(minY, Math.min(primary.y + 28, maxY)),
          }
        },
      },
    })
  }, [activeColor, activeField, granularity, series.points, upperBound])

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
      <div className="flex flex-col justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5 lg:flex-row lg:items-center">
        <div>
          <h2 className="font-serif text-xl font-normal tracking-[-0.01em] text-[#181513] sm:text-2xl">
            Évolution des revenus
          </h2>
          <p className="mt-1 text-xs text-[#57534e]">
            {displayedContextLabel} · montants en francs CFA (XOF)
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
          <Tabs.Root
            className="w-full sm:w-auto"
            onValueChange={(next) => {
              setFocusedPoint(null)
              setGranularity(next as RevenueGranularity)
            }}
            value={granularity}
          >
            <Tabs.List
              aria-label="Période des revenus"
              className="grid w-full grid-cols-4 divide-x divide-stone-300 border border-stone-300 bg-[#faf8f5] sm:inline-flex sm:w-auto"
            >
              {GRANULARITY_OPTIONS.map((option) => (
                <Tabs.Tab
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center px-2 text-xs font-medium uppercase tracking-[0.06em] text-[#57534e] transition-colors hover:bg-stone-100 hover:text-[#181513] focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309] data-[active]:bg-[#181513] data-[active]:text-white sm:px-4 sm:tracking-[0.09em]"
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
            className="grid w-full grid-cols-2 divide-x divide-stone-300 border border-stone-300 bg-[#faf8f5] sm:inline-flex sm:w-auto"
            role="group"
          >
            <button
              aria-pressed={chartMode === 'area'}
              className={
                chartMode === 'area'
                  ? 'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 bg-[#b45309] px-3 text-xs font-medium text-white transition-colors'
                  : 'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 px-3 text-xs font-medium text-[#57534e] transition-colors hover:text-[#181513]'
              }
              onClick={() => setChartMode('area')}
              title="Vue courbe"
              type="button"
            >
              <TrendingUp className="h-4 w-4" />
              <span>Courbe</span>
            </button>
            <button
              aria-pressed={chartMode === 'bar'}
              className={
                chartMode === 'bar'
                  ? 'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 bg-[#b45309] px-3 text-xs font-medium text-white transition-colors'
                  : 'inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 px-3 text-xs font-medium text-[#57534e] transition-colors hover:text-[#181513]'
              }
              onClick={() => setChartMode('bar')}
              title="Vue barres"
              type="button"
            >
              <BarChart3 className="h-4 w-4" />
              <span>Barres</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bandeau métriques interactives (@number-flow/react) — cliquez Réservé / Encaissé pour basculer la série */}
      <NumberFlowGroup>
        <div className="grid grid-cols-1 divide-y divide-stone-200 border-y border-stone-200 bg-[#faf8f5] md:grid-cols-3 md:divide-x md:divide-y-0">
          <button
            aria-pressed={activeMetric === 'booked'}
            className={
              activeMetric === 'booked'
                ? 'cursor-pointer bg-white px-5 py-4 text-left shadow-[inset_0_-3px_0_0_#b45309] transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309] sm:px-6'
                : 'cursor-pointer bg-[#faf8f5] px-5 py-4 text-left transition-colors hover:bg-white/80 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309] sm:px-6'
            }
            onClick={() => setActiveMetric('booked')}
            type="button"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                <span className="h-2.5 w-2.5 shrink-0 bg-[#b45309]" />
                <span>
                  {focusedPoint ? 'Réservé (sélection)' : 'Revenus réservés'}
                </span>
              </span>
              {!focusedPoint && series.deltaBookedPct !== null ? (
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
              ) : activeMetric === 'booked' ? (
                <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#b45309]">
                  Affiché
                </span>
              ) : null}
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
          </button>

          <button
            aria-pressed={activeMetric === 'collected'}
            className={
              activeMetric === 'collected'
                ? 'cursor-pointer bg-white px-5 py-4 text-left shadow-[inset_0_-3px_0_0_#047857] transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#047857] sm:px-6'
                : 'cursor-pointer bg-[#faf8f5] px-5 py-4 text-left transition-colors hover:bg-white/80 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#047857] sm:px-6'
            }
            onClick={() => setActiveMetric('collected')}
            type="button"
          >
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
          </button>

          <div className="bg-[#fbf9f6] px-5 py-4 sm:px-6">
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
      <div className="px-3 pt-4 pb-4 sm:px-6" style={CHART_SURFACE_STYLE}>
        {chartMode === 'area' ? (
          <Chart
            ariaLabel={`Graphique en courbe des revenus par ${GRANULARITY_OPTIONS.find((g) => g.value === granularity)?.label.toLowerCase() ?? 'période'}`}
            definition={areaChartDefinition}
            height={305}
            idPrefix={`lwili-revenue-area-${granularity}-${activeMetric}`}
            initialWidth={760}
            onFocusChange={(point) => {
              setFocusedPoint(point ? point.datum : null)
            }}
            renderTooltipBody={({ primaryPoint, points }) => {
              const activePoint = primaryPoint ?? points[0]
              if (!activePoint) return null
              return renderRevenueTooltip(activePoint.datum, activeMetric)
            }}
          />
        ) : (
          <Chart
            ariaLabel={`Graphique en barres des revenus par ${GRANULARITY_OPTIONS.find((g) => g.value === granularity)?.label.toLowerCase() ?? 'période'}`}
            definition={barChartDefinition}
            height={305}
            idPrefix={`lwili-revenue-bar-${granularity}`}
            initialWidth={760}
            onFocusChange={(point) => {
              setFocusedPoint(point ? point.datum : null)
            }}
            renderTooltipBody={({ primaryPoint, points }) => {
              const activePoint = primaryPoint ?? points[0]
              if (!activePoint) return null
              return renderRevenueTooltip(activePoint.datum, activeMetric)
            }}
          />
        )}
      </div>

      {/* Légende & indication interactive */}
      <div className="flex flex-col justify-between gap-2 border-t border-stone-200 bg-[#faf8f5] px-5 py-3 text-xs text-[#57534e] sm:flex-row sm:items-center sm:px-6">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <button
            className={
              activeMetric === 'booked'
                ? 'inline-flex cursor-pointer items-center gap-2 font-medium text-[#181513]'
                : 'inline-flex cursor-pointer items-center gap-2 text-[#57534e] transition-colors hover:text-[#181513]'
            }
            onClick={() => setActiveMetric('booked')}
            type="button"
          >
            <span className="h-2.5 w-2.5 bg-[#b45309]" />
            <span>Revenus réservés (confirmés &amp; séjours)</span>
          </button>
          <button
            className={
              activeMetric === 'collected'
                ? 'inline-flex cursor-pointer items-center gap-2 font-medium text-[#181513]'
                : 'inline-flex cursor-pointer items-center gap-2 text-[#57534e] transition-colors hover:text-[#181513]'
            }
            onClick={() => setActiveMetric('collected')}
            type="button"
          >
            <span className="h-2.5 w-2.5 bg-[#047857]" />
            <span>Revenus encaissés (caisse &amp; en ligne)</span>
          </button>
        </div>
        {!hasAnyRevenue ? (
          <span>
            Aucun revenu enregistré sur cette période — les chiffres
            s’actualisent en direct dès qu’une réservation ou un paiement est
            validé.
          </span>
        ) : (
          <span className="text-[11px] text-[#57534e]">
            Cliquez sur Réservé ou Encaissé pour basculer la série
          </span>
        )}
      </div>
    </section>
  )
}
