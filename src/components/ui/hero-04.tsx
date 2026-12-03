'use client'

import * as React from 'react'
import { useEffect, useRef } from 'react'
import gsap from 'gsap'

import { cn } from '@/lib/utils'

import { Cta, type CtaProps } from '@/components/ui/hero-04-utils/cta'
import { ArtCollage } from '@/components/ui/hero-04-utils/art-collage'

export interface Hero04Props {
  id?: string
  title: string
  washImage?: string
  titleLine2?: string
  description: string | React.ReactNode
  primaryImage: string
  secondaryImage: string
  primaryAlt?: string
  secondaryAlt?: string
  animation?: 'none' | 'subtle' | 'reversible'
  primaryCTA: CtaProps
  secondaryCTA?: CtaProps
  variant?: 'standard' | 'compact'
  kicker?: string
}

const variantStyles = {
  standard: {
    section: 'py-20 sm:py-28',
    title: 'text-3xl sm:text-4xl md:text-5xl',
    description: 'max-w-xl text-sm sm:text-base leading-relaxed',
    header: 'gap-5',
    grid: 'gap-12 lg:gap-16',
  },
  compact: {
    section: 'py-14 sm:py-20',
    title: 'text-2xl sm:text-3xl md:text-4xl',
    description: 'max-w-md text-sm',
    header: 'gap-4',
    grid: 'gap-10 lg:gap-12',
  },
} as const

