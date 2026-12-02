import { useEffect, useRef } from 'react'
import type * as React from 'react'
import gsap from 'gsap'
import { cn } from '@/lib/utils'

/**
 * Fond éditorial animé partagé pour les en-têtes sombres des pages vitrines
 * (identique à la chorégraphie d'ouverture de `/chambres`) :
 * - Motif Lwili en mise en place architecturale + parallaxe GSAP au défilement
 * - Voile dégradé obsidienne
 * - Balayage lumineux chaud Sahel (or & terre cuite)
 * - Filet inférieur or & terre cuite tracé de gauche à droite
 */
export function EditorialHeroBackdrop() {
  const patternParallaxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const parallaxEl = patternParallaxRef.current
    if (!parallaxEl || typeof window === 'undefined') return

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (prefersReducedMotion) return

    const movePatternY = gsap.quickTo(parallaxEl, 'y', {
      duration: 0.45,
      ease: 'power3.out',
    })
    const handleScroll = () => {
      const y = window.scrollY
      if (y <= 760) {
        movePatternY(Math.min(84, y * 0.14))
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      gsap.killTweensOf(parallaxEl)
    }
  }, [])

  return (
    <>
      <div
        ref={patternParallaxRef}
        aria-hidden
        data-hero-pattern-parallax
        className="pointer-events-none absolute -inset-y-12 inset-x-0"
      >
        <div
          data-hero-pattern
          className="lwili-ch-pattern-in absolute inset-0 bg-repeat bg-center"
          style={{
            backgroundImage: "url('/images/lwili-pattern.webp')",
            backgroundSize: '260px auto',
          }}
        />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#141210]/85 via-[#141210]/90 to-[#141210]"
      />
      <div
        aria-hidden
        data-hero-sunbeam
        className="lwili-ch-sunbeam-in pointer-events-none absolute -inset-y-10 -left-1/4 w-[135%]"
        style={{
          background:
            'linear-gradient(122deg, transparent 22%, rgba(252, 211, 77, 0.085) 47%, rgba(180, 83, 9, 0.145) 55%, transparent 74%)',
        }}
      />
      <div
        aria-hidden
        data-hero-bottom-rule
        className="lwili-ch-rule-x pointer-events-none absolute bottom-0 left-0 right-0 z-20 h-[2px] bg-gradient-to-r from-[#b45309] via-[#fcd34d] to-transparent"
        style={{ animationDelay: '60ms' }}
      />
    </>
  )
}

interface EditorialTitleWordProps {
  children: React.ReactNode
  delayMs: number
  accent?: boolean
  underline?: boolean
  underlineDelayMs?: number
  className?: string
}

/**
 * Mot ou court segment de titre H1 révélé par masque architectural (montée + légère rotation),
 * avec option de filet doré/terre cuite animé sous le mot accentué.
 */
export function EditorialTitleWord({
  children,
  delayMs,
  accent = false,
  underline = false,
  underlineDelayMs,
  className,
}: EditorialTitleWordProps) {
  return (
    <span
      className={cn(
        'relative inline-block overflow-hidden align-bottom',
        underline ? 'pb-[0.22em] -mb-[0.22em]' : 'pb-[0.1em] -mb-[0.1em]',
      )}
    >
      <span
        data-hero-title-word
        className={cn(
          'lwili-ch-word-up inline-block',
          accent && 'font-normal text-amber-300',
          className,
        )}
        style={{ animationDelay: `${delayMs}ms` }}
      >
        {children}
      </span>
      {underline && (
        <span
          aria-hidden="true"
          data-hero-title-underline
          className="lwili-ch-rule-x pointer-events-none absolute bottom-[0.02em] left-0 right-0 h-[2px] bg-gradient-to-r from-[#fcd34d] via-[#f59e0b] to-[#b45309]/60"
          style={{
            animationDelay: `${underlineDelayMs ?? delayMs + 200}ms`,
            animationDuration: '860ms',
          }}
        />
      )}
    </span>
  )
}
