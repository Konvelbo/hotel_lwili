import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import gsap from 'gsap'
import {
  ArrowUp,
  ArrowUpRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from 'lucide-react'
import { LWILI_HOTEL_CONFIG } from '@/lib/booking/lwili-catalog'

const useIsoLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

const EXPLORE_LINKS = [
  { to: '/', label: 'Accueil', exact: true },
  { to: '/chambres', label: 'Chambres & Suites', exact: false },
  { to: '/calendrier', label: 'Calendrier des disponibilités', exact: false },
  { to: '/services', label: 'Services & FAQ', exact: false },
  { to: '/reservation', label: 'Réserver un séjour', exact: false },
  { to: '/ma-reservation', label: 'Ma réservation', exact: false },
] as const

const MAPS_URL = 'https://maps.app.goo.gl/pE97WgfGiC9Wj8W1A'
const WHATSAPP_URL = `https://wa.me/${LWILI_HOTEL_CONFIG.whatsappPhone.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
  'Bonjour Résidence Hôtel Lwili, je souhaite des informations pour un séjour à Ouagadougou.',
)}`

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300'

export const Footer = () => {
  const year = new Date().getFullYear()
  const footerRef = useRef<HTMLElement>(null)
  const topBtnArrowRef = useRef<SVGSVGElement>(null)
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  useIsoLayoutEffect(() => {
    const root = footerRef.current
    if (!root) return

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    let tl: gsap.core.Timeline | null = null

    const ctx = gsap.context(() => {
      const topRule = root.querySelector<HTMLElement>('[data-footer-top-rule]')
      const dividerRules = root.querySelectorAll<HTMLElement>(
        '[data-footer-h-rule]',
      )
      const colDividers = root.querySelectorAll<HTMLElement>(
        '[data-footer-v-rule]',
      )
      const headline = root.querySelector<HTMLElement>('[data-footer-headline]')
      const ctas = root.querySelectorAll<HTMLElement>('[data-footer-cta]')
      const cols = root.querySelectorAll<HTMLElement>('[data-footer-col]')
      const wordmark = root.querySelector<HTMLElement>('[data-footer-wordmark]')
      const bottomItems = root.querySelectorAll<HTMLElement>(
        '[data-footer-bottom]',
      )

      const allTargets = [
        topRule,
        headline,
        ...Array.from(ctas),
        ...Array.from(dividerRules),
        ...Array.from(colDividers),
        ...Array.from(cols),
        wordmark,
        ...Array.from(bottomItems),
      ].filter(Boolean) as HTMLElement[]

      gsap.set(allTargets, { willChange: 'transform, opacity' })

      tl = gsap.timeline({
        paused: true,
        onComplete: () => {
          gsap.set(allTargets, { clearProps: 'willChange' })
        },
      })

      if (reducedMotion) {
        // Alternative intentionnelle douce : fondu calme sans déplacement spatial
        if (topRule) {
          tl.from(
            topRule,
            { opacity: 0, duration: 0.45, ease: 'power2.out' },
            0,
          )
        }
        tl.from(
          [
            headline,
            ...Array.from(ctas),
            ...Array.from(cols),
            wordmark,
            ...Array.from(bottomItems),
          ].filter(Boolean),
          {
            opacity: 0,
            duration: 0.55,
            stagger: 0.04,
            ease: 'power2.out',
          },
          0.06,
        )
        return
      }

      // 1. Trait architectural supérieur terre cuite & or qui se trace de gauche à droite
      if (topRule) {
        tl.from(
          topRule,
          {
            scaleX: 0,
            transformOrigin: 'left center',
            duration: 1.05,
            ease: 'power3.out',
            force3D: true,
          },
          0,
        )
      }

      // 2. Titre éditorial émergeant derrière son masque horizontal + boutons d'action
      if (headline) {
        tl.from(
          headline,
          {
            yPercent: 105,
            opacity: 0,
            duration: 0.95,
            ease: 'power3.out',
            force3D: true,
          },
          0.12,
        )
      }

      if (ctas.length > 0) {
        tl.from(
          ctas,
          {
            y: 22,
            opacity: 0,
            duration: 0.85,
            stagger: 0.1,
            ease: 'power3.out',
            force3D: true,
          },
          0.22,
        )
      }

      // 3. Filets structurels horizontaux et verticaux + cadence des 4 colonnes
      if (dividerRules.length > 0) {
        tl.from(
          dividerRules,
          {
            scaleX: 0,
            transformOrigin: 'left center',
            duration: 0.95,
            stagger: 0.12,
            ease: 'power2.inOut',
            force3D: true,
          },
          0.24,
        )
      }

      if (colDividers.length > 0) {
        tl.from(
          colDividers,
          {
            scaleY: 0,
            transformOrigin: 'top center',
            duration: 0.9,
            stagger: 0.08,
            ease: 'power2.inOut',
            force3D: true,
          },
          0.3,
        )
      }

      if (cols.length > 0) {
        tl.from(
          cols,
          {
            y: 26,
            opacity: 0,
            duration: 0.85,
            stagger: 0.09,
            ease: 'power3.out',
            force3D: true,
          },
          0.32,
        )
      }

      // 4. Moment focal : signature monumentale « Hôtel Lwili » jaillissant de son masque
      if (wordmark) {
        tl.from(
          wordmark,
          {
            yPercent: 108,
            opacity: 0,
            duration: 1.05,
            ease: 'power3.out',
            force3D: true,
          },
          0.52,
        )
      }

      if (bottomItems.length > 0) {
        tl.from(
          bottomItems,
          {
            y: 14,
            opacity: 0,
            duration: 0.75,
            stagger: 0.08,
            ease: 'power2.out',
            force3D: true,
          },
          0.62,
        )
      }
    }, root)

    // Déclenchement temps réel par IntersectionObserver (immunisé contre les hauteurs
    // dynamiques Convex / parallax / accordéons FAQ) : play à l'entrée, reverse si remonté hors écran
    const syncVisibility = () => {
      if (!tl) return
      const rect = root.getBoundingClientRect()
      if (rect.top < window.innerHeight * 0.94 && rect.bottom > 0) {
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
      { threshold: 0.05 },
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
      y: active ? -3 : 0,
      duration: 0.35,
      ease: 'power2.inOut',
      overwrite: 'auto',
      force3D: true,
    })
  }

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const win = window as unknown as {
      __lenis?: {
        scrollTo: (
          target: number,
          opts?: { immediate?: boolean; duration?: number },
        ) => void
      }
    }
    if (win.__lenis) {
      win.__lenis.scrollTo(0, reduceMotion ? { immediate: true } : { duration: 1.2 })
      return
    }
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  return (
    <footer
      ref={footerRef}
      data-lwili-footer
      className="relative z-20 bg-[#0c0a09] font-sans text-white overflow-hidden [contain:layout_style]"
    >
      {/* Filet supérieur terre cuite & or dessiné au scroll */}
      <div
        data-footer-top-rule
        aria-hidden="true"
        className="h-px w-full bg-gradient-to-r from-[#b45309] via-amber-400/75 to-white/15"
      />

      {/* Trame tissée Lwili Peendé ultra-discrète en toile de fond */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.035] bg-repeat bg-center"
        style={{
          backgroundImage: "url('/images/lwili-pattern.webp')",
          backgroundSize: '260px auto',
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-14 pt-16 sm:pt-24 pb-24">
        {/* 1. Bande d'invitation éditoriale + actions directes */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-14 sm:pb-16">
          <div className="max-w-2xl overflow-hidden">
            <h2
              data-footer-headline
              className="font-serif text-3xl sm:text-4xl lg:text-[2.75rem] font-normal leading-[1.12] tracking-[-0.02em] text-white text-balance"
            >
              Préparez votre séjour au cœur de{' '}
              <span className="text-amber-300">Dapoya</span>
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              data-footer-cta
              to="/reservation"
              className={`inline-flex h-12 items-center gap-2.5 bg-[#b45309] hover:bg-[#92400e] px-6 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors duration-200 rounded-none ${focusRing}`}
            >
              <span>Réserver en direct</span>
              <ArrowUpRight aria-hidden="true" className="w-4 h-4 shrink-0" />
            </Link>
            <Link
              data-footer-cta
              to="/ma-reservation"
              className={`inline-flex h-12 items-center gap-2 border border-white/25 hover:border-amber-300 hover:text-amber-300 px-5 text-xs font-medium uppercase tracking-[0.12em] text-stone-100 transition-colors duration-200 rounded-none ${focusRing}`}
            >
              <span>Suivre ma réservation</span>
            </Link>
          </div>
        </div>

        {/* Filet horizontal animé */}
        <div
          data-footer-h-rule
          aria-hidden="true"
          className="h-px w-full bg-white/15"
        />

        {/* 2. Grille architecturale à 4 colonnes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-y-12 lg:gap-y-0 py-14 sm:py-16">
          {/* Colonne 1 : La Maison & Horaires */}
          <div
            data-footer-col
            className="sm:col-span-2 lg:col-span-4 lg:pr-10 flex flex-col justify-between gap-6"
          >
            <div>
              <h3 className="font-serif text-xl font-normal text-white mb-4">
                Résidence Hôtel Lwili
              </h3>
              <p className="text-sm text-stone-300 leading-relaxed max-w-[38ch] text-pretty">
                Bungalows en terre crue, toits de chaume et suites d’artisanat
                dans un jardin paisible à Ouagadougou. Réservation directe au
                meilleur tarif, sans commission.
              </p>
            </div>

            <div className="pt-4 border-t border-white/10 flex flex-col gap-2 text-xs text-stone-300 tabular-nums">
              <div className="flex items-center gap-2.5">
                <Clock
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-amber-300 shrink-0"
                />
                <span>
                  Arrivée dès {LWILI_HOTEL_CONFIG.checkInTime.replace(':', 'h')} ·
                  Départ jusqu’à{' '}
                  {LWILI_HOTEL_CONFIG.checkOutTime.replace(':', 'h')}
                </span>
              </div>
              <p className="text-stone-400 pl-6">
                Réception et sécurité assurées 24h/24
              </p>
            </div>
          </div>

          {/* Colonne 2 : Explorer */}
          <nav
            data-footer-col
            aria-label="Navigation pied de page"
            className="relative lg:col-span-3 lg:px-8"
          >
            <span
              data-footer-v-rule
              aria-hidden="true"
              className="hidden lg:block absolute left-0 top-0 bottom-0 w-px bg-white/15"
            />
            <h3 className="font-serif text-lg font-normal text-white mb-5">
              Explorer
            </h3>
            <ul className="flex flex-col gap-1">
              {EXPLORE_LINKS.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    activeOptions={{ exact: item.exact }}
                    className={`group inline-flex items-center justify-between w-full py-2 text-sm text-stone-300 hover:text-amber-300 data-[status=active]:text-amber-300 data-[status=active]:font-medium transition-colors duration-200 ${focusRing}`}
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="w-3.5 h-3.5 text-stone-500 group-hover:text-amber-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-data-[status=active]:text-amber-300 transition-[color,transform] duration-200 shrink-0"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Colonne 3 : Réception & Contact */}
          <div
            data-footer-col
            className="relative lg:col-span-3 lg:px-8 flex flex-col gap-5"
          >
            <span
              data-footer-v-rule
              aria-hidden="true"
              className="hidden lg:block absolute left-0 top-0 bottom-0 w-px bg-white/15"
            />
            <h3 className="font-serif text-lg font-normal text-white">
              Réception &amp; Contact
            </h3>
            <ul className="flex flex-col gap-3 text-sm text-stone-300">
              <li>
                <a
                  href={`tel:${LWILI_HOTEL_CONFIG.phone.replace(/\s+/g, '')}`}
                  className={`inline-flex items-center gap-3 py-1 tabular-nums hover:text-amber-300 transition-colors duration-200 ${focusRing}`}
                >
                  <Phone
                    aria-hidden="true"
                    className="w-4 h-4 text-amber-300/90 shrink-0"
                  />
                  <span>{LWILI_HOTEL_CONFIG.phone}</span>
                </a>
              </li>
              <li>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-3 py-1 hover:text-amber-300 transition-colors duration-200 ${focusRing}`}
                >
                  <MessageCircle
                    aria-hidden="true"
                    className="w-4 h-4 text-emerald-400 shrink-0"
                  />
                  <span>Écrire sur WhatsApp</span>
                  <span className="sr-only">
                    {' '}
                    (s’ouvre dans un nouvel onglet)
                  </span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${LWILI_HOTEL_CONFIG.email}`}
                  className={`inline-flex items-center gap-3 py-1 hover:text-amber-300 transition-colors duration-200 break-all ${focusRing}`}
                >
                  <Mail
                    aria-hidden="true"
                    className="w-4 h-4 text-amber-300/90 shrink-0"
                  />
                  <span>{LWILI_HOTEL_CONFIG.email}</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Colonne 4 : Localisation */}
          <div
            data-footer-col
            className="relative sm:col-span-2 lg:col-span-2 lg:pl-8 flex flex-col justify-between gap-5"
          >
            <span
              data-footer-v-rule
              aria-hidden="true"
              className="hidden lg:block absolute left-0 top-0 bottom-0 w-px bg-white/15"
            />
            <div>
              <h3 className="font-serif text-lg font-normal text-white mb-5">
                Nous trouver
              </h3>
              <address className="text-sm not-italic leading-relaxed text-stone-300">
                12-63 Avenue Sacré-Cœur de Dapoya
                <br />
                Ouagadougou, Burkina Faso
              </address>
              <p className="mt-3 text-xs tabular-nums text-stone-400">
                12.3821° N, 1.5220° O
              </p>
            </div>

            <a
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.1em] text-amber-300 hover:text-amber-200 underline underline-offset-4 decoration-amber-300/40 hover:decoration-amber-200 transition-colors duration-200 w-fit py-1 ${focusRing}`}
            >
              <MapPin aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              <span>Google Maps</span>
              <ArrowUpRight aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              <span className="sr-only"> (s’ouvre dans un nouvel onglet)</span>
            </a>
          </div>
        </div>

        {/* Filet horizontal animé */}
        <div
          data-footer-h-rule
          aria-hidden="true"
          className="h-px w-full bg-white/15"
        />

        {/* 3. Signature architecturale monumentale masquée (moment focal au scroll) */}
        <div className="pt-10 pb-8 flex flex-col gap-8">
          <div className="overflow-hidden py-1">
            <p
              data-footer-wordmark
              className="font-serif font-normal tracking-[-0.03em] leading-[1.02] text-white/95 select-none"
              style={{ fontSize: 'clamp(2.75rem, 8.5vw, 6rem)' }}
            >
              Hôtel <span className="text-amber-300">Lwili</span>
            </p>
          </div>

          {/* 4. Barre inférieure : droits & retour en haut */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-white/10">
            <p
              data-footer-bottom
              className="text-xs text-stone-400 tabular-nums"
            >
              © {year} Résidence Hôtel Lwili · Ouagadougou, Burkina Faso. Tous
              droits réservés.
            </p>

            <button
              data-footer-bottom
              type="button"
              onClick={scrollToTop}
              onMouseEnter={() => animateBackToTopHover(true)}
              onMouseLeave={() => animateBackToTopHover(false)}
              onFocus={() => animateBackToTopHover(true)}
              onBlur={() => animateBackToTopHover(false)}
              className={`inline-flex h-11 w-fit items-center gap-2.5 border border-white/25 hover:border-amber-300 bg-white/[0.03] px-5 text-xs font-medium uppercase tracking-[0.12em] text-stone-100 hover:text-amber-300 transition-colors duration-200 cursor-pointer rounded-none ${focusRing}`}
            >
              <span>Haut de page</span>
              <ArrowUp
                ref={topBtnArrowRef}
                aria-hidden="true"
                className="w-3.5 h-3.5 shrink-0"
              />
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