export function Hero04({
  id,
  title,
  titleLine2,
  description,
  washImage,
  primaryImage,
  secondaryImage,
  primaryAlt = '',
  secondaryAlt = '',
  animation = 'none',
  primaryCTA,
  secondaryCTA,
  variant = 'standard',
}: Readonly<Hero04Props>) {
  const sectionRef = useRef<HTMLElement>(null)
  const headingBlockRef = useRef<HTMLDivElement>(null)
  const descriptionWrapRef = useRef<HTMLDivElement>(null)
  const ctasWrapRef = useRef<HTMLDivElement>(null)
  const mediaWrapRef = useRef<HTMLDivElement>(null)
  const vs = variantStyles[variant]

  useEffect(() => {
    if (animation === 'none' || typeof window === 'undefined') return
    const el = sectionRef.current
    if (!el) return

    const observers: IntersectionObserver[] = []
    const timelines: gsap.core.Timeline[] = []

    const bindReversibleBlock = (
      targetEl: HTMLElement | null,
      options: {
        fromVars: gsap.TweenVars
        toVars: gsap.TweenVars
        threshold?: number
        rootMargin?: string
      },
    ) => {
      if (!targetEl) return
      gsap.set(targetEl, { ...options.fromVars, force3D: true })

      const tl = gsap.timeline({ paused: true })
      tl.to(targetEl, { ...options.toVars, force3D: true })
      timelines.push(tl)

      const obs = new IntersectionObserver(
        (entries) => {
          const entry = entries[0]
          if (!entry) return
          if (entry.isIntersecting) {
            tl.timeScale(1).play()
          } else if (animation === 'reversible') {
            tl.timeScale(1.25).reverse()
          }
        },
        {
          threshold: options.threshold ?? 0.14,
          rootMargin: options.rootMargin ?? '0px 0px -6% 0px',
        },
      )
      obs.observe(targetEl)
      observers.push(obs)
    }

    // 1. Bloc titre (barre terre cuite + titre 2 lignes)
    if (headingBlockRef.current) {
      const headingParts = Array.from(
        headingBlockRef.current.querySelectorAll<HTMLElement>(
          '[data-hero04-heading-part]',
        ),
      )
      if (headingParts.length > 0) {
        gsap.set(headingParts, { opacity: 0, y: 30, force3D: true })
        const headingTl = gsap.timeline({
          paused: true,
          defaults: { ease: 'power3.out', force3D: true },
        })
        headingTl.to(headingParts, {
          opacity: 1,
          y: 0,
          duration: 0.78,
          stagger: 0.09,
        })
        timelines.push(headingTl)

        const headingObs = new IntersectionObserver(
          (entries) => {
            const entry = entries[0]
            if (!entry) return
            if (entry.isIntersecting) {
              headingTl.timeScale(1).play()
            } else if (animation === 'reversible') {
              headingTl.timeScale(1.25).reverse()
            }
          },
          { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
        )
        headingObs.observe(headingBlockRef.current)
        observers.push(headingObs)
      }
    }

    // 2. Chaque paragraphe et citation du récit observé individuellement
    //    pour se révéler puis se rétracter en douceur au fil du scroll (mobile & PC)
    if (descriptionWrapRef.current) {
      const firstWrapper = descriptionWrapRef.current.firstElementChild
      const narrativeBlocks =
        firstWrapper && firstWrapper.children.length > 1
          ? (Array.from(firstWrapper.children) as HTMLElement[])
          : [descriptionWrapRef.current]

      narrativeBlocks.forEach((block) => {
        bindReversibleBlock(block, {
          fromVars: { opacity: 0, y: 26 },
          toVars: { opacity: 1, y: 0, duration: 0.74, ease: 'power3.out' },
          threshold: 0.12,
          rootMargin: '0px 0px -5% 0px',
        })
      })
    }

    // 3. Boutons d'action
    bindReversibleBlock(ctasWrapRef.current, {
      fromVars: { opacity: 0, y: 24 },
      toVars: { opacity: 1, y: 0, duration: 0.68, ease: 'power3.out' },
      threshold: 0.15,
    })

    // 4. Collage architectural (cadre principal + cadre Lwili Peendé superposé)
    if (mediaWrapRef.current) {
      const primaryFrame = mediaWrapRef.current.querySelector<HTMLElement>(
        '[data-collage-primary="true"]',
      )
      const secondaryFrame = mediaWrapRef.current.querySelector<HTMLElement>(
        '[data-collage-secondary="true"]',
      )
      if (primaryFrame && secondaryFrame) {
        gsap.set(primaryFrame, { opacity: 0, y: 36, scale: 0.96, force3D: true })
        gsap.set(secondaryFrame, {
          opacity: 0,
          y: 44,
          x: 18,
          scale: 0.94,
          force3D: true,
        })

        const collageTl = gsap.timeline({
          paused: true,
          defaults: { ease: 'power3.out', force3D: true },
        })
        collageTl
          .to(primaryFrame, { opacity: 1, y: 0, scale: 1, duration: 0.85 }, 0)
          .to(
            secondaryFrame,
            { opacity: 1, y: 0, x: 0, scale: 1, duration: 0.8 },
            0.16,
          )
        timelines.push(collageTl)

        const mediaObs = new IntersectionObserver(
          (entries) => {
            const entry = entries[0]
            if (!entry) return
            if (entry.isIntersecting) {
              collageTl.timeScale(1).play()
            } else if (animation === 'reversible') {
              collageTl.timeScale(1.25).reverse()
            }
          },
          { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
        )
        mediaObs.observe(mediaWrapRef.current)
        observers.push(mediaObs)
      } else {
        bindReversibleBlock(mediaWrapRef.current, {
          fromVars: { opacity: 0, y: 34 },
          toVars: { opacity: 1, y: 0, duration: 0.8, ease: 'power3.out' },
          threshold: 0.15,
        })
      }
    }

    return () => {
      observers.forEach((obs) => obs.disconnect())
      timelines.forEach((tl) => tl.kill())
    }
  }, [animation])

  const backgroundElement = washImage && (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 opacity-[0.06] select-none overflow-hidden"
    >
      <img
        src={washImage}
        alt=""
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover object-top"
      />
    </div>
  )

  const titleElement = title && (
    <div ref={headingBlockRef} className="space-y-4">
      <span
        data-hero04-heading-part
        aria-hidden="true"
        className="block h-[3px] w-12 bg-[#b45309] will-change-transform"
      />
      <h2
        data-hero04-heading-part
        className={cn(
          'text-[#181513] font-serif font-normal tracking-tight text-balance leading-[1.15] will-change-transform',
          vs.title,
        )}
      >
        {title}
        {titleLine2 && (
          <>
            <br />
            <span className="font-normal text-[#b45309]">{titleLine2}</span>
          </>
        )}
      </h2>
    </div>
  )

  const descriptionElement = description && (
    <div
      ref={descriptionWrapRef}
      className={cn('text-[#292524] font-normal', vs.description)}
    >
      {description}
    </div>
  )

  const ctasElement = (primaryCTA?.ctaEnabled || secondaryCTA?.ctaEnabled) && (
    <div
      ref={ctasWrapRef}
      className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 will-change-transform"
    >
      {primaryCTA?.ctaEnabled && <Cta cta={primaryCTA} />}
      {secondaryCTA?.ctaEnabled && (
        <Cta
          cta={{ ...secondaryCTA, variant: secondaryCTA.variant ?? 'link' }}
        />
      )}
    </div>
  )

  const mediaElement = (
    <ArtCollage
      primaryImage={primaryImage}
      secondaryImage={secondaryImage}
      primaryAlt={primaryAlt}
      secondaryAlt={secondaryAlt}
    />
  )

  return (
    <section
      id={id}
      ref={sectionRef}
      className="bg-[#f6f2eb] relative isolate w-full overflow-hidden border-t border-stone-300/80 scroll-mt-20 [contain:layout_style]"
    >
      {backgroundElement}

      <div
        className={cn(
          'relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-center px-5 sm:px-6 lg:grid-cols-2',
          vs.section,
          vs.grid,
        )}
      >
        <div
          data-hero04-reveal
          className={cn('flex flex-col items-start', vs.header)}
        >
          {titleElement}
          {descriptionElement}
          {ctasElement}
        </div>

        <div ref={mediaWrapRef} data-hero04-reveal className="w-full">
          {mediaElement}
        </div>
      </div>
    </section>
  )
}

export default Hero04
