import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import gsap from 'gsap'
import { ArrowUp, ArrowUpRight, MapPin, MessageCircle } from 'lucide-react'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'
import { buildWhatsAppUrl } from '@/lib/whatsapp'

const useIsoLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

const FOOTER_LINKS = [
  { to: '/', label: 'Accueil', exact: true },
  { to: '/chambres', label: 'Chambres', exact: false },
  { to: '/calendrier', label: 'Calendrier', exact: false },
  { to: '/services', label: 'Services & FAQ', exact: false },
  { to: '/ma-reservation', label: 'Ma réservation', exact: false },
] as const

const MAPS_URL = 'https://maps.app.goo.gl/pE97WgfGiC9Wj8W1A'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]'

/**
 * Rideau de pied de page (exactement comme trove.quest) :
 * - Mesure la hauteur réelle du contenu via ResizeObserver,
 * - Applique `[clip-path:inset(0)]` sur le conteneur en flux et `fixed inset-x-0 bottom-0`
 *   sur le contenu interne : au scroll, la section éditoriale au-dessus coulisse vers le haut
 *   pour dévoiler en douceur le colophon et le grand mot-symbole gravé « LWILI HOTEL ».
 */
function FooterCurtain({ children }: { children: React.ReactNode }) {
  const innerRef = useRef<HTMLDivElement>(null)
  const [curtainHeight, setCurtainHeight] = useState<number | null>(null)
  const [viewportHeight, setViewportHeight] = useState<number>(900)

  useIsoLayoutEffect(() => {
    const el = innerRef.current
    if (!el) return

    const syncMetrics = () => {
      const nextH = el.offsetHeight
      const nextVh = window.innerHeight || 900
      setCurtainHeight((prev) => {
        if (prev !== nextH) {
          const win = window as unknown as {
            __lenis?: { resize?: () => void }
          }
          win.__lenis?.resize?.()
        }
        return nextH
      })
      setViewportHeight(nextVh)
    }

    syncMetrics()
    const ro = new ResizeObserver(syncMetrics)
    ro.observe(el)
    window.addEventListener('resize', syncMetrics, { passive: true })

    return () => {
      ro.disconnect()
      window.removeEventListener('resize', syncMetrics)
    }
  }, [])

  // Sur très petits écrans paysage où le rideau dépasse la hauteur du viewport,
  // bascule proprement en flux normal pour ne jamais tronquer le haut du colophon.
  const isFixedCurtain =
    curtainHeight !== null && viewportHeight > curtainHeight + 36

  return (
    <div
      data-curtain="true"
      className="relative z-20 border-t border-stone-300/80 bg-[#f2efe9] [clip-path:inset(0)]"
      style={
        isFixedCurtain && curtainHeight !== null
          ? { height: curtainHeight }
          : undefined
      }
    >
      <div
        ref={innerRef}
        className={
          isFixedCurtain
            ? 'fixed inset-x-0 bottom-0 bg-[#f2efe9]'
            : 'relative w-full bg-[#f2efe9]'
        }
      >
        {children}
      </div>
    </div>
  )
}

/**
 * Mot-symbole monumental « LWILI HOTEL » gravé en creux (letterpress / deboss)
 * utilisant exactement la chaîne SVG 4 passes de trove.quest :
 * ombre interne supérieure, reflet interne inférieur, fond de cavité adouci et lèvre externe lumineuse.
 */
