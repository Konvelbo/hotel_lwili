import { describe, expect, it } from 'vitest'
import {
  HOTEL_TIMEZONE,
  addDaysIso,
  countNights,
  enumerateNights,
  hoursUntilCheckIn,
  isValidIsoDate,
  isWeekendNight,
  rangesOverlap,
} from '../convex/lib/booking/dates'

describe('Gestion des dates et nuits hôtelières (Africa/Ouagadougou)', () => {
  it('utilise le fuseau horaire fixe Africa/Ouagadougou', () => {
    expect(HOTEL_TIMEZONE).toBe('Africa/Ouagadougou')
  })

  it('valide les dates ISO calendrier réelles et rejette les dates impossibles', () => {
    expect(isValidIsoDate('2026-12-10')).toBe(true)
    expect(isValidIsoDate('2028-02-29')).toBe(true) // année bissextile
    expect(isValidIsoDate('2026-02-29')).toBe(false)
    expect(isValidIsoDate('2026-13-01')).toBe(false)
    expect(isValidIsoDate('10/12/2026')).toBe(false)
  })

  it('applique la règle arrivée incluse / départ exclu [10, 12) = nuits 10 et 11', () => {
    expect(countNights('2026-12-10', '2026-12-12')).toBe(2)
    expect(enumerateNights('2026-12-10', '2026-12-12')).toEqual([
      '2026-12-10',
      '2026-12-11',
    ])
  })

  it('rejette un séjour de 0 nuit ou des dates inversées', () => {
    expect(() => countNights('2026-12-10', '2026-12-10')).toThrow()
    expect(() => countNights('2026-12-12', '2026-12-10')).toThrow()
  })

  it('autorise deux séjours contigus (10→12 puis 12→14) sans chevauchement', () => {
    expect(
      rangesOverlap('2026-12-10', '2026-12-12', '2026-12-12', '2026-12-14'),
    ).toBe(false)
    expect(
      rangesOverlap('2026-12-12', '2026-12-14', '2026-12-10', '2026-12-12'),
    ).toBe(false)
  })

  it('détecte les chevauchements partiels et totaux', () => {
    expect(
      rangesOverlap('2026-12-10', '2026-12-13', '2026-12-12', '2026-12-15'),
    ).toBe(true)
    expect(
      rangesOverlap('2026-12-10', '2026-12-15', '2026-12-11', '2026-12-12'),
    ).toBe(true)
  })

  it('identifie les nuits de week-end (vendredi et samedi) et ajoute des jours', () => {
    // 2026-12-11 est un vendredi, 2026-12-12 un samedi, 2026-12-13 un dimanche
    expect(isWeekendNight('2026-12-10')).toBe(false)
    expect(isWeekendNight('2026-12-11')).toBe(true)
    expect(isWeekendNight('2026-12-12')).toBe(true)
    expect(isWeekendNight('2026-12-13')).toBe(false)
    expect(addDaysIso('2026-12-30', 3)).toBe('2027-01-02')
  })

  it("calcule précisément les heures avant l'heure d'arrivée UTC", () => {
    const nowMs = Date.UTC(2026, 11, 8, 14, 0, 0) // 2026-12-08 14:00 UTC
    expect(hoursUntilCheckIn('2026-12-10', '14:00', nowMs)).toBe(48)
  })
})
