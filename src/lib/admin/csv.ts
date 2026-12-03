/**
 * Export CSV RFC 4180 (UTF-8 avec BOM et séparateur `;` pour ouverture directe
 * dans Excel francophone sans perte d'accents) + préparation unifiée des rapports
 * Direction (CSV & PDF) de la Résidence Hôtel Lwili.
 */

import { BOOKING_STATUS_LABELS_FR } from '@/lib/booking/status-machine'
import {
  formatIsoDateFrShort,
  timestampToOuagaIsoDate,
  type AdminDashboardAnalytics,
} from './kpi'
import {
  BOOKING_SOURCE_LABELS_FR,
  HOUSEKEEPING_LABELS_FR,
  PAYMENT_METHOD_LABELS_FR,
  ROOM_STATUS_LABELS_FR,
  type AdminGuestSummary,
} from './types'

export type DirectionReportType =
  | 'summary'
  | 'bookings'
  | 'payments'
  | 'rooms'
  | 'guests'

export interface DirectionReportColumn {
  key: string
  label: string
  /** Largeur minimale généreuse (px) dans l'aperçu UI pour éviter tout texte écrasé */
  minWidthPx: number
  /** Poids relatif de largeur dans le tableau PDF */
  pdfWeight: number
  align?: 'left' | 'right'
}

export interface DirectionReportData {
  type: DirectionReportType
  title: string
  subtitle: string
  fileSlug: string
  hotelName: string
  periodLabel: string
  periodRangeText: string
  generatedAtLabel: string
  pdfOrientation: 'portrait' | 'landscape'
  highlights: Array<{ label: string; value: string }>
  columns: DirectionReportColumn[]
  rows: Array<Record<string, string>>
  totalsRow?: Record<string, string>
}

export const DIRECTION_REPORT_TABS: readonly {
  type: DirectionReportType
  label: string
  description: string
}[] = [
  {
    type: 'summary',
    label: 'Synthèse Direction',
    description: 'KPIs hôteliers (Occupation, ADR, RevPAR, trésorerie, canaux)',
  },
  {
    type: 'bookings',
    label: 'Réservations',
    description: 'Journal détaillé des séjours, statuts et soldes à encaisser',
  },
  {
    type: 'payments',
    label: 'Journal de caisse',
    description: 'Tous les paiements validés, reçus, factures et moyens',
  },
  {
    type: 'rooms',
    label: 'Performance chambres',
    description: 'Nuits vendues, taux d’occupation et CA par chambre physique',
  },
  {
    type: 'guests',
    label: 'Base clients',
    description: 'Historique clients, coordonnées, séjours et dépenses cumulées',
  },
]

