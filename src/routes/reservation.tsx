import { createFileRoute, Link } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { Navbar } from '../components/navigation/Navbar'
import { Footer } from '#/components/sections/footer'
import {
  EditorialHeroBackdrop,
  EditorialTitleWord,
} from '@/components/common/EditorialHeroBackdrop'
import { VitrineEventBanner } from '@/components/common/VitrineEventBanner'
import { FunnelStepIndicator } from '@/components/booking/funnel/FunnelStepIndicator'
import { Step1StayAndRoom } from '@/components/booking/funnel/Step1StayAndRoom'
import { Step2GuestAndPayment } from '@/components/booking/funnel/Step2GuestAndPayment'
import { Step3Confirmation } from '@/components/booking/funnel/Step3Confirmation'
import { BookingRecapSidebar } from '@/components/booking/funnel/BookingRecapSidebar'
import type {
  BookingFunnelState,
  ConfirmedBookingResult,
  FunnelStep,
} from '@/components/booking/funnel/types'
import {
  defaultHeritageRooms,
  defaultIncludedSpaces,
  defaultRoomHighlights,
  type ExperienceItem,
} from '@/components/ui/carousel-cards'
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
  resolveCatalogRoomSlug,
  usePublicRoomStatus,
} from '@/lib/booking/use-public-room-status'
import {
  usePublicPricingEvents,
  usePublicPromoValidation,
} from '@/lib/booking/use-public-pricing-events'
import {
  getAllEffectiveDemoLocks,
  saveLocalDemoBooking,
} from '@/lib/booking/local-demo-store'

const ALL_SHOWCASE_CARDS: ExperienceItem[] = [
  ...defaultRoomHighlights,
  ...defaultHeritageRooms,
  ...defaultIncludedSpaces,
]

