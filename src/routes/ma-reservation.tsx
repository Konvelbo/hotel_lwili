import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useMutation, useQuery } from 'convex/react'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Loader2,
  MessageCircle,
  Search,
  Send,
  XCircle,
} from 'lucide-react'
import { api } from '../../convex/_generated/api'
import { Navbar } from '../components/navigation/Navbar'
import { Footer } from '#/components/sections/footer'
import {
  EditorialHeroBackdrop,
  EditorialTitleWord,
} from '@/components/common/EditorialHeroBackdrop'
import { Button } from '@/components/ui/button'
import { formatXof } from '@/lib/booking/pricing'
import {
  BOOKING_STATUS_LABELS_FR,
  calculateCancellationOutcome,
  canTransitionBookingStatus,
  type BookingStatus,
} from '@/lib/booking/status-machine'
import {
  evaluateBookingNoShowState,
  formatOuagaHour,
  type BookingNoShowEvaluation,
} from '@/lib/booking/no-show-policy'
import { LWILI_HOTEL_CONFIG } from '@/lib/booking/lwili-catalog'
import {
  cancelLocalDemoBooking,
  findLocalDemoBooking,
} from '@/lib/booking/local-demo-store'
import { formatUserError } from '@/lib/format-error'
import {
  buildBookingModificationWhatsAppMessage,
  buildWhatsAppUrl,
} from '@/lib/whatsapp'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'

export const Route = createFileRoute('/ma-reservation')({
  component: MaReservationPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    code?: string
    contact?: string
    token?: string
    intent?: 'late_arrival' | 'cancel'
  } => ({
    code: typeof search.code === 'string' ? search.code : undefined,
    contact: typeof search.contact === 'string' ? search.contact : undefined,
    token: typeof search.token === 'string' ? search.token : undefined,
    intent:
      search.intent === 'late_arrival' || search.intent === 'cancel'
        ? search.intent
        : undefined,
  }),
})

interface NormalizedGuestBooking {
  bookingCode: string
  status: BookingStatus
  roomTypeName: string
  roomNumber: string
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  estimatedArrivalTime?: string
  specialRequests?: string
  guestName: string
  guestPhone: string
  guestEmail: string
  totalXof: number
  amountPaidXof: number
  source: 'convex' | 'local_demo'
  noShowGrace?: BookingNoShowEvaluation
  lateArrivalConfirmedAt?: number
  lateArrivalNote?: string
  invoices?: Array<{
    paymentId: string
    invoiceNumber: string
    amountXof: number
    paidAt: number
    pdfUrl: string
  }>
}

