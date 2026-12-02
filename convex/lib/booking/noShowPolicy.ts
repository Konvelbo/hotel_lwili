import {
  addDaysIso,
  getTodayInOuagadougou,
  isValidIsoDate,
  parseIsoDateUtc,
} from './dates'
import type { BookingStatus } from './statusMachine'

/**
 * Politique par défaut de gestion des non-présentations (No-Show)
 * calibrée sur le fuseau Africa/Ouagadougou (UTC+0 permanent).
 */
export const DEFAULT_NO_SHOW_POLICY = {
  autoCancelNoShowEnabled: true,
  noShowGraceDays: 1,
  noShowReminderHour: 9,
  noShowCutoffHour: 22,
  autoCancelPaidBookings: false,
} as const

export interface NoShowPolicyInput {
  autoCancelNoShowEnabled?: boolean
  noShowGraceDays?: number
  noShowReminderHour?: number
  noShowCutoffHour?: number
  autoCancelPaidBookings?: boolean
}

export interface ResolvedNoShowPolicy {
  autoCancelNoShowEnabled: boolean
  noShowGraceDays: number
  noShowReminderHour: number
  noShowCutoffHour: number
  autoCancelPaidBookings: boolean
}

export interface BookingNoShowInput {
  status: BookingStatus
  checkIn: string
  checkOut: string
  amountPaidXof: number
  noShowReminderSentAt?: number
  lateArrivalConfirmedAt?: number
  noShowMarkedAt?: number
}

export type NoShowPhase =
  | 'not_eligible'
  | 'not_overdue'
  | 'grace_before_reminder'
  | 'grace_reminder_window'
  | 'late_arrival_confirmed'
  | 'paid_manual_review'
  | 'manual_only'
  | 'ready_for_auto_no_show'

export interface BookingNoShowEvaluation {
  isOverdue: boolean
  phase: NoShowPhase
  graceStartDateIso: string
  deadlineDateIso: string
  deadlineHour: number
  deadlineTimestampMs: number
  isLateArrivalConfirmed: boolean
  isProtectedByPayment: boolean
  shouldSendReminder: boolean
  shouldAutoMarkNoShow: boolean
  reminderSent: boolean
}

/**
 * Normalise la configuration No-Show de l'hôtel avec bornes de sécurité strictes.
 */
export function resolveNoShowPolicy(
  input?: NoShowPolicyInput,
): ResolvedNoShowPolicy {
  const autoCancelNoShowEnabled =
    input?.autoCancelNoShowEnabled ??
    DEFAULT_NO_SHOW_POLICY.autoCancelNoShowEnabled
  const noShowGraceDays = Math.min(
    7,
    Math.max(
      1,
      Math.round(input?.noShowGraceDays ?? DEFAULT_NO_SHOW_POLICY.noShowGraceDays),
    ),
  )
  const noShowReminderHour = Math.min(
    20,
    Math.max(
      6,
      Math.round(
        input?.noShowReminderHour ?? DEFAULT_NO_SHOW_POLICY.noShowReminderHour,
      ),
    ),
  )
  const minCutoff = Math.min(23, noShowReminderHour + 1)
  const noShowCutoffHour = Math.min(
    23,
    Math.max(
      minCutoff,
      Math.round(
        input?.noShowCutoffHour ?? DEFAULT_NO_SHOW_POLICY.noShowCutoffHour,
      ),
    ),
  )
  const autoCancelPaidBookings =
    input?.autoCancelPaidBookings ?? DEFAULT_NO_SHOW_POLICY.autoCancelPaidBookings

  return {
    autoCancelNoShowEnabled,
    noShowGraceDays,
    noShowReminderHour,
    noShowCutoffHour,
    autoCancelPaidBookings,
  }
}

/**
 * Évalue de manière déterministe si une réservation est en retard d'arrivée (J+1),
 * si une relance email doit partir, ou si la chambre doit être libérée en `no_show`.
 */
