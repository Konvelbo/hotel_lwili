import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  forwardRef,
} from "react"
import gsap from "gsap"
import { Link, useRouterState } from "@tanstack/react-router"
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react"
import {
  DROPDOWNS,
  MOBILE_NAV_LINKS,
  type DropdownKey,
} from "./navbar-data"

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect

interface NavbarProps {
  isVisible?: boolean
  isAnimated?: boolean
}

const NAV_DURATION = 1.1
const NAV_EASE = "power2.inOut"
const HOVER_OPEN_DELAY_MS = 65
const HOVER_CLOSE_DELAY_MS = 180
const SCROLL_CLOSE_DISTANCE_PX = 80

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/**
 * Courbe liquide SVG continue (C + S cubique = continuité C1 mathématique sans angle).
 * S'ondine doucement pendant la coulée et redevient parfaitement droite à l'arrêt.
 */
function paintSvgWave(
  fillPath: SVGPathElement | null,
  linePath: SVGPathElement | null,
  amp: number,
  phase: number,
) {
  if (!fillPath && !linePath) return

  if (amp < 0.35) {
    if (fillPath) fillPath.setAttribute("d", "M0,0 L1440,0 L1440,0 L0,0 Z")
    if (linePath) linePath.setAttribute("d", "M0,0.5 L1440,0.5")
    return
  }

  const c1 = Math.max(0, amp * (0.86 + 0.24 * Math.sin(phase)))
  const mid = Math.max(0, amp * (0.58 + 0.22 * Math.cos(phase * 1.12)))
  const c2 = Math.max(0, mid + amp * 0.28 * Math.sin(phase + 1.15))
  const c3 = Math.max(0, amp * (0.78 + 0.24 * Math.sin(phase + 2.25)))
  const curve = `C240,${c1.toFixed(1)} 480,${c2.toFixed(1)} 720,${mid.toFixed(1)} S1200,${c3.toFixed(1)} 1440,0`

  if (fillPath) fillPath.setAttribute("d", `M0,0 ${curve} L1440,0 Z`)
  if (linePath) linePath.setAttribute("d", `M0,0.5 ${curve}`)
}

