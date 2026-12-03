import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import {
  computeAdminDashboardAnalytics,
  computeAdminDashboardKpis,
} from '../src/lib/admin/kpi'
import {
  buildDirectionReportCsv,
  buildDirectionReportData,
  buildGuestsCsv,
  escapeCsvField,
} from '../src/lib/admin/csv'
import { buildDirectionReportPdf } from '../src/lib/admin/report-pdf'
import type {
  AdminBookingItem,
  AdminPaymentRecord,
  AdminPhysicalRoom,
} from '../src/lib/admin/types'

const ROOMS: AdminPhysicalRoom[] = [
  {
    id: 'r1',
    roomTypeSlug: 'bungalow-chaume',
    roomTypeName: 'Bungalow',
    roomNumber: 'B01',
    floor: 'Jardin',
    status: 'active',
    housekeepingStatus: 'clean',
    basePriceXof: 48000,
    weekendPriceXof: 52000,
  },
  {
    id: 'r2',
    roomTypeSlug: 'suite-prestige',
    roomTypeName: 'Suite',
    roomNumber: 'S01',
    floor: 'Aile Nord',
    status: 'active',
    housekeepingStatus: 'inspected',
    basePriceXof: 55000,
    weekendPriceXof: 60000,
  },
  {
    id: 'r3',
    roomTypeSlug: 'chambre-twin',
    roomTypeName: 'Twin',
    roomNumber: 'T01',
    floor: 'RDC',
    status: 'maintenance',
    housekeepingStatus: 'dirty',
    basePriceXof: 35000,
    weekendPriceXof: 38000,
  },
]

const BOOKINGS: AdminBookingItem[] = [
  {
    id: 'b1',
    bookingCode: 'LWL-1001',
    status: 'checked_in',
    source: 'website',
    roomId: 'r1',
    roomNumber: 'B01',
    roomTypeSlug: 'bungalow-chaume',
    roomTypeName: 'Bungalow',
    checkIn: '2026-11-25',
    checkOut: '2026-11-27',
    nights: 2,
    adults: 2,
    children: 0,
    guestName: 'A. Traoré',
    guestPhone: '+22670000001',
    guestEmail: 'traore@example.bf',
    totalXof: 96000,
    amountPaidXof: 96000,
    internalNotes: '',
    createdAt: 1,
  },
  {
    id: 'b2',
    bookingCode: 'LWL-1002',
    status: 'pending',
    source: 'booking_com',
    roomId: 'r2',
    roomNumber: 'S01',
    roomTypeSlug: 'suite-prestige',
    roomTypeName: 'Suite',
    checkIn: '2026-11-26',
    checkOut: '2026-11-28',
    nights: 2,
    adults: 2,
    children: 0,
    guestName: 'M. Kaboré',
    guestPhone: '+22670000002',
    guestEmail: 'kabore@example.bf',
    totalXof: 110000,
    amountPaidXof: 0,
    internalNotes: '',
    createdAt: 2,
  },
  {
    id: 'b3',
    bookingCode: 'LWL-1003',
    status: 'cancelled',
    source: 'phone',
    roomId: 'r2',
    roomNumber: 'S01',
    roomTypeSlug: 'suite-prestige',
    roomTypeName: 'Suite',
    checkIn: '2026-11-26',
    checkOut: '2026-11-27',
    nights: 1,
    adults: 1,
    children: 0,
    guestName: 'Client Annulé',
    guestPhone: '+22670000003',
    guestEmail: '',
    totalXof: 55000,
    amountPaidXof: 0,
    internalNotes: '',
    createdAt: 3,
  },
]

