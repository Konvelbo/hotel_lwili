import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ArrowUpRight } from 'lucide-react'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'

interface DapoyaHeritageSectionProps {
  ctaEnabled: boolean
  ctaHref: string
  ctaLabel: string
  whatsappPhone: string
  whatsappMessage: string
}

interface StatMetricConfig {
  id: string
  target: number
  decimals: number
  prefix: string
  suffix: string
  finalNumber: string
  label: string
}

const DAPOYA_METRICS: readonly StatMetricConfig[] = [
  {
    id: 'materials',
    target: 100,
    decimals: 0,
    prefix: '',
    suffix: '%',
    finalNumber: '100',
    label: 'Terre cuite & Matériaux Nobles',
  },
  {
    id: 'security',
    target: 24,
    decimals: 0,
    prefix: '',
    suffix: '/7',
    finalNumber: '24',
    label: 'Sérénité & Gardiennage',
  },
  {
    id: 'airport',
    target: 10,
    decimals: 0,
    prefix: '~',
    suffix: ' min',
    finalNumber: '10',
    label: 'Aéroport International OUA',
  },
  {
    id: 'rating',
    target: 7.8,
    decimals: 1,
    prefix: '',
    suffix: ' / 10',
    finalNumber: '7.8',
    label: 'Note Moyenne Voyageurs',
  },
]

function formatMetricNumber(metric: StatMetricConfig, currentValue: number): string {
  const safe = Math.max(0, Math.min(metric.target, currentValue))
  return metric.decimals > 0 ? safe.toFixed(metric.decimals) : String(Math.round(safe))
}

/**
 * Section « Patrimoine & Confort à Dapoya » :
 * - Palette chaude à contraste doux (#f6f2eb + encre #181513 / #292524 + accent #b45309)
 *   pour une lecture confortable sans éblouissement blanc pur.
 * - Deux observateurs indépendants (Textes + Grille de chiffres) pilotant chacun
 *   une timeline GSAP fluide et 100 % réversible (apparition + incrémentation à l'entrée,
 *   retour fluide en reverse au défilement inverse).
 */
