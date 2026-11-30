import { describe, expect, it } from 'vitest'
import {
  assertValidStatusTransition,
  calculateCancellationOutcome,
  canTransitionBookingStatus,
  statusOccupiesRoom,
} from '../convex/lib/booking/statusMachine'

describe('Transitions de statut & politique d’annulation', () => {
  it('autorise le cycle nominal pending → confirmed → checked_in → checked_out', () => {
    expect(canTransitionBookingStatus('pending', 'confirmed')).toBe(true)
    expect(canTransitionBookingStatus('confirmed', 'checked_in')).toBe(true)
    expect(canTransitionBookingStatus('checked_in', 'checked_out')).toBe(true)
  })

  it('interdit les transitions invalides et lève un message clair', () => {
    expect(canTransitionBookingStatus('cancelled', 'confirmed')).toBe(false)
    expect(canTransitionBookingStatus('checked_out', 'checked_in')).toBe(false)
    expect(canTransitionBookingStatus('pending', 'checked_out')).toBe(false)
    expect(() =>
      assertValidStatusTransition('expired', 'confirmed'),
    ).toThrow(/Transition de statut interdite/)
  })

  it('identifie exactement quels statuts verrouillent la chambre', () => {
    expect(statusOccupiesRoom('pending')).toBe(true)
    expect(statusOccupiesRoom('confirmed')).toBe(true)
    expect(statusOccupiesRoom('checked_in')).toBe(true)
    expect(statusOccupiesRoom('checked_out')).toBe(false)
    expect(statusOccupiesRoom('cancelled')).toBe(false)
    expect(statusOccupiesRoom('expired')).toBe(false)
    expect(statusOccupiesRoom('no_show')).toBe(false)
  })

  it('applique la gratuité au-delà de 48h et la pénalité en dessous', () => {
    // 72h avant le 2026-12-10 14:00 UTC
    const freeNow = Date.UTC(2026, 11, 7, 14, 0, 0)
    const freeResult = calculateCancellationOutcome({
      checkIn: '2026-12-10',
      checkInTime: '14:00',
      totalXof: 100000,
      amountPaidXof: 50000,
      freeCancelHours: 48,
      lateCancelPenaltyPct: 50,
      nowMs: freeNow,
    })
    expect(freeResult.isFreeCancellation).toBe(true)
    expect(freeResult.penaltyXof).toBe(0)
    expect(freeResult.refundAmountXof).toBe(50000)

    // 12h avant le 2026-12-10 14:00 UTC
    const lateNow = Date.UTC(2026, 11, 10, 2, 0, 0)
    const lateResult = calculateCancellationOutcome({
      checkIn: '2026-12-10',
      checkInTime: '14:00',
      totalXof: 100000,
      amountPaidXof: 80000,
      freeCancelHours: 48,
      lateCancelPenaltyPct: 50,
      nowMs: lateNow,
    })
    expect(lateResult.isFreeCancellation).toBe(false)
    expect(lateResult.penaltyXof).toBe(50000)
    expect(lateResult.refundAmountXof).toBe(30000)
  })
})
