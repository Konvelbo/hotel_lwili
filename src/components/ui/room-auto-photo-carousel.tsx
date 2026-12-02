import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Calcule l'étape suivante en mode « avancée et recul automatique » (aller-retour) :
 * 0 → 1 → … → N-1 → N-2 → … → 1 → 0 → 1 …
 */
export function computePingPongStep(
  currentIndex: number,
  direction: 1 | -1,
  total: number,
): { nextIndex: number; nextDirection: 1 | -1 } {
  if (total <= 1) {
    return { nextIndex: 0, nextDirection: 1 }
  }
  const safeIndex = Math.max(0, Math.min(total - 1, currentIndex))
  const candidate = safeIndex + direction
  if (candidate >= total) {
    return { nextIndex: Math.max(0, total - 2), nextDirection: -1 }
  }
  if (candidate < 0) {
    return { nextIndex: Math.min(total - 1, 1), nextDirection: 1 }
  }
  const nextDirection: 1 | -1 =
    candidate === total - 1 ? -1 : candidate === 0 ? 1 : direction
  return { nextIndex: candidate, nextDirection }
}

export interface ProgressSegment {
  slotIndex: number
  state: 'completed' | 'active' | 'upcoming'
  targetPhotoIndex: number
}

/**
 * Mappe n'importe quel nombre de photos (2, 3 ou 20+) sur 2 ou 3 petits rectangles
 * architecturaux (max 3 rectangles) afin que la carte reste toujours épurée.
 */
export function computeProgressSegments(
  activeIndex: number,
  total: number,
): ProgressSegment[] {
  if (total <= 1) return []
  const safeIndex = Math.max(0, Math.min(total - 1, activeIndex))

  if (total <= 3) {
    return Array.from({ length: total }, (_, slotIndex) => ({
      slotIndex,
      state:
        slotIndex < safeIndex
          ? 'completed'
          : slotIndex === safeIndex
            ? 'active'
            : 'upcoming',
      targetPhotoIndex: slotIndex,
    }))
  }

  // Fenêtre glissante de 3 rectangles pour 4+ photos illimitées
  const activeSlot =
    safeIndex === 0 ? 0 : safeIndex === total - 1 ? 2 : 1
  const targets: [number, number, number] =
    activeSlot === 0
      ? [0, 1, total - 1]
      : activeSlot === 2
        ? [0, Math.max(1, total - 2), total - 1]
        : [safeIndex - 1, safeIndex, safeIndex + 1]

  return [0, 1, 2].map((slotIndex) => ({
    slotIndex,
    state:
      slotIndex < activeSlot
        ? 'completed'
        : slotIndex === activeSlot
          ? 'active'
          : 'upcoming',
    targetPhotoIndex: targets[slotIndex],
  }))
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  return reduced
}

export interface RoomCardPhotoSlideshowProps {
  photos: readonly string[]
  alt: string
  /** Durée d'affichage par photo (en ms) — synchronisée 1:1 avec l'animation des rectangles */
  intervalMs?: number
  /** Durée de la glisse GPU horizontale (en ms) — défaut 650 ms */
  transitionMs?: number
  /** Léger décalage initial entre cartes voisines (en ms) */
  staggerDelayMs?: number
  className?: string
  imageClassName?: string
  /** Affiche les 3 petits rectangles avec progression animée */
  showIndicators?: boolean
  /** Met en pause le défilement (ex. modale ouverte ou glissement manuel en cours) */
  paused?: boolean
}

/**
 * Diaporama fluide 60 FPS pour les cartes de chambre (/chambres, /, résultats, admin).
 * - Piste horizontale GPU (`translate3d`) sans flash gris ni conflit d'opacité.
 * - Remplace le compteur et la ligne de bordure par 3 petits rectangles architecturaux (0px)
 *   à progression animée GPU (`scaleX(0→1)`), synchronisée à la milliseconde via `onAnimationEnd`.
 * - Pause instantanée au survol, hors écran ou onglet masqué (reprend exactement où elle s'était arrêtée).
 */
