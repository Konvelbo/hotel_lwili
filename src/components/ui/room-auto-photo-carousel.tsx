import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Camera,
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
  /** Durée entre deux photos (en ms) — défaut 3400 ms */
  intervalMs?: number
  /** Durée de la transition fluide (en ms) — défaut 900 ms */
  transitionMs?: number
  /** Décalage initial pour éviter que toutes les cartes changent à la même milliseconde */
  staggerDelayMs?: number
  className?: string
  imageClassName?: string
  /** Affiche un discret badge compteur en bas à droite si plusieurs photos */
  showCountBadge?: boolean
  /** Met en pause le défilement (ex. modale ouverte ou glissement en cours) */
  paused?: boolean
}

/**
 * Diaporama épuré pour les cartes de chambre (/chambres, /, résultats de disponibilité).
 * Aucune flèche superposée pour garder la carte 100 % propre et cliquable en entier.
 * Défilement fluide en aller-retour automatique, mis en pause hors écran ou au survol.
 */
export function RoomCardPhotoSlideshow({
  photos,
  alt,
  intervalMs = 3400,
  transitionMs = 900,
  staggerDelayMs = 0,
  className,
  imageClassName,
  showCountBadge = true,
  paused = false,
}: RoomCardPhotoSlideshowProps) {
  const uniquePhotos = useMemo(() => {
    const cleaned = photos.filter((u) => typeof u === 'string' && u.length > 0)
    return cleaned.length > 0 ? cleaned : ['/images/hero_slide_01.webp']
  }, [photos])

  const total = uniquePhotos.length
  const [activeIndex, setActiveIndex] = useState(0)
  const directionRef = useRef<1 | -1>(1)
  const containerRef = useRef<HTMLDivElement>(null)
  const isInViewRef = useRef(true)
  const isHoveredRef = useRef(false)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    setActiveIndex(0)
    directionRef.current = 1
  }, [uniquePhotos.join('|')])

  useEffect(() => {
    if (total <= 1 || typeof IntersectionObserver === 'undefined') return
    const el = containerRef.current
    if (!el) return
    const observer = new IntersectionObserver(
      (entries) => {
        isInViewRef.current = entries.some((entry) => entry.isIntersecting)
      },
      { threshold: 0.15 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [total])

  useEffect(() => {
    if (total <= 1 || paused || reducedMotion || intervalMs <= 0) return

    let intervalId: number | null = null
    const startTimerId = window.setTimeout(() => {
      intervalId = window.setInterval(() => {
        if (document.hidden || !isInViewRef.current || isHoveredRef.current) {
          return
        }
        setActiveIndex((prev) => {
          const { nextIndex, nextDirection } = computePingPongStep(
            prev,
            directionRef.current,
            total,
          )
          directionRef.current = nextDirection
          return nextIndex
        })
      }, intervalMs)
    }, Math.max(0, staggerDelayMs))

    return () => {
      window.clearTimeout(startTimerId)
      if (intervalId !== null) window.clearInterval(intervalId)
    }
  }, [total, paused, reducedMotion, intervalMs, staggerDelayMs])

  const safeIndex = Math.min(activeIndex, total - 1)
  // Ne monte dans le DOM que la photo active + sa voisine immédiate (supporte 50+ photos sans alourdir le DOM)
  const renderedIndices = useMemo(() => {
    if (total <= 3) return uniquePhotos.map((_, idx) => idx)
    const set = new Set<number>([safeIndex])
    if (safeIndex > 0) set.add(safeIndex - 1)
    if (safeIndex < total - 1) set.add(safeIndex + 1)
    return Array.from(set).sort((a, b) => a - b)
  }, [safeIndex, total, uniquePhotos])

  return (
    <div
      className={cn('relative h-full w-full overflow-hidden rounded-none', className)}
      onMouseEnter={() => {
        isHoveredRef.current = true
      }}
      onMouseLeave={() => {
        isHoveredRef.current = false
      }}
      ref={containerRef}
    >
      {renderedIndices.map((idx) => {
        const isCurrent = idx === safeIndex
        return (
          <img
            alt={idx === 0 ? alt : `${alt} — vue ${idx + 1}`}
            className={cn(
              'pointer-events-none absolute inset-0 h-full w-full rounded-none object-cover will-change-[opacity]',
              isCurrent ? 'z-[1] opacity-100' : 'z-0 opacity-0',
              imageClassName,
            )}
            decoding="async"
            draggable={false}
            key={`${uniquePhotos[idx]}-${idx}`}
            loading={idx === 0 ? 'lazy' : 'eager'}
            src={uniquePhotos[idx]}
            style={{
              transitionProperty: 'opacity, transform',
              transitionDuration: `${transitionMs}ms`,
              transitionTimingFunction: 'ease-in-out',
            }}
          />
        )
      })}

      {/* Discret compteur de photos + barre de progression fine (plancher 12px DESIGN.md) */}
      {total > 1 && showCountBadge && (
        <>
          <div className="pointer-events-none absolute right-2.5 bottom-2.5 z-10 inline-flex items-center gap-1.5 rounded-none border border-white/25 bg-[#141210]/85 px-2.5 py-1 font-sans text-xs font-medium tabular-nums text-white">
            <Camera className="h-3.5 w-3.5 text-amber-300" />
            <span>
              {safeIndex + 1} / {total}
            </span>
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[2px] bg-black/30"
          >
            <div
              className="h-full bg-amber-400 transition-all duration-500 ease-out"
              style={{ width: `${((safeIndex + 1) / total) * 100}%` }}
            />
          </div>
        </>
      )}
    </div>
  )
}

export interface RoomModalPhotoCarouselProps {
  photos: readonly string[]
  title: string
  /** Intervalle du défilement automatique aller-retour (en ms) — défaut 2800 ms */
  intervalMs?: number
  /** Image légèrement désaturée si la chambre est actuellement prise */
  dimmed?: boolean
  /** Éléments superposés optionnels (badge statut, bouton favori) */
  overlay?: React.ReactNode
}

/**
 * Galerie photos interactive de la modale de détail d'une chambre :
 * - Défilement automatique en avancée et recul (aller-retour : 1 → 2 → … → N → N-1 → … → 1)
 * - Flèches Précédent / Suivant accessibles + raccourcis clavier ← / →
 * - Compteur discret (2 / N) + bande de miniatures illimitée avec centrage auto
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
  const renderedIndices = useMemo(() => {
    if (total <= 4) return uniquePhotos.map((_, idx) => idx)
    const set = new Set<number>([safeIndex])
    if (safeIndex > 0) set.add(safeIndex - 1)
    if (safeIndex < total - 1) set.add(safeIndex + 1)
    return Array.from(set).sort((a, b) => a - b)
  }, [safeIndex, total, uniquePhotos])

  return (
    <div className="relative flex h-full flex-col bg-stone-950">
      <div
        className="relative h-[220px] shrink-0 overflow-hidden bg-stone-900 sm:h-[260px] md:h-auto md:min-h-[380px] md:flex-1"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {renderedIndices.map((idx) => {
          const isCurrent = idx === safeIndex
          return (
            <img
              alt={`${title} — photo ${idx + 1}`}
              className={cn(
                'absolute inset-0 h-full w-full rounded-none object-cover transition-opacity duration-700 ease-in-out',
                isCurrent ? 'z-[1] opacity-100' : 'z-0 opacity-0',
                dimmed && 'grayscale-[40%] opacity-85',
              )}
              decoding="async"
              key={`${uniquePhotos[idx]}-${idx}`}
              src={uniquePhotos[idx]}
            />
          )
        })}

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

            {/* Barre de progression 2px */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] bg-white/15"
            >
              <div
                className="h-full bg-amber-400 transition-all duration-500 ease-out"
                style={{ width: `${((safeIndex + 1) / total) * 100}%` }}
              />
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
