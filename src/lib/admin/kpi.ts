/**
 * Calcul pur des indicateurs clés (KPIs) et analytiques du tableau de bord hôtelier
 * Résidence Hôtel Lwili (vue Direction Générale & Réception).
 */

import { addDaysIso, countNights, getTodayInOuagadougou } from '@/lib/booking/dates'
import {
  BOOKING_SOURCE_LABELS_FR,
  PAYMENT_METHOD_LABELS_FR,
  type AdminBlockItem,
  type AdminBookingItem,
  type AdminPaymentRecord,
  type AdminPhysicalRoom,
  type BookingSource,
  type HousekeepingStatus,
  type ManualPaymentMethod,
  type RoomOperationalStatus,
} from './types'

export type DashboardPeriod = 'today' | '7d' | '30d' | 'month' | 'year'
export type ExportPeriod = DashboardPeriod | 'all'

export const DASHBOARD_PERIOD_OPTIONS: readonly {
  value: DashboardPeriod
  label: string
}[] = [
  { value: 'today', label: 'Aujourd’hui' },
  { value: '7d', label: '7 jours' },
  { value: '30d', label: '30 jours' },
  { value: 'month', label: 'Ce mois' },
  { value: 'year', label: 'Cette année' },
]

export const EXPORT_PERIOD_OPTIONS: readonly {
  value: ExportPeriod
  label: string
}[] = [
  ...DASHBOARD_PERIOD_OPTIONS,
  { value: 'all', label: 'Tout l’historique' },
]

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

export interface PeriodRangeInfo {
  period: ExportPeriod
  label: string
  startIso: string
  endIso: string
  previousStartIso: string
  previousEndIso: string
  days: number
}

export interface RoomInventorySummary {
  totalRooms: number
  sellableRooms: number
  freeCleanCount: number
  freeDirtyCount: number
  occupiedCount: number
  blockedTodayCount: number
  maintenanceCount: number
}

export interface PaymentMethodMetric {
  method: ManualPaymentMethod
  label: string
  amountXof: number
  count: number
  sharePct: number
}

export interface SourcePerformanceMetric {
  source: BookingSource
  label: string
  count: number
  countPct: number
  revenueXof: number
  revenuePct: number
}

export interface CategoryPerformanceMetric {
  roomTypeSlug: string
  roomTypeName: string
  roomCount: number
  bookingsCount: number
  soldNights: number
  availableNights: number
  occupancyPct: number
  revenueXof: number
  adrXof: number
}

export interface RoomPerformanceMetric {
  roomId: string
  roomNumber: string
  roomTypeSlug: string
  roomTypeName: string
  floor: string
  status: RoomOperationalStatus
  housekeepingStatus: HousekeepingStatus
  bookingsCount: number
  soldNights: number
  availableNights: number
  occupancyPct: number
  revenueXof: number
}

export interface DailyOccupancyForecastPoint {
  dateIso: string
  dayNum: string
  shortDate: string
  weekdayShort: string
  occupiedCount: number
  blockedCount: number
  sellableCount: number
  occupancyPct: number
  arrivalsCount: number
  departuresCount: number
  isToday: boolean
  isWeekend: boolean
}

export interface AdminDashboardAnalytics {
  todayIso: string
  range: PeriodRangeInfo
  kpis: AdminDashboardKpis
  // Indicateurs DG de la période sélectionnée
  stayRevenueXof: number
  bookedRevenueXof: number
  bookedRevenueDeltaPct: number | null
  collectedRevenueXof: number
  collectedRevenueDeltaPct: number | null
  paymentsCount: number
  unpaidBalanceXof: number
  unpaidBookingsCount: number
  soldNights: number
  availableRoomNights: number
  periodOccupancyPct: number
  occupancyDeltaPts: number | null
  adrXof: number
  revParXof: number
  avgStayNights: number
  cancelledCount: number
  noShowCount: number
  cancellationRatePct: number
  // Opérations du jour (Réception)
  arrivalsTodayList: AdminBookingItem[]
  departuresTodayList: AdminBookingItem[]
  inHouseTodayList: AdminBookingItem[]
  pendingList: AdminBookingItem[]
  roomInventory: RoomInventorySummary
  // Analyses détaillées (DG)
  paymentMethods: PaymentMethodMetric[]
  sourcePerformance: SourcePerformanceMetric[]
  categoryPerformance: CategoryPerformanceMetric[]
  roomPerformance: RoomPerformanceMetric[]
  forecast14d: DailyOccupancyForecastPoint[]
  // Sous-ensembles filtrés sur la période (pour les exports Direction)
  periodBookings: AdminBookingItem[]
  periodPayments: AdminPaymentRecord[]
}

