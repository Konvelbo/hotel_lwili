/**
 * Agrégation pure des revenus hôteliers (Réservés & Encaissés, en FCFA entiers)
 * selon 4 granularités : Jour, Semaine, Mois et Année (fuseau Africa/Ouagadougou, UTC+0).
 */

import { addDaysIso, getTodayInOuagadougou } from '@/lib/booking/dates'
import type { AdminBookingItem, AdminPaymentRecord } from './types'

export type RevenueGranularity = 'day' | 'week' | 'month' | 'year'

export interface RevenuePoint {
  key: string
  label: string
  fullLabel: string
  bookedXof: number
  collectedXof: number
  bookingsCount: number
  paymentsCount: number
  isCurrent: boolean
}

export interface RevenueSeriesResult {
  granularity: RevenueGranularity
  periodSummaryLabel: string
  currentBucketLabel: string
  points: RevenuePoint[]
  totalBookedXof: number
  totalCollectedXof: number
  currentPeriodBookedXof: number
  currentPeriodCollectedXof: number
  previousPeriodBookedXof: number
  previousPeriodCollectedXof: number
  deltaBookedPct: number | null
  deltaCollectedPct: number | null
  totalBookingsCount: number
  totalPaymentsCount: number
}

const MONTHS_SHORT_FR = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Août',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
] as const

const MONTHS_LONG_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
] as const

function parseIsoUtc(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1))
}

