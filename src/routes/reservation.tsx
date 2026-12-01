import { createFileRoute, Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { Navbar } from '../components/navigation/Navbar'
import { Footer } from '#/components/sections/footer'
import { FunnelStepIndicator } from '@/components/booking/funnel/FunnelStepIndicator'
import { Step1DatesGuests } from '@/components/booking/funnel/Step1DatesGuests'
import { Step2RoomExtras } from '@/components/booking/funnel/Step2RoomExtras'
import { Step3GuestDetails } from '@/components/booking/funnel/Step3GuestDetails'
import { Step4Summary } from '@/components/booking/funnel/Step4Summary'
import { Step5PaymentChoice } from '@/components/booking/funnel/Step5PaymentChoice'
import { Step6Confirmation } from '@/components/booking/funnel/Step6Confirmation'
import { BookingRecapSidebar } from '@/components/booking/funnel/BookingRecapSidebar'
import type {
  BookingFunnelState,
  ConfirmedBookingResult,
  FunnelStep,
} from '@/components/booking/funnel/types'
import {
  addDaysIso,
  countNights,
  getTodayInOuagadougou,
} from '@/lib/booking/dates'
import { calculateStayPricing } from '@/lib/booking/pricing'
import { generateBookingCode } from '@/lib/booking/booking-code'
import { filterAvailableRooms } from '@/lib/booking/availability'
import {
  LWILI_EXTRAS,
  LWILI_HOTEL_CONFIG,
  LWILI_PHYSICAL_ROOMS,
  LWILI_ROOM_TYPES,
  getRateRulesForRoomType,
} from '@/lib/booking/lwili-catalog'
import {
  publicStatusToCatalogRoomType,
  usePublicRoomStatus,
} from '@/lib/booking/use-public-room-status'
import {
  getAllEffectiveDemoLocks,
  saveLocalDemoBooking,
} from '@/lib/booking/local-demo-store'

export const Route = createFileRoute('/reservation')({
  component: ReservationPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    chambre?: string
    checkIn?: string
    checkOut?: string
    adults?: number
    children?: number
  } => ({
    chambre: typeof search.chambre === 'string' ? search.chambre : undefined,
    checkIn: typeof search.checkIn === 'string' ? search.checkIn : undefined,
    checkOut: typeof search.checkOut === 'string' ? search.checkOut : undefined,
    adults:
      typeof search.adults === 'number'
        ? search.adults
        : typeof search.adults === 'string' && !Number.isNaN(Number(search.adults))
          ? Number(search.adults)
          : undefined,
    children:
      typeof search.children === 'number'
        ? search.children
        : typeof search.children === 'string' &&
            !Number.isNaN(Number(search.children))
          ? Number(search.children)
          : undefined,
  }),
})

function resolveInitialRoomSlug(chambre?: string): string {
  if (!chambre) return 'bungalow-chaume'
  const direct = LWILI_ROOM_TYPES.find((rt) => rt.slug === chambre)
  if (direct) return direct.slug
  const mapped = LWILI_ROOM_TYPES.find((rt) =>
    rt.carouselRoomIds.includes(chambre),
  )
  // Conserve le slug tel quel pour les nouvelles chambres créées dans le dashboard
  return mapped?.slug ?? chambre
}