export function evaluateBookingNoShowState(
  booking: BookingNoShowInput,
  policyInput?: NoShowPolicyInput,
  nowMs: number = Date.now(),
): BookingNoShowEvaluation {
  const policy = resolveNoShowPolicy(policyInput)
  const isEligibleStatus =
    booking.status === 'pending' || booking.status === 'confirmed'

  if (
    !isEligibleStatus ||
    !isValidIsoDate(booking.checkIn) ||
    !isValidIsoDate(booking.checkOut)
  ) {
    return {
      isOverdue: false,
      phase: 'not_eligible',
      graceStartDateIso: booking.checkIn,
      deadlineDateIso: booking.checkIn,
      deadlineHour: policy.noShowCutoffHour,
      deadlineTimestampMs: nowMs,
      isLateArrivalConfirmed: Boolean(booking.lateArrivalConfirmedAt),
      isProtectedByPayment:
        booking.amountPaidXof > 0 && !policy.autoCancelPaidBookings,
      shouldSendReminder: false,
      shouldAutoMarkNoShow: false,
      reminderSent: Boolean(booking.noShowReminderSentAt),
    }
  }

  const graceStartDateIso = addDaysIso(booking.checkIn, 1)
  const rawDeadlineIso = addDaysIso(booking.checkIn, policy.noShowGraceDays)
  // Le délai de grâce ne dépasse jamais la date de fin du séjour (ex. séjour d'1 nuit)
  const deadlineDateIso =
    rawDeadlineIso > booking.checkOut ? booking.checkOut : rawDeadlineIso
  const deadlineTimestampMs =
    parseIsoDateUtc(deadlineDateIso).getTime() +
    policy.noShowCutoffHour * 3_600_000

  const nowDate = new Date(nowMs)
  const todayIso = getTodayInOuagadougou(nowDate)
  const currentHour = nowDate.getUTCHours()

  const isLateArrivalConfirmed = Boolean(booking.lateArrivalConfirmedAt)
  const isProtectedByPayment =
    booking.amountPaidXof > 0 && !policy.autoCancelPaidBookings
  const reminderSent = Boolean(booking.noShowReminderSentAt)

  if (todayIso < graceStartDateIso) {
    return {
      isOverdue: false,
      phase: 'not_overdue',
      graceStartDateIso,
      deadlineDateIso,
      deadlineHour: policy.noShowCutoffHour,
      deadlineTimestampMs,
      isLateArrivalConfirmed,
      isProtectedByPayment,
      shouldSendReminder: false,
      shouldAutoMarkNoShow: false,
      reminderSent,
    }
  }

  const isAtOrPastReminderWindow =
    todayIso > graceStartDateIso ||
    (todayIso === graceStartDateIso && currentHour >= policy.noShowReminderHour)

  const isAtOrPastCutoff =
    todayIso > deadlineDateIso ||
    (todayIso === deadlineDateIso && currentHour >= policy.noShowCutoffHour)

  if (isLateArrivalConfirmed) {
    return {
      isOverdue: true,
      phase: 'late_arrival_confirmed',
      graceStartDateIso,
      deadlineDateIso,
      deadlineHour: policy.noShowCutoffHour,
      deadlineTimestampMs,
      isLateArrivalConfirmed: true,
      isProtectedByPayment,
      shouldSendReminder: false,
      shouldAutoMarkNoShow: false,
      reminderSent,
    }
  }

  if (isProtectedByPayment) {
    return {
      isOverdue: true,
      phase: 'paid_manual_review',
      graceStartDateIso,
      deadlineDateIso,
      deadlineHour: policy.noShowCutoffHour,
      deadlineTimestampMs,
      isLateArrivalConfirmed: false,
      isProtectedByPayment: true,
      shouldSendReminder: !reminderSent && isAtOrPastReminderWindow,
      shouldAutoMarkNoShow: false,
      reminderSent,
    }
  }

  if (isAtOrPastCutoff) {
    if (!policy.autoCancelNoShowEnabled) {
      return {
        isOverdue: true,
        phase: 'manual_only',
        graceStartDateIso,
        deadlineDateIso,
        deadlineHour: policy.noShowCutoffHour,
        deadlineTimestampMs,
        isLateArrivalConfirmed: false,
        isProtectedByPayment: false,
        shouldSendReminder: !reminderSent && isAtOrPastReminderWindow,
        shouldAutoMarkNoShow: false,
        reminderSent,
      }
    }

    return {
      isOverdue: true,
      phase: 'ready_for_auto_no_show',
      graceStartDateIso,
      deadlineDateIso,
      deadlineHour: policy.noShowCutoffHour,
      deadlineTimestampMs,
      isLateArrivalConfirmed: false,
      isProtectedByPayment: false,
      shouldSendReminder: false,
      shouldAutoMarkNoShow: true,
      reminderSent,
    }
  }

  return {
    isOverdue: true,
    phase: isAtOrPastReminderWindow
      ? 'grace_reminder_window'
      : 'grace_before_reminder',
    graceStartDateIso,
    deadlineDateIso,
    deadlineHour: policy.noShowCutoffHour,
    deadlineTimestampMs,
    isLateArrivalConfirmed: false,
    isProtectedByPayment: false,
    shouldSendReminder: !reminderSent && isAtOrPastReminderWindow,
    shouldAutoMarkNoShow: false,
    reminderSent,
  }
}

/**
 * Génère un jeton hexadécimal URL-safe (32 caractères) pour les actions 1-clic
 * de l'email de relance No-Show (compatible V8 Convex sans module Node).
 */
export function generateNoShowActionToken(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Formate une heure entière (ex. 22 → "22h00", 9 → "09h00"). */
export function formatOuagaHour(hour: number): string {
  return `${String(Math.min(23, Math.max(0, Math.round(hour)))).padStart(2, '0')}h00`
}
