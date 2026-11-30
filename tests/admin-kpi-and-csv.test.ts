import { describe, expect, it } from 'vitest'
import { computeAdminDashboardKpis } from '../src/lib/admin/kpi'
import { buildGuestsCsv } from '../src/lib/admin/csv'
import type {
  AdminBookingItem,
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
})