function MaReservationPage() {
  const search = Route.useSearch()
  const { hotel } = usePublicVitrineConfig()
  const [codeInput, setCodeInput] = useState(search.code || '')
  const [contactInput, setContactInput] = useState(search.contact || '')
  const [submittedLookup, setSubmittedLookup] = useState<{
    code?: string
    contact?: string
    token?: string
  } | null>(() => {
    if (search.token) {
      return { token: search.token.trim() }
    }
    if (search.code && search.contact) {
      return {
        code: search.code.trim().toUpperCase(),
        contact: search.contact.trim(),
      }
    }
    return null
  })
  const [cancelConfirmed, setCancelConfirmed] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [isCancelling, setIsCancelling] = useState(false)
  const [lateArrivalNoteInput, setLateArrivalNoteInput] = useState('')
  const [lateArrivalSuccess, setLateArrivalSuccess] = useState(false)
  const [lateArrivalError, setLateArrivalError] = useState<string | null>(null)
  const [isConfirmingLateArrival, setIsConfirmingLateArrival] = useState(false)
  const [modPanelOpen, setModPanelOpen] = useState(false)
  const [modCheckIn, setModCheckIn] = useState('')
  const [modCheckOut, setModCheckOut] = useState('')
  const [modAdults, setModAdults] = useState(2)
  const [modChildren, setModChildren] = useState(0)
  const [modArrivalTime, setModArrivalTime] = useState('')
  const [modDetails, setModDetails] = useState('')
  const [localRefreshTick, setLocalRefreshTick] = useState(0)

  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
  const hasLiveConvex =
    convexUrl.startsWith('https://') &&
    !convexUrl.includes('placeholder') &&
    !convexUrl.includes('lwili.convex.cloud')

  const convexBooking = useQuery(
    api.guestPortal.lookupGuestBooking,
    hasLiveConvex && submittedLookup
      ? {
          hotelSlug: LWILI_HOTEL_CONFIG.slug,
          bookingCode: submittedLookup.code,
          contact: submittedLookup.contact,
          token: submittedLookup.token,
        }
      : 'skip',
  )

  const cancelGuestBookingMutation = useMutation(
    api.guestPortal.cancelGuestBooking,
  )
  const confirmLateArrivalMutation = useMutation(
    api.guestPortal.confirmGuestLateArrival,
  )

  const isLoading =
    hasLiveConvex && submittedLookup !== null && convexBooking === undefined

  const localFallbackBooking =
    submittedLookup &&
    submittedLookup.code &&
    submittedLookup.contact &&
    (!hasLiveConvex || convexBooking === null)
      ? (() => {
          void localRefreshTick
          return findLocalDemoBooking(
            submittedLookup.code,
            submittedLookup.contact,
          )
        })()
      : null

  const booking: NormalizedGuestBooking | null = convexBooking
    ? {
        bookingCode: convexBooking.bookingCode,
        status: convexBooking.status as BookingStatus,
        roomTypeName: convexBooking.roomTypeName,
        roomNumber: convexBooking.roomNumber,
        checkIn: convexBooking.checkIn,
        checkOut: convexBooking.checkOut,
        nights: convexBooking.nights,
        adults: convexBooking.adults,
        children: convexBooking.children,
        estimatedArrivalTime: convexBooking.estimatedArrivalTime ?? '',
        specialRequests: convexBooking.specialRequests ?? '',
        guestName: convexBooking.guestName,
        guestPhone: convexBooking.guestPhone,
        guestEmail: convexBooking.guestEmail ?? '',
        totalXof: convexBooking.totalXof,
        amountPaidXof: convexBooking.amountPaidXof,
        source: 'convex',
        noShowGrace: convexBooking.noShowGrace,
        lateArrivalConfirmedAt: convexBooking.lateArrivalConfirmedAt,
        lateArrivalNote: convexBooking.lateArrivalNote,
        invoices: convexBooking.invoices ?? [],
      }
    : localFallbackBooking
      ? {
          bookingCode: localFallbackBooking.bookingCode,
          status: localFallbackBooking.status,
          roomTypeName: localFallbackBooking.roomTypeName,
          roomNumber: localFallbackBooking.roomNumber,
          checkIn: localFallbackBooking.checkIn,
          checkOut: localFallbackBooking.checkOut,
          nights: localFallbackBooking.nights,
          adults: localFallbackBooking.adults,
          children: localFallbackBooking.children,
          estimatedArrivalTime: localFallbackBooking.estimatedArrivalTime ?? '',
          specialRequests: localFallbackBooking.specialRequests ?? '',
          guestName: localFallbackBooking.guestName,
          guestPhone: localFallbackBooking.guestPhone,
          guestEmail: localFallbackBooking.guestEmail,
          totalXof: localFallbackBooking.totalXof,
          amountPaidXof: localFallbackBooking.amountPaidXof,
          source: 'local_demo',
          noShowGrace: evaluateBookingNoShowState({
            status: localFallbackBooking.status,
            checkIn: localFallbackBooking.checkIn,
            checkOut: localFallbackBooking.checkOut,
            amountPaidXof: localFallbackBooking.amountPaidXof,
          }),
        }
      : null

  useEffect(() => {
    if (!booking) return
    setModCheckIn(booking.checkIn)
    setModCheckOut(booking.checkOut)
    setModAdults(booking.adults)
    setModChildren(booking.children)
    setModArrivalTime(booking.estimatedArrivalTime ?? '')
    setModDetails('')
    setModPanelOpen(false)
  }, [
    booking?.bookingCode,
    booking?.checkIn,
    booking?.checkOut,
    booking?.adults,
    booking?.children,
    booking?.estimatedArrivalTime,
  ])

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault()
    setCancelConfirmed(false)
    setCancelError(null)
    setLateArrivalSuccess(false)
    setLateArrivalError(null)
    setSubmittedLookup({
      code: codeInput.trim().toUpperCase(),
      contact: contactInput.trim(),
    })
  }

  const handleCancel = async () => {
    if (!booking || !submittedLookup) return
    setCancelError(null)
    setIsCancelling(true)

    try {
      if (booking.source === 'convex') {
        await cancelGuestBookingMutation({
          hotelSlug: LWILI_HOTEL_CONFIG.slug,
          bookingCode: submittedLookup.code ?? booking.bookingCode,
          contact: submittedLookup.contact,
          token: submittedLookup.token,
          reason: 'Annulation demandée depuis « Ma réservation »',
        })
        setCancelConfirmed(true)
      } else {
        const updated = cancelLocalDemoBooking(booking.bookingCode)
        if (updated) {
          setLocalRefreshTick((n) => n + 1)
          setCancelConfirmed(true)
        }
      }
    } catch (err) {
      setCancelError(
        formatUserError(
          err,
          'Impossible d’annuler cette réservation pour le moment.',
        ),
      )
    } finally {
      setIsCancelling(false)
    }
  }

  const handleConfirmLateArrival = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!booking || !submittedLookup || booking.source !== 'convex') return
    setLateArrivalError(null)
    setIsConfirmingLateArrival(true)

    try {
      await confirmLateArrivalMutation({
        hotelSlug: LWILI_HOTEL_CONFIG.slug,
        bookingCode: submittedLookup.code ?? booking.bookingCode,
        contact: submittedLookup.contact,
        token: submittedLookup.token,
        note: lateArrivalNoteInput.trim() || undefined,
      })
      setLateArrivalSuccess(true)
    } catch (err) {
      setLateArrivalError(
        formatUserError(
          err,
          'Impossible d’enregistrer votre confirmation d’arrivée tardive.',
        ),
      )
    } finally {
      setIsConfirmingLateArrival(false)
    }
  }

  const cancellationPreview = booking
    ? calculateCancellationOutcome({
        checkIn: booking.checkIn,
        checkInTime: LWILI_HOTEL_CONFIG.checkInTime,
        totalXof: booking.totalXof,
        amountPaidXof: booking.amountPaidXof,
        freeCancelHours: LWILI_HOTEL_CONFIG.freeCancelHours,
        lateCancelPenaltyPct: LWILI_HOTEL_CONFIG.lateCancelPenaltyPct,
      })
    : null

  const canCancel =
    booking !== null && canTransitionBookingStatus(booking.status, 'cancelled')

  return (
    <div className="min-h-screen bg-[#faf8f5] font-sans text-[#181513]">
      <Navbar isVisible={true} />

      <header className="relative overflow-hidden border-b border-stone-800 bg-[#141210] pt-28 pb-12 text-white sm:pt-36 sm:pb-14">
        <EditorialHeroBackdrop />
        <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-8">
          <nav
            aria-label="Fil d'Ariane"
            className="lwili-ch-slide-r mb-3 flex items-center gap-2 font-sans text-xs text-stone-300"
            style={{ animationDelay: '80ms' }}
          >
            <Link className="transition-colors hover:text-white" to="/">
              Accueil
            </Link>
            <span aria-hidden="true" className="text-stone-500">
              /
            </span>
            <span className="text-amber-300">Ma réservation</span>
          </nav>
          <h1 className="font-serif text-4xl font-normal leading-[1.14] text-white sm:text-5xl">
            <EditorialTitleWord delayMs={120}>Ma</EditorialTitleWord>{' '}
            <EditorialTitleWord
              accent
              delayMs={240}
              underline
              underlineDelayMs={460}
            >
              réservation
            </EditorialTitleWord>
          </h1>
          <p
            className="lwili-ch-rise mt-4 max-w-lg text-sm font-normal leading-relaxed text-stone-200"
            style={{ animationDelay: '380ms' }}
          >
            Suivi sans compte avec votre code de réservation : retrouvez le
            statut de votre séjour, votre solde restant ou annulez selon nos
            conditions.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-8 sm:py-14">
        {/* Formulaire de recherche */}
        <form
          className="border border-stone-200 bg-white p-6 sm:p-8"
          onSubmit={handleLookup}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-4">
              <label
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
                htmlFor="lookup-code"
              >
                Code de réservation
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm uppercase tracking-[0.1em] tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="lookup-code"
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Ex : LWL-4821"
                required
                type="text"
                value={codeInput}
              />
            </div>

            <div className="sm:col-span-5">
              <label
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
                htmlFor="lookup-contact"
              >
                Téléphone WhatsApp ou Email
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="lookup-contact"
                onChange={(e) => setContactInput(e.target.value)}
                placeholder="+226 70 ... ou nom@email.com"
                required
                type="text"
                value={contactInput}
              />
            </div>

            <div className="sm:col-span-3">
              <Button className="h-11 w-full" type="submit" variant="terracotta">
                <Search className="mr-2 h-4 w-4" />
                <span>Rechercher</span>
              </Button>
            </div>
          </div>
        </form>

        {/* Chargement en direct Convex */}
        {isLoading && (
          <div className="flex items-center justify-center gap-2.5 border border-stone-200 bg-white p-8 text-sm text-stone-600">
            <Loader2 className="h-4 w-4 animate-spin text-[#b45309]" />
            <span>Recherche de votre dossier de réservation...</span>
          </div>
        )}

        {/* Aucun résultat */}
        {submittedLookup && !isLoading && !booking && (
          <div className="border border-amber-300 bg-amber-50 p-6 text-sm text-amber-950">
            <p className="font-medium">
              Aucune réservation trouvée avec ce code et ces coordonnées.
            </p>
            <p className="mt-1 text-xs text-amber-900">
              Vérifiez votre code (ex. <code>LWL-4821</code>) ainsi que chaque
              chiffre du numéro WhatsApp (avec ou sans <code>+226</code>) ou
              l’adresse email utilisés lors de la réservation, ou contactez
              notre réception sur WhatsApp.
            </p>
          </div>
        )}

        {/* Dossier trouvé */}
        {booking && (
          <section className="space-y-6 border border-stone-200 bg-white p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-5 sm:flex-row sm:items-center">
              <div>
                <span className="text-[11px] uppercase tracking-[0.14em] text-stone-600">
                  Dossier de réservation
                </span>
                <h2 className="mt-1 font-serif text-3xl font-normal tabular-nums text-[#181513]">
                  {booking.bookingCode}
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] ${
                  booking.status === 'cancelled' ||
                  booking.status === 'expired' ||
                  booking.status === 'no_show'
                    ? 'border-rose-300 bg-rose-50 text-rose-800'
                    : 'border-emerald-700/30 bg-emerald-50 text-emerald-800'
                }`}
              >
                {booking.status === 'cancelled' ||
                booking.status === 'expired' ||
                booking.status === 'no_show' ? (
                  <XCircle className="h-3.5 w-3.5" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>{BOOKING_STATUS_LABELS_FR[booking.status]}</span>
              </span>
            </div>

            {/* Bandeau délai de grâce (arrivée manquée J+1) + confirmation arrivée tardive */}
            {(booking.status === 'pending' || booking.status === 'confirmed') &&
              (booking.noShowGrace?.isOverdue ||
                search.intent === 'late_arrival' ||
                Boolean(booking.lateArrivalConfirmedAt)) && (
                <div
                  className={
                    booking.lateArrivalConfirmedAt || lateArrivalSuccess
                      ? 'border border-[#047857]/30 bg-emerald-50 p-5 text-xs text-emerald-950'
                      : 'border border-[#b45309]/40 bg-[#fffbeb] p-5 text-xs text-[#181513]'
                  }
                >
                  {booking.lateArrivalConfirmedAt || lateArrivalSuccess ? (
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
                      <div className="space-y-1">
                        <p className="font-semibold text-emerald-950">
                          Arrivée tardive confirmée — votre chambre est maintenue
                        </p>
                        <p className="text-emerald-900">
                          Notre réception a été prévenue et a désactivé la
                          clôture automatique de votre dossier.
                          {booking.lateArrivalNote
                            ? ` Note enregistrée : « ${booking.lateArrivalNote} ».`
                            : ''}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <form
                      className="space-y-3"
                      onSubmit={handleConfirmLateArrival}
                    >
                      <div className="flex items-start gap-3">
                        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-[#181513]">
                            {booking.noShowGrace?.isOverdue
                              ? `Votre arrivée était prévue le ${booking.checkIn}`
                              : 'Signaler une arrivée tardive'}
                          </p>
                          <p className="leading-relaxed text-[#57534e]">
                            {booking.noShowGrace?.isProtectedByPayment
                              ? 'Votre réservation bénéficie d’un acompte réglé : confirmez votre nouvelle heure d’arrivée afin que notre réception prépare votre accueil.'
                              : booking.noShowGrace?.isOverdue
                                ? `Sans confirmation avant le ${booking.noShowGrace.deadlineDateIso} à ${formatOuagaHour(booking.noShowGrace.deadlineHour)} (Ouagadougou), votre dossier sera automatiquement clôturé en non-présentation et la chambre remise en vente.`
                                : 'Indiquez votre heure d’arrivée estimée pour prévenir la réception et maintenir votre chambre.'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2.5 sm:flex-row">
                        <input
                          className="h-11 flex-1 rounded-none border border-stone-300 bg-white px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:outline-none"
                          onChange={(e) =>
                            setLateArrivalNoteInput(e.target.value)
                          }
                          placeholder="Ex : Vol retardé, j’arrive ce soir vers 19h30 (facultatif)"
                          type="text"
                          value={lateArrivalNoteInput}
                        />
                        <Button
                          className="h-11 shrink-0"
                          disabled={
                            isConfirmingLateArrival ||
                            booking.source !== 'convex'
                          }
                          type="submit"
                          variant="terracotta"
                        >
                          {isConfirmingLateArrival
                            ? 'Enregistrement...'
                            : 'Confirmer mon arrivée tardive'}
                        </Button>
                      </div>

                      {lateArrivalError && (
                        <p className="text-xs font-medium text-[#9f1239]">
                          {lateArrivalError}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              )}

            {booking.status === 'no_show' && (
              <div className="border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900">
                Ce dossier a été clôturé en <strong>non-présentation</strong>{' '}
                faute de nouvelles à l’issue du délai de grâce, et la chambre a
                été remise en disponibilité. Contactez notre réception sur
                WhatsApp si vous souhaitez reprogrammer votre séjour.
              </div>
            )}

            {cancelConfirmed && (
              <div className="border border-emerald-700/20 bg-emerald-50 p-4 text-xs text-emerald-950">
                Votre réservation <strong>{booking.bookingCode}</strong> a bien
                été annulée et la chambre a été immédiatement libérée.
              </div>
            )}

            {cancelError && (
              <div className="border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800">
                {cancelError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
              <div className="border border-stone-200 bg-[#faf8f5] p-4">
                <span className="block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                  Séjour
                </span>
                <p className="mt-1 font-serif text-lg text-[#181513]">
                  {booking.roomTypeName}
                  {booking.roomNumber ? ` (${booking.roomNumber})` : ''}
                </p>
                <p className="mt-1 tabular-nums text-stone-600">
                  Du <strong>{booking.checkIn}</strong> au{' '}
                  <strong>{booking.checkOut}</strong> ({booking.nights} nuit
                  {booking.nights > 1 ? 's' : ''})
                </p>
                <p className="mt-0.5 text-stone-600">
                  Voyageur : {booking.guestName} · {booking.guestPhone}
                </p>
                <p className="mt-0.5 text-stone-600">
                  Occupants : {booking.adults} adulte
                  {booking.adults > 1 ? 's' : ''}
                  {booking.children > 0
                    ? ` · ${booking.children} enfant${booking.children > 1 ? 's' : ''}`
                    : ''}
                  {booking.estimatedArrivalTime
                    ? ` · Arrivée estimée : ${booking.estimatedArrivalTime}`
                    : ''}
                </p>
              </div>

              <div className="border border-stone-200 bg-[#faf8f5] p-4 tabular-nums">
                <span className="block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                  Solde financier (XOF)
                </span>
                <div className="mt-2 space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-stone-600">Montant total</span>
                    <strong className="text-[#181513]">
                      {formatXof(booking.totalXof)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-600">Déjà réglé</span>
                    <span className="text-emerald-700">
                      {formatXof(booking.amountPaidXof)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-stone-200 pt-1.5 text-sm font-semibold">
                    <span>Solde restant</span>
                    <span className="text-[#b45309]">
                      {formatXof(
                        Math.max(0, booking.totalXof - booking.amountPaidXof),
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {booking.invoices && booking.invoices.length > 0 && (
              <div className="space-y-2.5 border border-stone-200 bg-[#faf8f5] p-4">
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  <FileText className="h-4 w-4 text-[#b45309]" />
                  <span>Vos factures normalisées (PDF)</span>
                </div>
                <div className="divide-y divide-stone-200 border border-stone-200 bg-white">
                  {booking.invoices.map((inv) => (
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                      key={inv.paymentId}
                    >
                      <div>
                        <strong className="text-[#181513] tabular-nums">
                          Facture {inv.invoiceNumber}
                        </strong>
                        <span className="ml-2 text-[#57534e] tabular-nums">
                          · {formatXof(inv.amountXof)}
                        </span>
                      </div>
                      <Button asChild size="sm" variant="default">
                        <a
                          download={`Facture-${inv.invoiceNumber}-${booking.bookingCode}.pdf`}
                          href={inv.pdfUrl}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          <Download className="mr-1.5 h-3.5 w-3.5" />
                          <span>Télécharger PDF</span>
                        </a>
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {canCancel && cancellationPreview && (
              <div className="border border-stone-200 bg-[#faf8f5] p-4 text-xs text-stone-700">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
                  <div>
                    <strong>Conditions d’annulation actuelles : </strong>
                    {cancellationPreview.isFreeCancellation ? (
                      <span className="text-emerald-800">
                        Annulation gratuite (plus de{' '}
                        {LWILI_HOTEL_CONFIG.freeCancelHours}h avant l’arrivée ·
                        0 FCFA de frais).
                      </span>
                    ) : (
                      <span className="text-amber-900">
                        Annulation tardive : pénalité applicable de{' '}
                        {formatXof(cancellationPreview.penaltyXof)}.
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-5">
              <div className="flex flex-wrap gap-3">
                {(booking.status === 'pending' ||
                  booking.status === 'confirmed' ||
                  booking.status === 'checked_in') && (
                  <Button
                    aria-expanded={modPanelOpen}
                    className="h-11"
                    onClick={() => setModPanelOpen((prev) => !prev)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <CalendarClock className="mr-2 h-4 w-4 text-[#b45309]" />
                    <span>Demander une modification</span>
                    <ChevronDown
                      className={`ml-2 h-3.5 w-3.5 transition-transform ${modPanelOpen ? 'rotate-180' : ''}`}
                    />
                  </Button>
                )}

                <Button asChild className="h-11" size="sm" variant="default">
                  <a
                    href={buildWhatsAppUrl(
                      `Bonjour Résidence Hôtel Lwili, question concernant ma réservation ${booking.bookingCode}.`,
                      hotel.whatsappPhone,
                    )}
                    rel="noreferrer"
                    target="_blank"
                  >
                    <MessageCircle className="mr-2 h-4 w-4" />
                    <span>WhatsApp Réception</span>
                  </a>
                </Button>
              </div>

              {canCancel && (
                <Button
                  className="h-11"
                  disabled={isCancelling}
                  onClick={handleCancel}
                  size="sm"
                  type="button"
                  variant="destructive"
                >
                  {isCancelling
                    ? 'Annulation en cours...'
                    : 'Annuler cette réservation'}
                </Button>
              )}
            </div>

            {/* Formulaire structuré de demande de modification envoyé sur WhatsApp */}
            {modPanelOpen &&
              (booking.status === 'pending' ||
                booking.status === 'confirmed' ||
                booking.status === 'checked_in') && (
                <div className="space-y-4 border border-stone-300 bg-[#faf8f5] p-5">
                  <div>
                    <h3 className="font-serif text-lg font-normal text-[#181513]">
                      Demander une modification sur WhatsApp
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#57534e]">
                      Ajustez les éléments souhaités (arrivée anticipée,
                      prolongation, nombre de personnes ou autre détail) : un
                      message récapitulatif complet s’ouvrira sur WhatsApp pour
                      que la réception mette à jour votre dossier.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                        Nouvelle date d’arrivée
                      </label>
                      <input
                        className="h-11 w-full rounded-none border border-stone-300 bg-white px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                        onChange={(e) => setModCheckIn(e.target.value)}
                        type="date"
                        value={modCheckIn}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                        Nouvelle date de départ
                      </label>
                      <input
                        className="h-11 w-full rounded-none border border-stone-300 bg-white px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                        onChange={(e) => setModCheckOut(e.target.value)}
                        type="date"
                        value={modCheckOut}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                        Adultes
                      </label>
                      <input
                        className="h-11 w-full rounded-none border border-stone-300 bg-white px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                        max={10}
                        min={1}
                        onChange={(e) =>
                          setModAdults(Math.max(1, Number(e.target.value)))
                        }
                        type="number"
                        value={modAdults}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                        Enfants
                      </label>
                      <input
                        className="h-11 w-full rounded-none border border-stone-300 bg-white px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                        max={10}
                        min={0}
                        onChange={(e) =>
                          setModChildren(Math.max(0, Number(e.target.value)))
                        }
                        type="number"
                        value={modChildren}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                        Heure d’arrivée souhaitée (facultatif)
                      </label>
                      <input
                        className="h-11 w-full rounded-none border border-stone-300 bg-white px-3 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:outline-none"
                        onChange={(e) => setModArrivalTime(e.target.value)}
                        placeholder="Ex : J’arrive demain matin vers 10h00"
                        type="text"
                        value={modArrivalTime}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                        Autres précisions (chambre, lit supplémentaire, coordonnées...)
                      </label>
                      <textarea
                        className="w-full rounded-none border border-stone-300 bg-white p-3 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:outline-none"
                        onChange={(e) => setModDetails(e.target.value)}
                        placeholder="Ex : Je suis finalement arrivé un jour plus tôt, est-ce possible d'avancer l'entrée au 1er septembre ?"
                        rows={3}
                        value={modDetails}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                    <Button
                      className="h-11"
                      onClick={() => setModPanelOpen(false)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Fermer
                    </Button>
                    <Button asChild className="h-11" size="sm" variant="terracotta">
                      <a
                        href={buildWhatsAppUrl(
                          buildBookingModificationWhatsAppMessage({
                            bookingCode: booking.bookingCode,
                            guestName: booking.guestName,
                            roomName: `${booking.roomTypeName}${booking.roomNumber ? ` (${booking.roomNumber})` : ''}`,
                            currentCheckIn: booking.checkIn,
                            currentCheckOut: booking.checkOut,
                            currentAdults: booking.adults,
                            currentChildren: booking.children,
                            currentArrivalTime: booking.estimatedArrivalTime,
                            requestedCheckIn: modCheckIn,
                            requestedCheckOut: modCheckOut,
                            requestedAdults: modAdults,
                            requestedChildren: modChildren,
                            requestedArrivalTime: modArrivalTime,
                            details: modDetails,
                          }),
                          hotel.whatsappPhone,
                        )}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        <Send className="mr-2 h-3.5 w-3.5" />
                        <span>Envoyer ma demande sur WhatsApp</span>
                      </a>
                    </Button>
                  </div>
                </div>
              )}
          </section>
        )}

        <div className="text-center text-xs text-stone-600">
          Vous n’avez pas encore réservé ?{' '}
          <Link
            className="font-medium text-[#b45309] underline underline-offset-4"
            to="/reservation"
          >
            Réserver directement sans commission →
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  )
}
