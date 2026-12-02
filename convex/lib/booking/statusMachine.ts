/**
 * Machine à états stricte des réservations hôtelières & calcul de politique d'annulation.
 */

import { hoursUntilCheckIn } from './dates'

export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'checked_in'
  | 'checked_out'
  | 'cancelled'
  | 'expired'
  | 'no_show'

export const BOOKING_STATUS_LABELS_FR: Record<BookingStatus, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  checked_in: 'Arrivé',
  checked_out: 'Terminée',
  cancelled: 'Annulée',
  expired: 'Expirée',
  no_show: 'Non-présentation',
}

/** Transitions explicitement autorisées entre statuts. */
export const ALLOWED_STATUS_TRANSITIONS: Record<
  BookingStatus,
  readonly BookingStatus[]
> = {
  pending: ['confirmed', 'checked_in', 'cancelled', 'expired', 'no_show'],
  confirmed: ['checked_in', 'cancelled', 'no_show'],
  checked_in: ['checked_out'],
  checked_out: [],
  cancelled: [],
  expired: [],
  no_show: [],
}

/** Indique si la transition `from -> to` est autorisée par les règles métier. */
export function canTransitionBookingStatus(
  from: BookingStatus,
  to: BookingStatus,
): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from].includes(to)
}

/** Vérifie la transition et lève une erreur claire en français si elle est interdite. */
export function assertValidStatusTransition(
  from: BookingStatus,
  to: BookingStatus,
): void {
  if (!canTransitionBookingStatus(from, to)) {
    throw new Error(
      `Transition de statut interdite : impossible de passer de « ${BOOKING_STATUS_LABELS_FR[from]} » à « ${BOOKING_STATUS_LABELS_FR[to]} ».`,
    )
  }
}

/**
 * Indique si une réservation dans ce statut bloque activement la chambre dans `roomNights`.
 */
export function statusOccupiesRoom(status: BookingStatus): boolean {
  return (
    status === 'pending' || status === 'confirmed' || status === 'checked_in'
  )
}

export interface CancellationCalculationInput {
  checkIn: string
  checkInTime?: string
  totalXof: number
  amountPaidXof: number
  freeCancelHours: number
  lateCancelPenaltyPct: number
  nowMs?: number
}

export interface CancellationOutcome {
  hoursBeforeArrival: number
  isFreeCancellation: boolean
  penaltyXof: number
  refundAmountXof: number
}

/**
 * Calcule la pénalité et le remboursement éventuel selon la politique figée de l'hôtel.
 */
export function calculateCancellationOutcome(
  input: CancellationCalculationInput,
): CancellationOutcome {
  const hoursBeforeArrival = hoursUntilCheckIn(
    input.checkIn,
    input.checkInTime ?? '14:00',
    input.nowMs,
  )

  const isFreeCancellation = hoursBeforeArrival >= input.freeCancelHours

  const penaltyPct = isFreeCancellation
    ? 0
    : Math.min(100, Math.max(0, input.lateCancelPenaltyPct))

  const penaltyXof = Math.round((input.totalXof * penaltyPct) / 100)
  const refundAmountXof = Math.max(0, Math.round(input.amountPaidXof) - penaltyXof)

  return {
    hoursBeforeArrival,
    isFreeCancellation,
    penaltyXof,
    refundAmountXof,
  }
}
