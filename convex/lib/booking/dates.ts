/**
 * Gestion stricte des dates et nuits hôtelières.
 *
 * Règle métier critique (section 12) :
 * - Les dates sont des NUITS : arrivée incluse, départ exclu `[checkIn, checkOut)`.
 *   Une réservation du 10 au 12 occupe uniquement les nuits du 10 et du 11 ;
 *   une autre réservation peut commencer le 12 sans conflit.
 * - Fuseau horaire de référence : `Africa/Ouagadougou` (UTC+0 permanent, sans heure d'été).
 */

export const HOTEL_TIMEZONE = 'Africa/Ouagadougou' as const

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
const MS_PER_DAY = 86_400_000

/** Vérifie qu'une chaîne correspond à une date calendrier valide au format YYYY-MM-DD. */
export function isValidIsoDate(dateStr: string): boolean {
  const match = ISO_DATE_REGEX.exec(dateStr)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (month < 1 || month > 12 || day < 1 || day > 31) return false

  const utc = new Date(Date.UTC(year, month - 1, day))
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  )
}

/** Convertit YYYY-MM-DD en Date UTC (= Africa/Ouagadougou, 00:00:00Z). */
export function parseIsoDateUtc(dateStr: string): Date {
  if (!isValidIsoDate(dateStr)) {
    throw new Error(`Date invalide (attendu YYYY-MM-DD) : "${dateStr}"`)
  }
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

/** Formate une Date UTC en YYYY-MM-DD. */
export function formatIsoDateUtc(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Retourne la date du jour au format YYYY-MM-DD à Ouagadougou (UTC+0 permanent). */
export function getTodayInOuagadougou(now: Date = new Date()): string {
  return formatIsoDateUtc(now)
}

/** Ajoute un nombre de jours (positif ou négatif) à une date YYYY-MM-DD. */
export function addDaysIso(dateStr: string, days: number): string {
  const base = parseIsoDateUtc(dateStr)
  const shifted = new Date(base.getTime() + days * MS_PER_DAY)
  return formatIsoDateUtc(shifted)
}

/**
 * Calcule le nombre de nuits entre `checkIn` (inclus) et `checkOut` (exclu).
 * Lève une erreur si `checkOut <= checkIn`.
 */
export function countNights(checkIn: string, checkOut: string): number {
  const start = parseIsoDateUtc(checkIn)
  const end = parseIsoDateUtc(checkOut)
  const diffDays = Math.round((end.getTime() - start.getTime()) / MS_PER_DAY)

  if (diffDays <= 0) {
    throw new Error(
      `La date de départ (${checkOut}) doit être strictement postérieure à la date d'arrivée (${checkIn}).`,
    )
  }

  return diffDays
}

/**
 * Énumère chaque nuit occupée au format YYYY-MM-DD dans l'intervalle semi-ouvert `[checkIn, checkOut)`.
 * Exemple : `enumerateNights("2026-12-10", "2026-12-12")` → `["2026-12-10", "2026-12-11"]`.
 */
export function enumerateNights(checkIn: string, checkOut: string): string[] {
  const nightsCount = countNights(checkIn, checkOut)
  const startMs = parseIsoDateUtc(checkIn).getTime()
  const nights: string[] = []

  for (let i = 0; i < nightsCount; i += 1) {
    nights.push(formatIsoDateUtc(new Date(startMs + i * MS_PER_DAY)))
  }

  return nights
}

/**
 * Indique si deux intervalles semi-ouverts `[startA, endA)` et `[startB, endB)` se chevauchent.
 * Deux séjours contigus (ex. 10→12 et 12→14) NE se chevauchent PAS (`false`).
 */
export function rangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  // Valide les 4 dates et l'ordre strict
  countNights(startA, endA)
  countNights(startB, endB)
  return startA < endB && startB < endA
}

/**
 * Détermine si une nuit correspond à un tarif week-end (nuit du vendredi ou du samedi).
 */
export function isWeekendNight(nightDate: string): boolean {
  const dayOfWeek = parseIsoDateUtc(nightDate).getUTCDay()
  // 5 = vendredi, 6 = samedi
  return dayOfWeek === 5 || dayOfWeek === 6
}

/**
 * Calcule le nombre d'heures restantes avant l'heure d'arrivée (en UTC / Africa/Ouagadougou).
 */
export function hoursUntilCheckIn(
  checkIn: string,
  checkInTime: string = '14:00',
  nowMs: number = Date.now(),
): number {
  const startUtc = parseIsoDateUtc(checkIn)
  const [hoursStr, minutesStr] = checkInTime.split(':')
  const hours = Number(hoursStr) || 14
  const minutes = Number(minutesStr) || 0

  const checkInTimestampMs =
    startUtc.getTime() + (hours * 60 + minutes) * 60_000
  return (checkInTimestampMs - nowMs) / 3_600_000
}