function formatXofPlain(amount: number): string {
  const n = Math.round(amount)
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(n).toString()
  const grouped = abs.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${grouped} FCFA`
}

/**
 * Formate un numéro burkinabé/international avec espaces afin qu'Excel ne le
 * convertisse jamais en notation scientifique (ex. 2,267E+10) à l'ouverture CSV.
 */
function formatPhoneForSpreadsheet(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return '—'
  const compact = trimmed.replace(/\s+/g, '')
  const bfMatch = compact.match(/^(\+226)(\d{2})(\d{2})(\d{2})(\d{2})$/)
  if (bfMatch) {
    return `${bfMatch[1]} ${bfMatch[2]} ${bfMatch[3]} ${bfMatch[4]} ${bfMatch[5]}`
  }
  if (/^\+?\d{9,}$/.test(compact)) {
    return compact.replace(/(\d{2})(?=\d)/g, '$1 ').trim()
  }
  return trimmed
}

function formatGeneratedAtOuaga(nowTs = Date.now()): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Ouagadougou',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(nowTs))
  } catch {
    return new Date(nowTs).toISOString().slice(0, 16).replace('T', ' ')
  }
}

const SAFE_PHONE_CSV_RE = /^\+\d[\d\s\-().]{6,}$/
const SAFE_SIGNED_NUMBER_CSV_RE =
  /^[+-]?\d[\d\s.,]*(?:\s*(?:FCFA|XOF|%))?$/i

export function escapeCsvField(value: string | number): string {
  let str = String(value)
  const trimmedStart = str.trimStart()
  // Protection contre l'injection de formules tableur (Excel / LibreOffice / Sheets — CWE-1236)
  const startsWithFormulaTrigger =
    /^[=@\t\r]/.test(str) ||
    /^[=@]/.test(trimmedStart) ||
    (/^[+-]/.test(trimmedStart) &&
      !SAFE_PHONE_CSV_RE.test(trimmedStart) &&
      !SAFE_SIGNED_NUMBER_CSV_RE.test(trimmedStart))
  if (startsWithFormulaTrigger) {
    str = `'${str}`
  }
  if (/[",;\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Construit le jeu de données structuré (colonnes larges, libellés explicites,
 * lignes et totaux) partagé entre l'aperçu UI, l'export CSV et l'export PDF.
 */
export function buildDirectionReportData(params: {
  reportType: DirectionReportType
  analytics: AdminDashboardAnalytics
  guests: readonly AdminGuestSummary[]
  hotelName: string
  nowTs?: number
}): DirectionReportData {
  const { reportType, analytics, guests, hotelName, nowTs = Date.now() } = params
  const periodRangeText = `${formatIsoDateFrShort(analytics.range.startIso)} au ${formatIsoDateFrShort(analytics.range.endIso)}`
  const generatedAtLabel = `${formatGeneratedAtOuaga(nowTs)} (UTC+0)`

  if (reportType === 'summary') {
    const columns: DirectionReportColumn[] = [
      { key: 'section', label: 'Catégorie', minWidthPx: 210, pdfWeight: 1.8 },
      { key: 'indicator', label: 'Indicateur clé', minWidthPx: 270, pdfWeight: 2.6 },
      {
        key: 'value',
        label: 'Valeur sur la période',
        minWidthPx: 200,
        pdfWeight: 1.7,
        align: 'right',
      },
      { key: 'detail', label: 'Précisions & contexte', minWidthPx: 280, pdfWeight: 2.5 },
    ]

    const rows: Array<Record<string, string>> = [
      {
        section: 'Exploitation hôtelière',
        indicator: 'Taux d’occupation de la période',
        value: `${analytics.periodOccupancyPct} %`,
        detail: `${analytics.soldNights} nuits vendues sur ${analytics.availableRoomNights} nuits disponibles`,
      },
      {
        section: 'Exploitation hôtelière',
        indicator: 'Tarif moyen par nuit vendue (ADR)',
        value: formatXofPlain(analytics.adrXof),
        detail: `Durée moyenne de séjour : ${analytics.avgStayNights.toLocaleString('fr-FR')} nuit(s)`,
      },
      {
        section: 'Exploitation hôtelière',
        indicator: 'Revenu par chambre disponible (RevPAR)',
        value: formatXofPlain(analytics.revParXof),
        detail: `${analytics.roomInventory.sellableRooms} chambres commercialisables sur ${analytics.roomInventory.totalRooms}`,
      },
      {
        section: 'Exploitation hôtelière',
        indicator: 'Taux d’annulation et No-Show',
        value: `${analytics.cancellationRatePct} %`,
        detail: `${analytics.cancelledCount} annulée(s) · ${analytics.noShowCount} no-show`,
      },
      {
        section: 'Finances & Trésorerie',
        indicator: 'Chiffre d’affaires séjours (prorata période)',
        value: formatXofPlain(analytics.stayRevenueXof),
        detail: `Montant total réservé (arrivées période) : ${formatXofPlain(analytics.bookedRevenueXof)}`,
      },
      {
        section: 'Finances & Trésorerie',
        indicator: 'Montant réellement encaissé en caisse',
        value: formatXofPlain(analytics.collectedRevenueXof),
        detail: `${analytics.paymentsCount} règlement(s) enregistré(s)`,
      },
      {
        section: 'Finances & Trésorerie',
        indicator: 'Reste à percevoir (impayés en cours)',
        value: formatXofPlain(analytics.unpaidBalanceXof),
        detail: `${analytics.unpaidBookingsCount} dossier(s) présentant un solde ouvert`,
      },
      ...analytics.paymentMethods.map((pm) => ({
        section: 'Encaissements par moyen',
        indicator: pm.label,
        value: formatXofPlain(pm.amountXof),
        detail: `${pm.count} paiement(s) · ${pm.sharePct} % des encaissements`,
      })),
      ...analytics.sourcePerformance.map((src) => ({
        section: 'Canaux de réservation',
        indicator: src.label,
        value: formatXofPlain(src.revenueXof),
        detail: `${src.count} réservation(s) (${src.countPct} % volume · ${src.revenuePct} % CA)`,
      })),
    ]

    return {
      type: 'summary',
      title: 'Synthèse Direction & Performance Hôtelière',
      subtitle:
        'Indicateurs d’exploitation, trésorerie, moyens de paiement et canaux.',
      fileSlug: 'synthese-direction',
      hotelName,
      periodLabel: analytics.range.label,
      periodRangeText,
      generatedAtLabel,
      pdfOrientation: 'portrait',
      highlights: [
        { label: 'Occupation', value: `${analytics.periodOccupancyPct} %` },
        { label: 'ADR moyen', value: formatXofPlain(analytics.adrXof) },
        { label: 'Encaissé réel', value: formatXofPlain(analytics.collectedRevenueXof) },
        { label: 'Reste à percevoir', value: formatXofPlain(analytics.unpaidBalanceXof) },
      ],
      columns,
      rows,
    }
  }

  if (reportType === 'bookings') {
    const columns: DirectionReportColumn[] = [
      { key: 'code', label: 'Code réservation', minWidthPx: 155, pdfWeight: 1.15 },
      { key: 'guest', label: 'Nom complet du client', minWidthPx: 220, pdfWeight: 1.75 },
      { key: 'phone', label: 'Téléphone / WhatsApp', minWidthPx: 175, pdfWeight: 1.35 },
      { key: 'room', label: 'Chambre & Catégorie', minWidthPx: 215, pdfWeight: 1.65 },
      { key: 'dates', label: 'Arrivée -> Départ', minWidthPx: 205, pdfWeight: 1.5 },
      { key: 'nights', label: 'Nuits', minWidthPx: 90, pdfWeight: 0.6, align: 'right' },
      { key: 'source', label: 'Canal', minWidthPx: 145, pdfWeight: 1.05 },
      { key: 'status', label: 'Statut', minWidthPx: 145, pdfWeight: 1.05 },
      {
        key: 'total',
        label: 'Montant total',
        minWidthPx: 165,
        pdfWeight: 1.2,
        align: 'right',
      },
      {
        key: 'paid',
        label: 'Montant encaissé',
        minWidthPx: 165,
        pdfWeight: 1.2,
        align: 'right',
      },
      {
        key: 'balance',
        label: 'Reste à payer',
        minWidthPx: 165,
        pdfWeight: 1.2,
        align: 'right',
      },
    ]

    let sumNights = 0
    let sumTotal = 0
    let sumPaid = 0
    let sumBalance = 0

    const rows = analytics.periodBookings.map((b) => {
      const balance = Math.max(0, b.totalXof - b.amountPaidXof)
      sumNights += b.nights
      sumTotal += b.totalXof
      sumPaid += b.amountPaidXof
      sumBalance += balance

      return {
        code: b.bookingCode,
        guest: b.guestName,
        phone: formatPhoneForSpreadsheet(b.guestPhone),
        room: `${b.roomNumber} · ${b.roomTypeName}`,
        dates: `${formatIsoDateFrShort(b.checkIn)} -> ${formatIsoDateFrShort(b.checkOut)}`,
        nights: String(b.nights),
        source: BOOKING_SOURCE_LABELS_FR[b.source] ?? b.source,
        status: BOOKING_STATUS_LABELS_FR[b.status] ?? b.status,
        total: formatXofPlain(b.totalXof),
        paid: formatXofPlain(b.amountPaidXof),
        balance: formatXofPlain(balance),
      }
    })

    return {
      type: 'bookings',
      title: 'Journal détaillé des réservations',
      subtitle: 'Suivi complet des séjours, canaux, statuts et soldes financiers.',
      fileSlug: 'journal-reservations',
      hotelName,
      periodLabel: analytics.range.label,
      periodRangeText,
      generatedAtLabel,
      pdfOrientation: 'landscape',
      highlights: [
        { label: 'Réservations', value: String(rows.length) },
        { label: 'Nuits cumulées', value: `${sumNights} nuits` },
        { label: 'Total réservé', value: formatXofPlain(sumTotal) },
        { label: 'Reste à payer', value: formatXofPlain(sumBalance) },
      ],
      columns,
      rows,
      totalsRow:
        rows.length > 0
          ? {
              code: 'TOTAL',
              guest: `${rows.length} dossier(s)`,
              phone: '',
              room: '',
              dates: '',
              nights: String(sumNights),
              source: '',
              status: '',
              total: formatXofPlain(sumTotal),
              paid: formatXofPlain(sumPaid),
              balance: formatXofPlain(sumBalance),
            }
          : undefined,
    }
  }

  if (reportType === 'payments') {
    const columns: DirectionReportColumn[] = [
      { key: 'date', label: 'Date règlement', minWidthPx: 145, pdfWeight: 1.05 },
      { key: 'receipt', label: 'N° Reçu / Facture', minWidthPx: 205, pdfWeight: 1.55 },
      { key: 'bookingCode', label: 'Code séjour', minWidthPx: 145, pdfWeight: 1.05 },
      { key: 'guest', label: 'Client / Société', minWidthPx: 225, pdfWeight: 1.75 },
      { key: 'method', label: 'Moyen de paiement', minWidthPx: 185, pdfWeight: 1.4 },
      {
        key: 'amount',
        label: 'Montant encaissé',
        minWidthPx: 175,
        pdfWeight: 1.3,
        align: 'right',
      },
      { key: 'note', label: 'Observation', minWidthPx: 230, pdfWeight: 1.8 },
    ]

    let sumAmount = 0
    const rows = analytics.periodPayments.map((p) => {
      sumAmount += p.amountXof
      const dateIso = timestampToOuagaIsoDate(p.paidAt)
      const docRef = p.invoiceNumber
        ? `${p.invoiceNumber} (${p.receiptNumber})`
        : p.receiptNumber
      const clientLabel = p.invoiceCustomerCompany
        ? `${p.guestName} · ${p.invoiceCustomerCompany}`
        : p.guestName

      return {
        date: formatIsoDateFrShort(dateIso),
        receipt: docRef,
        bookingCode: p.bookingCode,
        guest: clientLabel,
        method: PAYMENT_METHOD_LABELS_FR[p.method] ?? p.method,
        amount: formatXofPlain(p.amountXof),
        note: p.note?.trim() || '—',
      }
    })

    const topMethod = analytics.paymentMethods[0]

    return {
      type: 'payments',
      title: 'Journal de caisse & encaissements',
      subtitle: 'Relevé comptable des paiements validés par moyen de règlement.',
      fileSlug: 'journal-caisse-paiements',
      hotelName,
      periodLabel: analytics.range.label,
      periodRangeText,
      generatedAtLabel,
      pdfOrientation: 'landscape',
      highlights: [
        { label: 'Paiements validés', value: String(rows.length) },
        { label: 'Total encaissé', value: formatXofPlain(sumAmount) },
        {
          label: 'Moyen principal',
          value: topMethod && topMethod.amountXof > 0 ? topMethod.label : '—',
        },
        {
          label: 'Impayés en cours',
          value: formatXofPlain(analytics.unpaidBalanceXof),
        },
      ],
      columns,
      rows,
      totalsRow:
        rows.length > 0
          ? {
              date: 'TOTAL',
              receipt: `${rows.length} règlement(s)`,
              bookingCode: '',
              guest: '',
              method: '',
              amount: formatXofPlain(sumAmount),
              note: '',
            }
          : undefined,
    }
  }

  if (reportType === 'rooms') {
    const columns: DirectionReportColumn[] = [
      { key: 'roomNumber', label: 'N° Chambre', minWidthPx: 130, pdfWeight: 0.9 },
      { key: 'category', label: 'Catégorie d’hébergement', minWidthPx: 230, pdfWeight: 1.9 },
      { key: 'floor', label: 'Zone / Étage', minWidthPx: 145, pdfWeight: 1.1 },
      { key: 'status', label: 'Statut actuel', minWidthPx: 155, pdfWeight: 1.2 },
      { key: 'housekeeping', label: 'Ménage', minWidthPx: 135, pdfWeight: 1.0 },
      {
        key: 'bookings',
        label: 'Séjours',
        minWidthPx: 105,
        pdfWeight: 0.75,
        align: 'right',
      },
      {
        key: 'nights',
        label: 'Nuits vendues',
        minWidthPx: 135,
        pdfWeight: 0.95,
        align: 'right',
      },
      {
        key: 'occupancy',
        label: 'Taux d’occupation',
        minWidthPx: 155,
        pdfWeight: 1.1,
        align: 'right',
      },
      {
        key: 'revenue',
        label: 'Chiffre d’affaires',
        minWidthPx: 180,
        pdfWeight: 1.35,
        align: 'right',
      },
    ]

    let sumBookings = 0
    let sumNights = 0
    let sumRevenue = 0

    const rows = analytics.roomPerformance.map((rp) => {
      sumBookings += rp.bookingsCount
      sumNights += rp.soldNights
      sumRevenue += rp.revenueXof

      return {
        roomNumber: rp.roomNumber,
        category: rp.roomTypeName,
        floor: rp.floor || '—',
        status: ROOM_STATUS_LABELS_FR[rp.status] ?? rp.status,
        housekeeping:
          HOUSEKEEPING_LABELS_FR[rp.housekeepingStatus] ?? rp.housekeepingStatus,
        bookings: String(rp.bookingsCount),
        nights: `${rp.soldNights} / ${rp.availableNights}`,
        occupancy: `${rp.occupancyPct} %`,
        revenue: formatXofPlain(rp.revenueXof),
      }
    })

    return {
      type: 'rooms',
      title: 'Performance détaillée par chambre',
      subtitle: 'Taux d’occupation, nuits vendues et revenus générés par unité.',
      fileSlug: 'performance-chambres',
      hotelName,
      periodLabel: analytics.range.label,
      periodRangeText,
      generatedAtLabel,
      pdfOrientation: 'landscape',
      highlights: [
        { label: 'Parc total', value: `${analytics.roomInventory.totalRooms} ch.` },
        { label: 'Nuits vendues', value: `${sumNights} nuits` },
        { label: 'Occupation moyenne', value: `${analytics.periodOccupancyPct} %` },
        { label: 'CA hébergement', value: formatXofPlain(sumRevenue) },
      ],
      columns,
      rows,
      totalsRow:
        rows.length > 0
          ? {
              roomNumber: 'TOTAL',
              category: `${rows.length} chambres`,
              floor: '',
              status: '',
              housekeeping: '',
              bookings: String(sumBookings),
              nights: `${sumNights} nuits`,
              occupancy: `${analytics.periodOccupancyPct} %`,
              revenue: formatXofPlain(sumRevenue),
            }
          : undefined,
    }
  }

  // reportType === 'guests'
  const columns: DirectionReportColumn[] = [
    { key: 'name', label: 'Nom complet du client', minWidthPx: 235, pdfWeight: 1.9 },
    { key: 'phone', label: 'Téléphone / WhatsApp', minWidthPx: 190, pdfWeight: 1.4 },
    { key: 'email', label: 'Adresse email', minWidthPx: 250, pdfWeight: 2.0 },
    {
      key: 'stays',
      label: 'Nombre de séjours',
      minWidthPx: 155,
      pdfWeight: 1.0,
      align: 'right',
    },
    { key: 'lastCheckIn', label: 'Dernière arrivée', minWidthPx: 165, pdfWeight: 1.15 },
    {
      key: 'totalSpent',
      label: 'Total cumulé',
      minWidthPx: 185,
      pdfWeight: 1.4,
      align: 'right',
    },
  ]

  let sumStays = 0
  let sumSpent = 0

  const rows = guests.map((g) => {
    sumStays += g.staysCount
    sumSpent += g.totalSpentXof
    return {
      name: g.guestName,
      phone: formatPhoneForSpreadsheet(g.guestPhone),
      email: g.guestEmail || '—',
      stays: String(g.staysCount),
      lastCheckIn: g.lastCheckIn ? formatIsoDateFrShort(g.lastCheckIn) : '—',
      totalSpent: formatXofPlain(g.totalSpentXof),
    }
  })

  return {
    type: 'guests',
    title: 'Base clients complète',
    subtitle: 'Fichier clients consolidé avec nombre de séjours et dépenses cumulées.',
    fileSlug: 'base-clients',
    hotelName,
    periodLabel: 'Base complète',
    periodRangeText,
    generatedAtLabel,
    pdfOrientation: 'landscape',
    highlights: [
      { label: 'Clients uniques', value: String(rows.length) },
      { label: 'Séjours cumulés', value: String(sumStays) },
      { label: 'CA clients cumulé', value: formatXofPlain(sumSpent) },
      {
        label: 'Panier moyen client',
        value:
          rows.length > 0 ? formatXofPlain(Math.round(sumSpent / rows.length)) : '0 FCFA',
      },
    ],
    columns,
    rows,
    totalsRow:
      rows.length > 0
        ? {
            name: 'TOTAL',
            phone: `${rows.length} client(s)`,
            email: '',
            stays: String(sumStays),
            lastCheckIn: '',
            totalSpent: formatXofPlain(sumSpent),
          }
        : undefined,
  }
}

/**
 * Génère un fichier CSV structuré (UTF-8 avec BOM + `;`), avec cartouche Direction,
 * en-têtes explicites et ligne de totaux, directement lisible dans Excel francophone.
 */
export function buildDirectionReportCsv(report: DirectionReportData): string {
  const lines: string[] = []

  lines.push(
    [
      escapeCsvField(`${report.hotelName.toUpperCase()} — ${report.title}`),
      escapeCsvField(`Période : ${report.periodLabel} (${report.periodRangeText})`),
      escapeCsvField(`Généré le : ${report.generatedAtLabel}`),
      escapeCsvField('Confidentiel — Direction'),
    ].join(';'),
  )
  lines.push('')
  lines.push(report.columns.map((c) => escapeCsvField(c.label)).join(';'))

  for (const row of report.rows) {
    lines.push(
      report.columns.map((c) => escapeCsvField(row[c.key] ?? '')).join(';'),
    )
  }

  if (report.totalsRow) {
    lines.push('')
    lines.push(
      report.columns
        .map((c) => escapeCsvField(report.totalsRow?.[c.key] ?? ''))
        .join(';'),
    )
  }

  return `\uFEFF${lines.join('\r\n')}`
}

/**
 * Conservé pour compatibilité directe des tests unitaires existants.
 */
export function buildGuestsCsv(guests: readonly AdminGuestSummary[]): string {
  const headers = [
    'Nom complet',
    'Téléphone / WhatsApp',
    'Email',
    'Nombre de séjours',
    'Total cumulé (FCFA)',
    'Dernière arrivée',
  ]

  const rows = guests.map((g) =>
    [
      escapeCsvField(g.guestName),
      escapeCsvField(g.guestPhone),
      escapeCsvField(g.guestEmail),
      escapeCsvField(g.staysCount),
      escapeCsvField(g.totalSpentXof),
      escapeCsvField(g.lastCheckIn),
    ].join(';'),
  )

  return `\uFEFF${headers.join(';')}\n${rows.join('\n')}`
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  if (typeof window === 'undefined') return
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
