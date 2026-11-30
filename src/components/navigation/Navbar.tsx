import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  forwardRef,
} from "react"
import { Link, useRouterState } from "@tanstack/react-router"
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react"
import gsap from "gsap"
import {
  DROPDOWNS,
  MOBILE_NAV_LINKS,
  type DropdownKey,
} from "./navbar-data"
import { LiquidBackdrop } from "./navbar-liquid"
import "./navbar-animations.css"

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect

interface NavbarProps {
  isVisible?: boolean
  isAnimated?: boolean
}

/**
 * Navbar « eau qui coule » :
 * 1) Le fond d'encre coule depuis le haut et remplit la barre (vague douce, 0.8s).
 * 2) Sans s'arrêter, l'eau déborde dans le menu déroulant (vague plus ample, 1.35s).
 * 3) Chaque lien du menu apparaît précisément quand le front de la vague passe sous lui.
 * 4) Au scroll, la barre se remplit avec la même vague ; à la fermeture, l'eau reflue plus vite.
 */
const HOVER_OPEN_INTENT_MS = 110
const HOVER_CLOSE_DELAY_MS = 220
const SCROLL_CLOSE_DISTANCE_PX = 80

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export const Navbar = forwardRef<HTMLElement, NavbarProps>(function Navbar(
  { isVisible = true, isAnimated = false },
  forwardedRef,
) {
  const localRef = useRef<HTMLElement>(null)
  const navRef = (forwardedRef as React.RefObject<HTMLElement>) || localRef
  const barRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const mobileDrawerRef = useRef<HTMLElement>(null)
  const inkRef = useRef<HTMLDivElement>(null)
  const crestRef = useRef<HTMLDivElement>(null)
  const liquidRef = useRef<LiquidBackdrop | null>(null)

  const [isHeaderHovered, setIsHeaderHovered] = useState(false)
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey>(null)
  const [renderedDropdown, setRenderedDropdown] = useState<DropdownKey>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [renderedMobile, setRenderedMobile] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isNavHidden, setIsNavHidden] = useState(false)

  const lastScrollY = useRef(0)
  const scrollAtOpenRef = useRef(0)
  const openTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeDropdownRef = useRef<DropdownKey>(activeDropdown)
  const renderedDropdownRef = useRef<DropdownKey>(renderedDropdown)
  const mobileOpenRef = useRef(mobileMenuOpen)
  activeDropdownRef.current = activeDropdown
  renderedDropdownRef.current = renderedDropdown
  mobileOpenRef.current = mobileMenuOpen

  const routerState = useRouterState()
  const currentPath = routerState.location.pathname

  const clearTimers = useCallback(() => {
    if (openTimeoutRef.current) {
      clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
  }, [])

  // Moteur liquide (créé une fois, zéro coût au repos)
  useIsoLayoutEffect(() => {
    if (!inkRef.current || !crestRef.current) return
    liquidRef.current = new LiquidBackdrop(inkRef.current, crestRef.current)
    return () => {
      liquidRef.current?.destroy()
      liquidRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  // Fermer les menus sur changement de route
  useEffect(() => {
    clearTimers()
    setActiveDropdown(null)
    setIsHeaderHovered(false)
    setMobileMenuOpen(false)
  }, [currentPath, clearTimers])

  // Fermer les menus à la touche Échap
  useEffect(() => {
    if (!activeDropdown && !mobileMenuOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clearTimers()
        setActiveDropdown(null)
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [activeDropdown, mobileMenuOpen, clearTimers])

  // Mémorise la position de scroll à l'ouverture du menu
  useEffect(() => {
    if (activeDropdown) {
      scrollAtOpenRef.current = window.scrollY
    }
  }, [activeDropdown])

  // Scroll (Lenis pilote window.scrollY) : remplissage de la barre, masquage doux,
  // et reflux automatique du menu si le visiteur reprend sa lecture
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY
      setIsScrolled(currentScrollY > 20)

      if (
        activeDropdownRef.current &&
        Math.abs(currentScrollY - scrollAtOpenRef.current) >
          SCROLL_CLOSE_DISTANCE_PX
      ) {
        clearTimers()
        setActiveDropdown(null)
      }

      if (
        currentScrollY <= 40 ||
        activeDropdownRef.current ||
        renderedDropdownRef.current ||
        mobileOpenRef.current
      ) {
        setIsNavHidden(false)
        lastScrollY.current = currentScrollY
        return
      }

      const diff = currentScrollY - lastScrollY.current
      if (diff > 8 && currentScrollY > 80) {
        setIsNavHidden(true)
      } else if (diff < -6) {
        setIsNavHidden(false)
      }
      lastScrollY.current = currentScrollY
    }

    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [clearTimers])

  // Masquage / retour de la navbar accordé à l'inertie exponentielle de Lenis
  useEffect(() => {
    if (!navRef.current) return
    const reduced = prefersReducedMotion()
    gsap.to(navRef.current, {
      yPercent: isNavHidden ? -105 : 0,
      duration: reduced ? 0.14 : isNavHidden ? 0.7 : 0.9,
      ease: isNavHidden ? "power3.inOut" : "expo.out",
      force3D: true,
      overwrite: "auto",
    })
  }, [isNavHidden, navRef])

  // Chef d'orchestre : calcule le niveau d'eau voulu et fait couler / refluer le fond
  useIsoLayoutEffect(() => {
    // Monte d'abord le panneau (transparent) pour pouvoir mesurer sa hauteur avant la coulée
    if (activeDropdown && renderedDropdown !== activeDropdown) {
      setRenderedDropdown(activeDropdown)
      return
    }
    if (mobileMenuOpen && !renderedMobile) {
      setRenderedMobile(true)
      return
    }

    const liquid = liquidRef.current
    const header = navRef.current
    const bar = barRef.current
    if (!liquid || !header || !bar) return

    const reduced = prefersReducedMotion()
    const barLevel = bar.offsetHeight
    const panelOpen = Boolean(activeDropdown) || mobileMenuOpen
    const wantsBar = isHeaderHovered || isScrolled || panelOpen

    const maskEl = renderedDropdown
      ? panelRef.current
      : renderedMobile
        ? mobileDrawerRef.current
        : null
    liquid.setMask(maskEl, barLevel)

    const items = Array.from(
      header.querySelectorAll<HTMLElement>("[data-liquid-item]"),
    )
    liquid.setItems(items, header.getBoundingClientRect().top, reduced)

    const target = panelOpen ? header.offsetHeight : wantsBar ? barLevel : 0

    liquid.flowTo(target, {
      barLevel,
      reduced,
      onComplete: () => {
        // Le panneau n'est démonté qu'une fois l'eau entièrement retirée
        if (!activeDropdownRef.current) setRenderedDropdown(null)
        if (!mobileOpenRef.current) setRenderedMobile(false)
      },
    })
  }, [
    activeDropdown,
    renderedDropdown,
    mobileMenuOpen,
    renderedMobile,
    isHeaderHovered,
    isScrolled,
    navRef,
  ])

  const cancelClose = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
  }

  const handleHeaderMouseEnter = () => {
    cancelClose()
    setIsHeaderHovered(true)
  }

  const handleMouseEnter = (key: DropdownKey) => {
    cancelClose()
    if (openTimeoutRef.current) {
      clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    setIsHeaderHovered(true)

    if (key === null) {
      setActiveDropdown(null)
      return
    }

    // Menu déjà ouvert : bascule immédiate, l'eau s'ajuste à la nouvelle hauteur
    if (activeDropdown) {
      setActiveDropdown(key)
      return
    }

    // Petite intention de survol pour ne pas déclencher la coulée au simple passage
    openTimeoutRef.current = setTimeout(
      () => {
        setActiveDropdown(key)
        openTimeoutRef.current = null
      },
      prefersReducedMotion() ? 0 : HOVER_OPEN_INTENT_MS,
    )
  }

  const handleMouseLeave = () => {
    if (openTimeoutRef.current) {
      clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    closeTimeoutRef.current = setTimeout(() => {
      setActiveDropdown(null)
      setIsHeaderHovered(false)
      closeTimeoutRef.current = null
    }, HOVER_CLOSE_DELAY_MS)
  }

  const handleDropdownToggleClick = (key: Exclude<DropdownKey, null>) => {
    clearTimers()
    setIsHeaderHovered(true)
    setActiveDropdown((prev) => (prev === key ? null : key))
  }

  const closeAfterNavigate = () => {
    clearTimers()
    setActiveDropdown(null)
  }

  const dropdownData = renderedDropdown ? DROPDOWNS[renderedDropdown] : null

  return (
    <header
      ref={navRef}
      onMouseEnter={handleHeaderMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="lwili-nav-header fixed top-0 inset-x-0 z-40 font-sans"
      style={
        isAnimated
          ? {
              opacity: 0,
              transform: "translate3d(0, -70px, 0)",
              pointerEvents: "none",
            }
          : {
              opacity: isVisible ? 1 : 0,
              transform: isVisible
                ? "translate3d(0, 0, 0)"
                : "translate3d(0, -70px, 0)",
            }
      }
    >
      {/* Fond liquide : crête translucide + encre, bord inférieur en vague */}
      <div
        aria-hidden="true"
        className="lwili-liquid pointer-events-none absolute inset-x-0 top-0"
      >
        <div ref={crestRef} className="lwili-liquid-crest absolute inset-0" />
        <div ref={inkRef} className="lwili-liquid-ink absolute inset-0" />
      </div>

      {/* Barre principale de navigation */}
      <div
        ref={barRef}
        className="relative w-full px-5 sm:px-10 lg:px-14 py-4 sm:py-5 flex items-center justify-between"
      >
        <Link
          to="/"
          data-nav-item
          className="lwili-nav-logo text-white font-serif text-2xl tracking-[-0.03em] font-normal hover:text-amber-300"
        >
          Lwili
        </Link>

        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-8 lg:gap-10"
        >
          <button
            id="nav-btn-hotel"
            type="button"
            data-nav-item
            aria-expanded={activeDropdown === "hotel"}
            aria-controls="navbar-mega-menu"
            onMouseEnter={() => handleMouseEnter("hotel")}
            onClick={() => handleDropdownToggleClick("hotel")}
            className={`lwili-nav-btn group inline-flex items-center gap-1.5 text-[15px] font-medium cursor-pointer py-1 ${
              activeDropdown === "hotel"
                ? "text-amber-400"
                : currentPath === "/"
                  ? "text-white hover:text-amber-300"
                  : "text-white/85 hover:text-amber-200"
            }`}
          >
            <span>L'Hôtel</span>
            <ChevronDown
              aria-hidden="true"
              className={`lwili-nav-chevron w-3.5 h-3.5 ${
                activeDropdown === "hotel"
                  ? "rotate-180 text-amber-400"
                  : "text-white/70 group-hover:text-amber-300"
              }`}
            />
          </button>

          <button
            id="nav-btn-chambres"
            type="button"
            data-nav-item
            aria-expanded={activeDropdown === "chambres"}
            aria-controls="navbar-mega-menu"
            onMouseEnter={() => handleMouseEnter("chambres")}
            onClick={() => handleDropdownToggleClick("chambres")}
            className={`lwili-nav-btn group inline-flex items-center gap-1.5 text-[15px] font-medium cursor-pointer py-1 ${
              activeDropdown === "chambres"
                ? "text-amber-400"
                : currentPath === "/chambres"
                  ? "text-white hover:text-amber-300"
                  : "text-white/85 hover:text-amber-200"
            }`}
          >
            <span>Chambres &amp; Suites</span>
            <ChevronDown
              aria-hidden="true"
              className={`lwili-nav-chevron w-3.5 h-3.5 ${
                activeDropdown === "chambres"
                  ? "rotate-180 text-amber-400"
                  : "text-white/70 group-hover:text-amber-300"
              }`}
            />
          </button>

          <Link
            to="/calendrier"
            data-nav-item
            onMouseEnter={() => handleMouseEnter(null)}
            className={`lwili-nav-btn text-[15px] font-medium py-1 ${
              currentPath === "/calendrier"
                ? "text-amber-400 font-semibold"
                : "text-white/85 hover:text-amber-200"
            }`}
          >
            Calendrier
          </Link>

          <Link
            to="/services"
            data-nav-item
            onMouseEnter={() => handleMouseEnter(null)}
            className={`lwili-nav-btn text-[15px] font-medium py-1 ${
              currentPath === "/services"
                ? "text-amber-400 font-semibold"
                : "text-white/85 hover:text-amber-200"
            }`}
          >
            Services &amp; FAQ
          </Link>

          <Link
            to="/ma-reservation"
            data-nav-item
            onMouseEnter={() => handleMouseEnter(null)}
            className={`lwili-nav-btn text-[15px] font-medium py-1 ${
              currentPath === "/ma-reservation"
                ? "text-amber-400 font-semibold"
                : "text-white/85 hover:text-amber-200"
            }`}
          >
            Ma réservation
          </Link>
        </nav>

        <div data-nav-item className="flex items-center gap-3">
          <Link
            to="/reservation"
            className="lwili-nav-cta inline-flex h-10 items-center border border-white/25 bg-white/10 px-4 text-xs font-medium uppercase tracking-[0.12em] text-white rounded-none"
          >
            Réserver
          </Link>

          <button
            type="button"
            aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="navbar-mobile-drawer"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex md:hidden h-11 w-11 items-center justify-center border border-white/20 bg-white/5 text-white hover:bg-white/15 transition-colors cursor-pointer rounded-none"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* MEGA-MENU DESKTOP : rempli par l'eau, ses liens émergent au passage de la vague */}
      {renderedDropdown && dropdownData && (
        <div
          id="navbar-mega-menu"
          ref={panelRef}
          className="relative hidden md:block overflow-hidden pt-8 pb-12"
          onMouseEnter={() => {
            cancelClose()
            setIsHeaderHovered(true)
          }}
          onMouseLeave={handleMouseLeave}
        >
          <div className="max-w-7xl mx-auto px-8 sm:px-14 grid grid-cols-1 md:grid-cols-12 gap-12 items-start">
            <div className="md:col-span-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-8">
                {dropdownData.links.map((item, idx) => (
                  <Link
                    key={`${renderedDropdown}-${idx}`}
                    data-liquid-item
                    to={item.href}
                    onClick={closeAfterNavigate}
                    className="lwili-dropdown-link group block py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="lwili-dropdown-title text-base font-serif">
                        {item.title}
                      </span>
                      <ArrowUpRight className="lwili-dropdown-arrow w-4 h-4 shrink-0" />
                    </div>
                    {item.desc && (
                      <span className="lwili-dropdown-desc text-xs block mt-1 font-sans">
                        {item.desc}
                      </span>
                    )}
                    <span aria-hidden="true" className="lwili-dropdown-track" />
                    <span aria-hidden="true" className="lwili-dropdown-bar" />
                  </Link>
                ))}
              </div>
            </div>

            <div
              key={`${renderedDropdown}-card`}
              data-liquid-item
              className="md:col-span-5 flex justify-end"
            >
              <Link
                to={dropdownData.card.href}
                onClick={closeAfterNavigate}
                className="lwili-dropdown-link lwili-dropdown-card group block w-full max-w-sm rounded-none overflow-hidden bg-stone-900 border border-white/15 hover:border-amber-500/50 p-4"
              >
                <div className="relative w-full h-44 rounded-none overflow-hidden mb-3.5">
                  <img
                    src={dropdownData.card.image}
                    alt={dropdownData.card.title}
                    decoding="async"
                    className="lwili-dropdown-card-img w-full h-full object-cover group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
                  <span className="absolute bottom-2.5 left-3 text-[11px] font-sans uppercase tracking-wider text-white bg-[#0c0a09]/90 px-2.5 py-0.5 rounded-none border border-white/15">
                    {dropdownData.card.category}
                  </span>
                </div>
                <p className="lwili-dropdown-title text-base font-serif leading-snug mb-2">
                  {dropdownData.card.title}
                </p>
                <div className="inline-flex items-center gap-1.5 text-xs font-sans">
                  <span className="lwili-dropdown-desc">
                    {dropdownData.card.linkText}
                  </span>
                  <ArrowUpRight className="lwili-dropdown-arrow w-3.5 h-3.5" />
                </div>
                <span aria-hidden="true" className="lwili-dropdown-bar" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* TIROIR MOBILE (< 768px) : même coulée liquide */}
      {renderedMobile && (
        <nav
          id="navbar-mobile-drawer"
          ref={mobileDrawerRef}
          aria-label="Navigation mobile"
          className="relative md:hidden px-5 pt-2 pb-6 space-y-2"
        >
          {MOBILE_NAV_LINKS.map((item) => {
            const isActive = currentPath === item.href
            return (
              <Link
                key={item.href}
                to={item.href}
                data-liquid-item
                onClick={() => setMobileMenuOpen(false)}
                className={`lwili-mobile-link flex items-center justify-between border-b border-white/10 py-3.5 ${
                  isActive ? "text-amber-400" : "text-white hover:text-amber-300"
                }`}
              >
                <div>
                  <span className="block font-serif text-lg font-normal">
                    {item.title}
                  </span>
                  <span className="block font-sans text-xs text-stone-300 mt-0.5">
                    {item.desc}
                  </span>
                </div>
                <ArrowUpRight className="w-4 h-4 shrink-0 text-stone-300" />
              </Link>
            )
          })}

          <div data-liquid-item className="pt-4">
            <Link
              to="/reservation"
              onClick={() => setMobileMenuOpen(false)}
              className="flex h-12 w-full items-center justify-center gap-2 bg-[#b45309] text-white text-xs font-medium uppercase tracking-[0.12em] hover:bg-[#92400e] transition-colors rounded-none"
            >
              <span>Réserver un séjour directement</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
})
