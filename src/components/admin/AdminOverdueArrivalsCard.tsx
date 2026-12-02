import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogIn,
  Mail,
  MessageCircle,
  ShieldCheck,
  UserX,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'
import {
  evaluateBookingNoShowState,
  formatOuagaHour,
  resolveNoShowPolicy,
} from '@/lib/booking/no-show-policy'
import { formatXof } from '@/lib/booking/pricing'
import { formatUserError } from '@/lib/format-error'

function buildGuestFollowUpWhatsAppUrl(params: {
  phone: string
  hotelName: string
  guestName: string
  bookingCode: string
  checkIn: string
  deadlineDateIso: string
  deadlineHour: number
}): string {
  const digits = params.phone.replace(/[^\d]/g, '')
  const text = `Bonjour ${params.guestName}, ici la réception de ${params.hotelName}. Votre arrivée (dossier ${params.bookingCode}) était prévue le ${params.checkIn}. Merci de nous confirmer votre venue avant le ${params.deadlineDateIso} à ${formatOuagaHour(params.deadlineHour)} pour maintenir votre chambre.`
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
}

/**
 * Encart opérationnel « Arrivées en retard (délai de grâce J+1) » :
 * - Alerte la réception contre les oublis de check-in avant toute libération automatique.
 * - Signale les clients sans adresse email (relance WhatsApp en 1 clic) et les réservations
 *   prépayées protégées contre la clôture automatique.
 * - Permet d'agir immédiatement : Check-in, Maintenir, Relancer par mail, WhatsApp, ou No-Show.
 */