function ReservationPage() {
  const search = Route.useSearch()
  const today = getTodayInOuagadougou()
  const createPublicBooking = useMutation(api.bookings.createPublicBooking)
  const { statusBySlug } = usePublicRoomStatus()

  const [step, setStep] = useState<FunnelStep>(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState<ConfirmedBookingResult | null>(
    null,
  )

  const [state, setState] = useState<BookingFunnelState>(() => ({
    checkIn: search.checkIn || addDaysIso(today, 1),
    checkOut: search.checkOut || addDaysIso(today, 3),
    adults: search.adults ?? 2,
    children: search.children ?? 0,
    roomTypeSlug: resolveInitialRoomSlug(search.chambre),
    selectedExtras: {},
    promoCode: '',
    guestName: '',
    guestPhone: '',
    guestEmail: '',
    estimatedArrivalTime: '14:00 – 16:00',
    specialRequests: '',
    paymentChoice: 'pay_on_arrival',
    honeypot: '',
  }))

  const updateState = (patch: Partial<BookingFunnelState>) => {
    setState((prev) => ({ ...prev, ...patch }))
  }

  const currentRoomType = useMemo(() => {
    const live = statusBySlug.get(state.roomTypeSlug)
    const fallback =
      LWILI_ROOM_TYPES.find((rt) => rt.slug === state.roomTypeSlug) ??
      LWILI_ROOM_TYPES[0]
    if (!live) return fallback
    if (LWILI_ROOM_TYPES.some((rt) => rt.slug === live.slug)) {
      return {
        ...fallback,
        nameFr: live.nameFr,
        image: live.coverImageUrl || fallback.image,
        basePriceXof: live.basePriceXof,
        weekendPriceXof: live.weekendPriceXof,
        maxAdults: live.maxAdults ?? fallback.maxAdults,
        maxChildren: live.maxChildren ?? fallback.maxChildren,
        maxOccupancy: live.maxOccupancy ?? fallback.maxOccupancy,
        areaSqm: live.areaSqm ?? fallback.areaSqm,
        bedConfig: live.bedConfigFr || fallback.bedConfig,
      }
    }
    return publicStatusToCatalogRoomType(live)
  }, [state.roomTypeSlug, statusBySlug])

  const quote = useMemo(() => {
    try {
      countNights(state.checkIn, state.checkOut)
    } catch {
      return null
    }

    const extras = LWILI_EXTRAS.filter(
      (ex) => (state.selectedExtras[ex.code] ?? 0) > 0,
    ).map((ex) => ({
      code: ex.code,
      label: ex.labelFr,
      pricingMode: ex.pricingMode,
      priceXof: ex.priceXof,
      quantity: state.selectedExtras[ex.code] ?? 0,
    }))

    return calculateStayPricing({
      checkIn: state.checkIn,
      checkOut: state.checkOut,
      adults: state.adults,
      children: state.children,
      basePriceXof: currentRoomType.basePriceXof,
      rates: getRateRulesForRoomType(currentRoomType),
      extras,
      touristTaxPerNightXof: LWILI_HOTEL_CONFIG.touristTaxPerNightXof,
      depositPercent: LWILI_HOTEL_CONFIG.depositPercent,
      todayIso: today,
    })
  }, [state, currentRoomType, today])

  const handleConfirmBooking = async () => {
    if (!quote) return
    if (state.honeypot.trim().length > 0) {
      setSubmitError('Requête rejetée par la protection anti-spam.')
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)

    const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
    const hasLiveConvex =
      convexUrl.startsWith('https://') &&
      !convexUrl.includes('placeholder') &&
      !convexUrl.includes('lwili.convex.cloud')

    if (hasLiveConvex) {
      try {
        const extraCodes = Object.entries(state.selectedExtras)
          .filter(([, qty]) => qty > 0)
          .map(([code, quantity]) => ({ code, quantity }))

        const serverRes = await Promise.race([
          createPublicBooking({
            hotelSlug: LWILI_HOTEL_CONFIG.slug,
            roomTypeSlug: currentRoomType.slug,
            checkIn: state.checkIn,
            checkOut: state.checkOut,
            adults: state.adults,
            children: state.children,
            guestFullName: state.guestName,
            guestPhone: state.guestPhone,
            guestEmail: state.guestEmail || undefined,
            estimatedArrivalTime: state.estimatedArrivalTime,
            specialRequests: state.specialRequests || undefined,
            paymentChoice: state.paymentChoice,
            extraCodes,
            promoCode: state.promoCode || undefined,
            honeypot: state.honeypot || undefined,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('CONVEX_UNREACHABLE')), 12000),
          ),
        ])

        setConfirmed({
          bookingCode: serverRes.bookingCode,
          roomNumber: serverRes.roomNumber,
          roomTypeName: serverRes.roomTypeName,
          checkIn: state.checkIn,
          checkOut: state.checkOut,
          nights: quote.nights,
          adults: state.adults,
          children: state.children,
          guestName: state.guestName,
          guestPhone: state.guestPhone,
          guestEmail: state.guestEmail,
          totalXof: serverRes.totalXof,
          depositRequiredXof: serverRes.depositRequiredXof,
          paymentChoice: state.paymentChoice,
          holdExpiresAt: serverRes.holdExpiresAt,
          isDemoMode: false,
        })
        setStep(6)
        setIsSubmitting(false)
        return
      } catch (err) {
        const msg = err instanceof Error ? err.message : ''
        const isBackendNotDeployedYet =
          msg.includes('CONVEX_UNREACHABLE') ||
          msg.includes('Could not find public function') ||
          msg.includes('Établissement introuvable') ||
          msg.includes('Server Error')

        if (!isBackendNotDeployedYet) {
          setSubmitError(
            msg || 'Erreur lors de la création de votre réservation.',
          )
          setIsSubmitting(false)
          return
        }
        // Fallback propre sur le moteur local si Convex n'est pas encore déployé/seedé
      }
    }

    // Mode démonstration locale cohérent avec anti-double réservation en mémoire
    const locks = getAllEffectiveDemoLocks()
    const freeRooms = filterAvailableRooms(
      LWILI_PHYSICAL_ROOMS,
      locks,
      state.checkIn,
      state.checkOut,
      currentRoomType.slug,
    )

    if (freeRooms.length === 0) {
      setSubmitError(
        'Plus aucune chambre de cette catégorie n’est libre sur ces dates. Revenez à l’étape 2 pour choisir une autre catégorie.',
      )
      setIsSubmitting(false)
      return
    }

    const assignedRoom = freeRooms[0]
    const bookingCode = generateBookingCode('LWL')
    const requiresOnline = state.paymentChoice !== 'pay_on_arrival'
    const depositRequiredXof =
      state.paymentChoice === 'online_full'
        ? quote.totalXof
        : state.paymentChoice === 'online_deposit'
          ? quote.depositRequiredXof
          : 0
    const holdExpiresAt = requiresOnline
      ? Date.now() + LWILI_HOTEL_CONFIG.holdDurationMinutes * 60 * 1000
      : undefined

    saveLocalDemoBooking({
      bookingCode,
      status: 'pending',
      roomTypeSlug: currentRoomType.slug,
      roomTypeName: currentRoomType.nameFr,
      roomId: assignedRoom.id,
      roomNumber: assignedRoom.roomNumber,
      checkIn: state.checkIn,
      checkOut: state.checkOut,
      nights: quote.nights,
      adults: state.adults,
      children: state.children,
      guestName: state.guestName.trim(),
      guestPhone: state.guestPhone.trim(),
      guestEmail: state.guestEmail.trim(),
      estimatedArrivalTime: state.estimatedArrivalTime,
      specialRequests: state.specialRequests.trim(),
      paymentChoice: state.paymentChoice,
      extrasSummary: quote.extrasBreakdown.map((e) => ({
        label: e.quantity > 1 ? `${e.label} × ${e.quantity}` : e.label,
        totalXof: e.totalXof,
      })),
      totalXof: quote.totalXof,
      depositRequiredXof,
      amountPaidXof: 0,
      holdExpiresAt,
      createdAt: Date.now(),
    })

    setConfirmed({
      bookingCode,
      roomNumber: assignedRoom.roomNumber,
      roomTypeName: currentRoomType.nameFr,
      checkIn: state.checkIn,
      checkOut: state.checkOut,
      nights: quote.nights,
      adults: state.adults,
      children: state.children,
      guestName: state.guestName.trim(),
      guestPhone: state.guestPhone.trim(),
      guestEmail: state.guestEmail.trim(),
      totalXof: quote.totalXof,
      depositRequiredXof,
      paymentChoice: state.paymentChoice,
      holdExpiresAt,
      isDemoMode: true,
    })
    setStep(6)
    setIsSubmitting(false)
  }

  const handleReset = () => {
    setConfirmed(null)
    setStep(1)
    setSubmitError(null)
  }

  return (
    <div className="min-h-screen bg-[#faf8f5] font-sans text-[#181513]">
      <Navbar isVisible={true} />

      {/* En-tête sombre éditorial */}
      <header className="relative overflow-hidden border-b border-stone-800 bg-[#141210] pt-28 pb-12 text-white sm:pt-36 sm:pb-14">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-center bg-repeat opacity-15"
          style={{
            backgroundImage: "url('/images/lwili-pattern.webp')",
            backgroundSize: '260px auto',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#141210]/85 via-[#141210]/90 to-[#141210]"
        />
        <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <nav aria-label="Fil d'Ariane" className="mb-3 flex items-center gap-2 font-sans text-xs text-stone-300">
            <Link className="hover:text-white transition-colors" to="/">
              Accueil
            </Link>
            <span aria-hidden="true" className="text-stone-500">/</span>
            <span className="text-amber-300">Réservation directe</span>
          </nav>
          <h1 className="font-serif text-4xl font-normal tracking-[-0.015em] text-white sm:text-5xl">
            Planifiez votre{' '}
            <span className="text-amber-300">séjour à Ouagadougou</span>
          </h1>
          <p className="mt-3 max-w-lg text-sm font-normal leading-relaxed text-stone-200 sm:text-base">
            Réservation directe sans compte ni commission (0 %). Disponibilité
            vérifiée en direct, tarification transparente en FCFA (XOF) et
            confirmation instantanée avec code de suivi.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 sm:py-12 lg:px-12">
        <FunnelStepIndicator currentStep={step} onJumpToStep={setStep} />

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="border border-stone-200 bg-white p-5 sm:p-8 lg:col-span-8">
            {step === 1 && (
              <Step1DatesGuests
                onNext={() => setStep(2)}
                onUpdate={updateState}
                state={state}
              />
            )}

            {step === 2 && (
              <Step2RoomExtras
                onBack={() => setStep(1)}
                onNext={() => setStep(3)}
                onUpdate={updateState}
                state={state}
              />
            )}

            {step === 3 && (
              <Step3GuestDetails
                onBack={() => setStep(2)}
                onNext={() => setStep(4)}
                onUpdate={updateState}
                state={state}
              />
            )}

            {step === 4 && quote && (
              <Step4Summary
                onBack={() => setStep(3)}
                onNext={() => setStep(5)}
                quote={quote}
                roomType={currentRoomType}
                state={state}
              />
            )}

            {step === 5 && quote && (
              <Step5PaymentChoice
                isSubmitting={isSubmitting}
                onBack={() => setStep(4)}
                onConfirm={handleConfirmBooking}
                onSelectChoice={(choice) => updateState({ paymentChoice: choice })}
                quote={quote}
                selectedChoice={state.paymentChoice}
                submitError={submitError}
              />
            )}

            {step === 6 && confirmed && (
              <Step6Confirmation
                onStartNewBooking={handleReset}
                result={confirmed}
              />
            )}
          </div>

          <div className="lg:col-span-4">
            <BookingRecapSidebar
              quote={quote}
              roomType={currentRoomType}
              state={state}
            />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