function toIsoUtc(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Convertit un timestamp ms en date ISO YYYY-MM-DD (Africa/Ouagadougou = UTC+0). */
function timestampToIsoOuaga(ts: number): string {
  return toIsoUtc(new Date(ts))
}

/** Retourne le lundi de la semaine ISO contenant `iso`. */
function getIsoWeekMonday(iso: string): string {
  const dt = parseIsoUtc(iso)
  const day = dt.getUTCDay() // 0=dim .. 6=sam
  const diffToMonday = day === 0 ? -6 : 1 - day
  dt.setUTCDate(dt.getUTCDate() + diffToMonday)
  return toIsoUtc(dt)
}

/** Numéro de semaine ISO (1..53) + année ISO. */
function getIsoWeekInfo(iso: string): { isoYear: number; weekNumber: number } {
  const dt = parseIsoUtc(iso)
  const day = dt.getUTCDay() || 7
  dt.setUTCDate(dt.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1))
  const weekNumber = Math.ceil(
    ((dt.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  )
  return { isoYear: dt.getUTCFullYear(), weekNumber }
}

function formatDayShortFr(iso: string): string {
  const dt = parseIsoUtc(iso)
  const day = String(dt.getUTCDate()).padStart(2, '0')
  return `${day} ${MONTHS_SHORT_FR[dt.getUTCMonth()].toLowerCase()}`
}

function formatDayLongFr(iso: string): string {
  const dt = parseIsoUtc(iso)
  const day = dt.getUTCDate()
  return `${day} ${MONTHS_LONG_FR[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`
}

function computeDeltaPct(current: number, previous: number): number | null {
  if (previous <= 0) return null
  return Math.round(((current - previous) / previous) * 100)
}

export function formatCompactXofAxis(value: number): string {
  if (value === 0) return '0'
  const abs = Math.abs(value)
  if (abs >= 1_000_000) {
    const m = value / 1_000_000
    return `${Number.isInteger(m) ? m : m.toFixed(1).replace('.', ',')} M`
  }
  if (abs >= 1_000) {
    const k = Math.round(value / 1_000)
    return `${k} k`
  }
  return String(Math.round(value))
}

export function buildAdminRevenueSeries(
  bookings: readonly AdminBookingItem[],
  payments: readonly AdminPaymentRecord[],
  granularity: RevenueGranularity,
  todayIso: string = getTodayInOuagadougou(),
): RevenueSeriesResult {
  const validBookings = bookings.filter(
    (b) =>
      b.status !== 'cancelled' &&
      b.status !== 'expired' &&
      b.status !== 'no_show',
  )
  const validPayments = payments.filter((p) => p.amountXof > 0)

  const points: RevenuePoint[] = []
  let periodSummaryLabel = ''
  let currentBucketLabel = ''

  if (granularity === 'day') {
    // 14 jours calendaires : lundi de la semaine passée → dimanche de la semaine en cours
    const currentWeekMonday = getIsoWeekMonday(todayIso)
    const startIso = addDaysIso(currentWeekMonday, -7)
    periodSummaryLabel = '14 jours (semaine passée & semaine en cours)'
    currentBucketLabel = `Aujourd’hui (${formatDayShortFr(todayIso)})`

    for (let i = 0; i < 14; i += 1) {
      const iso = addDaysIso(startIso, i)
      points.push({
        key: iso,
        label: formatDayShortFr(iso),
        fullLabel: formatDayLongFr(iso),
        bookedXof: 0,
        collectedXof: 0,
        bookingsCount: 0,
        paymentsCount: 0,
        isCurrent: iso === todayIso,
      })
    }

    const byKey = new Map(points.map((p) => [p.key, p]))

    for (const b of validBookings) {
      const bucket = byKey.get(b.checkIn)
      if (bucket) {
        bucket.bookedXof += Math.round(b.totalXof)
        bucket.bookingsCount += 1
      }
    }

    for (const pay of validPayments) {
      const payIso = timestampToIsoOuaga(pay.paidAt)
      const bucket = byKey.get(payIso)
      if (bucket) {
        bucket.collectedXof += Math.round(pay.amountXof)
        bucket.paymentsCount += 1
      }
    }
  } else if (granularity === 'week') {
    // 8 semaines calendaires ISO se terminant sur la semaine en cours
    const currentWeekMonday = getIsoWeekMonday(todayIso)
    periodSummaryLabel = '8 dernières semaines (lun. → dim.)'
    const currentWeekInfo = getIsoWeekInfo(currentWeekMonday)
    currentBucketLabel = `Semaine S${String(currentWeekInfo.weekNumber).padStart(2, '0')} en cours`

    for (let w = 7; w >= 0; w -= 1) {
      const mondayIso = addDaysIso(currentWeekMonday, -7 * w)
      const sundayIso = addDaysIso(mondayIso, 6)
      const info = getIsoWeekInfo(mondayIso)
      const weekTag = `S${String(info.weekNumber).padStart(2, '0')}`
      points.push({
        key: `${info.isoYear}-${weekTag}`,
        label: weekTag,
        fullLabel: `Semaine ${info.weekNumber} (${formatDayShortFr(mondayIso)} – ${formatDayShortFr(sundayIso)})`,
        bookedXof: 0,
        collectedXof: 0,
        bookingsCount: 0,
        paymentsCount: 0,
        isCurrent: w === 0,
      })
    }

    const byKey = new Map(points.map((p) => [p.key, p]))

    for (const b of validBookings) {
      const info = getIsoWeekInfo(getIsoWeekMonday(b.checkIn))
      const key = `${info.isoYear}-S${String(info.weekNumber).padStart(2, '0')}`
      const bucket = byKey.get(key)
      if (bucket) {
        bucket.bookedXof += Math.round(b.totalXof)
        bucket.bookingsCount += 1
      }
    }

    for (const pay of validPayments) {
      const payIso = timestampToIsoOuaga(pay.paidAt)
      const info = getIsoWeekInfo(getIsoWeekMonday(payIso))
      const key = `${info.isoYear}-S${String(info.weekNumber).padStart(2, '0')}`
      const bucket = byKey.get(key)
      if (bucket) {
        bucket.collectedXof += Math.round(pay.amountXof)
        bucket.paymentsCount += 1
      }
    }
  } else if (granularity === 'month') {
    // 12 mois de l'année en cours (Jan → Déc) pour une lecture comptable annuelle directe
    const currentYear = Number(todayIso.slice(0, 4))
    const currentMonthIdx = Number(todayIso.slice(5, 7)) - 1
    periodSummaryLabel = `Exercice ${currentYear} (12 mois)`
    currentBucketLabel = `${MONTHS_LONG_FR[currentMonthIdx] ?? 'Mois'} ${currentYear}`

    for (let m = 0; m < 12; m += 1) {
      const key = `${currentYear}-${String(m + 1).padStart(2, '0')}`
      points.push({
        key,
        label: MONTHS_SHORT_FR[m],
        fullLabel: `${MONTHS_LONG_FR[m]} ${currentYear}`,
        bookedXof: 0,
        collectedXof: 0,
        bookingsCount: 0,
        paymentsCount: 0,
        isCurrent: m === currentMonthIdx,
      })
    }

    const byKey = new Map(points.map((p) => [p.key, p]))

    for (const b of validBookings) {
      const key = b.checkIn.slice(0, 7)
      const bucket = byKey.get(key)
      if (bucket) {
        bucket.bookedXof += Math.round(b.totalXof)
        bucket.bookingsCount += 1
      }
    }

    for (const pay of validPayments) {
      const key = timestampToIsoOuaga(pay.paidAt).slice(0, 7)
      const bucket = byKey.get(key)
      if (bucket) {
        bucket.collectedXof += Math.round(pay.amountXof)
        bucket.paymentsCount += 1
      }
    }
  } else {
    // Granularité Année : couvre toutes les années présentes (minimum 4 années jusqu'à l'année en cours)
    const currentYear = Number(todayIso.slice(0, 4))
    let minYear = currentYear - 3
    let maxYear = currentYear

    for (const b of validBookings) {
      const y = Number(b.checkIn.slice(0, 4))
      if (Number.isFinite(y) && y > 2000) {
        if (y < minYear) minYear = y
        if (y > maxYear) maxYear = y
      }
    }
    for (const pay of validPayments) {
      const y = Number(timestampToIsoOuaga(pay.paidAt).slice(0, 4))
      if (Number.isFinite(y) && y > 2000) {
        if (y < minYear) minYear = y
        if (y > maxYear) maxYear = y
      }
    }

    periodSummaryLabel = `Évolution annuelle (${minYear} – ${maxYear})`
    currentBucketLabel = `Année ${currentYear}`

    for (let y = minYear; y <= maxYear; y += 1) {
      const key = String(y)
      points.push({
        key,
        label: key,
        fullLabel: `Année ${key}`,
        bookedXof: 0,
        collectedXof: 0,
        bookingsCount: 0,
        paymentsCount: 0,
        isCurrent: y === currentYear,
      })
    }

    const byKey = new Map(points.map((p) => [p.key, p]))

    for (const b of validBookings) {
      const key = b.checkIn.slice(0, 4)
      const bucket = byKey.get(key)
      if (bucket) {
        bucket.bookedXof += Math.round(b.totalXof)
        bucket.bookingsCount += 1
      }
    }

    for (const pay of validPayments) {
      const key = timestampToIsoOuaga(pay.paidAt).slice(0, 4)
      const bucket = byKey.get(key)
      if (bucket) {
        bucket.collectedXof += Math.round(pay.amountXof)
        bucket.paymentsCount += 1
      }
    }
  }

  let totalBookedXof = 0
  let totalCollectedXof = 0
  let totalBookingsCount = 0
  let totalPaymentsCount = 0

  for (const pt of points) {
    totalBookedXof += pt.bookedXof
    totalCollectedXof += pt.collectedXof
    totalBookingsCount += pt.bookingsCount
    totalPaymentsCount += pt.paymentsCount
  }

  const currentIdx = points.findIndex((p) => p.isCurrent)
  const activeIdx = currentIdx >= 0 ? currentIdx : points.length - 1
  const currentPoint = points[activeIdx]
  const previousPoint = activeIdx > 0 ? points[activeIdx - 1] : undefined

  const currentPeriodBookedXof = currentPoint?.bookedXof ?? 0
  const currentPeriodCollectedXof = currentPoint?.collectedXof ?? 0
  const previousPeriodBookedXof = previousPoint?.bookedXof ?? 0
  const previousPeriodCollectedXof = previousPoint?.collectedXof ?? 0

  return {
    granularity,
    periodSummaryLabel,
    currentBucketLabel,
    points,
    totalBookedXof,
    totalCollectedXof,
    currentPeriodBookedXof,
    currentPeriodCollectedXof,
    previousPeriodBookedXof,
    previousPeriodCollectedXof,
    deltaBookedPct: computeDeltaPct(
      currentPeriodBookedXof,
      previousPeriodBookedXof,
    ),
    deltaCollectedPct: computeDeltaPct(
      currentPeriodCollectedXof,
      previousPeriodCollectedXof,
    ),
    totalBookingsCount,
    totalPaymentsCount,
  }
}
