import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import gsap from 'gsap'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Quote,
  Star,
} from 'lucide-react'
import { SphereImageGrid, type ImageData } from '@/components/ui/img-sphere'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'
import {
  GOOGLE_CLIENT_REVIEWS,
  GOOGLE_MAPS_REVIEWS_META,
  GOOGLE_SPHERE_REVIEWS,
} from '@/lib/reviews/google-maps-reviews'
import { cn } from '@/lib/utils'

const useIsoLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

/** Transition smooth GSAP (0.5s ease) + délai d'attente (2.5s auto / 5.5s après sélection manuelle) */
const REVIEW_TRANSITION_DURATION = 0.5
const REVIEW_DELAY_DURATION = 2.5
const REVIEW_MANUAL_HOLD_DURATION = 5.5
const REVIEW_EASE = 'power2.inOut'

type ReviewItem = (typeof GOOGLE_CLIENT_REVIEWS)[number]

function ReviewCardBody({ review }: { review: ReviewItem }) {
  const ratingValue = review.rating ?? 5

  return (
    <div className="flex flex-col justify-between flex-1">
      <div>
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 shrink-0 border-2 border-amber-500/50 rounded-none overflow-hidden bg-stone-900 shadow-md">
            <img
              src={review.src}
              alt={review.alt || review.author || ''}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover rounded-none"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 mb-1">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={cn(
                    'w-4 h-4',
                    i < ratingValue
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-stone-700',
                  )}
                />
              ))}
              <span className="text-xs font-sans tabular-nums text-amber-400 font-semibold ml-2">
                {ratingValue}.0 / 5.0
              </span>
            </div>
            <h3 className="text-lg font-serif text-white font-medium leading-snug">
              {review.author}
            </h3>
            {review.role && (
              <p className="text-xs font-sans text-amber-400/90 tracking-[0.04em] font-normal mt-0.5">
                {review.role}
              </p>
            )}
          </div>
        </div>

        {review.review ? (
          <div className="flex items-start gap-3">
            <Quote className="w-7 h-7 text-amber-500/30 shrink-0 -mt-1" />
            <p className="text-sm sm:text-base text-stone-200 italic font-light leading-relaxed">
              « {review.review} »
            </p>
          </div>
        ) : (
          <p className="text-sm text-stone-300 font-normal leading-relaxed">
            Note attribuée directement sur la fiche Google Maps de l’Hôtel Lwili
            :
          </p>
        )}

        {review.details && review.details.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {review.details.map((detail) => (
              <span
                key={detail}
                className="inline-block border border-stone-700 bg-stone-900/90 px-2.5 py-1 text-xs font-sans tabular-nums text-stone-300 rounded-none"
              >
                {detail}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 pt-4 border-t border-stone-800/80 flex items-center justify-between gap-3 text-xs font-sans tabular-nums text-stone-400">
        <span className="text-amber-400/90">
          {review.source ?? 'Google Maps'}
        </span>
        <span>{review.date}</span>
      </div>
    </div>
  )
}

export function ClientReviewsSection() {
  const { hotel, cta } = usePublicVitrineConfig()
  const [activeIndex, setActiveIndex] = useState(0)
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null)
  const [transitionDir, setTransitionDir] = useState<1 | -1>(1)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isInView, setIsInView] = useState(true)
  const [isTabHidden, setIsTabHidden] = useState(false)
  const [spotlightFlash, setSpotlightFlash] = useState(false)
  const [nextDelaySeconds, setNextDelaySeconds] = useState(REVIEW_DELAY_DURATION)

  const sectionRef = useRef<HTMLElement>(null)
  const incomingRef = useRef<HTMLDivElement>(null)
  const outgoingRef = useRef<HTMLDivElement>(null)
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const transitionTlRef = useRef<gsap.core.Timeline | null>(null)
  const delayTlRef = useRef<gsap.core.Timeline | null>(null)

  const activeIndexRef = useRef(activeIndex)
  const isPausedRef = useRef(isPaused)
  const isInViewRef = useRef(isInView)
  const isTabHiddenRef = useRef(isTabHidden)
  const pointerHoverRef = useRef(false)
  const touchHoldRef = useRef(false)
  const focusWithinRef = useRef(false)

  activeIndexRef.current = activeIndex
  isPausedRef.current = isPaused
  isInViewRef.current = isInView
  isTabHiddenRef.current = isTabHidden

  const spotlightReview =
    GOOGLE_CLIENT_REVIEWS[activeIndex] ?? GOOGLE_CLIENT_REVIEWS[0]
  const outgoingReview =
    outgoingIndex !== null ? GOOGLE_CLIENT_REVIEWS[outgoingIndex] : null

  const syncPauseState = useCallback(() => {
    setIsPaused(
      pointerHoverRef.current ||
        touchHoldRef.current ||
        focusWithinRef.current,
    )
  }, [])

  const goToIndex = useCallback((nextIdx: number, dir: 1 | -1 = 1) => {
    const total = GOOGLE_CLIENT_REVIEWS.length
    if (total === 0) return
    const normalized = ((nextIdx % total) + total) % total
    if (normalized === activeIndexRef.current) return

    setOutgoingIndex(activeIndexRef.current)
    setTransitionDir(dir)
    setIsTransitioning(true)
    setActiveIndex(normalized)
  }, [])

  // Observation de visibilité de la section + onglet actif + relâchement tactile global
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    const checkVisibleNow = () => {
      const rect = section.getBoundingClientRect()
      setIsInView(rect.bottom > -120 && rect.top < window.innerHeight + 120)
    }
    checkVisibleNow()

    const observer = new IntersectionObserver(
      (entries) => {
        setIsInView(entries.some((e) => e.isIntersecting))
      },
      { rootMargin: '120px', threshold: 0 },
    )
    observer.observe(section)

    const onVisChange = () => setIsTabHidden(document.hidden)
    const onGlobalTouchEnd = () => {
      if (touchHoldRef.current) {
        touchHoldRef.current = false
        syncPauseState()
      }
    }

    document.addEventListener('visibilitychange', onVisChange)
    window.addEventListener('touchend', onGlobalTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onGlobalTouchEnd, { passive: true })

    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisChange)
      window.removeEventListener('touchend', onGlobalTouchEnd)
      window.removeEventListener('touchcancel', onGlobalTouchEnd)
    }
  }, [syncPauseState])

  // Phase 1 — Délai automatique GSAP de 2.5s avant de passer au message suivant
  // Compatible React Strict Mode (recréation + nettoyage propres à chaque cycle)
  useEffect(() => {
    if (isTransitioning || GOOGLE_CLIENT_REVIEWS.length <= 1) return

    const tl = gsap.timeline({
      paused:
        isPausedRef.current || !isInViewRef.current || isTabHiddenRef.current,
      onComplete: () => {
        goToIndex(activeIndexRef.current + 1, 1)
      },
    })
    tl.to({}, { duration: nextDelaySeconds })

    delayTlRef.current = tl

    return () => {
      tl.kill()
      if (delayTlRef.current === tl) {
        delayTlRef.current = null
      }
    }
  }, [activeIndex, isTransitioning, goToIndex, nextDelaySeconds])

  // Phase 2 — Transition smooth GSAP (0.5s ease) entre le message sortant et entrant
  useIsoLayoutEffect(() => {
    if (!isTransitioning || outgoingIndex === null) return

    const inEl = incomingRef.current
    const outEl = outgoingRef.current

    const offset = 18 * transitionDir
    const tl = gsap.timeline({
      onComplete: () => {
        transitionTlRef.current = null
        setOutgoingIndex(null)
        setIsTransitioning(false)
      },
    })

    if (outEl) {
      tl.fromTo(
        outEl,
        { opacity: 1, y: 0, willChange: 'transform, opacity' },
        {
          opacity: 0,
          y: -offset,
          duration: REVIEW_TRANSITION_DURATION,
          ease: REVIEW_EASE,
          force3D: true,
          clearProps: 'willChange',
        },
        0,
      )
    }

    if (inEl) {
      tl.fromTo(
        inEl,
        { opacity: 0, y: offset, willChange: 'transform, opacity' },
        {
          opacity: 1,
          y: 0,
          duration: REVIEW_TRANSITION_DURATION,
          ease: REVIEW_EASE,
          force3D: true,
          clearProps: 'willChange',
        },
        0,
      )
    }

    transitionTlRef.current = tl

    return () => {
      tl.kill()
      if (transitionTlRef.current === tl) {
        transitionTlRef.current = null
      }
    }
  }, [activeIndex, outgoingIndex, isTransitioning, transitionDir])

  // Pause / reprise instantanée au survol souris, maintien du doigt mobile ou hors écran
  useEffect(() => {
    const shouldPause = isPaused || !isInView || isTabHidden
    const delayTl = delayTlRef.current
    if (!delayTl) return
    if (shouldPause) delayTl.pause()
    else delayTl.resume()
  }, [isPaused, isInView, isTabHidden])

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        clearTimeout(flashTimerRef.current)
      }
    }
  }, [])

  const triggerSpotlightFlash = useCallback(() => {
    setSpotlightFlash(true)
    if (flashTimerRef.current !== null) {
      clearTimeout(flashTimerRef.current)
    }
    flashTimerRef.current = setTimeout(() => {
      setSpotlightFlash(false)
      flashTimerRef.current = null
    }, 900)
  }, [])

  const handleSelectFromSphere = (img: ImageData) => {
    const matchIndex = GOOGLE_CLIENT_REVIEWS.findIndex(
      (r) => r.author === img.author && r.date === img.date,
    )
    if (matchIndex >= 0) {
      setNextDelaySeconds(REVIEW_MANUAL_HOLD_DURATION)
      triggerSpotlightFlash()
      if (matchIndex !== activeIndexRef.current) {
        goToIndex(matchIndex, matchIndex >= activeIndexRef.current ? 1 : -1)
      }
    }
  }

  const handlePrev = () => {
    setNextDelaySeconds(REVIEW_MANUAL_HOLD_DURATION)
    goToIndex(activeIndexRef.current - 1, -1)
  }
  const handleNext = () => {
    setNextDelaySeconds(REVIEW_MANUAL_HOLD_DURATION)
    goToIndex(activeIndexRef.current + 1, 1)
  }

  return (
    <section
      ref={sectionRef}
      id="avis-clients"
      className="relative z-20 py-16 sm:py-24 lg:py-32 px-4 sm:px-12 bg-[#12100e] text-white border-t border-stone-800 overflow-hidden [contain:layout_style]"
    >
      {/* Voile d'ambiance et motif de points subtils */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-10 pointer-events-none select-none bg-[radial-gradient(#b45309_1px,transparent_1px)] [background-size:24px_24px]"
      />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* En-tête de section */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-14 lg:mb-20">
          <h2 className="text-3xl sm:text-5xl font-serif text-white font-normal tracking-tight mb-3 sm:mb-4">
            L’Expérience Vécue par nos Hôtes
          </h2>
          <p className="text-stone-300 text-sm sm:text-base font-normal max-w-[58ch] mx-auto leading-relaxed">
            Découvrez les avis authentiques publiés par nos voyageurs sur Google
            Maps. Faites pivoter la sphère 3D ou touchez un profil pour afficher
            son avis directement ci-contre.
          </p>
        </div>

        {/* Grille : Colonne Avis Sélectionné + Sphère 3D (restent visibles ensemble sur mobile & desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
          {/* Colonne Gauche : Note Google Maps + Bloc d'avis sélectionné */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4 sm:space-y-6">
            {/* Résumé réel Google Maps */}
            <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-4 bg-stone-900/80 border border-stone-800 rounded-none">
              <div className="flex items-center gap-5">
                <div>
                  <div className="text-3xl font-sans tabular-nums text-white font-semibold tracking-tight">
                    {GOOGLE_MAPS_REVIEWS_META.overallRating
                      .toFixed(1)
                      .replace('.', ',')}
                    <span className="text-amber-400 text-lg font-normal">
                      /5
                    </span>
                  </div>
                  <div
                    className="flex items-center gap-1 mt-0.5"
                    aria-label={`Note Google Maps ${GOOGLE_MAPS_REVIEWS_META.overallRating} sur 5`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          'w-3.5 h-3.5',
                          i < Math.round(GOOGLE_MAPS_REVIEWS_META.overallRating)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-stone-600',
                        )}
                      />
                    ))}
                  </div>
                </div>
                <div className="h-10 w-[1px] bg-stone-800" />
                <div className="text-xs font-sans tabular-nums text-stone-300 space-y-0.5">
                  <div className="text-white font-medium text-sm">
                    Avis Google Maps
                  </div>
                  <div>
                    {GOOGLE_MAPS_REVIEWS_META.totalReviews} avis publiés
                  </div>
                </div>
              </div>

              <a
                href={GOOGLE_MAPS_REVIEWS_META.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-sans font-medium uppercase tracking-[0.1em] text-amber-400 hover:text-amber-300 transition-colors underline underline-offset-4"
              >
                <span>Google Maps</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Card Témoignage Actif : défilement auto GSAP (1.2s ease + délai 1s), pause au survol / doigt mobile */}
            <div
              data-review-spotlight
              data-paused={isPaused ? 'true' : 'false'}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') {
                  pointerHoverRef.current = true
                  syncPauseState()
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== 'touch') {
                  pointerHoverRef.current = false
                  syncPauseState()
                }
              }}
              onTouchStart={() => {
                pointerHoverRef.current = false
                touchHoldRef.current = true
                syncPauseState()
              }}
              onTouchEnd={() => {
                touchHoldRef.current = false
                syncPauseState()
              }}
              onTouchCancel={() => {
                touchHoldRef.current = false
                syncPauseState()
              }}
              onFocus={() => {
                focusWithinRef.current = true
                syncPauseState()
              }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  focusWithinRef.current = false
                  syncPauseState()
                }
              }}
              className={cn(
                'bg-[#181513] border p-5 sm:p-8 rounded-none shadow-[0_20px_60px_rgba(0,0,0,0.5)] relative overflow-hidden transition-[border-color,box-shadow] duration-300',
                spotlightFlash
                  ? 'border-amber-400 shadow-[0_0_28px_rgba(245,158,11,0.22)]'
                  : 'border-amber-500/30',
              )}
            >
              {/* Scène de transition croisée GSAP (hauteur stable, zéro saut vertical) */}
              <div className="relative min-h-[205px] sm:min-h-[280px] flex flex-col">
                {outgoingReview && (
                  <div
                    ref={outgoingRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex flex-col will-change-transform"
                  >
                    <ReviewCardBody review={outgoingReview} />
                  </div>
                )}

                <div
                  key={activeIndex}
                  ref={incomingRef}
                  data-active-review-index={activeIndex}
                  className="relative flex-1 flex flex-col will-change-transform"
                >
                  <ReviewCardBody review={spotlightReview} />
                </div>
              </div>
            </div>

            {/* Navigation directe + guide d'interaction */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-sans text-stone-300">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 bg-amber-400 rounded-none shrink-0"
                />
                <span>
                  Touchez un profil sur la sphère ou maintenez l’avis pour
                  mettre en pause
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-sans tabular-nums text-stone-400 mr-1">
                  {activeIndex + 1} / {GOOGLE_CLIENT_REVIEWS.length}
                </span>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Avis précédent"
                  className="w-9 h-9 border border-stone-700 bg-stone-900/80 text-stone-200 hover:border-amber-400 hover:text-white transition-colors rounded-none flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Avis suivant"
                  className="w-9 h-9 border border-stone-700 bg-stone-900/80 text-stone-200 hover:border-amber-400 hover:text-white transition-colors rounded-none flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {cta.homeReviews.enabled && (
              <div className="hidden lg:block pt-2">
                <VitrineCtaLink
                  href={cta.homeReviews.href}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  className="group inline-flex h-12 items-center gap-2 rounded-none bg-[#b45309] px-6 font-sans text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#92400e]"
                >
                  <span>{cta.homeReviews.label}</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </VitrineCtaLink>
              </div>
            )}
          </div>

          {/* Colonne Droite : La Sphère 3D Interactive (spin auto + précession 3D + respiration radiale + lévitation GSAP) */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center overflow-visible">
            <SphereImageGrid
              images={GOOGLE_SPHERE_REVIEWS}
              containerSize={560}
              sphereRadius={220}
              autoRotate={true}
              autoRotateSpeed={0.32}
              dragSensitivity={0.7}
              activeAuthor={spotlightReview.author}
              activeDate={spotlightReview.date}
              enableModal={false}
              onSelectReview={handleSelectFromSphere}
            />

            {cta.homeReviews.enabled && (
              <div className="mt-6 flex w-full justify-center lg:hidden">
                <VitrineCtaLink
                  href={cta.homeReviews.href}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  className="group inline-flex min-h-12 w-full max-w-xs items-center justify-center gap-2 rounded-none bg-[#b45309] px-5 py-3 text-center font-sans text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#92400e]"
                >
                  <span>{cta.homeReviews.label}</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </VitrineCtaLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