export function DapoyaHeritageSection({
  ctaEnabled,
  ctaHref,
  ctaLabel,
  whatsappPhone,
  whatsappMessage,
}: DapoyaHeritageSectionProps) {
  const textColRef = useRef<HTMLDivElement>(null)
  const accentBarRef = useRef<HTMLSpanElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const paragraphRef = useRef<HTMLParagraphElement>(null)
  const ctaRef = useRef<HTMLDivElement>(null)

  const statsGridRef = useRef<HTMLDivElement>(null)
  const statCardRefs = useRef<(HTMLDivElement | null)[]>([])
  const statNumberRefs = useRef<(HTMLSpanElement | null)[]>([])

  useEffect(() => {
    const textColEl = textColRef.current
    const statsGridEl = statsGridRef.current
    if (!textColEl || !statsGridEl || typeof window === 'undefined') return

    const counterProxies = DAPOYA_METRICS.map(() => ({ value: 0 }))

    const textTargets = [
      accentBarRef.current,
      headingRef.current,
      paragraphRef.current,
      ctaRef.current,
    ].filter((el): el is NonNullable<typeof el> => Boolean(el))

    const cardTargets = statCardRefs.current.filter(
      (el): el is HTMLDivElement => Boolean(el),
    )

    // État initial propre avant apparition
    gsap.set(textTargets, { opacity: 0, y: 34, force3D: true })
    gsap.set(cardTargets, { opacity: 0, y: 30, force3D: true })
    DAPOYA_METRICS.forEach((metric, idx) => {
      const el = statNumberRefs.current[idx]
      if (el) el.textContent = formatMetricNumber(metric, 0)
    })

    // Timeline 1 : Apparition fluide & réversible des textes (Titre, Paragraphe, Bouton)
    const textTl = gsap.timeline({
      paused: true,
      defaults: { ease: 'power3.out', force3D: true },
    })

    if (accentBarRef.current) {
      textTl.to(accentBarRef.current, { opacity: 1, y: 0, duration: 0.55 }, 0)
    }
    if (headingRef.current) {
      textTl.to(headingRef.current, { opacity: 1, y: 0, duration: 0.75 }, 0.06)
    }
    if (paragraphRef.current) {
      textTl.to(paragraphRef.current, { opacity: 1, y: 0, duration: 0.8 }, 0.18)
    }
    if (ctaRef.current) {
      textTl.to(ctaRef.current, { opacity: 1, y: 0, duration: 0.7 }, 0.3)
    }

    // Timeline 2 : Apparition des 4 cartes + incrémentation fluide & réversible des chiffres
    const statsTl = gsap.timeline({
      paused: true,
      defaults: { ease: 'power3.out', force3D: true },
    })

    if (cardTargets.length > 0) {
      statsTl.to(
        cardTargets,
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          stagger: 0.09,
        },
        0,
      )
    }

    DAPOYA_METRICS.forEach((metric, idx) => {
      const proxy = counterProxies[idx]
      statsTl.to(
        proxy,
        {
          value: metric.target,
          duration: 1.35,
          ease: 'power2.out',
          onUpdate: () => {
            const el = statNumberRefs.current[idx]
            if (el) {
              el.textContent = formatMetricNumber(metric, proxy.value)
            }
          },
        },
        0.08 + idx * 0.09,
      )
    })

    // Observateur 1 : textes (indépendant pour fonctionner sur mobile et PC au moment exact où le texte entre)
    const textObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        if (entry.isIntersecting) {
          textTl.timeScale(1).play()
        } else {
          textTl.timeScale(1.2).reverse()
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -6% 0px' },
    )

    // Observateur 2 : chiffres clés (déclenche l'incrémentation dès que les chiffres sont réellement à l'écran)
    const statsObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        if (entry.isIntersecting) {
          statsTl.timeScale(1).play()
        } else {
          statsTl.timeScale(1.25).reverse()
        }
      },
      { threshold: 0.2, rootMargin: '0px 0px -6% 0px' },
    )

    textObserver.observe(textColEl)
    statsObserver.observe(statsGridEl)

    return () => {
      textObserver.disconnect()
      statsObserver.disconnect()
      textTl.kill()
      statsTl.kill()
    }
  }, [])

  return (
    <section
      id="architecture-bioclimatique"
      className="relative z-20 w-full bg-[#f6f2eb] text-[#181513] py-20 sm:py-28 px-5 sm:px-12 border-t border-stone-300/80 scroll-mt-20 overflow-x-clip"
    >
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Colonne textes */}
        <div ref={textColRef} className="lg:col-span-6 space-y-5">
          <span
            ref={accentBarRef}
            aria-hidden="true"
            className="block h-[3px] w-12 bg-[#b45309] will-change-transform"
          />
          <h2
            ref={headingRef}
            className="font-serif text-3xl sm:text-4xl font-normal tracking-[-0.015em] text-[#181513] leading-tight will-change-transform"
          >
            Patrimoine &amp; Confort à Dapoya
          </h2>
          <p
            ref={paragraphRef}
            className="text-[#292524] text-base sm:text-lg leading-[1.75] font-normal max-w-[58ch] will-change-transform"
          >
            Érigée au cœur du quartier historique de Dapoya à Ouagadougou, la
            Résidence Hôtel Lwili réinvente l’art de vivre sahélien. Loin des
            standards hôteliers en béton, notre sanctuaire associe
            l’architecture bioclimatique des concessions voltaïques, la
            fraîcheur naturelle des toitures de chaume coniques et la noblesse
            de l’artisanat burkinabé.
          </p>
          {ctaEnabled && (
            <div ref={ctaRef} className="pt-2 will-change-transform">
              <VitrineCtaLink
                href={ctaHref}
                whatsappPhone={whatsappPhone}
                whatsappMessage={whatsappMessage}
                className="group inline-flex min-h-[48px] w-full sm:w-auto items-center justify-between sm:justify-center gap-3 px-6 py-3.5 bg-[#181513] text-[#faf8f5] hover:bg-[#b45309] transition-colors duration-200 font-medium text-xs font-sans uppercase tracking-[0.12em] rounded-none"
              >
                <span>{ctaLabel}</span>
                <ArrowUpRight className="w-4 h-4 shrink-0 text-[#fcd34d] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
              </VitrineCtaLink>
            </div>
          )}
        </div>

        {/* Grille des 4 chiffres clés (fond papier chaud + cartes nettes 0px + unités terre cuite) */}
        <div
          ref={statsGridRef}
          className="lg:col-span-6 grid grid-cols-2 gap-3.5 sm:gap-5"
        >
          {DAPOYA_METRICS.map((metric, idx) => (
            <div
              key={metric.id}
              ref={(el) => {
                statCardRefs.current[idx] = el
              }}
              className="border border-stone-300/80 bg-[#fffdf9] p-4 sm:p-6 will-change-transform"
            >
              <div
                data-dapoya-counter={metric.id}
                className="flex items-baseline gap-0.5 text-3xl sm:text-5xl font-sans font-bold tabular-nums tracking-[-0.02em] text-[#181513]"
              >
                {metric.prefix && (
                  <span className="text-[#b45309]">{metric.prefix}</span>
                )}
                <span
                  ref={(el) => {
                    statNumberRefs.current[idx] = el
                  }}
                >
                  {metric.finalNumber}
                </span>
                <span
                  className={
                    metric.suffix.startsWith(' ')
                      ? 'ml-1 text-xl sm:text-3xl font-semibold text-[#b45309]'
                      : 'text-xl sm:text-3xl font-semibold text-[#b45309]'
                  }
                >
                  {metric.suffix.trim()}
                </span>
              </div>
              <span className="mt-2.5 block border-t border-stone-200/80 pt-2.5 text-xs font-sans font-semibold uppercase tracking-[0.09em] leading-snug text-[#44403c]">
                {metric.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