describe('KPIs Tableau de bord & Export CSV clients', () => {
  it('calcule arrivées, occupation %, revenus XOF et sources en excluant les annulées', () => {
    const kpis = computeAdminDashboardKpis(ROOMS, BOOKINGS, '2026-11-26')

    // 2 chambres actives (r3 est en maintenance), 2 occupées le 26 nov (b1 + b2) -> 100%
    expect(kpis.activeRoomsTotal).toBe(2)
    expect(kpis.occupiedRoomsToday).toBe(2)
    expect(kpis.occupancyRatePct).toBe(100)
    expect(kpis.arrivalsToday).toBe(1) // b2 (b3 annulée exclue)
    expect(kpis.departuresToday).toBe(0)
    expect(kpis.pendingToReviewCount).toBe(1)
    expect(kpis.bySource.website).toBe(1)
    expect(kpis.bySource.booking_com).toBe(1)
    expect(kpis.bySource.phone).toBe(0)
    expect(kpis.revenueMonthXof).toBe(206000)
  })

  it('génère un CSV UTF-8 avec BOM et échappe proprement guillemets et point-virgules', () => {
    const csv = buildGuestsCsv([
      {
        guestName: 'M. "Jean"; Ouédraogo',
        guestPhone: '+226 70 11 22 33',
        guestEmail: 'jean@example.bf',
        staysCount: 2,
        totalSpentXof: 192000,
        lastCheckIn: '2026-11-26',
      },
    ])

    expect(csv.startsWith('\uFEFFNom complet;')).toBe(true)
    expect(csv).toContain('"M. ""Jean""; Ouédraogo"')
    expect(csv).toContain(';192000;2026-11-26')
  })

  it('calcule ADR, RevPAR, impayés, moyens de paiement, prévision 14j et chambres occupées manuellement', () => {
    const payments: AdminPaymentRecord[] = [
      {
        id: 'p1',
        receiptNumber: 'REC-2026-001',
        invoiceNumber: 'FAC-2026-001',
        bookingCode: 'LWL-1001',
        guestName: 'A. Traoré',
        amountXof: 96000,
        method: 'orange_money',
        paidAt: Date.parse('2026-11-26T10:30:00Z'),
      },
    ]

    const roomsWithManualOccupied: AdminPhysicalRoom[] = [
      ...ROOMS,
      {
        id: 'r4',
        roomTypeSlug: 'chambre-danfani',
        roomTypeName: 'Chambre Dan Fani',
        roomNumber: 'C01',
        floor: 'RDC',
        status: 'occupied',
        housekeepingStatus: 'clean',
        basePriceXof: 40000,
        weekendPriceXof: 42000,
      },
    ]

    const analytics = computeAdminDashboardAnalytics({
      rooms: roomsWithManualOccupied,
      bookings: BOOKINGS,
      payments,
      period: '7d',
      todayIso: '2026-11-26',
    })

    // 3 chambres commercialisables (r1, r2, r4 ; r3 maintenance exclue), toutes 3 occupées le 26 nov
    expect(analytics.kpis.activeRoomsTotal).toBe(3)
    expect(analytics.kpis.occupiedRoomsToday).toBe(3)
    expect(analytics.kpis.occupancyRatePct).toBe(100)
    expect(analytics.collectedRevenueXof).toBe(96000)
    expect(analytics.unpaidBalanceXof).toBe(110000)
    expect(analytics.unpaidBookingsCount).toBe(1)
    expect(analytics.adrXof).toBeGreaterThan(0)
    expect(analytics.revParXof).toBeGreaterThan(0)
    expect(analytics.cancelledCount).toBe(1)
    expect(analytics.cancellationRatePct).toBe(33)
    expect(analytics.forecast14d).toHaveLength(14)
    expect(analytics.paymentMethods[0].method).toBe('orange_money')
    expect(analytics.paymentMethods[0].amountXof).toBe(96000)
    expect(analytics.categoryPerformance.length).toBeGreaterThanOrEqual(3)
  })

  it('génère les exports Direction CSV (UTF-8 BOM + totaux) et PDF (A4 Portrait & Paysage)', async () => {
    const payments: AdminPaymentRecord[] = [
      {
        id: 'p1',
        receiptNumber: 'REC-2026-001',
        bookingCode: 'LWL-1001',
        guestName: 'A. Traoré',
        amountXof: 96000,
        method: 'cash',
        paidAt: Date.parse('2026-11-26T11:00:00Z'),
      },
    ]

    const analytics = computeAdminDashboardAnalytics({
      rooms: ROOMS,
      bookings: BOOKINGS,
      payments,
      period: 'month',
      todayIso: '2026-11-26',
    })

    const summaryReport = buildDirectionReportData({
      reportType: 'summary',
      analytics,
      guests: [],
      hotelName: 'Résidence Hôtel Lwili',
      nowTs: Date.parse('2026-11-26T12:00:00Z'),
    })
    const summaryCsv = buildDirectionReportCsv(summaryReport)
    expect(summaryCsv.startsWith('\uFEFF')).toBe(true)
    expect(summaryCsv).toContain('Synthèse Direction')
    expect(summaryCsv).toContain('Tarif moyen par nuit vendue (ADR)')
    expect(summaryCsv).toContain('Revenu par chambre disponible (RevPAR)')

    const summaryPdfBytes = await buildDirectionReportPdf(summaryReport)
    const summaryPdf = await PDFDocument.load(summaryPdfBytes)
    expect(summaryPdf.getPageCount()).toBeGreaterThanOrEqual(1)
    const firstSummarySize = summaryPdf.getPage(0).getSize()
    expect(firstSummarySize.height).toBeGreaterThan(firstSummarySize.width) // Portrait A4

    const bookingsReport = buildDirectionReportData({
      reportType: 'bookings',
      analytics,
      guests: [],
      hotelName: 'Résidence Hôtel Lwili',
      nowTs: Date.parse('2026-11-26T12:00:00Z'),
    })
    const bookingsCsv = buildDirectionReportCsv(bookingsReport)
    expect(bookingsCsv).toContain('Code réservation;Nom complet du client;')
    expect(bookingsCsv).toContain('+226 70 00 00 01')
    expect(bookingsCsv).toContain('TOTAL;')

    const bookingsPdfBytes = await buildDirectionReportPdf(bookingsReport)
    const bookingsPdf = await PDFDocument.load(bookingsPdfBytes)
    const firstBookingsSize = bookingsPdf.getPage(0).getSize()
    expect(firstBookingsSize.width).toBeGreaterThan(firstBookingsSize.height) // Paysage A4 large
  })

  it('neutralise les injections de formules tableur CSV sans altérer les téléphones et montants', () => {
    expect(escapeCsvField('=CMD|\' /C calc\'!A0')).toBe("'=CMD|' /C calc'!A0")
    expect(escapeCsvField('@SUM(1+1)')).toBe("'@SUM(1+1)")
    expect(escapeCsvField('+1+2')).toBe("'+1+2")
    expect(escapeCsvField('-2+3')).toBe("'-2+3")
    expect(escapeCsvField('+226 70 00 00 01')).toBe('+226 70 00 00 01')
    expect(escapeCsvField('-15 000 FCFA')).toBe('-15 000 FCFA')
  })
})