export function AdminOverdueArrivalsCard() {
  const store = useAdminStore()
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error'
    text: string
  } | null>(null)

  const policy = useMemo(
    () =>
      resolveNoShowPolicy({
        autoCancelNoShowEnabled: store.autoCancelNoShowEnabled,
        noShowGraceDays: store.noShowGraceDays,
        noShowReminderHour: store.noShowReminderHour,
        noShowCutoffHour: store.noShowCutoffHour,
        autoCancelPaidBookings: store.autoCancelPaidBookings,
      }),
    [
      store.autoCancelNoShowEnabled,
      store.noShowGraceDays,
      store.noShowReminderHour,
      store.noShowCutoffHour,
      store.autoCancelPaidBookings,
    ],
  )

  const overdueItems = useMemo(() => {
    const nowMs = Date.now()
    return store.bookings
      .map((booking) => ({
        booking,
        evalState: evaluateBookingNoShowState(
          {
            status: booking.status,
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            amountPaidXof: booking.amountPaidXof,
            noShowReminderSentAt: booking.noShowReminderSentAt,
            lateArrivalConfirmedAt: booking.lateArrivalConfirmedAt,
            noShowMarkedAt: booking.noShowMarkedAt,
          },
          policy,
          nowMs,
        ),
      }))
      .filter((entry) => entry.evalState.isOverdue)
      .sort((a, b) => a.booking.checkIn.localeCompare(b.booking.checkIn))
  }, [store.bookings, policy])

  if (overdueItems.length === 0) return null

  const runAction = async (
    key: string,
    fn: () => Promise<string>,
  ) => {
    setBusyKey(key)
    setFeedback(null)
    try {
      const msg = await fn()
      setFeedback({ kind: 'success', text: msg })
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: formatUserError(err, 'Action impossible pour le moment.'),
      })
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <section
      aria-label="Arrivées en retard et délai de grâce No-Show"
      className="border border-[#b45309]/40 bg-white"
    >
      <div className="flex flex-col justify-between gap-2 border-b border-stone-200 bg-[#fffbeb] px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#b45309]" />
          <div>
            <h2 className="font-serif text-lg font-normal text-[#181513] sm:text-xl">
              Arrivées en retard — suivi du délai de grâce ({overdueItems.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#57534e]">
              Vérifiez que ces clients ne sont pas déjà installés (oubli de
              check-in).{' '}
              {policy.autoCancelNoShowEnabled
                ? `Sans confirmation, libération automatique en Non-présentation à ${formatOuagaHour(policy.noShowCutoffHour)} (J+${policy.noShowGraceDays}).`
                : 'Libération automatique désactivée dans les paramètres (traitement manuel).'}
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={
            feedback.kind === 'success'
              ? 'border-b border-[#047857]/25 bg-emerald-50 px-5 py-2.5 text-xs font-medium text-emerald-950 sm:px-6'
              : 'border-b border-rose-300 bg-rose-50 px-5 py-2.5 text-xs font-medium text-[#9f1239] sm:px-6'
          }
          role="status"
        >
          {feedback.text}
        </div>
      )}

      <div className="divide-y divide-stone-200">
        {overdueItems.map(({ booking, evalState }) => {
          const isBusy = busyKey !== null && busyKey.startsWith(booking.id)
          const hasEmail = booking.guestEmail.trim().length > 0
          const hasPhone = booking.guestPhone.replace(/[^\d]/g, '').length >= 8

          return (
            <div
              className="flex flex-col justify-between gap-4 px-5 py-4 sm:px-6 lg:flex-row lg:items-center"
              key={booking.id}
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <strong className="font-semibold text-[#181513]">
                    {booking.guestName}
                  </strong>
                  <span className="border border-stone-300 bg-[#faf8f5] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#181513]">
                    {booking.bookingCode}
                  </span>
                  <span className="text-xs tabular-nums text-[#57534e]">
                    Chambre {booking.roomNumber} ({booking.roomTypeName})
                  </span>
                </div>

                <p className="text-xs tabular-nums text-[#57534e]">
                  Séjour prévu : <strong>{booking.checkIn}</strong> →{' '}
                  <strong>{booking.checkOut}</strong> ({booking.nights} nuit
                  {booking.nights > 1 ? 's' : ''}) · Total{' '}
                  <strong>{formatXof(booking.totalXof)}</strong> · Encaissé{' '}
                  <strong className="text-[#047857]">
                    {formatXof(booking.amountPaidXof)}
                  </strong>
                </p>

                {/* État clair du délai de grâce */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                  {evalState.isLateArrivalConfirmed ? (
                    <span className="inline-flex items-center gap-1.5 border border-[#047857]/30 bg-emerald-50 px-2.5 py-1 font-medium text-[#047857]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>
                        Arrivée tardive confirmée (
                        {booking.lateArrivalConfirmedBy === 'guest'
                          ? 'par le client'
                          : 'par la réception'}
                        ) — chambre maintenue
                      </span>
                    </span>
                  ) : evalState.isProtectedByPayment ? (
                    <span className="inline-flex items-center gap-1.5 border border-[#b45309]/40 bg-amber-50 px-2.5 py-1 font-medium text-[#92400e]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>
                        Acompte / paiement encaissé — protégé de l’annulation
                        automatique (décision gérant requise)
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 border border-stone-300 bg-[#faf8f5] px-2.5 py-1 text-[#181513]">
                      <Clock className="h-3.5 w-3.5 text-[#b45309]" />
                      <span className="tabular-nums">
                        {policy.autoCancelNoShowEnabled
                          ? `Libération auto le ${evalState.deadlineDateIso} à ${formatOuagaHour(evalState.deadlineHour)}`
                          : 'Clôture manuelle requise'}
                      </span>
                    </span>
                  )}

                  {booking.noShowReminderSentAt ? (
                    <span className="text-[11px] text-[#047857]">
                      · Email de relance envoyé
                    </span>
                  ) : !hasEmail ? (
                    <span className="text-[11px] font-medium text-[#9f1239]">
                      · Sans adresse email (relance WhatsApp / téléphone requise)
                    </span>
                  ) : null}

                  {booking.lateArrivalNote && (
                    <span className="text-[11px] italic text-[#57534e]">
                      « {booking.lateArrivalNote} »
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  className="h-10"
                  disabled={isBusy}
                  onClick={() =>
                    runAction(`${booking.id}:checkin`, async () => {
                      await adminStoreActions.transitionBookingStatus(
                        booking.id,
                        'checked_in',
                      )
                      return `${booking.bookingCode} enregistré en Check-in (Arrivé).`
                    })
                  }
                  size="sm"
                  type="button"
                  variant="terracotta"
                >
                  <LogIn className="mr-1.5 h-3.5 w-3.5" />
                  <span>Check-in</span>
                </Button>

                {!evalState.isLateArrivalConfirmed && (
                  <Button
                    className="h-10"
                    disabled={isBusy}
                    onClick={() =>
                      runAction(`${booking.id}:keep`, async () => {
                        await adminStoreActions.confirmLateArrivalByStaff(
                          booking.id,
                          'Maintenue par la réception',
                        )
                        return `${booking.bookingCode} maintenu — annulation automatique désactivée.`
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <ShieldCheck className="mr-1.5 h-3.5 w-3.5 text-[#047857]" />
                    <span>Maintenir</span>
                  </Button>
                )}

                {hasEmail && !evalState.isLateArrivalConfirmed && (
                  <Button
                    className="h-10"
                    disabled={isBusy}
                    onClick={() =>
                      runAction(`${booking.id}:email`, async () => {
                        const res =
                          await adminStoreActions.sendManualNoShowReminder(
                            booking.id,
                          )
                        return `Email de relance envoyé à ${res.sentTo}.`
                      })
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Mail className="mr-1.5 h-3.5 w-3.5 text-[#b45309]" />
                    <span>
                      {booking.noShowReminderSentAt
                        ? 'Renvoyer email'
                        : 'Relancer par mail'}
                    </span>
                  </Button>
                )}

                {hasPhone && (
                  <Button asChild className="h-10" size="sm" variant="outline">
                    <a
                      href={buildGuestFollowUpWhatsAppUrl({
                        phone: booking.guestPhone,
                        hotelName: store.hotelName,
                        guestName: booking.guestName,
                        bookingCode: booking.bookingCode,
                        checkIn: booking.checkIn,
                        deadlineDateIso: evalState.deadlineDateIso,
                        deadlineHour: evalState.deadlineHour,
                      })}
                      rel="noreferrer"
                      target="_blank"
                    >
                      <MessageCircle className="mr-1.5 h-3.5 w-3.5 text-[#047857]" />
                      <span>WhatsApp</span>
                    </a>
                  </Button>
                )}

                <Button
                  className="h-10"
                  disabled={isBusy}
                  onClick={() =>
                    runAction(`${booking.id}:noshow`, async () => {
                      await adminStoreActions.transitionBookingStatus(
                        booking.id,
                        'no_show',
                      )
                      return `${booking.bookingCode} marqué Non-présentation et chambre ${booking.roomNumber} libérée.`
                    })
                  }
                  size="sm"
                  type="button"
                  variant="destructive"
                >
                  <UserX className="mr-1.5 h-3.5 w-3.5" />
                  <span>No-Show</span>
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
