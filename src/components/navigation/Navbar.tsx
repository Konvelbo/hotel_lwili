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
import {
  DROPDOWNS,
  MOBILE_NAV_LINKS,
  type DropdownKey,
} from "./navbar-data"
import {
  NAV_COLORS,
  animateDropdownTabSwap,
  createBarBackdropTimeline,
  createDropdownTimeline,
  createMobileDrawerTimeline,
  createNavHideTimeline,
  playCtaHover,
  playDropdownLinkHover,
  playLogoHover,
  playNavItemHover,
  prefersReducedMotion,
} from "./navbar-gsap"
import "./navbar-animations.css"

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect

interface NavbarProps {
  isVisible?: boolean
  isAnimated?: boolean
}

const HOVER_OPEN_INTENT_MS = 90
const HOVER_CLOSE_DELAY_MS = 220
const SCROLL_CLOSE_DISTANCE_PX = 80

type NavKey = "hotel" | "chambres" | "calendrier" | "services" | "ma-reservation"

export const Navbar = forwardRef<HTMLElement, NavbarProps>(function Navbar(
  { isVisible = true, isAnimated = false },
  forwardedRef,
) {
  const localRef = useRef<HTMLElement>(null)
  const navRef = (forwardedRef as React.RefObject<HTMLElement>) || localRef

  // Refs DOM + Timelines GSAP réversibles (play / reverse)
  const barRef = useRef<HTMLDivElement>(null)
  const barBgRef = useRef<HTMLDivElement>(null)
  const barWaveSvgRef = useRef<SVGSVGElement>(null)
  const barWaveFillRef = useRef<SVGPathElement>(null)
  const barWaveLineRef = useRef<SVGPathElement>(null)

  const panelRef = useRef<HTMLDivElement>(null)
  const panelBgRef = useRef<HTMLDivElement>(null)
  const panelContentRef = useRef<HTMLDivElement>(null)
  const panelWaveSvgRef = useRef<SVGSVGElement>(null)
  const panelWaveFillRef = useRef<SVGPathElement>(null)
  const panelWaveLineRef = useRef<SVGPathElement>(null)

  const logoRef = useRef<HTMLAnchorElement>(null)
  const ctaRef = useRef<HTMLAnchorElement>(null)
  const ctaFillRef = useRef<HTMLSpanElement>(null)
  const mobileDrawerRef = useRef<HTMLElement>(null)

  const navItemRefs = useRef<Record<NavKey, HTMLElement | null>>({
    hotel: null,
    chambres: null,
    calendrier: null,
    services: null,
    "ma-reservation": null,
  })
  const chevronRefs = useRef<Record<"hotel" | "chambres", SVGSVGElement | null>>({
    hotel: null,
    chambres: null,
  })

  // Timelines GSAP persistantes (toutes pilotées par `.play()` et `.reverse()`)
  const navHideTlRef = useRef<gsap.core.Timeline | null>(null)
  const barTlRef = useRef<gsap.core.Timeline | null>(null)
  const dropdownTlRef = useRef<gsap.core.Timeline | null>(null)
  const mobileTlRef = useRef<gsap.core.Timeline | null>(null)
  const prevRenderedDropdownRef = useRef<DropdownKey>(null)

  const [isHeaderHovered, setIsHeaderHovered] = useState(false)
  const [hoveredNavKey, setHoveredNavKey] = useState<NavKey | null>(null)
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
  const barDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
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
    if (barDelayTimerRef.current) {
      clearTimeout(barDelayTimerRef.current)
      barDelayTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearTimers()
      navHideTlRef.current?.kill()
      barTlRef.current?.kill()
      dropdownTlRef.current?.kill()
      mobileTlRef.current?.kill()
    }
  }, [clearTimers])

  // Création unique des timelines réversibles de la navbar (scroll hide + fond barre)
  useIsoLayoutEffect(() => {
    const reduced = prefersReducedMotion()
    if (navRef.current) {
      navHideTlRef.current?.kill()
      navHideTlRef.current = createNavHideTimeline(navRef.current, reduced)
    }
    if (barBgRef.current) {
      barTlRef.current?.kill()
      barTlRef.current = createBarBackdropTimeline(
        {
          barBg: barBgRef.current,
          barWaveSvg: barWaveSvgRef.current,
          barWaveFill: barWaveFillRef.current,
          barWaveLine: barWaveLineRef.current,
          getBarHeight: () => barRef.current?.offsetHeight ?? 76,
        },
        reduced,
      )
    }
    return () => {
      navHideTlRef.current?.kill()
      barTlRef.current?.kill()
      navHideTlRef.current = null
      barTlRef.current = null
    }
  }, [navRef])

  // Fermer les menus sur changement de route
  useEffect(() => {
    clearTimers()
    setActiveDropdown(null)
    setIsHeaderHovered(false)
    setHoveredNavKey(null)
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

  // 1. Coordination globale avec le scroll Lenis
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

  // 2. Masquage / retour réversible (`play()` / `reverse()`)
  useEffect(() => {
    const tl = navHideTlRef.current
    if (!tl) return
    if (isNavHidden) tl.play()
    else tl.reverse()
  }, [isNavHidden])

  // 3. Fond liquide de la barre principale réversible (`play()` / `reverse()`)
  //    Reste plein tant que le dropdown n'a pas fini son `reverse()` complet !
  const wantsBarBackdrop =
    isHeaderHovered ||
    isScrolled ||
    Boolean(activeDropdown) ||
    Boolean(renderedDropdown) ||
    mobileMenuOpen ||
    renderedMobile

  useEffect(() => {
    const tl = barTlRef.current
    if (!tl) return
    if (wantsBarBackdrop) tl.play()
    else tl.reverse()
  }, [wantsBarBackdrop])

  // 4. Dropdown réversible :
  //    - Ouverture : attend brièvement que la barre s'installe puis `dropdownTl.play()`
  //    - Fermeture : `dropdownTl.reverse()` rembobine en miroir exact, puis démonte le panneau
  //      (ce qui déclenche ensuite `barTl.reverse()` si la souris a quitté la navbar)
  useEffect(() => {
    if (activeDropdown) {
      setRenderedDropdown(activeDropdown)
    }
  }, [activeDropdown])

  useIsoLayoutEffect(() => {
    if (!renderedDropdown) {
      dropdownTlRef.current?.kill()
      dropdownTlRef.current = null
      prevRenderedDropdownRef.current = null
      if (barWaveSvgRef.current) {
        barWaveSvgRef.current.style.visibility = ""
      }
      return
    }

    const panel = panelRef.current
    const panelBg = panelBgRef.current
    const panelContent = panelContentRef.current
    if (!panel || !panelBg || !panelContent) return

    const reduced = prefersReducedMotion()
    const isTabSwitch =
      prevRenderedDropdownRef.current !== null &&
      prevRenderedDropdownRef.current !== renderedDropdown &&
      Boolean(dropdownTlRef.current)

    prevRenderedDropdownRef.current = renderedDropdown

    if (isTabSwitch && activeDropdown) {
      // Recrée la timeline réversible sur les nouveaux items du nouvel onglet à progress(1)
      // pour que la fermeture `.reverse()` rembobine exactement le nouvel onglet !
      dropdownTlRef.current?.kill()
      dropdownTlRef.current = createDropdownTimeline(
        {
          panel,
          panelBg,
          panelContent,
          waveSvg: panelWaveSvgRef.current,
          waveFill: panelWaveFillRef.current,
          waveLine: panelWaveLineRef.current,
          barWaveSvg: barWaveSvgRef.current,
        },
        reduced,
        () => {
          if (!activeDropdownRef.current) {
            dropdownTlRef.current?.kill()
            dropdownTlRef.current = null
            setRenderedDropdown(null)
          }
        },
      )
      dropdownTlRef.current.progress(1).pause()
      animateDropdownTabSwap(panel, panelContent, panelWaveSvgRef.current, reduced)
      return
    }

    // Crée la timeline réversible à l'apparition du panneau
    if (!dropdownTlRef.current) {
      dropdownTlRef.current = createDropdownTimeline(
        {
          panel,
          panelBg,
          panelContent,
          waveSvg: panelWaveSvgRef.current,
          waveFill: panelWaveFillRef.current,
          waveLine: panelWaveLineRef.current,
          barWaveSvg: barWaveSvgRef.current,
        },
        reduced,
        () => {
          if (!activeDropdownRef.current) {
            dropdownTlRef.current?.kill()
            dropdownTlRef.current = null
            setRenderedDropdown(null)
          }
        },
      )
    }

    const tl = dropdownTlRef.current
    if (activeDropdown) {
      if (barDelayTimerRef.current) {
        clearTimeout(barDelayTimerRef.current)
        barDelayTimerRef.current = null
      }
      // Si la barre de navigation (1.1s) est en train de se remplir, on attend sa fin
      // exacte avant de lancer la descente du dropdown (1.1s) — coordonné sans chevauchement !
      const barTl = barTlRef.current
      const barProgress = barTl?.progress() ?? 1
      const remainingBarMs = reduced
        ? 0
        : Math.max(0, Math.round((1 - barProgress) * 1100))

      if (remainingBarMs > 40) {
        barDelayTimerRef.current = setTimeout(() => {
          if (activeDropdownRef.current) {
            dropdownTlRef.current?.play()
          }
          barDelayTimerRef.current = null
        }, remainingBarMs)
      } else {
        tl.play()
      }
    } else {
      if (barDelayTimerRef.current) {
        clearTimeout(barDelayTimerRef.current)
        barDelayTimerRef.current = null
      }
      // Si l'utilisateur quitte avant même que le dropdown ait démarré, démontage propre
      if (tl.progress() <= 0.01) {
        tl.kill()
        dropdownTlRef.current = null
        setRenderedDropdown(null)
      } else {
        tl.reverse()
      }
    }
  }, [activeDropdown, renderedDropdown])

  // 5. Tiroir mobile réversible (`play()` / `reverse()`)
  useEffect(() => {
    if (mobileMenuOpen) {
      setRenderedMobile(true)
    }
  }, [mobileMenuOpen])

  useIsoLayoutEffect(() => {
    if (!renderedMobile) {
      mobileTlRef.current?.kill()
      mobileTlRef.current = null
      return
    }
    const drawer = mobileDrawerRef.current
    if (!drawer) return

    if (!mobileTlRef.current) {
      mobileTlRef.current = createMobileDrawerTimeline(
        drawer,
        prefersReducedMotion(),
        () => {
          if (!mobileOpenRef.current) {
            mobileTlRef.current?.kill()
            mobileTlRef.current = null
            setRenderedMobile(false)
          }
        },
      )
    }

    if (mobileMenuOpen) {
      mobileTlRef.current.play()
    } else {
      mobileTlRef.current.reverse()
    }
  }, [mobileMenuOpen, renderedMobile])

  // 6. Liens & chevrons de la barre principale en `play()` / `reverse()`
  useEffect(() => {
    const keys: NavKey[] = [
      "hotel",
      "chambres",
      "calendrier",
      "services",
      "ma-reservation",
    ]
    const routeMap: Record<NavKey, string> = {
      hotel: "/",
      chambres: "/chambres",
      calendrier: "/calendrier",
      services: "/services",
      "ma-reservation": "/ma-reservation",
    }

    for (const key of keys) {
      const isDirectRoute =
        key === "calendrier" || key === "services" || key === "ma-reservation"
      const isActive =
        activeDropdown === key ||
        hoveredNavKey === key ||
        (isDirectRoute && currentPath === routeMap[key])
      const baseColor =
        !isDirectRoute && currentPath === routeMap[key]
          ? NAV_COLORS.white
          : NAV_COLORS.whiteMuted
      const chevron =
        key === "hotel" || key === "chambres" ? chevronRefs.current[key] : null
      playNavItemHover(navItemRefs.current[key], chevron, isActive, baseColor)
    }
  }, [activeDropdown, hoveredNavKey, currentPath])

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

  const handleNavEnter = (navKey: NavKey, dropdownKey: DropdownKey) => {
    cancelClose()
    if (openTimeoutRef.current) {
      clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    setIsHeaderHovered(true)
    setHoveredNavKey(navKey)

    if (dropdownKey === null) {
      setActiveDropdown(null)
      return
    }

    if (activeDropdown) {
      setActiveDropdown(dropdownKey)
      return
    }

    openTimeoutRef.current = setTimeout(
      () => {
        setActiveDropdown(dropdownKey)
        openTimeoutRef.current = null
      },
      prefersReducedMotion() ? 0 : HOVER_OPEN_INTENT_MS,
    )
  }

  const handleHeaderMouseLeave = () => {
    if (openTimeoutRef.current) {
      clearTimeout(openTimeoutRef.current)
      openTimeoutRef.current = null
    }
    setHoveredNavKey(null)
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
    setHoveredNavKey(null)
  }

  const dropdownData = renderedDropdown ? DROPDOWNS[renderedDropdown] : null
  const hideBarWaveUnderMobile = Boolean(renderedMobile)

  return (
    <header
      ref={navRef}
      onMouseEnter={handleHeaderMouseEnter}
      onMouseLeave={handleHeaderMouseLeave}
      className="lwili-nav-header fixed top-0 inset-x-0 z-40 font-sans"
      style={
        isAnimated
          ? {
              opacity: 0,
              transform: "translate3d(0, -40px, 0)",
              pointerEvents: "none",
            }
          : {
              opacity: isVisible ? 1 : 0,
              transform: isVisible
                ? "translate3d(0, 0, 0)"
                : "translate3d(0, -40px, 0)",
            }
      }
    >
      {/* Barre principale de navigation */}
      <div ref={barRef} className="relative z-10 w-full">
        {/* Fond sombre GPU + vague SVG réversible */}
        <div
          ref={barBgRef}
          aria-hidden="true"
          className="lwili-nav-bar-bg pointer-events-none absolute inset-0"
        />
        <svg
          ref={barWaveSvgRef}
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 top-0 h-5 w-full overflow-visible ${
            hideBarWaveUnderMobile ? "invisible" : ""
          }`}
          preserveAspectRatio="none"
          style={{ opacity: 0 }}
          viewBox="0 0 1440 20"
        >
          <path
            ref={barWaveFillRef}
            d="M0,0 L1440,0 L1440,0 L0,0 Z"
            fill="#0c0a09"
          />
          <path
            ref={barWaveLineRef}
            d="M0,0.5 L1440,0.5"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.2"
          />
        </svg>

        <div className="relative z-10 w-full px-5 sm:px-10 lg:px-14 py-4 sm:py-5 flex items-center justify-between">
          <Link
            ref={logoRef}
            to="/"
            data-nav-item
            onMouseEnter={() => playLogoHover(logoRef.current, true)}
            onMouseLeave={() => playLogoHover(logoRef.current, false)}
            onFocus={() => playLogoHover(logoRef.current, true)}
            onBlur={() => playLogoHover(logoRef.current, false)}
            className="font-serif text-2xl tracking-[-0.03em] font-normal"
            style={{ color: NAV_COLORS.white }}
          >
            Lwili
          </Link>

          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-8 lg:gap-10"
          >
            <button
              id="nav-btn-hotel"
              ref={(el) => {
                navItemRefs.current.hotel = el
              }}
              type="button"
              data-nav-item
              aria-expanded={activeDropdown === "hotel"}
              aria-controls="navbar-mega-menu"
              onMouseEnter={() => handleNavEnter("hotel", "hotel")}
              onMouseLeave={() => setHoveredNavKey(null)}
              onFocus={() => setHoveredNavKey("hotel")}
              onBlur={() => setHoveredNavKey(null)}
              onClick={() => handleDropdownToggleClick("hotel")}
              className="inline-flex items-center gap-1.5 text-[15px] font-medium cursor-pointer py-1"
              style={{
                color:
                  currentPath === "/" ? NAV_COLORS.white : NAV_COLORS.whiteMuted,
              }}
            >
              <span>L'Hôtel</span>
              <ChevronDown
                ref={(el) => {
                  chevronRefs.current.hotel = el
                }}
                aria-hidden="true"
                className="w-3.5 h-3.5"
                style={{ color: NAV_COLORS.chevronMuted }}
              />
            </button>

            <button
              id="nav-btn-chambres"
              ref={(el) => {
                navItemRefs.current.chambres = el
              }}
              type="button"
              data-nav-item
              aria-expanded={activeDropdown === "chambres"}
              aria-controls="navbar-mega-menu"
              onMouseEnter={() => handleNavEnter("chambres", "chambres")}
              onMouseLeave={() => setHoveredNavKey(null)}
              onFocus={() => setHoveredNavKey("chambres")}
              onBlur={() => setHoveredNavKey(null)}
              onClick={() => handleDropdownToggleClick("chambres")}
              className="inline-flex items-center gap-1.5 text-[15px] font-medium cursor-pointer py-1"
              style={{
                color:
                  currentPath === "/chambres"
                    ? NAV_COLORS.white
                    : NAV_COLORS.whiteMuted,
              }}
            >
              <span>Chambres &amp; Suites</span>
              <ChevronDown
                ref={(el) => {
                  chevronRefs.current.chambres = el
                }}
                aria-hidden="true"
                className="w-3.5 h-3.5"
                style={{ color: NAV_COLORS.chevronMuted }}
              />
            </button>

            <Link
              ref={(el) => {
                navItemRefs.current.calendrier = el
              }}
              to="/calendrier"
              data-nav-item
              onMouseEnter={() => handleNavEnter("calendrier", null)}
              onMouseLeave={() => setHoveredNavKey(null)}
              onFocus={() => setHoveredNavKey("calendrier")}
              onBlur={() => setHoveredNavKey(null)}
              className={`text-[15px] py-1 ${
                currentPath === "/calendrier" ? "font-semibold" : "font-medium"
              }`}
              style={{
                color:
                  currentPath === "/calendrier"
                    ? NAV_COLORS.amberActive
                    : NAV_COLORS.whiteMuted,
              }}
            >
              Calendrier
            </Link>

            <Link
              ref={(el) => {
                navItemRefs.current.services = el
              }}
              to="/services"
              data-nav-item
              onMouseEnter={() => handleNavEnter("services", null)}
              onMouseLeave={() => setHoveredNavKey(null)}
              onFocus={() => setHoveredNavKey("services")}
              onBlur={() => setHoveredNavKey(null)}
              className={`text-[15px] py-1 ${
                currentPath === "/services" ? "font-semibold" : "font-medium"
              }`}
              style={{
                color:
                  currentPath === "/services"
                    ? NAV_COLORS.amberActive
                    : NAV_COLORS.whiteMuted,
              }}
            >
              Services &amp; FAQ
            </Link>

            <Link
              ref={(el) => {
                navItemRefs.current["ma-reservation"] = el
              }}
              to="/ma-reservation"
              data-nav-item
              onMouseEnter={() => handleNavEnter("ma-reservation", null)}
              onMouseLeave={() => setHoveredNavKey(null)}
              onFocus={() => setHoveredNavKey("ma-reservation")}
              onBlur={() => setHoveredNavKey(null)}
              className={`text-[15px] py-1 ${
                currentPath === "/ma-reservation"
                  ? "font-semibold"
                  : "font-medium"
              }`}
              style={{
                color:
                  currentPath === "/ma-reservation"
                    ? NAV_COLORS.amberActive
                    : NAV_COLORS.whiteMuted,
              }}
            >
              Ma réservation
            </Link>
          </nav>

          <div data-nav-item className="flex items-center gap-3">
            <Link
              ref={ctaRef}
              to="/reservation"
              onMouseEnter={() =>
                playCtaHover(ctaRef.current, ctaFillRef.current, true)
              }
              onMouseLeave={() =>
                playCtaHover(ctaRef.current, ctaFillRef.current, false)
              }
              onFocus={() =>
                playCtaHover(ctaRef.current, ctaFillRef.current, true)
              }
              onBlur={() =>
                playCtaHover(ctaRef.current, ctaFillRef.current, false)
              }
              className="lwili-nav-cta inline-flex h-10 items-center border bg-white/10 px-4 text-xs font-medium uppercase tracking-[0.12em] text-white rounded-none"
            >
              <span
                ref={ctaFillRef}
                aria-hidden="true"
                className="lwili-nav-cta-fill"
              />
              <span>Réserver</span>
            </Link>

            <button
              type="button"
              aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="navbar-mobile-drawer"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex md:hidden h-11 w-11 items-center justify-center border border-white/20 bg-white/5 text-white hover:bg-white/15 cursor-pointer rounded-none"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* MEGA-MENU DESKTOP : 100 % GSAP `ease` + `.play()` / `.reverse()` */}
      {renderedDropdown && dropdownData && (
        <div
          id="navbar-mega-menu"
          ref={panelRef}
          className="relative hidden md:block pt-8 pb-12"
          onMouseEnter={() => {
            cancelClose()
            setIsHeaderHovered(true)
          }}
          onMouseLeave={handleHeaderMouseLeave}
        >
          <div
            ref={panelBgRef}
            aria-hidden="true"
            className="lwili-nav-panel-bg pointer-events-none absolute inset-0 border-t border-white/10"
          />
          <svg
            ref={panelWaveSvgRef}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 h-10 w-full overflow-visible"
            preserveAspectRatio="none"
            style={{ opacity: 0 }}
            viewBox="0 0 1440 40"
          >
            <path
              ref={panelWaveFillRef}
              d="M0,0 L1440,0 L1440,0 L0,0 Z"
              fill="#0c0a09"
            />
            <path
              ref={panelWaveLineRef}
              d="M0,0.5 L1440,0.5"
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1.2"
            />
          </svg>

          <div
            ref={panelContentRef}
            className="relative z-10 max-w-7xl mx-auto px-8 sm:px-14 grid grid-cols-1 md:grid-cols-12 gap-12 items-start"
          >
            <div className="md:col-span-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-8">
                {dropdownData.links.map((item, idx) => (
                  <Link
                    key={`${renderedDropdown}-${idx}`}
                    data-gsap-item
                    to={item.href}
                    onClick={closeAfterNavigate}
                    onMouseEnter={(e) =>
                      playDropdownLinkHover(e.currentTarget, true)
                    }
                    onMouseLeave={(e) =>
                      playDropdownLinkHover(e.currentTarget, false)
                    }
                    onFocus={(e) =>
                      playDropdownLinkHover(e.currentTarget, true)
                    }
                    onBlur={(e) =>
                      playDropdownLinkHover(e.currentTarget, false)
                    }
                    className="lwili-dropdown-link block py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        data-dd-title
                        className="lwili-dropdown-title text-base font-serif"
                      >
                        {item.title}
                      </span>
                      <ArrowUpRight
                        data-dd-arrow
                        className="lwili-dropdown-arrow w-4 h-4 shrink-0"
                      />
                    </div>
                    {item.desc && (
                      <span
                        data-dd-desc
                        className="lwili-dropdown-desc text-xs block mt-1 font-sans"
                      >
                        {item.desc}
                      </span>
                    )}
                    <span aria-hidden="true" className="lwili-dropdown-track" />
                    <span
                      aria-hidden="true"
                      data-dd-bar
                      className="lwili-dropdown-bar"
                    />
                  </Link>
                ))}
              </div>
            </div>

            <div
              key={`${renderedDropdown}-card`}
              data-gsap-item
              className="md:col-span-5 flex justify-end"
            >
              <Link
                to={dropdownData.card.href}
                data-dd-card
                onClick={closeAfterNavigate}
                onMouseEnter={(e) =>
                  playDropdownLinkHover(e.currentTarget, true)
                }
                onMouseLeave={(e) =>
                  playDropdownLinkHover(e.currentTarget, false)
                }
                onFocus={(e) => playDropdownLinkHover(e.currentTarget, true)}
                onBlur={(e) => playDropdownLinkHover(e.currentTarget, false)}
                className="lwili-dropdown-link block w-full max-w-sm rounded-none overflow-hidden bg-stone-900 border border-white/15 p-4"
              >
                <div className="relative w-full h-44 rounded-none overflow-hidden mb-3.5">
                  <img
                    data-dd-img
                    src={dropdownData.card.image}
                    alt={dropdownData.card.title}
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
                  <span className="absolute bottom-2.5 left-3 text-[11px] font-sans uppercase tracking-wider text-white bg-[#0c0a09]/90 px-2.5 py-0.5 rounded-none border border-white/15">
                    {dropdownData.card.category}
                  </span>
                </div>
                <p
                  data-dd-title
                  className="lwili-dropdown-title text-base font-serif leading-snug mb-2"
                >
                  {dropdownData.card.title}
                </p>
                <div className="inline-flex items-center gap-1.5 text-xs font-sans">
                  <span data-dd-desc className="lwili-dropdown-desc">
                    {dropdownData.card.linkText}
                  </span>
                  <ArrowUpRight
                    data-dd-arrow
                    className="lwili-dropdown-arrow w-3.5 h-3.5"
                  />
                </div>
                <span
                  aria-hidden="true"
                  data-dd-bar
                  className="lwili-dropdown-bar"
                />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* TIROIR MOBILE (< 768px) : réversible `play()` / `reverse()` */}
      {renderedMobile && (
        <nav
          id="navbar-mobile-drawer"
          ref={mobileDrawerRef}
          aria-label="Navigation mobile"
          className="relative md:hidden border-t border-white/15 bg-[#0c0a09] px-5 pt-2 pb-6 space-y-2"
        >
          {MOBILE_NAV_LINKS.map((item) => {
            const isActive = currentPath === item.href
            return (
              <Link
                key={item.href}
                to={item.href}
                data-mobile-item
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between border-b border-white/10 py-3.5"
                style={{
                  color: isActive ? NAV_COLORS.amberActive : NAV_COLORS.white,
                }}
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

          <div data-mobile-item className="pt-4">
            <Link
              to="/reservation"
              onClick={() => setMobileMenuOpen(false)}
              className="flex h-12 w-full items-center justify-center gap-2 bg-[#b45309] text-white text-xs font-medium uppercase tracking-[0.12em] hover:bg-[#92400e] rounded-none"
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
