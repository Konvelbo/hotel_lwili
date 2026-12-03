import { useMemo, useState } from 'react'
import {
  Check,
  FileSpreadsheet,
  FileText,
  Lock,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  deriveGuestsFromBookings,
  useAdminStore,
} from '@/lib/admin/admin-store'
import {
  DIRECTION_REPORT_TABS,
  buildDirectionReportCsv,
  buildDirectionReportData,
  downloadCsvFile,
  type DirectionReportType,
} from '@/lib/admin/csv'
import {
  EXPORT_PERIOD_OPTIONS,
  computeAdminDashboardAnalytics,
  type ExportPeriod,
} from '@/lib/admin/kpi'
import { buildDirectionReportPdf, downloadPdfFile } from '@/lib/admin/report-pdf'
import { formatUserError } from '@/lib/format-error'
import { cn } from '@/lib/utils'

interface AdminDirectionExportsCardProps {
  /** Accès strictement réservé au Gérant / Propriétaire (`manager` ou `super_admin`). */
  isManager: boolean
}

const PREVIEW_ROW_LIMIT = 20

export function AdminDirectionExportsCard({
  isManager,
}: AdminDirectionExportsCardProps) {
  const store = useAdminStore()
  const [period, setPeriod] = useState<ExportPeriod>('month')
  const [reportType, setReportType] = useState<DirectionReportType>('summary')
  const [searchQuery, setSearchQuery] = useState('')
  const [showAllRows, setShowAllRows] = useState(false)
  const [busyFormat, setBusyFormat] = useState<'csv' | 'pdf' | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const guests = useMemo(
    () => deriveGuestsFromBookings(store.bookings),
    [store.bookings],
  )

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

  const report = useMemo(
    () =>
      buildDirectionReportData({
        reportType,
        analytics,
        guests,
        hotelName: store.hotelName,
      }),
    [reportType, analytics, guests, store.hotelName],
  )

  // Garde stricte : ne rien rendre si l'utilisateur n'est pas Gérant / Propriétaire
  if (!isManager) {
    return null
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const filteredRows = normalizedQuery
    ? report.rows.filter((row) =>
        Object.values(row).some((val) =>
          val.toLowerCase().includes(normalizedQuery),
        ),
      )
    : report.rows

  const displayedRows = showAllRows
    ? filteredRows
    : filteredRows.slice(0, PREVIEW_ROW_LIMIT)

  const buildFilename = (ext: 'csv' | 'pdf') =>
    `lwili-${report.fileSlug}-${analytics.range.startIso}-au-${analytics.range.endIso}.${ext}`

  const handleDownloadCsv = () => {
    setErrorMessage(null)
    setStatusMessage(null)
    setBusyFormat('csv')
    try {
      const exportData = normalizedQuery
        ? { ...report, rows: filteredRows }
        : report
      const csvContent = buildDirectionReportCsv(exportData)
      const filename = buildFilename('csv')
      downloadCsvFile(filename, csvContent)
      setStatusMessage(`Export CSV téléchargé : ${filename}`)
    } catch (err) {
      setErrorMessage(
        formatUserError(err, 'Impossible de générer le fichier CSV.'),
      )
    } finally {
      setBusyFormat(null)
    }
  }

  const handleDownloadPdf = async () => {
    setErrorMessage(null)
    setStatusMessage(null)
    setBusyFormat('pdf')
    try {
      const exportData = normalizedQuery
        ? { ...report, rows: filteredRows }
        : report
      const bytes = await buildDirectionReportPdf(exportData)
      const filename = buildFilename('pdf')
      downloadPdfFile(filename, bytes)
      setStatusMessage(`Rapport PDF téléchargé : ${filename}`)
    } catch (err) {
      setErrorMessage(
        formatUserError(err, 'Impossible de générer le rapport PDF.'),
      )
    } finally {
      setBusyFormat(null)
    }
  }

  const reportCounts: Record<DirectionReportType, number> = {
    summary:
      7 + analytics.paymentMethods.length + analytics.sourcePerformance.length,
    bookings: analytics.periodBookings.length,
    payments: analytics.periodPayments.length,
    rooms: analytics.roomPerformance.length,
    guests: guests.length,
  }

  return (
    <section
      aria-labelledby="direction-exports-heading"
      className="border border-stone-200 bg-white font-sans"
    >
      {/* En-tête Direction */}
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 p-5 sm:p-6 lg:flex-row lg:items-end">
        <div className="max-w-[68ch]">
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-[#57534e]">
            <span className="inline-flex items-center gap-1.5 border border-[#b45309]/35 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#92400e]">
              <Lock className="h-3 w-3" />
              <span>Réservé Gérant / Propriétaire</span>
            </span>
            <span className="tabular-nums">
              Période : {report.periodRangeText}
            </span>
          </div>
          <h2
            id="direction-exports-heading"
            className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513]"
          >
            Centre d’exports Direction — CSV &amp; PDF
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#57534e] sm:text-sm">
            Consultez les tableaux complets avec colonnes larges et téléchargez
            vos rapports financiers et opérationnels au format{' '}
            <strong className="font-medium text-[#181513]">
              CSV (Excel)
            </strong>{' '}
            ou{' '}
            <strong className="font-medium text-[#181513]">
              PDF (A4 mise en page Direction)
            </strong>
            .
          </p>
        </div>

        {/* Actions de téléchargement CSV & PDF */}
        <div className="grid w-full grid-cols-1 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <Button
            className="h-11 w-full px-5 sm:w-auto"
            disabled={busyFormat !== null}
            onClick={handleDownloadCsv}
            type="button"
            variant="outline"
          >
            <FileSpreadsheet className="mr-2 h-4 w-4 text-[#047857]" />
            <span>
              {busyFormat === 'csv' ? 'Export CSV…' : 'Télécharger en CSV'}
            </span>
          </Button>
          <Button
            className="h-11 w-full px-5 sm:w-auto"
            disabled={busyFormat !== null}
            onClick={() => void handleDownloadPdf()}
            type="button"
            variant="terracotta"
          >
            <FileText className="mr-2 h-4 w-4" />
            <span>
              {busyFormat === 'pdf' ? 'Génération PDF…' : 'Télécharger en PDF'}
            </span>
          </Button>
        </div>
      </div>

      {/* Contrôles : sélecteur de période + onglets de rapports */}
      <div className="border-b border-stone-200 bg-[#fbf9f6]">
        {/* Ligne 1 : Période + Recherche */}
        <div className="flex flex-col justify-between gap-3 border-b border-stone-200 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center">
          <div
            aria-label="Période des données à exporter"
            className="grid w-full grid-cols-2 gap-px border border-stone-300 bg-stone-200 sm:inline-flex sm:w-auto sm:gap-0 sm:divide-x sm:divide-stone-200 sm:bg-white"
            role="group"
          >
            {EXPORT_PERIOD_OPTIONS.map((opt) => {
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
                  onClick={() => {
                    setPeriod(opt.value)
                    setShowAllRows(false)
                    setStatusMessage(null)
                  }}
                  type="button"
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#57534e]"
            />
            <input
              aria-label="Filtrer les lignes du rapport"
              className="h-9 w-full rounded-none border border-stone-300 bg-white pr-3 pl-9 text-xs text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:outline-none"
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setShowAllRows(false)
              }}
              placeholder="Filtrer dans ce rapport…"
              type="search"
              value={searchQuery}
            />
          </div>
        </div>

        {/* Ligne 2 : Onglets des 5 rapports Direction */}
        <div
          aria-label="Type de rapport à exporter"
          className="grid grid-cols-1 divide-y divide-stone-200 sm:grid-cols-2 sm:divide-x lg:grid-cols-5 lg:divide-y-0"
          role="tablist"
        >
          {DIRECTION_REPORT_TABS.map((tab) => {
            const active = reportType === tab.type
            const count = reportCounts[tab.type]
            return (
              <button
                aria-selected={active}
                className={cn(
                  'relative flex min-h-[54px] cursor-pointer flex-col justify-center px-5 py-3 text-left transition-colors duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309]',
                  active
                    ? 'bg-white text-[#181513]'
                    : 'bg-[#fbf9f6] text-[#57534e] hover:bg-white/70 hover:text-[#181513]',
                )}
                key={tab.type}
                onClick={() => {
                  setReportType(tab.type)
                  setSearchQuery('')
                  setShowAllRows(false)
                  setStatusMessage(null)
                }}
                role="tab"
                type="button"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{tab.label}</span>
                  <span
                    className={cn(
                      'px-1.5 py-0.5 text-xs font-semibold tabular-nums',
                      active
                        ? 'bg-[#181513] text-white'
                        : 'bg-stone-200/80 text-[#181513]',
                    )}
                  >
                    {count}
                  </span>
                </div>
                <span className="mt-0.5 line-clamp-1 text-xs text-[#57534e]">
                  {tab.description}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b45309]"
                  />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Feedback téléchargement / erreur */}
      {statusMessage && (
        <div
          className="flex items-center justify-between gap-3 border-b border-[#047857]/25 bg-emerald-50 px-5 py-3 text-xs font-medium text-emerald-950 sm:px-6"
          role="status"
        >
          <span className="inline-flex items-center gap-2">
            <Check className="h-4 w-4 text-[#047857]" />
            <span>{statusMessage}</span>
          </span>
          <button
            className="cursor-pointer text-xs uppercase tracking-[0.08em] text-[#047857] hover:underline"
            onClick={() => setStatusMessage(null)}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          className="border-b border-rose-200 bg-[#fff1f2] px-5 py-3 text-xs font-medium text-[#9f1239] sm:px-6"
          role="alert"
        >
          {errorMessage}
        </div>
      )}

      {/* Bandeau synthèse du rapport sélectionné */}
      <div className="grid grid-cols-2 divide-x divide-y divide-stone-200 border-b border-stone-200 bg-[#faf8f5] sm:grid-cols-4 sm:divide-y-0">
        {report.highlights.map((hl, idx) => (
          <div className="px-5 py-3.5" key={hl.label}>
            <span className="block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]">
              {hl.label}
            </span>
            <strong
              className={cn(
                'mt-1 block text-base font-bold tabular-nums sm:text-lg',
                idx === 2 ? 'text-[#b45309]' : 'text-[#181513]',
              )}
            >
              {hl.value}
            </strong>
          </div>
        ))}
      </div>

      {/* Aperçu complet en tableau à colonnes larges (défilement horizontal propre) */}
      <div className="border-b border-stone-200 bg-[#fbf9f6] px-4 py-2 text-xs text-[#57534e] md:hidden">
        Faites glisser horizontalement pour consulter toutes les colonnes larges.
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs tabular-nums">
          <thead className="border-b border-stone-300 bg-[#181513] text-xs font-semibold uppercase tracking-[0.1em] text-white">
            <tr>
              {report.columns.map((col, idx) => (
                <th
                  className={cn(
                    'whitespace-nowrap border-r border-white/15 px-5 py-3.5 last:border-r-0',
                    col.align === 'right' && 'text-right',
                    idx === 0 && 'sticky left-0 z-10 bg-[#181513]',
                  )}
                  key={col.key}
                  style={{ minWidth: `${col.minWidthPx}px` }}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-stone-200">
            {displayedRows.length === 0 ? (
              <tr>
                <td
                  className="px-6 py-10 text-center text-xs text-[#57534e]"
                  colSpan={report.columns.length}
                >
                  {normalizedQuery
                    ? 'Aucune ligne ne correspond à votre filtre.'
                    : 'Aucune donnée enregistrée sur cette période.'}
                </td>
              </tr>
            ) : (
              displayedRows.map((row, rowIdx) => (
                <tr
                  className={cn(
                    'transition-colors duration-150 hover:bg-amber-50/40',
                    rowIdx % 2 === 1 ? 'bg-[#faf8f5]' : 'bg-white',
                  )}
                  key={`${report.type}-${rowIdx}`}
                >
                  {report.columns.map((col, colIdx) => (
                    <td
                      className={cn(
                        'whitespace-nowrap border-r border-stone-200/70 px-5 py-3.5 last:border-r-0',
                        col.align === 'right' && 'text-right font-semibold',
                        colIdx === 0
                          ? cn(
                              'sticky left-0 z-10 font-semibold text-[#181513]',
                              rowIdx % 2 === 1 ? 'bg-[#faf8f5]' : 'bg-white',
                            )
                          : col.align === 'right'
                            ? 'text-[#181513]'
                            : 'text-[#57534e]',
                      )}
                      key={col.key}
                      style={{ minWidth: `${col.minWidthPx}px` }}
                    >
                      {row[col.key] || '—'}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>

          {report.totalsRow && !normalizedQuery && (
            <tfoot>
              <tr className="border-t-2 border-[#b45309] bg-amber-50 font-semibold text-[#181513]">
                {report.columns.map((col, colIdx) => (
                  <td
                    className={cn(
                      'whitespace-nowrap border-r border-amber-200/80 px-5 py-3.5 last:border-r-0',
                      col.align === 'right' && 'text-right',
                      colIdx === 0 && 'sticky left-0 z-10 bg-amber-50',
                    )}
                    key={col.key}
                    style={{ minWidth: `${col.minWidthPx}px` }}
                  >
                    {report.totalsRow?.[col.key] || ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Pied de tableau : compteur + bouton voir tout */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#fbf9f6] px-5 py-3 text-xs tabular-nums text-[#57534e] sm:px-6">
        <span>
          Affichage de{' '}
          <strong className="font-semibold text-[#181513]">
            {displayedRows.length}
          </strong>{' '}
          sur{' '}
          <strong className="font-semibold text-[#181513]">
            {filteredRows.length}
          </strong>{' '}
          ligne{filteredRows.length > 1 ? 's' : ''} · L’export CSV ou PDF inclut
          l’intégralité des {filteredRows.length} ligne
          {filteredRows.length > 1 ? 's' : ''}.
        </span>

        {filteredRows.length > PREVIEW_ROW_LIMIT && (
          <button
            className="cursor-pointer font-medium text-[#b45309] hover:underline"
            onClick={() => setShowAllRows((prev) => !prev)}
            type="button"
          >
            {showAllRows
              ? `Réduire à ${PREVIEW_ROW_LIMIT} lignes`
              : `Afficher toutes les ${filteredRows.length} lignes`}
          </button>
        )}
      </div>
    </section>
  )
}
