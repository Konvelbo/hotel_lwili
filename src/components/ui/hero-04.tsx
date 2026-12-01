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
  animation?: 'none' | 'subtle'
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
  const vs = variantStyles[variant]

  useEffect(() => {
    if (animation !== 'subtle') return
    const el = sectionRef.current
    if (!el) return
    const targets = el.querySelectorAll<HTMLElement>('[data-hero04-reveal]')
    if (targets.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        gsap.fromTo(
          targets,
          { opacity: 0.4, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.42,
            stagger: 0.06,
            ease: 'power2.out',
            force3D: true,
          },
        )
        observer.disconnect()
      },
      { threshold: 0.12 },
    )
    observer.observe(el)
    return () => observer.disconnect()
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
    <h2
      className={cn(
        'text-[#181513] font-serif font-normal tracking-tight text-balance leading-[1.15]',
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
  )

  const descriptionElement = description && (
    <div className={cn('text-stone-700 font-normal', vs.description)}>
      {description}
    </div>
  )

  const ctasElement = (primaryCTA?.ctaEnabled || secondaryCTA?.ctaEnabled) && (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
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
      className="bg-[#faf8f5] relative isolate w-full overflow-hidden border-t border-stone-200 scroll-mt-20 [contain:layout_style]"
    >
      {backgroundElement}

      <div
        className={cn(
          'relative z-10 mx-auto grid max-w-6xl grid-cols-1 items-center px-6 lg:grid-cols-2',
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

        <div data-hero04-reveal className="w-full">
          {mediaElement}
        </div>
      </div>
    </section>
  )
}

export default Hero04
