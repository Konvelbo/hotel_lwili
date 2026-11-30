import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger)
}

// useLayoutEffect côté client (pas de flash), useEffect côté serveur (pas d'avertissement SSR)
const useIsoLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect

const NAV_LINKS = [
  { to: '/', label: 'Accueil', exact: true },
  { to: '/chambres', label: 'Chambres', exact: false },
  { to: '/reservation', label: 'Réservation', exact: false },
] as const

const MAPS_URL = 'https://maps.app.goo.gl/pE97WgfGiC9Wj8W1A'

const focusRing =
  'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent'

export const Footer = () => {
  const year = new Date().getFullYear()
  const footerRef = useRef<HTMLElement>(null)

  // Recrée l'animation à chaque changement de page : la hauteur du contenu
  // change, donc la position du footer aussi.
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  useIsoLayoutEffect(() => {
    const root = footerRef.current
    if (!root) return

    const mm = gsap.matchMedia()

    // Désactivé si la personne a demandé de réduire les animations
    mm.add(
      '(prefers-reduced-motion: no-preference)',
      () => {
        gsap.from(root.querySelectorAll('[data-fade]'), {
          opacity: 0,
          duration: 0.9,
          ease: 'power2.out',
          stagger: 0.07,
          scrollTrigger: {
            trigger: root,
            start: 'top 95%',

            // enter: joue | leave: rien | enterBack: rien | leaveBack: reverse
            toggleActions: 'play none none reverse',
            refreshPriority: -1, // calculé après les sections épinglées (parallax)
          },
        })
      },
      root,
    )

    return () => mm.revert()
  }, [pathname])

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  return (
    <footer
      ref={footerRef}
      className="relative z-20 bg-primary font-sans text-primary-foreground"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-12 pt-16 pb-8">
        <div className="grid gap-12 md:grid-cols-[1.6fr_1fr_1fr]">
          {/* Marque */}
          <div>
            <span
              data-fade
              className="block font-serif text-4xl sm:text-5xl leading-tight"
            >
              Hôtel Lwili
            </span>
            <p
              data-fade
              className="mt-5 max-w-xs font-serif text-sm leading-relaxed text-primary-foreground/75"
            >
              Bungalows en terre crue, jardins ombragés et chambres de charme au
              cœur de Dapoya.
            </p>
          </div>

          {/* Navigation */}
          <nav
            aria-label="Pied de page"
            className="md:border-l md:border-primary-foreground/20 md:pl-10"
          >
            <h2 data-fade className="mb-5 font-serif text-lg">
              Explorer
            </h2>
            <ul className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <li key={item.to} data-fade>
                  <Link
                    to={item.to}
                    activeOptions={{ exact: item.exact }}
                    className={`group inline-flex items-center gap-3 py-1 text-sm text-primary-foreground/80 transition-colors hover:text-primary-foreground data-[status=active]:text-accent ${focusRing}`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 bg-accent opacity-0 transition-opacity group-hover:opacity-100 group-data-[status=active]:opacity-100"
                    />
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Localisation */}
          <div className="md:border-l md:border-primary-foreground/20 md:pl-10">
            <h2 data-fade className="mb-5 font-serif text-lg">
              Nous trouver
            </h2>
            <address
              data-fade
              className="text-sm not-italic leading-relaxed text-primary-foreground/80"
            >
              12-63 Avenue Sacré-Cœur de Dapoya
              <br />
              Ouagadougou, Burkina Faso
            </address>
            <p
              data-fade
              className="mt-4 font-sans text-xs tabular-nums text-primary-foreground/85"
            >
              GPS 12.3821° N, 1.5220° O
            </p>
            <a
              data-fade
              href={MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-3 inline-block text-sm text-primary-foreground underline decoration-primary-foreground/40 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent ${focusRing}`}
            >
              Voir sur la carte
              <span className="sr-only"> (s’ouvre dans un nouvel onglet)</span>
            </a>
          </div>
        </div>

        {/* Barre du bas */}
        <div className="mt-16 flex flex-col gap-6 border-t border-primary-foreground/20 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p data-fade className="font-sans text-xs text-primary-foreground/85">
            © {year} Hôtel Lwili. Tous droits réservés.
          </p>
          <button
            data-fade
            type="button"
            onClick={scrollToTop}
            className={`inline-flex w-fit items-center gap-3 bg-background px-4 py-2.5 font-mono text-xs text-foreground transition-colors hover:bg-accent ${focusRing}`}
          >
            Haut de page
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  )
}