function PressedLwiliWordmark() {
  const rawId = useId()
  const filterId = `lwili-deboss-${rawId.replace(/:/g, '')}`

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 select-none overflow-hidden">
      <svg
        aria-hidden="true"
        viewBox="0 0 1160 222"
        className="lwili-pressed-mark block w-full h-auto"
        style={{ aspectRatio: '1160 / 222' }}
      >
        <defs>
          <filter
            id={filterId}
            x="-2%"
            y="-8%"
            width="104%"
            height="116%"
            colorInterpolationFilters="sRGB"
          >
            {/* 1. Ombre interne supérieure (arête gravée) */}
            <feOffset in="SourceAlpha" dy="1.8" result="down" />
            <feGaussianBlur in="down" stdDeviation="1.1" result="downSoft" />
            <feComposite
              in="SourceAlpha"
              in2="downSoft"
              operator="out"
              result="topBand"
            />
            <feFlood
              style={{ floodColor: 'var(--press-shade)' }}
              result="shadeInk"
            />
            <feComposite
              in="shadeInk"
              in2="topBand"
              operator="in"
              result="innerShade"
            />

            {/* 2. Reflet interne inférieur (biseau accrochant la lumière) */}
            <feOffset in="SourceAlpha" dy="-1.0" result="up" />
            <feGaussianBlur in="up" stdDeviation="0.65" result="upSoft" />
            <feComposite
              in="SourceAlpha"
              in2="upSoft"
              operator="out"
              result="bottomBand"
            />
            <feFlood
              style={{ floodColor: 'var(--press-light)' }}
              result="lightInk"
            />
            <feComposite
              in="lightInk"
              in2="bottomBand"
              operator="in"
              result="innerLight"
            />

            {/* 3. Profondeur de cavité adoucie */}
            <feOffset in="SourceAlpha" dy="5.0" result="deep" />
            <feGaussianBlur in="deep" stdDeviation="3.4" result="deepSoft" />
            <feComposite
              in="SourceAlpha"
              in2="deepSoft"
              operator="out"
              result="floorBand"
            />
            <feFlood
              style={{ floodColor: 'var(--press-floor)' }}
              result="floorInk"
            />
            <feComposite
              in="floorInk"
              in2="floorBand"
              operator="in"
              result="floor"
            />

            {/* 4. Lèvre externe claire sur le bord inférieur du papier/pierre */}
            <feOffset in="SourceAlpha" dy="1.05" result="lipDown" />
            <feComposite
              in="lipDown"
              in2="SourceAlpha"
              operator="out"
              result="lipBand"
            />
            <feFlood
              style={{ floodColor: 'var(--press-lip)' }}
              result="lipInk"
            />
            <feComposite
              in="lipInk"
              in2="lipBand"
              operator="in"
              result="lip"
            />

            <feMerge>
              <feMergeNode in="lip" />
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="floor" />
              <feMergeNode in="innerShade" />
              <feMergeNode in="innerLight" />
            </feMerge>
          </filter>
        </defs>

        <g filter={`url(#${filterId})`}>
          <text
            x="580"
            y="214"
            textAnchor="middle"
            transform="translate(580 214) scale(0.84 1.32) translate(-580 -214)"
            fill="currentColor"
            style={{
              fontFamily:
                '"Lora", "Lora Fallback", Georgia, "Times New Roman", serif',
              fontWeight: 600,
              fontSize: '216px',
              letterSpacing: '-0.03em',
              wordSpacing: '-0.08em',
            }}
          >
            LWILI HOTEL
          </text>
        </g>
      </svg>
    </div>
  )
}

