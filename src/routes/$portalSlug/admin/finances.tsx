import { Link, createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  BedDouble,
  CreditCard,
  FileSpreadsheet,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminRevenueChartCard } from '@/components/admin/AdminRevenueChartCard'
import { AdminForecastStripCard } from '@/components/admin/dashboard/AdminForecastStripCard'
import { formatXof } from '@/lib/booking/pricing'
import {
  DASHBOARD_PERIOD_OPTIONS,
  computeAdminDashboardAnalytics,
  formatIsoDateFrShort,
  type DashboardPeriod,
} from '@/lib/admin/kpi'
import { useAdminStore } from '@/lib/admin/admin-store'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/$portalSlug/admin/finances')({
  component: AdminFinancesPage,
})

function DeltaBadge({
  value,
  suffix = '%',
}: {
  value: number | null
  suffix?: string
}) {
  if (value === null) return null
  const positive = value >= 0
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums',
        positive ? 'text-[#047857]' : 'text-[#9f1239]',
      )}
    >
      {positive ? (
        <TrendingUp className="h-3 w-3" />
      ) : (
        <TrendingDown className="h-3 w-3" />
      )}
      <span>
        {positive ? '+' : ''}
        {value} {suffix}
      </span>
    </span>
  )
}

function AdminFinancesPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const [period, setPeriod] = useState<DashboardPeriod>('month')

  const isManager =
    !store.currentUserRole ||
    store.currentUserRole === 'manager' ||
    store.currentUserRole === 'super_admin'

  const analytics = useMemo(
    () =>
      computeAdminDashboardAnalytics({
        rooms: store.rooms,
        bookings: store.bookings,
        payments: store.payments,
        blocks: store.blocks,
        period,
      }),
    [store.rooms, store.bookings, store.payments, store.blocks, period],
  )

  // Accès strictement réservé au Gérant / Propriétaire
  if (!isManager) {
    return (
      <div className="mx-auto max-w-xl border border-stone-200 bg-white p-8 font-sans">
        <div className="mb-4 flex h-11 w-11 items-center justify-center border border-amber-300 bg-amber-50 text-[#b45309]">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h1 className="font-serif text-2xl font-normal text-[#181513]">
          Accès réservé au Gérant / Propriétaire
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
          Les indicateurs financiers globaux, les revenus, les prévisions
          d’occupation et les analyses de rentabilité sont réservés à la
          direction.
        </p>
        <div className="mt-5">
          <Button asChild className="h-11" variant="default">
            <Link params={{ portalSlug }} to="/$portalSlug/admin">
              <ArrowLeft className="mr-2 h-4 w-4" />
              <span>Retour au tableau de bord Réception</span>
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  const { kpis } = analytics

  return (
    <div className="space-y-6 font-sans">
      {/* En-tête Direction + sélecteur de période */}
      <header className="border border-stone-200 bg-white">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
          <div>
            <nav
              aria-label="Fil d'Ariane"
              className="mb-1.5 flex items-center gap-2 text-xs text-[#57534e]"
            >
              <span>Administration</span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[#181513]">
                Performances &amp; Finances
              </span>
            </nav>
            <h1 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] text-balance sm:text-3xl">
              Performances &amp; Finances
            </h1>
            <p className="mt-1 text-xs tabular-nums text-[#57534e]">
              {store.hotelName} · Période analysée :{' '}
              <strong className="font-medium text-[#181513]">
                {formatIsoDateFrShort(analytics.range.startIso)} au{' '}
                {formatIsoDateFrShort(analytics.range.endIso)}
              </strong>{' '}
              · Ouagadougou (UTC+0)
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <Button asChild className="h-11 w-full sm:w-auto" size="sm" variant="terracotta">
              <Link params={{ portalSlug }} to="/$portalSlug/admin/equipe">
                <FileSpreadsheet className="mr-1.5 h-4 w-4" />
                <span>Exports CSV &amp; PDF</span>
              </Link>
            </Button>
            <Button asChild className="h-11 w-full sm:w-auto" size="sm" variant="outline">
              <Link params={{ portalSlug }} to="/$portalSlug/admin/paiements">
                <CreditCard className="mr-1.5 h-4 w-4" />
                <span>Journal des paiements</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Barre inférieure : sélecteur de période global */}
        <div className="flex flex-col gap-3 border-t border-stone-200 bg-[#fbf9f6] px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6">
          <div
            aria-label="Période d’analyse financière"
            className="grid w-full grid-cols-2 gap-px border border-stone-300 bg-stone-200 sm:inline-flex sm:w-auto sm:gap-0 sm:divide-x sm:divide-stone-200 sm:bg-white"
            role="group"
          >
            {DASHBOARD_PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.value
              return (
                <button
                  aria-pressed={active}
                  className={cn(
                    'min-h-[40px] cursor-pointer px-3 py-2 text-xs font-medium transition-colors duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309] sm:h-9 sm:px-3.5 sm:py-0',
                    active
                      ? 'bg-[#181513] text-white'
                      : 'bg-white text-[#57534e] hover:bg-[#faf8f5] hover:text-[#181513]',
                  )}
                  key={opt.value}
                  onClick={() => setPeriod(opt.value)}
                  type="button"
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <span className="text-xs text-[#57534e]">
            Vue réservée au Gérant / Propriétaire
          </span>
        </div>
      </header>

      {/* Bandeau unifié des 5 indicateurs financiers & hôteliers */}
      <section
        aria-label="Indicateurs financiers et hôteliers"
        className="grid grid-cols-1 divide-y divide-stone-200 border border-stone-200 bg-white sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0"
      >
        {/* 1. Taux d'occupation */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>Occupation ({analytics.range.label})</span>
            <BedDouble className="h-4 w-4 shrink-0 text-[#b45309]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <p className="text-3xl font-bold tabular-nums text-[#181513]">
              {analytics.periodOccupancyPct} %
            </p>
            <DeltaBadge suffix="pts" value={analytics.occupancyDeltaPts} />
          </div>
          <p className="mt-1 text-xs tabular-nums text-[#57534e]">
            {analytics.soldNights} / {analytics.availableRoomNights} nuits
            vendues
          </p>
        </div>

        {/* 2. Tarif moyen par nuit */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>Tarif moyen par nuit</span>
            <Sparkles className="h-4 w-4 shrink-0 text-[#181513]" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#181513]">
            {formatXof(analytics.adrXof)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-[#57534e]">
            Durée moyenne :{' '}
            <strong className="font-semibold text-[#181513]">
              {analytics.avgStayNights.toLocaleString('fr-FR')} nuit
              {analytics.avgStayNights > 1 ? 's' : ''}
            </strong>
          </p>
        </div>

        {/* 3. Revenu par chambre disponible */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>Revenu par chambre disponible</span>
            <Banknote className="h-4 w-4 shrink-0 text-[#b45309]" />
          </div>
          <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#181513]">
            {formatXof(analytics.revParXof)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-[#57534e]">
            CA séjours :{' '}
            <strong className="font-semibold text-[#181513]">
              {formatXof(analytics.stayRevenueXof)}
            </strong>
          </p>
        </div>

        {/* 4. Encaissé réel */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>Encaissé en caisse</span>
            <Wallet className="h-4 w-4 shrink-0 text-[#047857]" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
            <p className="text-2xl font-bold tabular-nums text-[#047857]">
              {formatXof(analytics.collectedRevenueXof)}
            </p>
            <DeltaBadge value={analytics.collectedRevenueDeltaPct} />
          </div>
          <p className="mt-1 text-xs tabular-nums text-[#57534e]">
            {analytics.paymentsCount} règlement
            {analytics.paymentsCount > 1 ? 's' : ''} validé
            {analytics.paymentsCount > 1 ? 's' : ''}
          </p>
        </div>

        {/* 5. Reste à percevoir + Annulations */}
        <div className="p-5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>Reste à percevoir</span>
            <CreditCard
              className={cn(
                'h-4 w-4 shrink-0',
                analytics.unpaidBalanceXof > 0
                  ? 'text-[#9f1239]'
                  : 'text-[#047857]',
              )}
            />
          </div>
          <p
            className={cn(
              'mt-2.5 text-2xl font-bold tabular-nums',
              analytics.unpaidBalanceXof > 0
                ? 'text-[#9f1239]'
                : 'text-[#181513]',
            )}
          >
            {formatXof(analytics.unpaidBalanceXof)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-[#57534e]">
            {analytics.unpaidBookingsCount} dossier
            {analytics.unpaidBookingsCount > 1 ? 's' : ''} · Annul./No-show :{' '}
            <strong className="font-semibold text-[#181513]">
              {analytics.cancellationRatePct} %
            </strong>
          </p>
        </div>
      </section>

      {/* Graphique interactif des revenus XOF (Jour / Semaine / Mois / Année) */}
      <AdminRevenueChartCard
        bookings={store.bookings}
        payments={store.payments}
        todayIso={kpis.todayIso}
      />

      {/* Prévision d'occupation à 7 / 14 jours (réservée au Gérant / Propriétaire) */}
      <AdminForecastStripCard
        forecast14d={analytics.forecast14d}
        portalSlug={portalSlug}
      />

      {/* Performance par catégorie d'hébergement (pleine largeur pour une lecture aérée) */}
      <section
        aria-labelledby="finances-category-heading"
        className="border border-stone-200 bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-5 py-4 sm:px-6">
          <div>
            <h2
              id="finances-category-heading"
              className="font-serif text-xl font-normal text-[#181513]"
            >
              Performance par catégorie d’hébergement
            </h2>
            <p className="mt-0.5 text-xs text-[#57534e]">
              Nuits vendues, taux d’occupation, tarif moyen par nuit et chiffre
              d’affaires généré ({analytics.range.label}).
            </p>
          </div>
        </div>

        {/* Vue cartes empilées sur mobile (< md) */}
        <div className="divide-y divide-stone-200 md:hidden">
          {analytics.categoryPerformance.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[#57534e]">
              Aucune catégorie configurée pour le moment.
            </div>
          ) : (
            analytics.categoryPerformance.map((cat) => (
              <div className="space-y-3 p-4 text-xs tabular-nums" key={cat.roomTypeSlug}>
                <div className="flex items-baseline justify-between gap-2">
                  <strong className="font-semibold text-[#181513]">
                    {cat.roomTypeName}
                  </strong>
                  <strong className="shrink-0 font-semibold text-[#b45309]">
                    {formatXof(cat.revenueXof)}
                  </strong>
                </div>
                <dl className="grid grid-cols-3 gap-2 border-t border-stone-100 pt-2.5">
                  <div>
                    <dt className="text-xs text-[#57534e]">Chambres</dt>
                    <dd className="mt-0.5 font-medium text-[#181513]">
                      {cat.roomCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#57534e]">Nuits · Occup.</dt>
                    <dd className="mt-0.5 font-semibold text-[#181513]">
                      {cat.soldNights} ({cat.occupancyPct} %)
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-xs text-[#57534e]">Tarif moyen</dt>
                    <dd className="mt-0.5 font-medium text-[#181513]">
                      {cat.adrXof > 0 ? formatXof(cat.adrXof) : '—'}
                    </dd>
                  </div>
                </dl>
              </div>
            ))
          )}
        </div>

        {/* Tableau complet sur tablette & desktop (>= md) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[640px] border-collapse text-left text-xs tabular-nums">
            <thead className="border-b border-stone-200 bg-[#fbf9f6] text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
              <tr>
                <th className="px-6 py-3.5">Catégorie</th>
                <th className="px-4 py-3.5 text-right">Chambres</th>
                <th className="px-4 py-3.5 text-right">Nuits vendues</th>
                <th className="px-4 py-3.5 text-right">Occupation</th>
                <th className="px-4 py-3.5 text-right">Tarif moyen / nuit</th>
                <th className="px-6 py-3.5 text-right">Chiffre d’affaires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200/80">
              {analytics.categoryPerformance.length === 0 ? (
                <tr>
                  <td
                    className="px-6 py-8 text-center text-xs text-[#57534e]"
                    colSpan={6}
                  >
                    Aucune catégorie configurée pour le moment.
                  </td>
                </tr>
              ) : (
                analytics.categoryPerformance.map((cat) => (
                  <tr
                    className="transition-colors duration-150 hover:bg-[#faf8f5]"
                    key={cat.roomTypeSlug}
                  >
                    <td className="px-6 py-3.5 font-medium text-[#181513]">
                      {cat.roomTypeName}
                    </td>
                    <td className="px-4 py-3.5 text-right text-[#57534e]">
                      {cat.roomCount}
                    </td>
                    <td className="px-4 py-3.5 text-right text-[#181513]">
                      {cat.soldNights}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#181513]">
                      {cat.occupancyPct} %
                    </td>
                    <td className="px-4 py-3.5 text-right text-[#57534e]">
                      {cat.adrXof > 0 ? formatXof(cat.adrXof) : '—'}
                    </td>
                    <td className="px-6 py-3.5 text-right font-semibold text-[#b45309]">
                      {formatXof(cat.revenueXof)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deux colonnes équilibrées : Pointage de caisse + Canaux de réservation avec CA */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="finances-cash-heading"
          className="border border-stone-200 bg-white p-5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="finances-cash-heading"
              className="font-serif text-xl font-normal text-[#181513]"
            >
              Pointage de caisse par moyen de paiement
            </h2>
            <Link
              className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309] hover:underline"
              params={{ portalSlug }}
              to="/$portalSlug/admin/paiements"
            >
              <span>Détail</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <p className="mt-0.5 text-xs text-[#57534e]">
            Encaissements réels sur la période ({analytics.range.label}).
          </p>

          <div className="mt-5 space-y-4 text-xs tabular-nums">
            {analytics.paymentMethods.map((pm) => (
              <div key={pm.method}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <span className="font-medium text-[#181513]">
                    {pm.label}{' '}
                    <span className="font-normal text-[#57534e]">
                      ({pm.count} règlement{pm.count > 1 ? 's' : ''})
                    </span>
                  </span>
                  <span className="font-semibold text-[#181513]">
                    {formatXof(pm.amountXof)}{' '}
                    <span className="font-normal text-[#57534e]">
                      ({pm.sharePct} %)
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full bg-stone-200/80">
                  <div
                    className="h-full bg-[#047857] transition-all duration-200"
                    style={{ width: `${pm.sharePct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="finances-sources-heading"
          className="border border-stone-200 bg-white p-5 sm:p-6"
        >
          <h2
            id="finances-sources-heading"
            className="font-serif text-xl font-normal text-[#181513]"
          >
            Canaux de réservation &amp; CA généré
          </h2>
          <p className="mt-0.5 text-xs text-[#57534e]">
            Volume et chiffre d’affaires par canal ({analytics.range.label}).
          </p>

          <div className="mt-5 space-y-4 text-xs tabular-nums">
            {analytics.sourcePerformance.map((src) => (
              <div key={src.source}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <span className="font-medium text-[#181513]">
                    {src.label}{' '}
                    <span className="font-normal text-[#57534e]">
                      · {src.count} résa ({src.countPct} %)
                    </span>
                  </span>
                  <span className="font-semibold text-[#181513]">
                    {formatXof(src.revenueXof)}
                  </span>
                </div>
                <div className="h-2 w-full bg-stone-200/80">
                  <div
                    className={cn(
                      'h-full transition-all duration-200',
                      src.source === 'website'
                        ? 'bg-[#b45309]'
                        : 'bg-[#181513]',
                    )}
                    style={{
                      width: `${src.revenuePct > 0 ? src.revenuePct : src.countPct}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
