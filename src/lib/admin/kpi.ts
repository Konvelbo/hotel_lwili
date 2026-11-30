/**
 * Calcul pur des indicateurs clés (KPIs) du tableau de bord hôtelier.
 */

import { addDaysIso, getTodayInOuagadougou } from '@/lib/booking/dates'
import type {
  AdminBookingItem,
  AdminPhysicalRoom,
  BookingSource,
} from './types'

export interface AdminDashboardKpis {
  todayIso: string
  arrivalsToday: number
  departuresToday: number
  occupiedRoomsToday: number
  activeRoomsTotal: number
  occupancyRatePct: number
  pendingToReviewCount: number
  revenueTodayXof: number
  revenueWeekXof: number
  revenueMonthXof: number
  bySource: Record<BookingSource, number>
}

export function computeAdminDashboardKpis(
  rooms: readonly AdminPhysicalRoom[],
  bookings: readonly AdminBookingItem[],
  todayIso: string = getTodayInOuagadougou(),
): AdminDashboardKpis {
  const activeRoomsTotal = rooms.filter((r) => r.status === 'active').length

  const validBookings = bookings.filter(
    (b) =>
      b.status !== 'cancelled' &&
      b.status !== 'expired' &&
      b.status !== 'no_show',
  )

  const arrivalsToday = validBookings.filter(
    (b) => b.checkIn === todayIso,
  ).length

  const departuresToday = validBookings.filter(
    (b) => b.checkOut === todayIso,
  ).length

  // Une chambre est occupée la nuit du jour si checkIn <= todayIso < checkOut
  const occupiedRoomIds = new Set<string>()
  for (const b of validBookings) {
    if (
      (b.status === 'confirmed' ||
        b.status === 'checked_in' ||
        b.status === 'pending') &&
      b.checkIn <= todayIso &&
      todayIso < b.checkOut
    ) {
      occupiedRoomIds.add(b.roomId)
    }
  }

  const occupiedRoomsToday = occupiedRoomIds.size
  const occupancyRatePct =
    activeRoomsTotal > 0
      ? Math.round((occupiedRoomsToday / activeRoomsTotal) * 100)
      : 0

  const pendingToReviewCount = bookings.filter(
    (b) => b.status === 'pending',
  ).length

  const weekStart = addDaysIso(todayIso, -6)
  const monthPrefix = todayIso.slice(0, 7) // YYYY-MM

  let revenueTodayXof = 0
  let revenueWeekXof = 0
  let revenueMonthXof = 0

  const bySource: Record<BookingSource, number> = {
    website: 0,
    phone: 0,
    walk_in: 0,
    whatsapp: 0,
    booking_com: 0,
  }

  for (const b of validBookings) {
    bySource[b.source] = (bySource[b.source] ?? 0) + 1

    const nightlyAvg = b.nights > 0 ? Math.round(b.totalXof / b.nights) : b.totalXof
    if (b.checkIn <= todayIso && todayIso < b.checkOut) {
      revenueTodayXof += nightlyAvg
    }
    if (b.checkIn >= weekStart && b.checkIn <= todayIso) {
      revenueWeekXof += b.totalXof
    }
    if (b.checkIn.startsWith(monthPrefix)) {
      revenueMonthXof += b.totalXof
    }
  }

  return {
    todayIso,
    arrivalsToday,
    departuresToday,
    occupiedRoomsToday,
    activeRoomsTotal,
    occupancyRatePct,
    pendingToReviewCount,
    revenueTodayXof,
    revenueWeekXof,
    revenueMonthXof,
    bySource,
  }
}