export const Route = createFileRoute('/reservation')({
  component: ReservationPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    chambre?: string
    carte?: string
    checkIn?: string
    checkOut?: string
    adults?: number
    children?: number
    promo?: string
  } => ({
    chambre: typeof search.chambre === 'string' ? search.chambre : undefined,
    carte: typeof search.carte === 'string' ? search.carte : undefined,
    checkIn: typeof search.checkIn === 'string' ? search.checkIn : undefined,
    checkOut: typeof search.checkOut === 'string' ? search.checkOut : undefined,
    promo: typeof search.promo === 'string' ? search.promo : undefined,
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

function findShowcaseCard(
  carte?: string,
  chambre?: string,
): ExperienceItem | null {
  if (carte) {
    const exact = ALL_SHOWCASE_CARDS.find((item) => item.id === carte)
    if (exact) return exact
  }
  if (chambre) {
    const byId = ALL_SHOWCASE_CARDS.find((item) => item.id === chambre)
    if (byId) return byId
  }
  return null
}

function resolveInitialRoomSlug(chambre?: string, carte?: string): string {
  const resolved = resolveCatalogRoomSlug(carte, chambre)
  if (resolved) return resolved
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
  const hasSelectedRoom = Boolean(search.chambre || search.carte)
  const mainRef = useRef<HTMLElement>(null)
  const createPublicBooking = useMutation(api.bookings.createPublicBooking)
  const { statusBySlug } = usePublicRoomStatus()
  const { events: publicPricingEvents, vitrineEvents } =
    usePublicPricingEvents()

  const [step, setStep] = useState<FunnelStep>(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState<ConfirmedBookingResult | null>(
    null,
  )

  const [state, setState] = useState<BookingFunnelState>(() => ({
    checkIn: search.checkIn || addDaysIso(today, 1),
    checkOut:
      search.checkOut ||
      addDaysIso(search.checkIn || addDaysIso(today, 1), 2),
    adults: search.adults ?? 2,
    children: search.children ?? 0,
    roomTypeSlug: resolveInitialRoomSlug(search.chambre, search.carte),
    selectedExtras: {},
    promoCode: search.promo ? search.promo.trim().toUpperCase() : '',
    guestName: '',
    guestPhone: '',
    guestEmail: '',
    estimatedArrivalTime: '14:00 – 16:00',
    specialRequests: '',
    paymentChoice: 'pay_on_arrival',
    honeypot: '',
  }))

  // Resynchronise immédiatement la chambre et les dates lorsque l'utilisateur revient de /chambres avec une autre sélection
  useEffect(() => {
    const nextSlug = resolveInitialRoomSlug(search.chambre, search.carte)
    setState((prev) => ({
      ...prev,
      roomTypeSlug: nextSlug,
      ...(search.checkIn ? { checkIn: search.checkIn } : {}),
      ...(search.checkOut ? { checkOut: search.checkOut } : {}),
      ...(search.adults !== undefined ? { adults: search.adults } : {}),
      ...(search.children !== undefined ? { children: search.children } : {}),
    }))
  }, [
    search.chambre,
    search.carte,
    search.checkIn,
    search.checkOut,
    search.adults,
    search.children,
  ])

  const updateState = useCallback((patch: Partial<BookingFunnelState>) => {
    setState((prev) => ({ ...prev, ...patch }))
  }, [])

  const goToStep = useCallback((nextStep: FunnelStep) => {
    setStep(nextStep)
    setSubmitError(null)
    if (typeof window !== 'undefined' && mainRef.current) {
      const win = window as unknown as {
        __lenis?: {
          scrollTo: (
            target: HTMLElement | number,
            opts?: { offset?: number; duration?: number },
          ) => void
        }
      }
      if (win.__lenis) {
        win.__lenis.scrollTo(mainRef.current, { offset: -96, duration: 0.45 })
      } else {
        mainRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }
  }, [])

  const selectedShowcaseCard = useMemo(
    () => findShowcaseCard(search.carte, search.chambre),
    [search.carte, search.chambre],
  )

  const currentRoomType = useMemo(() => {
    const live =
      statusBySlug.get(state.roomTypeSlug) ??
      (search.chambre ? statusBySlug.get(search.chambre) : undefined)
    if (live) {
      return publicStatusToCatalogRoomType(live)
    }

    const fallback =
      LWILI_ROOM_TYPES.find((rt) => rt.slug === state.roomTypeSlug) ??
      LWILI_ROOM_TYPES[0]

    if (selectedShowcaseCard) {
      return {
        ...fallback,
        nameFr: selectedShowcaseCard.title,
        shortName: selectedShowcaseCard.title,
        image: selectedShowcaseCard.image,
      }
    }

    return fallback
  }, [state.roomTypeSlug, search.chambre, statusBySlug, selectedShowcaseCard])

  const { result: validatedPromo } = usePublicPromoValidation(state.promoCode)

  const effectivePricingEvents = useMemo(() => {
    if (
      validatedPromo &&
      validatedPromo.source === 'pricing_event' &&
      !publicPricingEvents.some((ev) => ev.id === validatedPromo.event.id)
    ) {
      return [...publicPricingEvents, validatedPromo.event]
    }
    return publicPricingEvents
  }, [publicPricingEvents, validatedPromo])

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
      roomTypeSlug: currentRoomType.slug,
      rates: getRateRulesForRoomType(currentRoomType),
      pricingEvents: effectivePricingEvents,
      enteredPromoCode: state.promoCode,
      promoCode:
        validatedPromo?.source === 'legacy_promo'
          ? validatedPromo.promo
          : null,
      extras,
      touristTaxPerNightXof: LWILI_HOTEL_CONFIG.touristTaxPerNightXof,
      depositPercent: LWILI_HOTEL_CONFIG.depositPercent,
      todayIso: today,
    })
  }, [state, currentRoomType, today, effectivePricingEvents, validatedPromo])

  const handleConfirmBooking = async () => {
    if (!quote) return
    if (state.honeypot.trim().length > 0) {
      setSubmitError('Requête rejetée par la protection anti-spam.')
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)

    const roomPrefNote = selectedShowcaseCard
      ? `Chambre choisie sur la vitrine : ${selectedShowcaseCard.title}`
      : ''
    const mergedSpecialRequests = [
      roomPrefNote,
      state.specialRequests.trim(),
    ]
      .filter(Boolean)
      .join(' · ')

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
            specialRequests: mergedSpecialRequests || undefined,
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
          roomTypeName: selectedShowcaseCard?.title || serverRes.roomTypeName,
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
        goToStep(3)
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
        'Plus aucune chambre de cette catégorie n’est libre sur ces dates. Choisissez une autre chambre ou ajustez vos dates à l’étape 1.',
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
      specialRequests: mergedSpecialRequests,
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
    goToStep(3)
    setIsSubmitting(false)
  }

  const handleReset = () => {
    setConfirmed(null)
    goToStep(1)
  }

  return (
    <div className="min-h-screen bg-[#faf8f5] font-sans text-[#181513]">
      <Navbar isVisible={true} />

      {/* En-tête sombre éditorial (chorégraphie architecturale GPU identique à /chambres) */}
      <header className="relative overflow-hidden border-b border-stone-800 bg-[#141210] pt-28 pb-12 text-white sm:pt-36 sm:pb-14">
        <EditorialHeroBackdrop />
        <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <nav
            aria-label="Fil d'Ariane"
            className="lwili-ch-slide-r mb-3 flex items-center gap-2 font-sans text-xs text-stone-300"
            style={{ animationDelay: '80ms' }}
          >
            <Link className="transition-colors hover:text-white" to="/">
              Accueil
            </Link>
            <span aria-hidden="true" className="text-stone-400">
              /
            </span>
            <Link className="transition-colors hover:text-white" to="/chambres">
              Chambres &amp; Suites
            </Link>
            <span aria-hidden="true" className="text-stone-400">
              /
            </span>
            <span className="text-[#fcd34d]">Réservation directe</span>
          </nav>
          <h1 className="font-serif text-4xl font-normal leading-[1.14] tracking-[-0.015em] text-white text-balance sm:text-5xl">
            <EditorialTitleWord delayMs={120}>Finalisez</EditorialTitleWord>{' '}
            <EditorialTitleWord delayMs={220}>votre</EditorialTitleWord>{' '}
            <EditorialTitleWord
              accent
              className="text-[#fcd34d]"
              delayMs={320}
            >
              séjour
            </EditorialTitleWord>{' '}
            <EditorialTitleWord
              accent
              className="text-[#fcd34d]"
              delayMs={390}
            >
              à
            </EditorialTitleWord>{' '}
            <EditorialTitleWord
              accent
              className="text-[#fcd34d]"
              delayMs={460}
              underline
              underlineDelayMs={640}
            >
              Ouagadougou
            </EditorialTitleWord>
          </h1>
          <p
            className="lwili-ch-rise mt-4 max-w-[60ch] text-sm font-normal leading-relaxed text-stone-200 sm:text-base"
            style={{ animationDelay: '480ms' }}
          >
            Réservation directe sans compte ni commission (0 %). Disponibilité
            vérifiée en direct, tarification transparente en FCFA (XOF) et
            confirmation instantanée avec code de suivi.
          </p>
        </div>
      </header>

      <main
        className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 sm:py-12 lg:px-12"
        ref={mainRef}
      >
        {vitrineEvents.length > 0 && step < 3 && (
          <VitrineEventBanner
            className="mb-6"
            events={vitrineEvents}
            onApplyPromoCode={(code) =>
              updateState({ promoCode: code.trim().toUpperCase() })
            }
          />
        )}

        <FunnelStepIndicator currentStep={step} onJumpToStep={goToStep} />

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="border border-stone-200 bg-white p-5 sm:p-8 lg:col-span-8">
            {step === 1 && (
              <Step1StayAndRoom
                hasSelectedRoom={hasSelectedRoom}
                onNext={() => goToStep(2)}
                onUpdate={updateState}
                quote={quote}
                roomType={currentRoomType}
                state={state}
              />
            )}

            {step === 2 && quote && (
              <Step2GuestAndPayment
                isSubmitting={isSubmitting}
                onBack={() => goToStep(1)}
                onConfirm={handleConfirmBooking}
                onUpdate={updateState}
                quote={quote}
                state={state}
                submitError={submitError}
              />
            )}

            {step === 3 && confirmed && (
              <Step3Confirmation
                onStartNewBooking={handleReset}
                result={confirmed}
              />
            )}
          </div>

          <div className="lg:col-span-4">
            <BookingRecapSidebar
              currentStep={step}
              hasSelectedRoom={hasSelectedRoom}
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
