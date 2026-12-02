import { describe, expect, it } from 'vitest'
import {
  DEFAULT_NO_SHOW_POLICY,
  evaluateBookingNoShowState,
  formatOuagaHour,
  generateNoShowActionToken,
  resolveNoShowPolicy,
} from '../convex/lib/booking/noShowPolicy'
import { canTransitionBookingStatus } from '../convex/lib/booking/statusMachine'

describe('Politique No-Show & délai de grâce J+1 (Ouagadougou UTC+0)', () => {
  const weekStayUnpaid = {
    status: 'confirmed' as const,
    checkIn: '2026-12-05',
    checkOut: '2026-12-12',
    amountPaidXof: 0,
  }

  it('ne déclenche rien le jour même de l’arrivée (J+0)', () => {
    const res = evaluateBookingNoShowState(
      weekStayUnpaid,
      DEFAULT_NO_SHOW_POLICY,
      Date.UTC(2026, 11, 5, 23, 30, 0),
    )
    expect(res.isOverdue).toBe(false)
    expect(res.phase).toBe('not_overdue')
    expect(res.shouldSendReminder).toBe(false)
    expect(res.shouldAutoMarkNoShow).toBe(false)
  })

  it('signale le retard à J+1 matin avant 09h00 sans envoyer le mail trop tôt', () => {
    const res = evaluateBookingNoShowState(
      weekStayUnpaid,
      DEFAULT_NO_SHOW_POLICY,
      Date.UTC(2026, 11, 6, 7, 30, 0),
    )
    expect(res.isOverdue).toBe(true)
    expect(res.phase).toBe('grace_before_reminder')
    expect(res.shouldSendReminder).toBe(false)
    expect(res.shouldAutoMarkNoShow).toBe(false)
  })

  it('envoie la relance email à J+1 à partir de 09h00 une seule fois', () => {
    const firstPass = evaluateBookingNoShowState(
      weekStayUnpaid,
      DEFAULT_NO_SHOW_POLICY,
      Date.UTC(2026, 11, 6, 9, 5, 0),
    )
    expect(firstPass.isOverdue).toBe(true)
    expect(firstPass.phase).toBe('grace_reminder_window')
    expect(firstPass.shouldSendReminder).toBe(true)
    expect(firstPass.shouldAutoMarkNoShow).toBe(false)
    expect(firstPass.deadlineDateIso).toBe('2026-12-06')
    expect(firstPass.deadlineHour).toBe(22)

    const secondPass = evaluateBookingNoShowState(
      { ...weekStayUnpaid, noShowReminderSentAt: Date.UTC(2026, 11, 6, 9, 5, 0) },
      DEFAULT_NO_SHOW_POLICY,
      Date.UTC(2026, 11, 6, 15, 0, 0),
    )
    expect(secondPass.shouldSendReminder).toBe(false)
    expect(secondPass.shouldAutoMarkNoShow).toBe(false)
  })

  it('clôture automatiquement en no_show à 22h00 à J+1 sans confirmation client', () => {
    const res = evaluateBookingNoShowState(
      { ...weekStayUnpaid, noShowReminderSentAt: Date.UTC(2026, 11, 6, 9, 0, 0) },
      DEFAULT_NO_SHOW_POLICY,
      Date.UTC(2026, 11, 6, 22, 0, 0),
    )
    expect(res.isOverdue).toBe(true)
    expect(res.phase).toBe('ready_for_auto_no_show')
    expect(res.shouldAutoMarkNoShow).toBe(true)
    expect(res.shouldSendReminder).toBe(false)
  })

  it('désactive l’annulation automatique dès que l’arrivée tardive est confirmée', () => {
    const res = evaluateBookingNoShowState(
      {
        ...weekStayUnpaid,
        lateArrivalConfirmedAt: Date.UTC(2026, 11, 6, 14, 0, 0),
      },
      DEFAULT_NO_SHOW_POLICY,
      Date.UTC(2026, 11, 7, 10, 0, 0),
    )
    expect(res.isOverdue).toBe(true)
    expect(res.phase).toBe('late_arrival_confirmed')
    expect(res.isLateArrivalConfirmed).toBe(true)
    expect(res.shouldSendReminder).toBe(false)
    expect(res.shouldAutoMarkNoShow).toBe(false)
  })

  it('protège les réservations avec acompte payé par défaut tout en envoyant la relance J+1', () => {
    const paidBooking = { ...weekStayUnpaid, amountPaidXof: 75000 }

    const atReminder = evaluateBookingNoShowState(
      paidBooking,
      DEFAULT_NO_SHOW_POLICY,
      Date.UTC(2026, 11, 6, 10, 0, 0),
    )
    expect(atReminder.phase).toBe('paid_manual_review')
    expect(atReminder.isProtectedByPayment).toBe(true)
    expect(atReminder.shouldSendReminder).toBe(true)
    expect(atReminder.shouldAutoMarkNoShow).toBe(false)

    const afterCutoff = evaluateBookingNoShowState(
      { ...paidBooking, noShowReminderSentAt: Date.UTC(2026, 11, 6, 10, 0, 0) },
      DEFAULT_NO_SHOW_POLICY,
      Date.UTC(2026, 11, 6, 23, 0, 0),
    )
    expect(afterCutoff.shouldAutoMarkNoShow).toBe(false)

    const whenAutoPaidEnabled = evaluateBookingNoShowState(
      paidBooking,
      { ...DEFAULT_NO_SHOW_POLICY, autoCancelPaidBookings: true },
      Date.UTC(2026, 11, 6, 23, 0, 0),
    )
    expect(whenAutoPaidEnabled.shouldAutoMarkNoShow).toBe(true)
  })

  it('borne la date limite à checkOut sur un séjour d’une seule nuit', () => {
    const oneNight = {
      status: 'pending' as const,
      checkIn: '2026-12-05',
      checkOut: '2026-12-06',
      amountPaidXof: 0,
    }
    const res = evaluateBookingNoShowState(
      oneNight,
      { noShowGraceDays: 3, noShowCutoffHour: 22 },
      Date.UTC(2026, 11, 6, 22, 0, 0),
    )
    expect(res.deadlineDateIso).toBe('2026-12-06')
    expect(res.shouldAutoMarkNoShow).toBe(true)
  })

  it('normalise les paramètres hors bornes et autorise pending → no_show / checked_in', () => {
    const policy = resolveNoShowPolicy({
      noShowGraceDays: 0,
      noShowReminderHour: 2,
      noShowCutoffHour: 4,
    })
    expect(policy.noShowGraceDays).toBe(1)
    expect(policy.noShowReminderHour).toBe(6)
    expect(policy.noShowCutoffHour).toBe(7)
    expect(formatOuagaHour(9)).toBe('09h00')
    expect(generateNoShowActionToken()).toMatch(/^[0-9a-f]{32}$/)
    expect(canTransitionBookingStatus('pending', 'no_show')).toBe(true)
    expect(canTransitionBookingStatus('pending', 'checked_in')).toBe(true)
  })
})
