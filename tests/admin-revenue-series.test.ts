import { describe, expect, it } from 'vitest'
import {
  buildAdminRevenueSeries,
  formatCompactXofAxis,
} from '../src/lib/admin/revenue-series'
import type { AdminBookingItem, AdminPaymentRecord } from '../src/lib/admin/types'

function makeBooking(
  overrides: Partial<AdminBookingItem> & { id: string; checkIn: string; totalXof: number },
): AdminBookingItem {
  return {
    bookingCode: `LWL-${overrides.id}`,
    status: 'confirmed',
    source: 'website',
    roomId: 'r1',
    roomNumber: 'B01',
    roomTypeSlug: 'bungalow-toit-chaume',
    roomTypeName: 'Bungalow Rond',
    checkOut: overrides.checkIn,
    nights: 2,
    adults: 2,
    children: 0,
    guestName: 'Client Test',
    guestPhone: '+22670000000',
    guestEmail: 'client@example.bf',
    amountPaidXof: 0,
    internalNotes: '',
    createdAt: Date.UTC(2026, 11, 1),
    ...overrides,
  }
}

function makePayment(
  overrides: Partial<AdminPaymentRecord> & { id: string; paidAt: number; amountXof: number },
): AdminPaymentRecord {
  return {
    bookingCode: 'LWL-0001',
    guestName: 'Client Test',
    method: 'cash',
    receiptNumber: `REC-${overrides.id}`,
    ...overrides,
  }
}

describe('buildAdminRevenueSeries', () => {
  const todayIso = '2026-12-01' // mardi 1er décembre 2026 (Semaine 49)

  const sampleBookings: AdminBookingItem[] = [
    makeBooking({ id: '1', checkIn: '2026-12-02', totalXof: 319600 }), // semaine 49 / déc 2026
    makeBooking({ id: '2', checkIn: '2026-11-26', totalXof: 120000 }), // semaine 48 / nov 2026
    makeBooking({
      id: '3',
      checkIn: '2026-12-01',
      totalXof: 85000,
      status: 'cancelled', // doit être exclu
    }),
    makeBooking({ id: '4', checkIn: '2025-08-14', totalXof: 450000 }), // année 2025
  ]

  const samplePayments: AdminPaymentRecord[] = [
    makePayment({
      id: 'p1',
      paidAt: Date.UTC(2026, 11, 1, 14, 0, 0), // 2026-12-01
      amountXof: 319600,
    }),
    makePayment({
      id: 'p2',
      paidAt: Date.UTC(2026, 10, 26, 10, 0, 0), // 2026-11-26
      amountXof: 60000,
    }),
  ]

  it('agrège par jour sur 14 jours en excluant les réservations annulées', () => {
    const res = buildAdminRevenueSeries(sampleBookings, samplePayments, 'day', todayIso)
    expect(res.points).toHaveLength(14)

    const dec01 = res.points.find((p) => p.key === '2026-12-01')
    const dec02 = res.points.find((p) => p.key === '2026-12-02')
    const nov26 = res.points.find((p) => p.key === '2026-11-26')

    expect(dec01?.isCurrent).toBe(true)
    expect(dec01?.bookedXof).toBe(0) // l'annulée de 85 000 est ignorée
    expect(dec01?.collectedXof).toBe(319600)
    expect(dec02?.bookedXof).toBe(319600)
    expect(nov26?.bookedXof).toBe(120000)
    expect(nov26?.collectedXof).toBe(60000)
    expect(res.totalBookedXof).toBe(439600)
    expect(res.totalCollectedXof).toBe(379600)
  })

  it('agrège par semaine ISO (8 dernières semaines) et calcule la variation', () => {
    const res = buildAdminRevenueSeries(sampleBookings, samplePayments, 'week', todayIso)
    expect(res.points).toHaveLength(8)

    const s49 = res.points.find((p) => p.key === '2026-S49')
    const s48 = res.points.find((p) => p.key === '2026-S48')

    expect(s49?.isCurrent).toBe(true)
    expect(s49?.bookedXof).toBe(319600)
    expect(s49?.collectedXof).toBe(319600)
    expect(s48?.bookedXof).toBe(120000)
    expect(s48?.collectedXof).toBe(60000)
    expect(res.deltaBookedPct).toBe(166)
    expect(res.deltaCollectedPct).toBe(433)
  })

  it('agrège par mois sur les 12 mois de l’année en cours', () => {
    const res = buildAdminRevenueSeries(sampleBookings, samplePayments, 'month', todayIso)
    expect(res.points).toHaveLength(12)

    const nov = res.points.find((p) => p.key === '2026-11')
    const dec = res.points.find((p) => p.key === '2026-12')

    expect(nov?.bookedXof).toBe(120000)
    expect(dec?.bookedXof).toBe(319600)
    expect(dec?.collectedXof).toBe(319600)
    expect(dec?.isCurrent).toBe(true)
    expect(res.totalBookedXof).toBe(439600)
  })

  it('agrège par année sur plusieurs exercices', () => {
    const res = buildAdminRevenueSeries(sampleBookings, samplePayments, 'year', todayIso)
    expect(res.points.length).toBeGreaterThanOrEqual(4)

    const y2025 = res.points.find((p) => p.key === '2025')
    const y2026 = res.points.find((p) => p.key === '2026')

    expect(y2025?.bookedXof).toBe(450000)
    expect(y2026?.bookedXof).toBe(439600)
    expect(y2026?.collectedXof).toBe(379600)
    expect(y2026?.isCurrent).toBe(true)
  })

  it('formate l’axe Y compact FCFA proprement', () => {
    expect(formatCompactXofAxis(0)).toBe('0')
    expect(formatCompactXofAxis(45000)).toBe('45 k')
    expect(formatCompactXofAxis(1500000)).toBe('1,5 M')
    expect(formatCompactXofAxis(2000000)).toBe('2 M')
  })
})