export const Footer = () => {
  const year = new Date().getFullYear()
  const inviteRef = useRef<HTMLElement>(null)
  const topBtnArrowRef = useRef<SVGSVGElement>(null)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { hotel, cta } = usePublicVitrineConfig()
  const whatsappUrl = buildWhatsAppUrl(
    cta.floatingWhatsApp.message,
    hotel.whatsappPhone,
  )

  // Révélation éditoriale identique à trove.quest :
  // 1) filet supérieur scaleX(0 → 1) depuis la gauche,
  // 2) titre display montant à 80ms,
  // 3) texte d'invitation + CTA montant à 180ms (rejoué si l'on remonte au-dessus).
  useIsoLayoutEffect(() => {
    const root = inviteRef.current
    if (!root) return

    let tl: gsap.core.Timeline | null = null

    const ctx = gsap.context(() => {
      const rule = root.querySelector<HTMLElement>('[data-footer-rule]')
      const head = root.querySelector<HTMLElement>('[data-footer-head]')
      const body = root.querySelector<HTMLElement>('[data-footer-body]')

      const targets = [rule, head, body].filter(Boolean) as HTMLElement[]
      gsap.set(targets, { willChange: 'transform, opacity' })

      tl = gsap.timeline({
        paused: true,
        onComplete: () => {
          gsap.set(targets, { clearProps: 'willChange' })
        },
      })

      if (rule) {
        tl.from(
          rule,
          {
            scaleX: 0,
            transformOrigin: 'left center',
            duration: 0.72,
            ease: 'power3.out',
            force3D: true,
          },
          0,
        )
      }

      if (head) {
        tl.from(
          head,
          {
            y: 16,
            opacity: 0,
            duration: 0.56,
            ease: 'power3.out',
            force3D: true,
          },
          0.08,
        )
      }

      if (body) {
        tl.from(
          body,
          {
            y: 12,
            opacity: 0,
            duration: 0.48,
            ease: 'power3.out',
            force3D: true,
          },
          0.18,
        )
      }
    }, root)

    const syncVisibility = () => {
      if (!tl) return
      const rect = root.getBoundingClientRect()
      if (rect.top < window.innerHeight * 0.9 && rect.bottom > 0) {
        tl.play()
      } else if (rect.top >= window.innerHeight) {
        tl.reverse()
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!tl) return
        const entry = entries[entries.length - 1]
        if (!entry) return
        if (entry.isIntersecting) {
          tl.play()
        } else if (entry.boundingClientRect.top >= window.innerHeight - 10) {
          tl.reverse()
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0 },
    )
    observer.observe(root)
    syncVisibility()

    return () => {
      observer.disconnect()
      ctx.revert()
    }
  }, [pathname])

  const animateBackToTopHover = (active: boolean) => {
    const arrow = topBtnArrowRef.current
    if (!arrow) return
    gsap.to(arrow, {
      y: active ? -2.5 : 0,
      duration: 0.2,
      ease: 'power1.inOut',
      overwrite: 'auto',
      force3D: true,
    })
  }

  const scrollToTop = () => {
    const win = window as unknown as {
      __lenis?: {
        scrollTo: (
          target: number,
          opts?: { immediate?: boolean; duration?: number },
        ) => void
      }
    }
    if (win.__lenis) {
      win.__lenis.scrollTo(0, { duration: 1.1 })
      return
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div
      data-lwili-footer
      className="relative z-20 font-sans text-[#181513]"
    >
      {/* 1. BANDE ÉDITORIALE D'INVITATION (coulisse au-dessus du rideau au défilement) */}
      <section
        ref={inviteRef}
        aria-label="Réservation directe"
        className="relative z-20 bg-[#faf8f5] pt-24 lg:pt-32 pb-16 lg:pb-24"
      >
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 grid grid-cols-4 gap-x-4 sm:grid-cols-6 sm:gap-x-6 lg:grid-cols-12">
          {/* Filet supérieur animé scaleX(0 → 1) */}
          <div
            data-footer-rule
            aria-hidden="true"
            className="col-span-full mb-12 lg:mb-16 border-t border-stone-300/90"
          />

          {/* Grand titre serif à gauche (7 colonnes) */}
          <h2
            data-footer-head
            className="col-span-full lg:col-span-7 font-serif font-normal text-[clamp(40px,5vw,76px)] leading-[0.98] tracking-[-0.03em] text-[#181513] text-balance"
          >
            Votre séjour vous attend.
          </h2>

          {/* Texte d'invitation + CTA unique à droite (5 colonnes, aligné en bas) */}
          <div
            data-footer-body
            className="col-span-full mt-6 lg:col-span-5 lg:col-start-8 lg:mt-0 lg:self-end"
          >
            <p className="max-w-[440px] text-[16px] sm:text-[17px] leading-[1.55] text-stone-600 text-pretty">
              Bungalows en terre cuite et suites paisibles au cœur de Dapoya à
              Ouagadougou. Réservez en direct au meilleur tarif garanti, sans
              commission.
            </p>
            {(cta.footerBanner.enabled || cta.footerBanner.secondaryEnabled) && (
              <div className="mt-8 flex flex-wrap items-center gap-3">
                {cta.footerBanner.enabled && (
                  <VitrineCtaLink
                    href={cta.footerBanner.href}
                    whatsappPhone={hotel.whatsappPhone}
                    whatsappMessage={cta.floatingWhatsApp.message}
                    className={`group inline-flex h-11 items-center justify-center gap-2 rounded-none bg-[#b45309] hover:bg-[#92400e] text-[#faf8f5] transition-colors duration-150 font-sans text-xs font-medium uppercase tracking-[0.12em] whitespace-nowrap px-6 ${focusRing}`}
                  >
                    <span>{cta.footerBanner.label}</span>
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </VitrineCtaLink>
                )}
                {cta.footerBanner.secondaryEnabled && (
                  <VitrineCtaLink
                    href={cta.footerBanner.secondaryHref}
                    whatsappPhone={hotel.whatsappPhone}
                    whatsappMessage={cta.floatingWhatsApp.message}
                    className={`group inline-flex h-11 items-center justify-center gap-2 rounded-none border border-[#181513] bg-transparent hover:bg-[#181513] text-[#181513] hover:text-[#faf8f5] transition-colors duration-150 font-sans text-xs font-medium uppercase tracking-[0.12em] whitespace-nowrap px-5 ${focusRing}`}
                  >
                    <span>{cta.footerBanner.secondaryLabel}</span>
                    <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </VitrineCtaLink>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. RIDEAU FIXE DÉVOILÉ AU SCROLL : COLOPHON + MOT-SYMBOLE GRAVÉ « LWILI HOTEL » */}
      <FooterCurtain>
        <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 grid grid-cols-4 gap-x-4 sm:grid-cols-6 sm:gap-x-6 lg:grid-cols-12 gap-y-6 pt-20 sm:pt-24 pb-12 sm:pb-16">
          {/* Colophon / adresse & horaires à gauche (6 colonnes) */}
          <p className="col-span-full max-w-[560px] text-[11.5px] leading-[1.65] text-stone-500 lg:col-span-6">
            {hotel.name} · {hotel.address}, Burkina Faso. Arrivée dès{' '}
            {hotel.checkInTime.replace(':', 'h')} · Départ jusqu’à{' '}
            {hotel.checkOutTime.replace(':', 'h')} · Réception et
            sécurité 24h/24 au{' '}
            <a
              href={`tel:${hotel.phone.replace(/\s+/g, '')}`}
              className={`tabular-nums text-stone-600 hover:text-[#181513] transition-colors duration-150 ${focusRing}`}
            >
              {hotel.phone}
            </a>{' '}
            ou par email à{' '}
            <a
              href={`mailto:${hotel.email}`}
              className={`text-stone-600 hover:text-[#181513] underline decoration-stone-400/60 underline-offset-2 transition-colors duration-150 ${focusRing}`}
            >
              {hotel.email}
            </a>
            .
          </p>

          {/* Navigation + copyright + icônes d'action à droite (5 colonnes, grille Trove 2×2) */}
          <div className="col-span-full lg:col-span-5 lg:col-start-8">
            <footer className="flex flex-col gap-2.5 text-[11.5px] text-stone-500 items-start lg:grid lg:grid-cols-[1fr_auto] lg:items-center lg:gap-x-4 pt-0">
              <nav
                aria-label="Navigation pied de page"
                className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 lg:col-start-1 lg:row-start-1"
              >
                {FOOTER_LINKS.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    activeOptions={{ exact: item.exact }}
                    className={`transition-colors duration-150 hover:text-[#181513] data-[status=active]:text-[#181513] data-[status=active]:font-medium ${focusRing}`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>

              <p className="lg:col-start-1 lg:row-start-2 tabular-nums">
                © {year} {hotel.name}. Tous droits réservés.
              </p>

              <div className="flex items-center gap-4 lg:col-start-2 lg:row-start-1 lg:justify-self-end">
                <a
                  href={MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Localiser l’Hôtel Lwili sur Google Maps"
                  title="Google Maps"
                  className={`-m-1.5 p-1.5 text-stone-500 hover:text-[#181513] transition-colors duration-150 ${focusRing}`}
                >
                  <MapPin aria-hidden="true" className="size-3.5" />
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Écrire à l’Hôtel Lwili sur WhatsApp"
                  title="WhatsApp"
                  className={`-m-1.5 p-1.5 text-stone-500 hover:text-[#181513] transition-colors duration-150 ${focusRing}`}
                >
                  <MessageCircle aria-hidden="true" className="size-3.5" />
                </a>

                <button
                  type="button"
                  onClick={scrollToTop}
                  onMouseEnter={() => animateBackToTopHover(true)}
                  onMouseLeave={() => animateBackToTopHover(false)}
                  onFocus={() => animateBackToTopHover(true)}
                  onBlur={() => animateBackToTopHover(false)}
                  aria-label="Revenir en haut de la page"
                  title="Haut de page"
                  className={`-m-1.5 p-1.5 text-stone-500 hover:text-[#181513] transition-colors duration-150 cursor-pointer ${focusRing}`}
                >
                  <ArrowUp
                    ref={topBtnArrowRef}
                    aria-hidden="true"
                    className="size-3.5"
                  />
                </button>
              </div>
            </footer>
          </div>
        </div>

        {/* Mot-symbole monumental « LWILI HOTEL » gravé en creux pleine largeur */}
        <PressedLwiliWordmark />
      </FooterCurtain>
    </div>
  )
}