export function RoomCardPhotoSlideshow({
  photos,
  alt,
  intervalMs = 3000,
  transitionMs = 650,
  staggerDelayMs = 0,
  className,
  imageClassName,
  showIndicators = true,
  paused = false,
}: RoomCardPhotoSlideshowProps) {
  const uniquePhotos = useMemo(() => {
    const cleaned = photos.filter((u) => typeof u === 'string' && u.length > 0)
    return cleaned.length > 0 ? cleaned : ['/images/hero_slide_01.webp']
  }, [photos])

  const photosKey = uniquePhotos.join('|')
  const total = uniquePhotos.length
  const [activeIndex, setActiveIndex] = useState(0)
  const [cycleId, setCycleId] = useState(0)
  const [isInView, setIsInView] = useState(true)
  const [isHovered, setIsHovered] = useState(false)
  const [isTabHidden, setIsTabHidden] = useState(false)
  const [isReady, setIsReady] = useState(staggerDelayMs <= 0)
  const directionRef = useRef<1 | -1>(1)
  const containerRef = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    setActiveIndex(0)
    setCycleId((c) => c + 1)
    directionRef.current = 1
  }, [photosKey])

  // Léger décalage initial pour une respiration organique entre cartes voisines
  useEffect(() => {
    if (staggerDelayMs <= 0) {
      setIsReady(true)
      return
    }
    setIsReady(false)
    const id = window.setTimeout(() => setIsReady(true), staggerDelayMs)
    return () => window.clearTimeout(id)
  }, [staggerDelayMs, photosKey])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const syncVisibility = () => setIsTabHidden(document.hidden)
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    return () =>
      document.removeEventListener('visibilitychange', syncVisibility)
  }, [])

  useEffect(() => {
    if (total <= 1 || typeof IntersectionObserver === 'undefined') return
    const el = containerRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        setIsInView(entries.some((entry) => entry.isIntersecting))
      },
      { threshold: 0.05 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [total])

  const isRunning =
    total > 1 &&
    isReady &&
    !paused &&
    !isHovered &&
    isInView &&
    !isTabHidden &&
    !reducedMotion &&
    intervalMs > 0

  const advanceNext = useCallback(() => {
    setActiveIndex((prev) => {
      const { nextIndex, nextDirection } = computePingPongStep(
        prev,
        directionRef.current,
        total,
      )
      directionRef.current = nextDirection
      return nextIndex
    })
    setCycleId((c) => c + 1)
  }, [total])

  // Repli sécurité si les indicateurs sont masqués (ex. cartes pleine hauteur sur /)
  useEffect(() => {
    if (!isRunning || showIndicators) return
    const id = window.setTimeout(advanceNext, intervalMs)
    return () => window.clearTimeout(id)
  }, [isRunning, showIndicators, intervalMs, advanceNext, activeIndex, cycleId])

  const safeIndex = Math.min(activeIndex, total - 1)
  const segments = useMemo(
    () => computeProgressSegments(safeIndex, total),
    [safeIndex, total],
  )

  const handleSelectSegment = (
    e: React.MouseEvent<HTMLButtonElement>,
    targetIdx: number,
  ) => {
    e.preventDefault()
    e.stopPropagation()
    const nextDir: 1 | -1 =
      targetIdx === total - 1
        ? -1
        : targetIdx === 0
          ? 1
          : targetIdx >= safeIndex
            ? 1
            : -1
    directionRef.current = nextDir
    setActiveIndex(targetIdx)
    setCycleId((c) => c + 1)
  }

  return (
    <div
      className={cn(
        'relative h-full w-full overflow-hidden rounded-none bg-stone-900',
        className,
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      ref={containerRef}
    >
      {/* Piste horizontale GPU ultra-fluide (aucun flash gris, aucun conflit d'opacité) */}
      <div
        className="flex h-full w-full will-change-transform"
        data-photo-slide-index={safeIndex}
        style={{
          transform: `translate3d(-${safeIndex * 100}%, 0, 0)`,
          transitionProperty: reducedMotion ? 'none' : 'transform',
          transitionDuration: `${transitionMs}ms`,
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {uniquePhotos.map((src, idx) => (
          <div
            className="relative h-full w-full shrink-0 overflow-hidden"
            key={`${src}-${idx}`}
          >
            <img
              alt={idx === 0 ? alt : `${alt} — vue ${idx + 1}`}
              className={cn(
                'pointer-events-none h-full w-full rounded-none object-cover transition-transform duration-500 ease-out',
                imageClassName,
              )}
              decoding="async"
              draggable={false}
              loading={Math.abs(idx - safeIndex) <= 1 ? 'eager' : 'lazy'}
              src={src}
            />
          </div>
        ))}
      </div>

      {/* 3 petits rectangles architecturaux (0px) avec progression animée GPU */}
      {total > 1 && showIndicators && (
        <div
          aria-label="Progression des photos de la chambre"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end justify-center bg-gradient-to-t from-[#141210]/70 via-[#141210]/20 to-transparent px-4 pt-8 pb-3"
          data-photo-segments="true"
        >
          <div className="pointer-events-auto flex items-center gap-1.5">
            {segments.map((seg) => {
              const isActive = seg.state === 'active'
              const isCompleted = seg.state === 'completed'
              return (
                <button
                  aria-current={isActive ? 'true' : undefined}
                  aria-label={`Afficher la photo ${seg.targetPhotoIndex + 1} sur ${total}`}
                  className="group/seg flex h-6 cursor-pointer items-center px-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                  key={seg.slotIndex}
                  onClick={(e) => handleSelectSegment(e, seg.targetPhotoIndex)}
                  onMouseDown={(e) => e.stopPropagation()}
                  type="button"
                >
                  <span
                    className={cn(
                      'relative block h-[3px] overflow-hidden rounded-none transition-[width,background-color] duration-300 ease-out',
                      isActive
                        ? 'w-11 bg-white/35'
                        : isCompleted
                          ? 'w-6 bg-white/85 group-hover/seg:bg-white'
                          : 'w-6 bg-white/40 group-hover/seg:bg-white/75',
                    )}
                  >
                    {isActive &&
                      (reducedMotion ? (
                        <span className="absolute inset-0 bg-[#fcd34d]" />
                      ) : (
                        <span
                          className="absolute inset-0 origin-left bg-[#fcd34d] will-change-transform"
                          key={`${safeIndex}-${cycleId}`}
                          onAnimationEnd={advanceNext}
                          style={{
                            animationName: 'lwili-segment-fill',
                            animationDuration: `${intervalMs}ms`,
                            animationTimingFunction: 'linear',
                            animationFillMode: 'forwards',
                            animationPlayState: isRunning
                              ? 'running'
                              : 'paused',
                          }}
                        />
                      ))}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export interface RoomModalPhotoCarouselProps {
  photos: readonly string[]
  title: string
  /** Intervalle du défilement automatique aller-retour (en ms) — défaut 2800 ms */
  intervalMs?: number
  /** Image légèrement atténuée si la chambre est actuellement prise */
  dimmed?: boolean
  /** Éléments superposés optionnels (badge statut, bouton favori) */
  overlay?: React.ReactNode
}

/**
 * Galerie photos interactive de la modale de détail d'une chambre :
 * - Glisse horizontale GPU 60 FPS en avancée et recul automatique (1 → 2 → … → N → N-1 → … → 1)
 * - Flèches Précédent / Suivant accessibles + raccourcis clavier ← / →
 * - Compteur discret (2 / N) + indicateur du sens + bande de miniatures illimitée avec centrage auto
 * - Pause automatique au survol de la photo et reprise fluide après clic manuel
 */
export function RoomModalPhotoCarousel({
  photos,
  title,
  intervalMs = 2800,
  dimmed = false,
  overlay,
}: RoomModalPhotoCarouselProps) {
  const uniquePhotos = useMemo(() => {
    const cleaned = photos.filter((u) => typeof u === 'string' && u.length > 0)
    return cleaned.length > 0 ? cleaned : ['/images/hero_slide_01.webp']
  }, [photos])

  const total = uniquePhotos.length
  const [activeIndex, setActiveIndex] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [isPaused, setIsPaused] = useState(false)
  const [interactionTick, setInteractionTick] = useState(0)
  const directionRef = useRef<1 | -1>(1)
  const thumbButtonRefs = useRef<Array<HTMLButtonElement | null>>([])
  const reducedMotion = usePrefersReducedMotion()

  const photosKey = uniquePhotos.join('|')

  useEffect(() => {
    setActiveIndex(0)
    setDirection(1)
    directionRef.current = 1
    setIsPaused(false)
  }, [photosKey, title])

  const handlePrev = useCallback(() => {
    if (total <= 1) return
    setActiveIndex((prev) => {
      const next = prev > 0 ? prev - 1 : total - 1
      const nextDir: 1 | -1 = next === 0 ? 1 : -1
      directionRef.current = nextDir
      setDirection(nextDir)
      return next
    })
    setInteractionTick((t) => t + 1)
  }, [total])

  const handleNext = useCallback(() => {
    if (total <= 1) return
    setActiveIndex((prev) => {
      const next = prev < total - 1 ? prev + 1 : 0
      const nextDir: 1 | -1 = next === total - 1 ? -1 : 1
      directionRef.current = nextDir
      setDirection(nextDir)
      return next
    })
    setInteractionTick((t) => t + 1)
  }, [total])

  const handleSelectThumb = useCallback(
    (idx: number) => {
      setActiveIndex((prev) => {
        const nextDir: 1 | -1 =
          idx === total - 1 ? -1 : idx === 0 ? 1 : idx >= prev ? 1 : -1
        directionRef.current = nextDir
        setDirection(nextDir)
        return idx
      })
      setInteractionTick((t) => t + 1)
    },
    [total],
  )

  // Avancée et recul automatique (aller-retour fluide)
  useEffect(() => {
    if (total <= 1 || isPaused || reducedMotion || intervalMs <= 0) return

    const id = window.setInterval(() => {
      if (document.hidden) return
      setActiveIndex((prev) => {
        const { nextIndex, nextDirection } = computePingPongStep(
          prev,
          directionRef.current,
          total,
        )
        directionRef.current = nextDirection
        setDirection(nextDirection)
        return nextIndex
      })
    }, intervalMs)

    return () => window.clearInterval(id)
  }, [total, isPaused, reducedMotion, intervalMs, interactionTick])

  // Raccourcis clavier ← / → quand la modale est ouverte
  useEffect(() => {
    if (total <= 1) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        handleNext()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        handlePrev()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [total, handleNext, handlePrev])

  // Centre la miniature active dans la bande scrollable (pratique dès qu'il y a 8, 15 ou 30 photos)
  useEffect(() => {
    const btn = thumbButtonRefs.current[activeIndex]
    btn?.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    })
  }, [activeIndex, reducedMotion])

  const safeIndex = Math.min(activeIndex, total - 1)

  return (
    <div className="relative flex h-full flex-col bg-stone-950">
      <div
        className="relative h-[220px] shrink-0 overflow-hidden bg-stone-900 sm:h-[260px] md:h-auto md:min-h-[380px] md:flex-1"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div
          className="flex h-full w-full will-change-transform"
          style={{
            transform: `translate3d(-${safeIndex * 100}%, 0, 0)`,
            transitionProperty: reducedMotion ? 'none' : 'transform',
            transitionDuration: '600ms',
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {uniquePhotos.map((src, idx) => (
            <div
              className="relative h-full w-full shrink-0 overflow-hidden"
              key={`${src}-${idx}`}
            >
              <img
                alt={`${title} — photo ${idx + 1}`}
                className={cn(
                  'h-full w-full rounded-none object-cover',
                  dimmed && 'grayscale-[35%] brightness-[0.88]',
                )}
                decoding="async"
                loading={Math.abs(idx - safeIndex) <= 1 ? 'eager' : 'lazy'}
                src={src}
              />
            </div>
          ))}
        </div>

        {overlay}

        {/* Flèches Précédent / Suivant accessibles + compteur discret */}
        {total > 1 && (
          <>
            <button
              aria-label="Photo précédente"
              className="absolute top-1/2 left-3 z-20 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-none border border-white/25 bg-[#141210]/75 text-white transition-colors hover:border-amber-400 hover:bg-[#141210] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              onClick={(e) => {
                e.stopPropagation()
                handlePrev()
              }}
              type="button"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <button
              aria-label="Photo suivante"
              className="absolute top-1/2 right-3 z-20 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-none border border-white/25 bg-[#141210]/75 text-white transition-colors hover:border-amber-400 hover:bg-[#141210] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              onClick={(e) => {
                e.stopPropagation()
                handleNext()
              }}
              type="button"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div className="pointer-events-none absolute right-3 bottom-3 z-20 inline-flex items-center gap-2 rounded-none border border-white/25 bg-[#141210]/85 px-2.5 py-1 font-sans text-xs font-medium tabular-nums text-white">
              <span>
                {safeIndex + 1} / {total}
              </span>
              {!reducedMotion && (
                <span className="inline-flex items-center gap-1 border-l border-white/20 pl-2 text-xs uppercase tracking-[0.06em] text-amber-300">
                  {isPaused ? (
                    'Pause'
                  ) : direction === 1 ? (
                    <>
                      <span>Auto</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Auto</span>
                    </>
                  )}
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Bande de miniatures scrollable sans limite de photos */}
      {total > 1 && (
        <div
          aria-label="Galerie de miniatures"
          className="flex shrink-0 gap-1.5 overflow-x-auto border-t border-white/15 bg-[#141210] p-2.5"
        >
          {uniquePhotos.map((url, idx) => (
            <button
              aria-current={idx === safeIndex ? 'true' : undefined}
              aria-label={`Afficher la photo ${idx + 1} sur ${total}`}
              className={cn(
                'h-12 w-16 shrink-0 cursor-pointer overflow-hidden rounded-none border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400',
                idx === safeIndex
                  ? 'border-amber-400 opacity-100 ring-1 ring-amber-400'
                  : 'border-white/20 opacity-60 hover:opacity-100',
              )}
              key={`${url}-${idx}`}
              onClick={() => handleSelectThumb(idx)}
              ref={(el) => {
                thumbButtonRefs.current[idx] = el
              }}
              type="button"
            >
              <img
                alt={`${title} miniature ${idx + 1}`}
                className="h-full w-full object-cover"
                loading={idx < 6 ? 'eager' : 'lazy'}
                src={url}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