export const Navbar = forwardRef<HTMLElement, NavbarProps>(function Navbar(
  { isVisible = true, isAnimated = false },
  forwardedRef,
) {
  const localRef = useRef<HTMLElement>(null)
  const navRef = (forwardedRef as React.RefObject<HTMLElement>) || localRef

  // Wrapper interne animé au scroll (laisse <header> libre pour HeroSection)
  const navShellRef = useRef<HTMLDivElement>(null)

  // Rideau liquide UNIQUE (z-0) qui coule sans couture de y=0 -> barre -> dropdown
  const curtainBgRef = useRef<HTMLDivElement>(null)
  const curtainWaveSvgRef = useRef<SVGSVGElement>(null)
  const curtainWaveFillRef = useRef<SVGPathElement>(null)
  const curtainWaveLineRef = useRef<SVGPathElement>(null)

  // Barre principale & mega-menu desktop (toujours monté en absolute top-full)
  const barRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelDividerRef = useRef<HTMLDivElement>(null)
  const panelContentRef = useRef<HTMLDivElement>(null)
  const mobileDrawerRef = useRef<HTMLElement>(null)

  // Timelines & tweens GSAP (tous en 1.1s + ease power2.inOut + reverse)
  const hideTlRef = useRef<gsap.core.Timeline | null>(null)
  const waterTweenRef = useRef<gsap.core.Tween | null>(null)
  const itemsTlRef = useRef<gsap.core.Timeline | null>(null)
  const mobileTlRef = useRef<gsap.core.Timeline | null>(null)

  // Hauteur courante du rideau d'eau en pixels (pour des transitions 100 % interruptibles)
  const waterYRef = useRef(0)

  const [isHeaderHovered, setIsHeaderHovered] = useState(false)
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey>(null)
  const [displayDropdown, setDisplayDropdown] = useState<
    Exclude<DropdownKey, null>
  >("hotel")
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [renderedMobile, setRenderedMobile] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isNavHidden, setIsNavHidden] = useState(false)

  const lastScrollYRef = useRef(0)
  const scrollAtOpenRef = useRef(0)
  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const activeDropdownRef = useRef<DropdownKey>(activeDropdown)
  const mobileOpenRef = useRef(mobileMenuOpen)
  const prevDisplayTabRef = useRef<Exclude<DropdownKey, null>>(displayDropdown)

  activeDropdownRef.current = activeDropdown
  mobileOpenRef.current = mobileMenuOpen

  const routerState = useRouterState()
  const currentPath = routerState.location.pathname

  const clearTimers = useCallback(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  /**
   * Peint le rideau liquide unique à la hauteur `y` (px) et synchronise :
   * - le fond noir GPU (`scaleY: y` sur un élément de 1px),
   * - la vague SVG C1 collée exactement à `y - 1.5`,
   * - le masque GPU `inset` du contenu du dropdown (zéro débordement sous la vague).
   */
  const renderWaterAt = useCallback(
    (y: number, waveAmp: number, phase: number) => {
      waterYRef.current = y
      const barHeight = barRef.current?.offsetHeight || 76
      const panel = panelRef.current
      const panelHeight = panel?.offsetHeight || 360

      if (curtainBgRef.current) {
        gsap.set(curtainBgRef.current, {
          scaleY: Math.max(0, y),
          opacity: y > 0.5 ? 1 : 0,
          transformOrigin: "top center",
          force3D: true,
        })
      }

      if (curtainWaveSvgRef.current) {
        gsap.set(curtainWaveSvgRef.current, {
          y: Math.max(0, y - 1.5),
          opacity: y > 1.5 ? 1 : 0,
          force3D: true,
        })
      }

      paintSvgWave(
        curtainWaveFillRef.current,
        curtainWaveLineRef.current,
        waveAmp,
        phase,
      )

      if (panel && panelContentRef.current) {
        const revealedPx = Math.max(0, Math.min(panelHeight, y - barHeight))
        const ratio = panelHeight > 0 ? revealedPx / panelHeight : 0
        const isVisiblePanel = ratio > 0.004
        const isInteractive = Boolean(activeDropdownRef.current) && isVisiblePanel

        panel.style.visibility = isVisiblePanel ? "visible" : "hidden"
        panel.style.pointerEvents = isInteractive ? "auto" : "none"
        panel.setAttribute("aria-hidden", isVisiblePanel ? "false" : "true")
        panel.inert = !isInteractive

        if (panelDividerRef.current) {
          panelDividerRef.current.style.opacity = String(
            Math.min(1, ratio * 5),
          )
        }

        panelContentRef.current.style.clipPath =
          ratio >= 0.996
            ? "none"
            : `inset(0 0 ${Math.max(0, (1 - ratio) * 100).toFixed(2)}% 0)`
      }
    },
    [],
  )

  // Construit la timeline GSAP réversible des items du dropdown (1.1s, ease + reverse)
  const buildItemsTimeline = useCallback((initialProgress = 0) => {
    const panelContent = panelContentRef.current
    if (!panelContent) return null

    const reduced = prefersReducedMotion()
    const items = Array.from(
      panelContent.querySelectorAll<HTMLElement>("[data-dropdown-item]"),
    )

    const tl = gsap.timeline({ paused: true })
    if (items.length > 0) {
      const startAt = reduced ? 0 : 0.14
      const stagger = reduced ? 0 : 0.045
      const itemDuration = reduced
        ? 0.15
        : Math.max(
            0.45,
            NAV_DURATION - startAt - Math.max(0, items.length - 1) * stagger,
          )

      tl.fromTo(
        items,
        { opacity: 0, y: reduced ? 0 : -20, force3D: true },
        {
          opacity: 1,
          y: 0,
          duration: itemDuration,
          stagger,
          ease: NAV_EASE,
          force3D: true,
        },
        startAt,
      )
    }

    tl.progress(initialProgress).pause()
    return tl
  }, [])

  // 1. Initialisation des timelines GSAP au montage
  useIsoLayoutEffect(() => {
    const reduced = prefersReducedMotion()
    const duration = reduced ? 0.15 : NAV_DURATION

    if (navShellRef.current) {
      hideTlRef.current?.kill()
      hideTlRef.current = gsap.timeline({ paused: true }).fromTo(
        navShellRef.current,
        { yPercent: 0 },
        {
          yPercent: -105,
          duration,
          ease: NAV_EASE,
          force3D: true,
        },
      )
    }

    itemsTlRef.current?.kill()
    itemsTlRef.current = buildItemsTimeline(0)
    renderWaterAt(0, 0, 0)

    return () => {
      clearTimers()
      hideTlRef.current?.kill()
      waterTweenRef.current?.kill()
      itemsTlRef.current?.kill()
      mobileTlRef.current?.kill()
      hideTlRef.current = null
      waterTweenRef.current = null
      itemsTlRef.current = null
      mobileTlRef.current = null
    }
  }, [buildItemsTimeline, renderWaterAt, clearTimers])

  // Fermer sur changement de route
  useEffect(() => {
    clearTimers()
    setActiveDropdown(null)
    setIsHeaderHovered(false)
    setMobileMenuOpen(false)
  }, [currentPath, clearTimers])

  // Fermer à la touche Échap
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

  useEffect(() => {
    if (activeDropdown) {
      scrollAtOpenRef.current = window.scrollY
    }
  }, [activeDropdown])

  // 2. Coordination fluide avec le scroll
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
        waterYRef.current > (barRef.current?.offsetHeight || 76) + 4 ||
        mobileOpenRef.current
      ) {
        setIsNavHidden(false)
        lastScrollYRef.current = currentScrollY
        return
      }

      const diff = currentScrollY - lastScrollYRef.current
      if (diff > 8 && currentScrollY > 80) {
        setIsNavHidden(true)
      } else if (diff < -6) {
        setIsNavHidden(false)
      }
      lastScrollYRef.current = currentScrollY
    }

    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [clearTimers])

  // 3. Masquage / réapparition au scroll (`play()` / `reverse()` en 1.1s ease)
  useEffect(() => {
    const tl = hideTlRef.current
    if (!tl) return
    if (isNavHidden) tl.play()
    else tl.reverse()
  }, [isNavHidden])

  // 4. Rideau liquide unique (1.1s `power2.inOut` — un seul flux continu sans couture !)
  //    - 0px                         : transparent en haut de page
  //    - barHeight (~76px)           : survol barre / scroll / mobile
  //    - barHeight + panelHeight     : dropdown ouvert (coule directement en 1 seule vague !)
  const targetMode: "none" | "bar" | "dropdown" = activeDropdown
    ? "dropdown"
    : isHeaderHovered || isScrolled || mobileMenuOpen || renderedMobile
      ? "bar"
      : "none"

  useEffect(() => {
    const barHeight = barRef.current?.offsetHeight || 76
    const panelHeight = panelRef.current?.offsetHeight || 360
    const targetY =
      targetMode === "dropdown"
        ? barHeight + panelHeight
        : targetMode === "bar"
          ? barHeight
          : 0

    const startY = waterYRef.current
    const delta = targetY - startY

    if (Math.abs(delta) < 0.5) {
      renderWaterAt(targetY, 0, 0)
      return
    }

    const reduced = prefersReducedMotion()
    const duration = reduced ? 0.15 : NAV_DURATION
    const peakAmp = reduced
      ? 0
      : Math.min(72, Math.max(28, Math.abs(delta) * 0.24))
    const directionSign = delta >= 0 ? 1 : -1

    waterTweenRef.current?.kill()
    const state = { t: 0 }

    waterTweenRef.current = gsap.to(state, {
      t: 1,
      duration,
      ease: NAV_EASE,
      onUpdate: () => {
        const y = startY + delta * state.t
        const amp = peakAmp * Math.sin(Math.PI * state.t)
        const phase = state.t * 4.8 * directionSign + 0.45
        renderWaterAt(y, amp, phase)
      },
      onComplete: () => {
        renderWaterAt(targetY, 0, 0)
      },
    })
  }, [targetMode, displayDropdown, renderWaterAt])

  // 5. Changement d'onglet (« L'Hôtel » ↔ « Chambres & Suites ») pendant l'ouverture
  useIsoLayoutEffect(() => {
    if (prevDisplayTabRef.current === displayDropdown) return
    prevDisplayTabRef.current = displayDropdown

    const currentProgress = itemsTlRef.current?.progress() ?? 0
    const isOpen = Boolean(activeDropdownRef.current)
    const wasFullyOpen = currentProgress >= 0.85 && isOpen

    itemsTlRef.current?.kill()
    itemsTlRef.current = buildItemsTimeline(wasFullyOpen ? 1 : currentProgress)

    if (isOpen && !wasFullyOpen) {
      itemsTlRef.current?.play()
    } else if (wasFullyOpen && panelContentRef.current) {
      const reduced = prefersReducedMotion()
      const items = Array.from(
        panelContentRef.current.querySelectorAll<HTMLElement>(
          "[data-dropdown-item]",
        ),
      )
      if (items.length > 0) {
        gsap.fromTo(
          items,
          { opacity: 0, y: reduced ? 0 : -12, force3D: true },
          {
            opacity: 1,
            y: 0,
            duration: reduced ? 0.15 : 0.45,
            stagger: reduced ? 0 : 0.04,
            ease: NAV_EASE,
            force3D: true,
          },
        )
      }
    }
  }, [displayDropdown, buildItemsTimeline])

  // 6. Items du dropdown coordonnés en `play()` / `reverse()` (1.1s `power2.inOut`)
  useEffect(() => {
    const tl = itemsTlRef.current
    if (!tl) return
    if (activeDropdown) tl.play()
    else tl.reverse()
  }, [activeDropdown])

  // 7. Recalcul doux si la fenêtre est redimensionnée pendant que la barre/dropdown est ouvert
  useEffect(() => {
    const handleResize = () => {
      if (waterTweenRef.current?.isActive()) return
      const barHeight = barRef.current?.offsetHeight || 76
      const panelHeight = panelRef.current?.offsetHeight || 360
      const targetY =
        targetMode === "dropdown"
          ? barHeight + panelHeight
          : targetMode === "bar"
            ? barHeight
            : 0
      renderWaterAt(targetY, 0, 0)
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [targetMode, renderWaterAt])

  // 8. Tiroir mobile réversible (`play()` / `reverse()` sur 1.1s)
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
      const reduced = prefersReducedMotion()
      const items = Array.from(
        drawer.querySelectorAll<HTMLElement>("[data-mobile-item]"),
      )
      const tl = gsap.timeline({
        paused: true,
        onReverseComplete: () => {
          if (!mobileOpenRef.current) {
            mobileTlRef.current?.kill()
            mobileTlRef.current = null
            setRenderedMobile(false)
          }
        },
      })

      tl.fromTo(
        drawer,
        { opacity: 0, y: reduced ? 0 : -14 },
        {
          opacity: 1,
          y: 0,
          duration: reduced ? 0.15 : NAV_DURATION,
          ease: NAV_EASE,
          force3D: true,
        },
        0,
      )

      if (items.length > 0) {
        tl.fromTo(
          items,
          { opacity: 0, y: reduced ? 0 : -12 },
          {
            opacity: 1,
            y: 0,
            duration: reduced ? 0.15 : 0.55,
            stagger: reduced ? 0 : 0.05,
            ease: NAV_EASE,
            force3D: true,
          },
          reduced ? 0 : 0.1,
        )
      }

      mobileTlRef.current = tl
    }

    if (mobileMenuOpen) {
      mobileTlRef.current.play()
    } else {
      mobileTlRef.current.reverse()
    }
  }, [mobileMenuOpen, renderedMobile])

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  const handleHeaderMouseEnter = () => {
    cancelClose()
    setIsHeaderHovered(true)
  }

  const handleNavEnter = (dropdownKey: DropdownKey) => {
    cancelClose()
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
    setIsHeaderHovered(true)

    if (dropdownKey === null) {
      setActiveDropdown(null)
      return
    }

    if (activeDropdown) {
      setDisplayDropdown(dropdownKey)
      setActiveDropdown(dropdownKey)
      return
    }

    openTimerRef.current = setTimeout(
      () => {
        setDisplayDropdown(dropdownKey)
        setActiveDropdown(dropdownKey)
        openTimerRef.current = null
      },
      prefersReducedMotion() ? 0 : HOVER_OPEN_DELAY_MS,
    )
  }

  const handleHeaderMouseLeave = () => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
    closeTimerRef.current = setTimeout(() => {
      setActiveDropdown(null)
      setIsHeaderHovered(false)
      closeTimerRef.current = null
    }, HOVER_CLOSE_DELAY_MS)
  }

  const handleDropdownToggleClick = (key: Exclude<DropdownKey, null>) => {
    clearTimers()
    setIsHeaderHovered(true)
    if (activeDropdown === key) {
      setActiveDropdown(null)
    } else {
      setDisplayDropdown(key)
      setActiveDropdown(key)
    }
  }

  const closeAfterNavigate = () => {
    clearTimers()
    setActiveDropdown(null)
    setIsHeaderHovered(false)
  }

  const dropdownData = DROPDOWNS[displayDropdown]

  return (
    <header
      ref={navRef}
      className="fixed top-0 inset-x-0 z-40 isolate font-sans"
      style={
        isAnimated
          ? {
              opacity: 0,
              transform: "translate3d(0, -32px, 0)",
              pointerEvents: "none",
            }
          : {
              opacity: isVisible ? 1 : 0,
              transform: isVisible
                ? "translate3d(0, 0, 0)"
                : "translate3d(0, -32px, 0)",
            }
      }
    >
      <div ref={navShellRef} className="relative w-full will-change-transform">
        {/* RIDEAU LIQUIDE UNIQUE (z-0) : coule sans couture sur la barre + le dropdown */}
        <div
          ref={curtainBgRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-0 h-px w-full bg-[#0c0a09] origin-top scale-y-0 opacity-0 will-change-transform"
        />
        <svg
          ref={curtainWaveSvgRef}
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 top-0 z-0 h-24 w-full overflow-visible opacity-0 ${
            renderedMobile ? "invisible" : ""
          }`}
          preserveAspectRatio="none"
          viewBox="0 0 1440 96"
        >
          <path
            ref={curtainWaveFillRef}
            d="M0,0 L1440,0 L1440,0 L0,0 Z"
            fill="#0c0a09"
          />
          <path
            ref={curtainWaveLineRef}
            d="M0,0.5 L1440,0.5"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.3"
          />
        </svg>

        {/* BARRE PRINCIPALE DE NAVIGATION */}
        <div
          ref={barRef}
          onMouseEnter={handleHeaderMouseEnter}
          onMouseLeave={handleHeaderMouseLeave}
          className="relative z-10 w-full"
        >
          <div className="w-full px-5 sm:px-10 lg:px-14 py-4 sm:py-5 flex items-center justify-between">
            <Link
              to="/"
              data-nav-item
              className="lwili-nav-logo font-serif text-2xl tracking-[-0.03em] font-normal"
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
                onMouseEnter={() => handleNavEnter("hotel")}
                onClick={() => handleDropdownToggleClick("hotel")}
                className={`lwili-nav-link inline-flex items-center gap-1.5 text-[15px] font-medium cursor-pointer py-1 ${
                  currentPath === "/" ? "text-white" : "text-white/85"
                }`}
              >
                <span>L'Hôtel</span>
                <ChevronDown
                  aria-hidden="true"
                  className="lwili-nav-chevron w-3.5 h-3.5"
                />
              </button>

              <button
                id="nav-btn-chambres"
                type="button"
                data-nav-item
                aria-expanded={activeDropdown === "chambres"}
                aria-controls="navbar-mega-menu"
                onMouseEnter={() => handleNavEnter("chambres")}
                onClick={() => handleDropdownToggleClick("chambres")}
                className={`lwili-nav-link inline-flex items-center gap-1.5 text-[15px] font-medium cursor-pointer py-1 ${
                  currentPath === "/chambres" ? "text-white" : "text-white/85"
                }`}
              >
                <span>Chambres &amp; Suites</span>
                <ChevronDown
                  aria-hidden="true"
                  className="lwili-nav-chevron w-3.5 h-3.5"
                />
              </button>

              <Link
                to="/calendrier"
                data-nav-item
                onMouseEnter={() => handleNavEnter(null)}
                className={`lwili-nav-link text-[15px] py-1 ${
                  currentPath === "/calendrier"
                    ? "font-semibold text-amber-400"
                    : "font-medium text-white/85"
                }`}
              >
                Calendrier
              </Link>

              <Link
                to="/services"
                data-nav-item
                onMouseEnter={() => handleNavEnter(null)}
                className={`lwili-nav-link text-[15px] py-1 ${
                  currentPath === "/services"
                    ? "font-semibold text-amber-400"
                    : "font-medium text-white/85"
                }`}
              >
                Services &amp; FAQ
              </Link>

              <Link
                to="/ma-reservation"
                data-nav-item
                onMouseEnter={() => handleNavEnter(null)}
                className={`lwili-nav-link text-[15px] py-1 ${
                  currentPath === "/ma-reservation"
                    ? "font-semibold text-amber-400"
                    : "font-medium text-white/85"
                }`}
              >
                Ma réservation
              </Link>
            </nav>

            <div data-nav-item className="flex items-center gap-3">
              <Link
                to="/reservation"
                className="lwili-nav-cta inline-flex h-10 items-center border bg-white/10 px-4 text-xs font-medium uppercase tracking-[0.12em] text-white rounded-none"
              >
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

        {/* MEGA-MENU DESKTOP : absolute top-full (zéro impact sur la hauteur de la barre) */}
        <div
          id="navbar-mega-menu"
          ref={panelRef}
          aria-hidden="true"
          className="absolute left-0 right-0 top-full z-10 hidden md:block pt-8 pb-12 invisible pointer-events-none"
          onMouseEnter={handleHeaderMouseEnter}
          onMouseLeave={handleHeaderMouseLeave}
        >
          <div
            ref={panelDividerRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-white/10 opacity-0"
          />

          <div
            ref={panelContentRef}
            className="relative max-w-7xl mx-auto px-8 sm:px-14 grid grid-cols-1 md:grid-cols-12 gap-12 items-start"
          >
            <div className="md:col-span-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-8">
                {dropdownData.links.map((item, idx) => (
                  <Link
                    key={`${displayDropdown}-${idx}`}
                    data-dropdown-item
                    to={item.href}
                    onClick={closeAfterNavigate}
                    className="lwili-dd-link relative block py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        data-dd-title
                        className="lwili-dd-title text-base font-serif"
                      >
                        {item.title}
                      </span>
                      <ArrowUpRight
                        data-dd-arrow
                        className="lwili-dd-arrow w-4 h-4 shrink-0"
                      />
                    </div>
                    {item.desc && (
                      <span
                        data-dd-desc
                        className="lwili-dd-desc text-xs block mt-1 font-sans"
                      >
                        {item.desc}
                      </span>
                    )}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-white/15"
                    />
                    <span
                      aria-hidden="true"
                      data-dd-bar
                      className="lwili-dd-bar pointer-events-none absolute inset-x-0 bottom-0 h-0.5"
                    />
                  </Link>
                ))}
              </div>
            </div>

            <div
              key={`${displayDropdown}-card`}
              data-dropdown-item
              className="md:col-span-5 flex justify-end"
            >
              <Link
                to={dropdownData.card.href}
                onClick={closeAfterNavigate}
                className="lwili-dd-link lwili-dd-card relative block w-full max-w-sm rounded-none overflow-hidden bg-stone-900 border p-4"
              >
                <div className="relative w-full h-44 rounded-none overflow-hidden mb-3.5">
                  <img
                    src={dropdownData.card.image}
                    alt={dropdownData.card.title}
                    decoding="async"
                    className="lwili-dd-card-img w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
                  <span className="absolute bottom-2.5 left-3 text-[11px] font-sans uppercase tracking-wider text-white bg-[#0c0a09]/90 px-2.5 py-0.5 rounded-none border border-white/15">
                    {dropdownData.card.category}
                  </span>
                </div>
                <p
                  data-dd-title
                  className="lwili-dd-title text-base font-serif leading-snug mb-2"
                >
                  {dropdownData.card.title}
                </p>
                <div className="inline-flex items-center gap-1.5 text-xs font-sans">
                  <span data-dd-desc className="lwili-dd-desc">
                    {dropdownData.card.linkText}
                  </span>
                  <ArrowUpRight
                    data-dd-arrow
                    className="lwili-dd-arrow w-3.5 h-3.5"
                  />
                </div>
                <span
                  aria-hidden="true"
                  data-dd-bar
                  className="lwili-dd-bar pointer-events-none absolute inset-x-0 bottom-0 h-0.5"
                />
              </Link>
            </div>
          </div>
        </div>

        {/* TIROIR MOBILE (< 768px) : GSAP réversible 1.1s ease + reverse */}
        {renderedMobile && (
          <nav
            id="navbar-mobile-drawer"
            ref={mobileDrawerRef}
            aria-label="Navigation mobile"
            className="relative z-10 md:hidden border-t border-white/15 bg-[#0c0a09] px-5 pt-2 pb-6 space-y-2"
          >
            {MOBILE_NAV_LINKS.map((item) => {
              const isActive = currentPath === item.href
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  data-mobile-item
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between border-b border-white/10 py-3.5 ${
                    isActive ? "text-amber-400" : "text-white"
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

            <div data-mobile-item className="pt-4">
              <Link
                to="/reservation"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-12 w-full items-center justify-center gap-2 bg-[#b45309] text-white text-xs font-medium uppercase tracking-[0.12em] hover:bg-[#92400e] transition-colors duration-500 ease-in-out rounded-none"
              >
                <span>Réserver un séjour directement</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </nav>
        )}
      </div>
    </header>
  )
})