const VALID_BOOKING_EXCLUDED = new Set(['cancelled', 'expired', 'no_show'])

export function isValidBookingStatus(status: string): boolean {
  return !VALID_BOOKING_EXCLUDED.has(status)
}

export function isSellableRoomStatus(status: RoomOperationalStatus): boolean {
  return status === 'active' || status === 'occupied'
}

export function timestampToOuagaIsoDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Ouagadougou',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toISOString().slice(0, 10)
  }
}

export function formatIsoDateFrShort(iso: string): string {
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}/${m}/${y}`
}

function getWeekdayShortFr(iso: string): { label: string; isWeekend: boolean } {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0))
  const day = dt.getUTCDay()
  const labels = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
  return {
    label: labels[day] ?? '',
    isWeekend: day === 0 || day === 5 || day === 6,
  }
}

function formatDayMonthShort(iso: string): string {
  const months = [
    'jan',
    'fév',
    'mar',
    'avr',
    'mai',
    'juin',
    'juil',
    'août',
    'sep',
    'oct',
    'nov',
    'déc',
  ]
  const [, mStr, dStr] = iso.split('-')
  const m = Number(mStr) - 1
  return `${dStr} ${months[m] ?? mStr}`
}

/**
 * Calcule le nombre de nuits d'un séjour [checkIn, checkOut) qui tombent dans
 * la fenêtre inclusive [windowStartIso, windowEndIso].
 */
function computeOverlapNights(
  checkIn: string,
  checkOut: string,
  windowStartIso: string,
  windowEndIso: string,
): number {
  const windowEndExclusive = addDaysIso(windowEndIso, 1)
  const start = checkIn > windowStartIso ? checkIn : windowStartIso
  const end = checkOut < windowEndExclusive ? checkOut : windowEndExclusive
  if (end <= start) return 0
  return Math.max(0, countNights(start, end))
}

function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : null
  }
  return Math.round(((current - previous) / previous) * 100)
}

export function resolvePeriodRange(
  period: ExportPeriod,
  todayIso: string = getTodayInOuagadougou(),
  bookings: readonly AdminBookingItem[] = [],
  payments: readonly AdminPaymentRecord[] = [],
): PeriodRangeInfo {
  if (period === 'today') {
    const prev = addDaysIso(todayIso, -1)
    return {
      period,
      label: 'Aujourd’hui',
      startIso: todayIso,
      endIso: todayIso,
      previousStartIso: prev,
      previousEndIso: prev,
      days: 1,
    }
  }

  if (period === '7d') {
    const startIso = addDaysIso(todayIso, -6)
    return {
      period,
      label: '7 derniers jours',
      startIso,
      endIso: todayIso,
      previousStartIso: addDaysIso(startIso, -7),
      previousEndIso: addDaysIso(startIso, -1),
      days: 7,
    }
  }

  if (period === '30d') {
    const startIso = addDaysIso(todayIso, -29)
    return {
      period,
      label: '30 derniers jours',
      startIso,
      endIso: todayIso,
      previousStartIso: addDaysIso(startIso, -30),
      previousEndIso: addDaysIso(startIso, -1),
      days: 30,
    }
  }

  if (period === 'month') {
    const startIso = `${todayIso.slice(0, 7)}-01`
    const days = Math.max(1, countNights(startIso, addDaysIso(todayIso, 1)))
    const prevEnd = addDaysIso(startIso, -1)
    const prevStart = addDaysIso(prevEnd, -(days - 1))
    return {
      period,
      label: 'Ce mois en cours',
      startIso,
      endIso: todayIso,
      previousStartIso: prevStart,
      previousEndIso: prevEnd,
      days,
    }
  }

  if (period === 'year') {
    const year = Number(todayIso.slice(0, 4))
    const startIso = `${year}-01-01`
    const days = Math.max(1, countNights(startIso, addDaysIso(todayIso, 1)))
    const prevStart = `${year - 1}-01-01`
    const prevEnd = `${year - 1}${todayIso.slice(4)}`
    return {
      period,
      label: `Année ${year}`,
      startIso,
      endIso: todayIso,
      previousStartIso: prevStart,
      previousEndIso: prevEnd,
      days,
    }
  }

  // period === 'all'
  let earliest = todayIso
  let latest = todayIso
  for (const b of bookings) {
    if (b.checkIn && b.checkIn < earliest) earliest = b.checkIn
    if (b.checkOut && b.checkOut > latest) latest = b.checkOut
  }
  for (const p of payments) {
    const pIso = timestampToOuagaIsoDate(p.paidAt)
    if (pIso < earliest) earliest = pIso
    if (pIso > latest) latest = pIso
  }
  const days = Math.max(1, countNights(earliest, addDaysIso(latest, 1)))
  return {
    period: 'all',
    label: 'Tout l’historique',
    startIso: earliest,
    endIso: latest,
    previousStartIso: earliest,
    previousEndIso: earliest,
    days,
  }
}

export function computeAdminDashboardKpis(
  rooms: readonly AdminPhysicalRoom[],
  bookings: readonly AdminBookingItem[],
  todayIso: string = getTodayInOuagadougou(),
): AdminDashboardKpis {
  // Chambres vendables = actives + occupées manuellement (hors maintenance & hors service)
  const sellableRooms = rooms.filter((r) => isSellableRoomStatus(r.status))
  const activeRoomsTotal = sellableRooms.length

  const validBookings = bookings.filter((b) => isValidBookingStatus(b.status))

  const arrivalsToday = validBookings.filter(
    (b) => b.checkIn === todayIso,
  ).length

  const departuresToday = validBookings.filter(
    (b) => b.checkOut === todayIso,
  ).length

  // Une chambre est occupée aujourd'hui si une réservation active couvre la nuit
  // OU si la réception l'a basculée manuellement en statut "occupied".
  const occupiedRoomIds = new Set<string>()
  for (const r of sellableRooms) {
    if (r.status === 'occupied') {
      occupiedRoomIds.add(r.id)
    }
  }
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

  const occupiedRoomsToday = Math.min(activeRoomsTotal, occupiedRoomIds.size)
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

export function computeAdminDashboardAnalytics(params: {
  rooms: readonly AdminPhysicalRoom[]
  bookings: readonly AdminBookingItem[]
  payments: readonly AdminPaymentRecord[]
  blocks?: readonly AdminBlockItem[]
  period: ExportPeriod
  todayIso?: string
}): AdminDashboardAnalytics {
  const {
    rooms,
    bookings,
    payments,
    blocks = [],
    period,
    todayIso = getTodayInOuagadougou(),
  } = params

  const kpis = computeAdminDashboardKpis(rooms, bookings, todayIso)
  const range = resolvePeriodRange(period, todayIso, bookings, payments)
  const sellableRooms = rooms.filter((r) => isSellableRoomStatus(r.status))
  const sellableCount = sellableRooms.length
  const availableRoomNights = Math.max(0, sellableCount * range.days)

  const validBookings = bookings.filter((b) => isValidBookingStatus(b.status))

  // --- 1. Réservations & Nuits sur la période ---
  const periodBookings: AdminBookingItem[] = []
  let stayRevenueXof = 0
  let bookedRevenueXof = 0
  let soldNights = 0
  let stayNightsSumForAvg = 0
  let stayCountForAvg = 0

  let prevBookedRevenueXof = 0
  let prevSoldNights = 0

  const sourceCounts: Record<BookingSource, number> = {
    website: 0,
    phone: 0,
    walk_in: 0,
    whatsapp: 0,
    booking_com: 0,
  }
  const sourceRevenues: Record<BookingSource, number> = {
    website: 0,
    phone: 0,
    walk_in: 0,
    whatsapp: 0,
    booking_com: 0,
  }

  // Agrégation par chambre physique et par catégorie
  const roomAcc = new Map<
    string,
    { bookingsCount: number; soldNights: number; revenueXof: number }
  >()
  for (const r of rooms) {
    roomAcc.set(r.id, { bookingsCount: 0, soldNights: 0, revenueXof: 0 })
  }

  for (const b of bookings) {
    const overlapsPeriod =
      period === 'all' ||
      computeOverlapNights(b.checkIn, b.checkOut, range.startIso, range.endIso) >
        0 ||
      (b.checkIn >= range.startIso && b.checkIn <= range.endIso)

    if (overlapsPeriod) {
      periodBookings.push(b)
    }
  }

  for (const b of validBookings) {
    const overlap =
      period === 'all'
        ? Math.max(0, b.nights)
        : computeOverlapNights(
            b.checkIn,
            b.checkOut,
            range.startIso,
            range.endIso,
          )
    const checkInInPeriod =
      period === 'all' ||
      (b.checkIn >= range.startIso && b.checkIn <= range.endIso)

    if (overlap > 0) {
      const proratedRev =
        b.nights > 0 ? Math.round((b.totalXof * overlap) / b.nights) : b.totalXof
      soldNights += overlap
      stayRevenueXof += proratedRev

      const acc = roomAcc.get(b.roomId)
      if (acc) {
        acc.soldNights += overlap
        acc.revenueXof += proratedRev
        acc.bookingsCount += 1
      }
    }

    if (checkInInPeriod || overlap > 0) {
      stayNightsSumForAvg += Math.max(1, b.nights)
      stayCountForAvg += 1
    }

    if (checkInInPeriod) {
      bookedRevenueXof += b.totalXof
      sourceCounts[b.source] = (sourceCounts[b.source] ?? 0) + 1
      sourceRevenues[b.source] = (sourceRevenues[b.source] ?? 0) + b.totalXof
    }

    // Période précédente (sauf 'all')
    if (period !== 'all') {
      const prevOverlap = computeOverlapNights(
        b.checkIn,
        b.checkOut,
        range.previousStartIso,
        range.previousEndIso,
      )
      if (prevOverlap > 0) {
        prevSoldNights += prevOverlap
      }
      if (
        b.checkIn >= range.previousStartIso &&
        b.checkIn <= range.previousEndIso
      ) {
        prevBookedRevenueXof += b.totalXof
      }
    }
  }

  // Pour la vue "Aujourd'hui", intégrer aussi les chambres marquées manuellement "occupied"
  // qui n'ont pas de réservation couvrant la nuit afin d'être cohérent avec kpis.occupancyRatePct.
  if (period === 'today') {
    const bookedTonight = new Set(
      validBookings
        .filter((b) => b.checkIn <= todayIso && todayIso < b.checkOut)
        .map((b) => b.roomId),
    )
    let manualOccupiedExtras = 0
    for (const r of sellableRooms) {
      if (r.status === 'occupied' && !bookedTonight.has(r.id)) {
        manualOccupiedExtras += 1
      }
    }
    soldNights = Math.min(availableRoomNights, soldNights + manualOccupiedExtras)
  }

  const periodOccupancyPct =
    availableRoomNights > 0
      ? Math.min(100, Math.round((soldNights / availableRoomNights) * 100))
      : 0

  const prevOccupancyPct =
    period !== 'all' && availableRoomNights > 0
      ? Math.min(100, Math.round((prevSoldNights / availableRoomNights) * 100))
      : null

  const occupancyDeltaPts =
    prevOccupancyPct !== null ? periodOccupancyPct - prevOccupancyPct : null

  const adrXof = soldNights > 0 ? Math.round(stayRevenueXof / soldNights) : 0
  const revParXof =
    availableRoomNights > 0
      ? Math.round(stayRevenueXof / availableRoomNights)
      : 0
  const avgStayNights =
    stayCountForAvg > 0
      ? Math.round((stayNightsSumForAvg / stayCountForAvg) * 10) / 10
      : 0

  // --- 2. Annulations & No-Show sur la période ---
  const scheduledInPeriod =
    period === 'all'
      ? bookings
      : bookings.filter(
          (b) => b.checkIn >= range.startIso && b.checkIn <= range.endIso,
        )
  const cancelledCount = scheduledInPeriod.filter(
    (b) => b.status === 'cancelled',
  ).length
  const noShowCount = scheduledInPeriod.filter(
    (b) => b.status === 'no_show',
  ).length
  const cancellationRatePct =
    scheduledInPeriod.length > 0
      ? Math.round(
          ((cancelledCount + noShowCount) / scheduledInPeriod.length) * 100,
        )
      : 0

  // --- 3. Encaissements & Répartition par moyen de paiement ---
  const periodPayments: AdminPaymentRecord[] = []
  let collectedRevenueXof = 0
  let prevCollectedRevenueXof = 0

  const methodTotals: Record<
    ManualPaymentMethod,
    { amountXof: number; count: number }
  > = {
    cash: { amountXof: 0, count: 0 },
    orange_money: { amountXof: 0, count: 0 },
    moov_money: { amountXof: 0, count: 0 },
    bank_transfer: { amountXof: 0, count: 0 },
    card: { amountXof: 0, count: 0 },
  }

  for (const p of payments) {
    const pIso = timestampToOuagaIsoDate(p.paidAt)
    const inPeriod =
      period === 'all' || (pIso >= range.startIso && pIso <= range.endIso)
    if (inPeriod) {
      periodPayments.push(p)
      collectedRevenueXof += p.amountXof
      const bucket = methodTotals[p.method] ?? { amountXof: 0, count: 0 }
      bucket.amountXof += p.amountXof
      bucket.count += 1
      methodTotals[p.method] = bucket
    } else if (
      pIso >= range.previousStartIso &&
      pIso <= range.previousEndIso
    ) {
      prevCollectedRevenueXof += p.amountXof
    }
  }

  const paymentMethods: PaymentMethodMetric[] = (
    Object.keys(PAYMENT_METHOD_LABELS_FR) as ManualPaymentMethod[]
  )
    .map((method) => {
      const entry = methodTotals[method]
      return {
        method,
        label: PAYMENT_METHOD_LABELS_FR[method],
        amountXof: entry.amountXof,
        count: entry.count,
        sharePct:
          collectedRevenueXof > 0
            ? Math.round((entry.amountXof / collectedRevenueXof) * 100)
            : 0,
      }
    })
    .sort((a, b) => b.amountXof - a.amountXof)

  // --- 4. Reste à percevoir (Impayés opérationnels actuels) ---
  let unpaidBalanceXof = 0
  let unpaidBookingsCount = 0
  for (const b of validBookings) {
    const remaining = Math.max(0, b.totalXof - b.amountPaidXof)
    if (remaining > 0) {
      unpaidBalanceXof += remaining
      unpaidBookingsCount += 1
    }
  }

  // --- 5. Feuille de route opérationnelle du jour (Réception) ---
  const arrivalsTodayList = validBookings
    .filter((b) => b.checkIn === todayIso)
    .sort((a, b) =>
      (a.estimatedArrivalTime || '23:59').localeCompare(
        b.estimatedArrivalTime || '23:59',
      ),
    )

  const departuresTodayList = validBookings
    .filter((b) => b.checkOut === todayIso)
    .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))

  const inHouseTodayList = validBookings
    .filter(
      (b) =>
        b.status === 'checked_in' ||
        ((b.status === 'confirmed' || b.status === 'pending') &&
          b.checkIn <= todayIso &&
          todayIso < b.checkOut),
    )
    .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))

  const pendingList = bookings
    .filter((b) => b.status === 'pending')
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn))

  // --- 6. État du parc & Housekeeping aujourd'hui ---
  const bookedRoomIdsToday = new Set<string>(
    validBookings
      .filter(
        (b) =>
          (b.status === 'confirmed' ||
            b.status === 'checked_in' ||
            b.status === 'pending') &&
          b.checkIn <= todayIso &&
          todayIso < b.checkOut,
      )
      .map((b) => b.roomId),
  )
  const blockedRoomIdsToday = new Set<string>(
    blocks
      .filter((bl) => bl.startDate <= todayIso && todayIso < bl.endDate)
      .map((bl) => bl.roomId),
  )

  let freeCleanCount = 0
  let freeDirtyCount = 0
  let occupiedCount = 0
  let blockedTodayCount = 0
  let maintenanceCount = 0

  for (const r of rooms) {
    if (r.status === 'maintenance' || r.status === 'out_of_service') {
      maintenanceCount += 1
    } else if (blockedRoomIdsToday.has(r.id)) {
      blockedTodayCount += 1
    } else if (r.status === 'occupied' || bookedRoomIdsToday.has(r.id)) {
      occupiedCount += 1
    } else if (r.housekeepingStatus === 'dirty') {
      freeDirtyCount += 1
    } else {
      freeCleanCount += 1
    }
  }

  const roomInventory: RoomInventorySummary = {
    totalRooms: rooms.length,
    sellableRooms: sellableCount,
    freeCleanCount,
    freeDirtyCount,
    occupiedCount,
    blockedTodayCount,
    maintenanceCount,
  }

  // --- 7. Performance par source (Volume + CA FCFA) ---
  const totalSourceCount = Object.values(sourceCounts).reduce((a, b) => a + b, 0)
  const totalSourceRev = Object.values(sourceRevenues).reduce((a, b) => a + b, 0)
  const sourcePerformance: SourcePerformanceMetric[] = (
    Object.keys(BOOKING_SOURCE_LABELS_FR) as BookingSource[]
  )
    .map((source) => ({
      source,
      label: BOOKING_SOURCE_LABELS_FR[source],
      count: sourceCounts[source] ?? 0,
      countPct:
        totalSourceCount > 0
          ? Math.round(((sourceCounts[source] ?? 0) / totalSourceCount) * 100)
          : 0,
      revenueXof: sourceRevenues[source] ?? 0,
      revenuePct:
        totalSourceRev > 0
          ? Math.round(((sourceRevenues[source] ?? 0) / totalSourceRev) * 100)
          : 0,
    }))
    .sort((a, b) => b.revenueXof - a.revenueXof || b.count - a.count)

  // --- 8. Performance par chambre & par catégorie ---
  const roomPerformance: RoomPerformanceMetric[] = rooms
    .map((r) => {
      const acc = roomAcc.get(r.id) ?? {
        bookingsCount: 0,
        soldNights: 0,
        revenueXof: 0,
      }
      const avail = isSellableRoomStatus(r.status) ? range.days : 0
      return {
        roomId: r.id,
        roomNumber: r.roomNumber,
        roomTypeSlug: r.roomTypeSlug,
        roomTypeName: r.roomTypeName,
        floor: r.floor,
        status: r.status,
        housekeepingStatus: r.housekeepingStatus,
        bookingsCount: acc.bookingsCount,
        soldNights: acc.soldNights,
        availableNights: avail,
        occupancyPct:
          avail > 0 ? Math.min(100, Math.round((acc.soldNights / avail) * 100)) : 0,
        revenueXof: acc.revenueXof,
      }
    })
    .sort((a, b) => b.revenueXof - a.revenueXof || a.roomNumber.localeCompare(b.roomNumber))

  const catMap = new Map<string, CategoryPerformanceMetric>()
  for (const rp of roomPerformance) {
    const existing = catMap.get(rp.roomTypeSlug)
    if (!existing) {
      catMap.set(rp.roomTypeSlug, {
        roomTypeSlug: rp.roomTypeSlug,
        roomTypeName: rp.roomTypeName,
        roomCount: 1,
        bookingsCount: rp.bookingsCount,
        soldNights: rp.soldNights,
        availableNights: rp.availableNights,
        occupancyPct: 0,
        revenueXof: rp.revenueXof,
        adrXof: 0,
      })
    } else {
      existing.roomCount += 1
      existing.bookingsCount += rp.bookingsCount
      existing.soldNights += rp.soldNights
      existing.availableNights += rp.availableNights
      existing.revenueXof += rp.revenueXof
    }
  }
  const categoryPerformance: CategoryPerformanceMetric[] = Array.from(
    catMap.values(),
  )
    .map((c) => ({
      ...c,
      occupancyPct:
        c.availableNights > 0
          ? Math.min(100, Math.round((c.soldNights / c.availableNights) * 100))
          : 0,
      adrXof: c.soldNights > 0 ? Math.round(c.revenueXof / c.soldNights) : 0,
    }))
    .sort((a, b) => b.revenueXof - a.revenueXof || b.soldNights - a.soldNights)

  // --- 9. Prévision d'occupation à 14 jours ---
  const forecast14d: DailyOccupancyForecastPoint[] = []
  for (let offset = 0; offset < 14; offset++) {
    const dateIso = addDaysIso(todayIso, offset)
    const dayOccupied = new Set<string>()
    const dayBlocked = new Set<string>()
    let dayArrivals = 0
    let dayDepartures = 0

    if (offset === 0) {
      for (const r of sellableRooms) {
        if (r.status === 'occupied') dayOccupied.add(r.id)
      }
    }

    for (const b of validBookings) {
      if (b.checkIn === dateIso) dayArrivals += 1
      if (b.checkOut === dateIso) dayDepartures += 1
      if (b.checkIn <= dateIso && dateIso < b.checkOut) {
        dayOccupied.add(b.roomId)
      }
    }

    for (const bl of blocks) {
      if (bl.startDate <= dateIso && dateIso < bl.endDate) {
        dayBlocked.add(bl.roomId)
      }
    }

    const occCount = Math.min(sellableCount, dayOccupied.size)
    const blkCount = dayBlocked.size
    const occPct =
      sellableCount > 0 ? Math.round((occCount / sellableCount) * 100) : 0
    const wd = getWeekdayShortFr(dateIso)

    forecast14d.push({
      dateIso,
      dayNum: dateIso.slice(8, 10),
      shortDate: formatDayMonthShort(dateIso),
      weekdayShort: wd.label,
      occupiedCount: occCount,
      blockedCount: blkCount,
      sellableCount,
      occupancyPct: occPct,
      arrivalsCount: dayArrivals,
      departuresCount: dayDepartures,
      isToday: offset === 0,
      isWeekend: wd.isWeekend,
    })
  }

  return {
    todayIso,
    range,
    kpis,
    stayRevenueXof,
    bookedRevenueXof,
    bookedRevenueDeltaPct:
      period === 'all'
        ? null
        : computeDeltaPct(bookedRevenueXof, prevBookedRevenueXof),
    collectedRevenueXof,
    collectedRevenueDeltaPct:
      period === 'all'
        ? null
        : computeDeltaPct(collectedRevenueXof, prevCollectedRevenueXof),
    paymentsCount: periodPayments.length,
    unpaidBalanceXof,
    unpaidBookingsCount,
    soldNights,
    availableRoomNights,
    periodOccupancyPct,
    occupancyDeltaPts,
    adrXof,
    revParXof,
    avgStayNights,
    cancelledCount,
    noShowCount,
    cancellationRatePct,
    arrivalsTodayList,
    departuresTodayList,
    inHouseTodayList,
    pendingList,
    roomInventory,
    paymentMethods,
    sourcePerformance,
    categoryPerformance,
    roomPerformance,
    forecast14d,
    periodBookings: periodBookings.sort((a, b) =>
      b.checkIn.localeCompare(a.checkIn),
    ),
    periodPayments: periodPayments.sort((a, b) => b.paidAt - a.paidAt),
  }
}
