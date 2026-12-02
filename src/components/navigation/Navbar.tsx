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
  getCurrentScrollY,
  getLenisInstance,
  subscribeSmoothScroll,
} from "@/lib/smoothScroll"
import { markIntroCompleted } from "@/lib/introState"
import { VitrineCtaLink } from "@/components/common/VitrineCtaLink"
import { usePublicVitrineConfig } from "@/lib/use-public-vitrine-config"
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

type NavKey = "hotel" | "chambres" | "calendrier" | "services" | "ma-reservation"

/** Durées vives et fluides 100 % GSAP (toutes en ease + play / reverse) */
const WATER_SEGMENT_DURATION = 0.48 // fond liquide navbar (0.48s) et fond dropdown (0.48s)
const NAV_TEXT_DURATION = 0.22 // survol réactif des textes navbar, chevrons, logo & CTA
const NAV_SHELL_DURATION = 0.4 // masquage au scroll & tiroir mobile
const DD_BAR_DURATION = 0.26 // barre bottom des éléments & carte du dropdown (+ zoom image)
const DD_TEXT_DURATION = 0.22 // texte, description & flèche du dropdown (démarre juste après la barre à 0.26s)
const TAB_SWAP_DURATION = 0.24 // transition vive des textes au changement d'onglet
const PANEL_HEIGHT_DURATION = 0.3 // adaptation fluide de hauteur entre onglets
const NAV_EASE = "power2.inOut"
const TEXT_EASE = "power1.inOut"
const HOVER_TIMING_SIG = `${NAV_TEXT_DURATION}-${DD_BAR_DURATION}-${DD_TEXT_DURATION}-${NAV_EASE}-${TEXT_EASE}`

const HOVER_OPEN_DELAY_MS = 45
const HOVER_CLOSE_DELAY_MS = 140
const SCROLL_CLOSE_DISTANCE_PX = 80

const NAV_COLORS = {
  white: "#ffffff",
  whiteMuted: "rgba(255, 255, 255, 0.85)",
  chevronMuted: "rgba(255, 255, 255, 0.72)",
  amberLogo: "#fcd34d",
  amberNav: "#fbbf24",
  amberText: "#f59e0b",
  descMuted: "#a8a29e",
  descHover: "#fef3c7",
  ctaBorderIdle: "rgba(255, 255, 255, 0.25)",
  ctaBorderHover: "#f59e0b",
} as const

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * Courbe liquide SVG continue (C + S cubique = continuité C1, aucun angle).
 * Ondule pendant la coulée puis redevient parfaitement droite à l'arrêt.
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
  const { hotel, cta } = usePublicVitrineConfig()
  const localRef = useRef<HTMLElement>(null)
  const navRef = (forwardedRef as React.RefObject<HTMLElement>) || localRef

  // Conteneur interne animé au scroll (laisse <header> libre pour HeroSection)
  const navShellRef = useRef<HTMLDivElement>(null)

  // Rideau liquide unique : fond de la navbar (1.5s) puis du dropdown (1.5s), sans couture
  // Conteneur clippé à hauteur réelle + panneau interne GPU translate3d pur (zéro scaleY, zéro bug DPI)
  const curtainClipRef = useRef<HTMLDivElement>(null)
  const curtainBgRef = useRef<HTMLDivElement>(null)
  const curtainWaveSvgRef = useRef<SVGSVGElement>(null)
  const curtainWaveFillRef = useRef<SVGPathElement>(null)
  const curtainWaveLineRef = useRef<SVGPathElement>(null)

  const barRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const panelDividerRef = useRef<HTMLDivElement>(null)
  const panelMaskRef = useRef<HTMLDivElement>(null)
  const panelContentRef = useRef<HTMLDivElement>(null)
  const mobileDrawerRef = useRef<HTMLElement>(null)

  // Refs pour les animations au survol 100 % GSAP (play / reverse)
  const logoRef = useRef<HTMLAnchorElement>(null)
  const ctaRef = useRef<HTMLAnchorElement>(null)
  const ctaFillRef = useRef<HTMLSpanElement>(null)
  const navItemRefs = useRef<Record<NavKey, HTMLElement | null>>({
    hotel: null,
    chambres: null,
    calendrier: null,
    services: null,
    "ma-reservation": null,
  })
  const chevronRefs = useRef<Record<"hotel" | "chambres", SVGSVGElement | null>>(
    {
      hotel: null,
      chambres: null,
    },
  )

  // Cache de timelines GSAP par élément (1 timeline persistante en play / reverse par nœud, invalidée si les durées changent)
  const hoverTimelinesRef = useRef(
    new WeakMap<
      HTMLElement,
      { tl: gsap.core.Timeline; key?: string; sig: string }
    >(),
  )

  const hideTlRef = useRef<gsap.core.Timeline | null>(null)
  const waterTweenRef = useRef<gsap.core.Tween | null>(null)
  const panelHeightTweenRef = useRef<gsap.core.Tween | null>(null)
  const itemsTlRef = useRef<gsap.core.Timeline | null>(null)
  const tabSwapTweenRef = useRef<gsap.core.Tween | null>(null)
  const mobileTlRef = useRef<gsap.core.Timeline | null>(null)

  /**
   * Niveau de l'eau (0 → 2) :
   * 0 = transparent · 1 = fond navbar plein · 2 = fond navbar + dropdown plein.
   * Les hauteurs réelles sont mesurées EN DIRECT (ResizeObserver), jamais figées.
   */
  const waterLevelRef = useRef(0)
  const waveAmpRef = useRef(0)
  const wavePhaseRef = useRef(0)
  const barHeightRef = useRef(0)
  const panelHeightRef = useRef(0)
  const rawPanelHeightRef = useRef(0)
  const curtainTotalHeightRef = useRef(0)
  const lastItemsProgressRef = useRef(-1)
  const lastPanelVisibleRef = useRef<boolean | null>(null)
  const lastPanelInteractiveRef = useRef<boolean | null>(null)
  const lastWaveFlatRef = useRef<boolean>(true)
  const lastMaskHiddenRef = useRef<number>(-1)
  const isScrolledRef = useRef(false)
  const isNavHiddenRef = useRef(false)
  const hoveredNavKeyRef = useRef<NavKey | null>(null)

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

  const currentPath = useRouterState({ select: (s) => s.location.pathname })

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

  /* ------------------------------------------------------------------------
     ANIMATIONS AU SURVOL — 100 % GSAP (`ease` + `.play()` / `.reverse()`)
     ------------------------------------------------------------------------ */
  const animateLogoHover = useCallback((active: boolean) => {
    const el = logoRef.current
    if (!el) return
    let entry = hoverTimelinesRef.current.get(el)
    if (!entry || entry.sig !== HOVER_TIMING_SIG) {
      const prevProgress = entry?.tl.progress() ?? (active ? 0 : 0)
      entry?.tl.kill()
      const tl = gsap.timeline({ paused: true }).fromTo(
        el,
        { color: NAV_COLORS.white },
        {
          color: NAV_COLORS.amberLogo,
          duration: NAV_TEXT_DURATION,
          ease: TEXT_EASE,
        },
      )
      tl.progress(prevProgress).pause()
      entry = { tl, sig: HOVER_TIMING_SIG }
      hoverTimelinesRef.current.set(el, entry)
    }
    if (active) entry.tl.play()
    else entry.tl.reverse()
  }, [])

  const animateCtaHover = useCallback((active: boolean) => {
    const el = ctaRef.current
    const fill = ctaFillRef.current
    if (!el) return
    let entry = hoverTimelinesRef.current.get(el)
    if (!entry || entry.sig !== HOVER_TIMING_SIG) {
      const prevProgress = entry?.tl.progress() ?? 0
      entry?.tl.kill()
      const tl = gsap.timeline({ paused: true })
      tl.fromTo(
        el,
        { borderColor: NAV_COLORS.ctaBorderIdle },
        {
          borderColor: NAV_COLORS.ctaBorderHover,
          duration: NAV_TEXT_DURATION,
          ease: TEXT_EASE,
        },
        0,
      )
      if (fill) {
        tl.fromTo(
          fill,
          { scaleX: 0, transformOrigin: "left center" },
          {
            scaleX: 1,
            duration: NAV_TEXT_DURATION,
            ease: TEXT_EASE,
            force3D: true,
          },
          0,
        )
      }
      tl.progress(prevProgress).pause()
      entry = { tl, sig: HOVER_TIMING_SIG }
      hoverTimelinesRef.current.set(el, entry)
    }
    if (active) entry.tl.play()
    else entry.tl.reverse()
  }, [])

  /**
   * Hover d'un lien ou de la carte image dans le dropdown (100 % GSAP séquentiel) :
   * - Aller (.play())   : 1) barre bottom se remplit (0.26s) -> 2) texte & flèche (0.22s, décalage 0.26s)
   * - Retour (.reverse()): miroir exact depuis la position courante (sans jamais se figer)
   * - Carte image       : aucune animation sur la couleur des bordures, uniquement la barre bottom (0.26s)
   */
  const animateDropdownItemHover = useCallback(
    (linkEl: HTMLElement | null, active: boolean) => {
      if (!linkEl) return
      let entry = hoverTimelinesRef.current.get(linkEl)
      if (!entry || entry.sig !== HOVER_TIMING_SIG) {
        const prevProgress = entry?.tl.progress() ?? 0
        entry?.tl.kill()
        const barDuration = DD_BAR_DURATION
        const textDuration = DD_TEXT_DURATION
        const textDelay = DD_BAR_DURATION

        const bar = linkEl.querySelector<HTMLElement>(".lwili-dd-bar")
        const title = linkEl.querySelector<HTMLElement>(".lwili-dd-title")
        const desc = linkEl.querySelector<HTMLElement>(".lwili-dd-desc")
        const arrow = linkEl.querySelector<HTMLElement>(".lwili-dd-arrow")
        const img = linkEl.querySelector<HTMLElement>(".lwili-dd-card-img")

        const tl = gsap.timeline({ paused: true })

        if (bar) {
          tl.fromTo(
            bar,
            { scaleX: 0, transformOrigin: "left center" },
            {
              scaleX: 1,
              duration: barDuration,
              ease: NAV_EASE,
              force3D: true,
            },
            0,
          )
        }

        if (img) {
          tl.fromTo(
            img,
            { scale: 1 },
            {
              scale: 1.05,
              duration: barDuration,
              ease: NAV_EASE,
              force3D: true,
            },
            0,
          )
        }

        if (title) {
          tl.fromTo(
            title,
            { color: NAV_COLORS.white },
            {
              color: NAV_COLORS.amberText,
              duration: textDuration,
              ease: TEXT_EASE,
            },
            textDelay,
          )
        }

        if (desc) {
          tl.fromTo(
            desc,
            { color: NAV_COLORS.descMuted },
            {
              color: NAV_COLORS.descHover,
              duration: textDuration,
              ease: TEXT_EASE,
            },
            textDelay,
          )
        }

        if (arrow) {
          tl.fromTo(
            arrow,
            { color: NAV_COLORS.descMuted, x: 0, y: 0 },
            {
              color: NAV_COLORS.amberText,
              x: 3,
              y: -3,
              duration: textDuration,
              ease: TEXT_EASE,
              force3D: true,
            },
            textDelay,
          )
        }

        tl.progress(prevProgress).pause()
        entry = { tl, sig: HOVER_TIMING_SIG }
        hoverTimelinesRef.current.set(linkEl, entry)
      }

      if (active) entry.tl.play()
      else entry.tl.reverse()
    },
    [],
  )

  // Met à jour la hauteur du conteneur clippé uniquement lors des mesures (ResizeObserver / resize / onglet), jamais par frame
  const syncCurtainClipHeight = useCallback(() => {
    const clip = curtainClipRef.current
    if (!clip) return
    const nextTotal =
      Math.ceil(
        barHeightRef.current +
          Math.max(panelHeightRef.current, rawPanelHeightRef.current),
      ) + 4
    if (nextTotal !== curtainTotalHeightRef.current) {
      curtainTotalHeightRef.current = nextTotal
      clip.style.height = `${nextTotal}px`
    }
  }, [])

  /**
   * Peint l'eau au niveau courant — 100 % GPU `translate3d`, ZERO `scaleY` sur 1px (immunité totale DPI/zoom),
   * ZERO `clip-path` CPU, ZERO forced reflow par frame :
   * - fond noir solide glissé par `translate3d` dans son cadre clippé à hauteur réelle,
   * - vague SVG collée au bord inférieur via `translate3d`,
   * - double masque `translate3d` GPU sur le contenu du dropdown,
   * - apparition des items pilotée par le niveau de l'eau (reverse automatique).
   */
  const renderWater = useCallback(() => {
    const level = waterLevelRef.current
    const barH = barHeightRef.current
    const panelH = panelHeightRef.current
    const totalH = curtainTotalHeightRef.current

    const barRatio = clamp01(level)
    const panelRatio = clamp01(level - 1)
    const y = barRatio * barH + panelRatio * panelH

    const bg = curtainBgRef.current
    if (bg) {
      if (y > 0.5 && totalH > 0) {
        const offsetY = Math.min(0, y - 0.5 - totalH)
        bg.style.transform = `translate3d(0, ${offsetY.toFixed(2)}px, 0)`
        bg.style.opacity = "1"
      } else {
        bg.style.transform = `translate3d(0, ${-(totalH + 12)}px, 0)`
        bg.style.opacity = "0"
      }
    }

    const waveSvg = curtainWaveSvgRef.current
    if (waveSvg) {
      waveSvg.style.transform = `translate3d(0, ${Math.max(0, y - 1.5).toFixed(2)}px, 0)`
      waveSvg.style.opacity = y > 1.5 ? "1" : "0"
    }

    const isWaveFlat = waveAmpRef.current < 0.35
    if (!isWaveFlat || !lastWaveFlatRef.current) {
      lastWaveFlatRef.current = isWaveFlat
      paintSvgWave(
        curtainWaveFillRef.current,
        curtainWaveLineRef.current,
        waveAmpRef.current,
        wavePhaseRef.current,
      )
    }

    const panel = panelRef.current
    const panelMask = panelMaskRef.current
    const panelContent = panelContentRef.current
    if (panel && panelMask && panelContent) {
      const isPanelVisible = panelRatio > 0.004
      const isInteractive = Boolean(activeDropdownRef.current) && isPanelVisible

      if (lastPanelVisibleRef.current !== isPanelVisible) {
        lastPanelVisibleRef.current = isPanelVisible
        panel.style.visibility = isPanelVisible ? "visible" : "hidden"
        panel.setAttribute("aria-hidden", isPanelVisible ? "false" : "true")
      }
      if (lastPanelInteractiveRef.current !== isInteractive) {
        lastPanelInteractiveRef.current = isInteractive
        panel.style.pointerEvents = isInteractive ? "auto" : "none"
        panel.inert = !isInteractive
      }

      if (panelDividerRef.current) {
        panelDividerRef.current.style.opacity = String(clamp01(panelRatio * 5))
      }

      if (isPanelVisible) {
        const rawPanelH = rawPanelHeightRef.current || panelH
        const hiddenBottom =
          panelRatio >= 0.999
            ? 0
            : Math.max(0, rawPanelH - panelRatio * panelH)
        const quantizedHidden =
          hiddenBottom <= 0.5 ? 0 : Math.round(hiddenBottom * 4) / 4
        if (lastMaskHiddenRef.current !== quantizedHidden) {
          lastMaskHiddenRef.current = quantizedHidden
          panelMask.style.transform = `translate3d(0, ${(-quantizedHidden).toFixed(2)}px, 0)`
          panelContent.style.transform = `translate3d(0, ${quantizedHidden.toFixed(2)}px, 0)`
        }
      }
    }

    const itemsTl = itemsTlRef.current
    if (itemsTl) {
      const p = Math.round(panelRatio * 1000) / 1000
      if (p !== lastItemsProgressRef.current) {
        lastItemsProgressRef.current = p
        if (tabSwapTweenRef.current && p < 1) {
          tabSwapTweenRef.current.kill()
          tabSwapTweenRef.current = null
        }
        itemsTl.progress(p)
      }
    }
  }, [])

  // Timeline des items du dropdown, pilotée par le niveau de l'eau (progress 0 → 1)
  const buildItemsTimeline = useCallback(() => {
    const panelContent = panelContentRef.current
    if (!panelContent) return null

    const items = Array.from(
      panelContent.querySelectorAll<HTMLElement>("[data-dropdown-item]"),
    )

    const tl = gsap.timeline({ paused: true })
    if (items.length > 0) {
      const startAt = 0.04
      const stagger = 0.04
      const itemDuration = Math.max(
        0.45,
        1 - startAt - Math.max(0, items.length - 1) * stagger,
      )

      tl.fromTo(
        items,
        { opacity: 0, y: -16, force3D: true },
        {
          opacity: 1,
          y: 0,
          duration: itemDuration,
          stagger,
          ease: TEXT_EASE,
          force3D: true,
        },
        startAt,
      )
    }
    tl.progress(0).pause()
    return tl
  }, [])

  // 1. Initialisation : timeline de masquage au scroll + items + mesures en direct
  useIsoLayoutEffect(() => {
    if (navShellRef.current) {
      hideTlRef.current?.kill()
      hideTlRef.current = gsap.timeline({ paused: true }).fromTo(
        navShellRef.current,
        { yPercent: 0 },
        {
          yPercent: -105,
          duration: NAV_SHELL_DURATION,
          ease: NAV_EASE,
          force3D: true,
        },
      )
    }

    barHeightRef.current = barRef.current?.getBoundingClientRect().height ?? 0
    const initialPanelH = panelRef.current?.getBoundingClientRect().height ?? 0
    panelHeightRef.current = initialPanelH
    rawPanelHeightRef.current = panelRef.current?.offsetHeight ?? initialPanelH
    syncCurtainClipHeight()

    itemsTlRef.current?.kill()
    itemsTlRef.current = buildItemsTimeline()
    lastItemsProgressRef.current = -1
    lastPanelVisibleRef.current = null
    lastPanelInteractiveRef.current = null
    lastMaskHiddenRef.current = -1
    renderWater()

    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        const newBarH = barRef.current?.getBoundingClientRect().height ?? 0
        const newPanelH = panelRef.current?.getBoundingClientRect().height ?? 0
        if (newBarH > 0) barHeightRef.current = newBarH
        if (newPanelH > 0) {
          rawPanelHeightRef.current = panelRef.current?.offsetHeight ?? newPanelH
        }

        const panelIsShown = waterLevelRef.current > 1.001
        const isWaterMoving = Boolean(waterTweenRef.current?.isActive())

        if (
          panelIsShown &&
          !isWaterMoving &&
          newPanelH > 0 &&
          Math.abs(newPanelH - panelHeightRef.current) > 0.5
        ) {
          panelHeightTweenRef.current?.kill()
          const heightState = { h: panelHeightRef.current }
          syncCurtainClipHeight()
          panelHeightTweenRef.current = gsap.to(heightState, {
            h: newPanelH,
            duration: PANEL_HEIGHT_DURATION,
            ease: NAV_EASE,
            onUpdate: () => {
              panelHeightRef.current = heightState.h
              renderWater()
            },
            onComplete: () => {
              panelHeightRef.current = newPanelH
              syncCurtainClipHeight()
              renderWater()
            },
          })
        } else {
          panelHeightTweenRef.current?.kill()
          if (newPanelH > 0) panelHeightRef.current = newPanelH
          syncCurtainClipHeight()
          renderWater()
        }
      })
      if (barRef.current) observer.observe(barRef.current)
      if (panelRef.current) observer.observe(panelRef.current)
    }

    return () => {
      observer?.disconnect()
      clearTimers()
      hideTlRef.current?.kill()
      waterTweenRef.current?.kill()
      panelHeightTweenRef.current?.kill()
      itemsTlRef.current?.kill()
      tabSwapTweenRef.current?.kill()
      mobileTlRef.current?.kill()
      hideTlRef.current = null
      waterTweenRef.current = null
      panelHeightTweenRef.current = null
      itemsTlRef.current = null
      tabSwapTweenRef.current = null
      mobileTlRef.current = null
    }
  }, [buildItemsTimeline, renderWater, syncCurtainClipHeight, clearTimers])

  // Fermer sur changement de route
  useEffect(() => {
    clearTimers()
    hoveredNavKeyRef.current = null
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

  // 2. Coordination avec le scroll (synchronisé Lenis/GSAP, 0 re-render redondant)
  useEffect(() => {
    const syncScroll = (currentScrollY: number) => {
      const nextScrolled = currentScrollY > 20
      if (isScrolledRef.current !== nextScrolled) {
        isScrolledRef.current = nextScrolled
        setIsScrolled(nextScrolled)
      }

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
        waterLevelRef.current > 1.01 ||
        mobileOpenRef.current
      ) {
        if (isNavHiddenRef.current) {
          isNavHiddenRef.current = false
          setIsNavHidden(false)
        }
        lastScrollYRef.current = currentScrollY
        return
      }

      const diff = currentScrollY - lastScrollYRef.current
      if (diff > 8 && currentScrollY > 80) {
        if (!isNavHiddenRef.current) {
          isNavHiddenRef.current = true
          setIsNavHidden(true)
        }
      } else if (diff < -6) {
        if (isNavHiddenRef.current) {
          isNavHiddenRef.current = false
          setIsNavHidden(false)
        }
      }
      lastScrollYRef.current = currentScrollY
    }

    syncScroll(getCurrentScrollY())
    return subscribeSmoothScroll((scrollY) => syncScroll(scrollY))
  }, [clearTimers])

  // 3. Masquage / réapparition au scroll (`play()` / `reverse()` sur 1.4s)
  useEffect(() => {
    const tl = hideTlRef.current
    if (!tl) return
    if (isNavHidden) tl.play()
    else tl.reverse()
  }, [isNavHidden])

  // 4. Liens & chevrons de la barre principale — 100 % GSAP impératif `play()` / `reverse()` (0 re-render au survol)
  const syncNavLinks = useCallback(() => {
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
    const duration = NAV_TEXT_DURATION
    const hoveredKey = hoveredNavKeyRef.current
    const openKey = activeDropdownRef.current

    for (const key of keys) {
      const el = navItemRefs.current[key]
      if (!el) continue

      const isDirectRoute =
        key === "calendrier" || key === "services" || key === "ma-reservation"
      const isActive =
        openKey === key ||
        hoveredKey === key ||
        (isDirectRoute && currentPath === routeMap[key])
      const baseColor =
        !isDirectRoute && currentPath === routeMap[key]
          ? NAV_COLORS.white
          : NAV_COLORS.whiteMuted
      const chevron =
        key === "hotel" || key === "chambres" ? chevronRefs.current[key] : null

      let entry = hoverTimelinesRef.current.get(el)
      if (!entry || entry.key !== baseColor || entry.sig !== HOVER_TIMING_SIG) {
        const prevProgress = entry?.tl.progress() ?? (isActive ? 1 : 0)
        entry?.tl.kill()
        const tl = gsap.timeline({ paused: true })
        tl.fromTo(
          el,
          { color: baseColor },
          { color: NAV_COLORS.amberNav, duration, ease: TEXT_EASE },
          0,
        )
        if (chevron) {
          tl.fromTo(
            chevron,
            { color: NAV_COLORS.chevronMuted, rotation: 0 },
            {
              color: NAV_COLORS.amberNav,
              rotation: 180,
              duration,
              ease: TEXT_EASE,
              force3D: true,
            },
            0,
          )
        }
        tl.progress(prevProgress).pause()
        entry = { tl, key: baseColor, sig: HOVER_TIMING_SIG }
        hoverTimelinesRef.current.set(el, entry)
      }

      if (isActive) entry.tl.play()
      else entry.tl.reverse()
    }
  }, [currentPath])

  useEffect(() => {
    syncNavLinks()
  }, [activeDropdown, currentPath, syncNavLinks])

  const setHoveredNav = useCallback(
    (key: NavKey | null) => {
      if (hoveredNavKeyRef.current === key) return
      hoveredNavKeyRef.current = key
      syncNavLinks()
    },
    [syncNavLinks],
  )

  // 5. L'eau coule : 1.5s pour le fond de la navbar, 1.5s pour le fond du dropdown.
  //    Un seul tween GSAP en `power2.inOut` (symétrique) : chaque segment dure 1.5s,
  //    sans couture entre les deux, et la fermeture rejoue le chemin en miroir.
  const targetMode: "none" | "bar" | "dropdown" = activeDropdown
    ? "dropdown"
    : isHeaderHovered || isScrolled || mobileMenuOpen || renderedMobile
      ? "bar"
      : "none"

  useEffect(() => {
    const targetLevel =
      targetMode === "dropdown" ? 2 : targetMode === "bar" ? 1 : 0
    const startLevel = waterLevelRef.current
    const deltaLevel = targetLevel - startLevel

    if (Math.abs(deltaLevel) < 0.001) {
      waterLevelRef.current = targetLevel
      waveAmpRef.current = 0
      renderWater()
      return
    }

    if (targetLevel === 2 && panelRef.current) {
      panelHeightTweenRef.current?.kill()
      const measuredPanelH = panelRef.current.getBoundingClientRect().height
      if (measuredPanelH > 0) {
        panelHeightRef.current = measuredPanelH
        rawPanelHeightRef.current = panelRef.current.offsetHeight || measuredPanelH
      }
    }
    if (barRef.current) {
      const measuredBarH = barRef.current.getBoundingClientRect().height
      if (measuredBarH > 0) {
        barHeightRef.current = measuredBarH
      }
    }
    syncCurtainClipHeight()

    const duration = WATER_SEGMENT_DURATION * Math.abs(deltaLevel)
    const levelToPx = (l: number) =>
      clamp01(l) * barHeightRef.current + clamp01(l - 1) * panelHeightRef.current
    const distancePx = Math.abs(levelToPx(targetLevel) - levelToPx(startLevel))
    const peakAmp = Math.min(68, Math.max(24, distancePx * 0.19))
    const direction = deltaLevel >= 0 ? 1 : -1

    waterTweenRef.current?.kill()
    const state = { level: startLevel }

    waterTweenRef.current = gsap.to(state, {
      level: targetLevel,
      duration,
      ease: NAV_EASE,
      onUpdate() {
        const t = this.progress()
        waterLevelRef.current = state.level
        waveAmpRef.current = peakAmp * Math.pow(Math.sin(Math.PI * t), 1.15)
        wavePhaseRef.current = t * 4.5 * direction + 0.45
        renderWater()
      },
      onComplete: () => {
        waterLevelRef.current = targetLevel
        waveAmpRef.current = 0
        renderWater()
      },
    })
  }, [targetMode, renderWater, syncCurtainClipHeight])

  // 6. Changement d'onglet (« L'Hôtel » ↔ « Chambres & Suites »)
  useIsoLayoutEffect(() => {
    if (prevDisplayTabRef.current === displayDropdown) return
    prevDisplayTabRef.current = displayDropdown

    tabSwapTweenRef.current?.kill()
    tabSwapTweenRef.current = null
    itemsTlRef.current?.kill()
    itemsTlRef.current = buildItemsTimeline()
    lastItemsProgressRef.current = -1
    lastMaskHiddenRef.current = -1
    if (panelRef.current) {
      const nextRawH = panelRef.current.offsetHeight
      if (nextRawH > 0) rawPanelHeightRef.current = nextRawH
    }
    syncCurtainClipHeight()
    renderWater()

    const isFullyOpen = waterLevelRef.current >= 1.999
    if (isFullyOpen && panelContentRef.current) {
      const items = Array.from(
        panelContentRef.current.querySelectorAll<HTMLElement>(
          "[data-dropdown-item]",
        ),
      )
      if (items.length > 0) {
        tabSwapTweenRef.current = gsap.fromTo(
          items,
          { opacity: 0, y: -12, force3D: true },
          {
            opacity: 1,
            y: 0,
            duration: TAB_SWAP_DURATION,
            stagger: 0.025,
            ease: TEXT_EASE,
            force3D: true,
            onComplete: () => {
              tabSwapTweenRef.current = null
            },
          },
        )
      }
    }
  }, [displayDropdown, buildItemsTimeline, renderWater])

  // 7. Tiroir mobile réversible (`play()` / `reverse()` sur 0.4s)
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
        { opacity: 0, y: -14 },
        {
          opacity: 1,
          y: 0,
          duration: NAV_SHELL_DURATION,
          ease: NAV_EASE,
          force3D: true,
        },
        0,
      )

      if (items.length > 0) {
        tl.fromTo(
          items,
          { opacity: 0, y: -10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.28,
            stagger: 0.025,
            ease: TEXT_EASE,
            force3D: true,
          },
          0.04,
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

  const handleNavEnter = (navKey: NavKey, dropdownKey: DropdownKey) => {
    cancelClose()
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
    setIsHeaderHovered(true)
    setHoveredNav(navKey)

    if (dropdownKey === null) {
      setActiveDropdown(null)
      return
    }

    if (activeDropdown) {
      setDisplayDropdown(dropdownKey)
      setActiveDropdown(dropdownKey)
      return
    }

    openTimerRef.current = setTimeout(() => {
      setDisplayDropdown(dropdownKey)
      setActiveDropdown(dropdownKey)
      openTimerRef.current = null
    }, HOVER_OPEN_DELAY_MS)
  }

  const handleHeaderMouseLeave = () => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current)
      openTimerRef.current = null
    }
    setHoveredNav(null)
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
    setHoveredNav(null)
    setIsHeaderHovered(false)
  }

  const handleDropdownLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
    hash?: string,
  ) => {
    closeAfterNavigate()
    if (!hash) return

    markIntroCompleted()
    if (currentPath === href) {
      e.preventDefault()
      window.history.replaceState(null, "", `${href}#${hash}`)
      const target = document.getElementById(hash)
      if (target) {
        const lenis = getLenisInstance()
        if (lenis) {
          lenis.resize()
          lenis.scrollTo(target, { offset: -72, duration: 0.9 })
        } else {
          target.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      }
    }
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
        {/* RIDEAU LIQUIDE : conteneur à hauteur réelle + glissement GPU translate3d (0 scaleY, 0 bug DPI) */}
        <div
          ref={curtainClipRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 z-0 w-full overflow-hidden"
          style={{ height: "0px" }}
        >
          <div
            ref={curtainBgRef}
            data-nav-curtain
            className="absolute inset-x-0 -top-2 bottom-0 bg-[#0c0a09] opacity-0 will-change-transform"
            style={{ transform: "translate3d(0, -100%, 0)" }}
          />
        </div>
        <svg
          ref={curtainWaveSvgRef}
          aria-hidden="true"
          className={`pointer-events-none absolute left-0 top-0 z-0 h-24 w-full overflow-visible opacity-0 will-change-transform ${
            renderedMobile ? "invisible" : ""
          }`}
          preserveAspectRatio="none"
          shapeRendering="geometricPrecision"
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

        {/* BARRE PRINCIPALE */}
        <div
          ref={barRef}
          onMouseEnter={handleHeaderMouseEnter}
          onMouseLeave={handleHeaderMouseLeave}
          className="relative z-10 w-full"
        >
          <div className="w-full px-5 sm:px-10 lg:px-14 py-4 sm:py-5 flex items-center justify-between">
            <Link
              ref={logoRef}
              to="/"
              data-nav-item
              onMouseEnter={() => animateLogoHover(true)}
              onMouseLeave={() => animateLogoHover(false)}
              onFocus={() => animateLogoHover(true)}
              onBlur={() => animateLogoHover(false)}
              className="lwili-nav-logo font-serif text-2xl tracking-[-0.03em] font-normal text-white"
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
                onMouseLeave={() => setHoveredNav(null)}
                onFocus={() => setHoveredNav("hotel")}
                onBlur={() => setHoveredNav(null)}
                onClick={() => handleDropdownToggleClick("hotel")}
                className="lwili-nav-link inline-flex items-center gap-1.5 text-[15px] font-medium cursor-pointer py-1"
                style={{
                  color:
                    currentPath === "/"
                      ? NAV_COLORS.white
                      : NAV_COLORS.whiteMuted,
                }}
              >
                <span>L'Hôtel</span>
                <ChevronDown
                  ref={(el) => {
                    chevronRefs.current.hotel = el
                  }}
                  aria-hidden="true"
                  className="lwili-nav-chevron w-3.5 h-3.5"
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
                onMouseLeave={() => setHoveredNav(null)}
                onFocus={() => setHoveredNav("chambres")}
                onBlur={() => setHoveredNav(null)}
                onClick={() => handleDropdownToggleClick("chambres")}
                className="lwili-nav-link inline-flex items-center gap-1.5 text-[15px] font-medium cursor-pointer py-1"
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
                  className="lwili-nav-chevron w-3.5 h-3.5"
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
                onMouseLeave={() => setHoveredNav(null)}
                onFocus={() => setHoveredNav("calendrier")}
                onBlur={() => setHoveredNav(null)}
                className={`lwili-nav-link text-[15px] py-1 ${
                  currentPath === "/calendrier" ? "font-semibold" : "font-medium"
                }`}
                style={{
                  color:
                    currentPath === "/calendrier"
                      ? NAV_COLORS.amberNav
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
                onMouseLeave={() => setHoveredNav(null)}
                onFocus={() => setHoveredNav("services")}
                onBlur={() => setHoveredNav(null)}
                className={`lwili-nav-link text-[15px] py-1 ${
                  currentPath === "/services" ? "font-semibold" : "font-medium"
                }`}
                style={{
                  color:
                    currentPath === "/services"
                      ? NAV_COLORS.amberNav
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
                onMouseLeave={() => setHoveredNav(null)}
                onFocus={() => setHoveredNav("ma-reservation")}
                onBlur={() => setHoveredNav(null)}
                className={`lwili-nav-link text-[15px] py-1 ${
                  currentPath === "/ma-reservation"
                    ? "font-semibold"
                    : "font-medium"
                }`}
                style={{
                  color:
                    currentPath === "/ma-reservation"
                      ? NAV_COLORS.amberNav
                      : NAV_COLORS.whiteMuted,
                }}
              >
                Ma réservation
              </Link>
            </nav>

            <div data-nav-item className="flex items-center gap-3">
              {cta.navbarDesktop.enabled && (
                <VitrineCtaLink
                  ref={ctaRef}
                  href={cta.navbarDesktop.href}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  onMouseEnter={() => animateCtaHover(true)}
                  onMouseLeave={() => animateCtaHover(false)}
                  onFocus={() => animateCtaHover(true)}
                  onBlur={() => animateCtaHover(false)}
                  className="lwili-nav-cta inline-flex h-10 items-center border bg-white/10 px-4 text-xs font-medium uppercase tracking-[0.12em] text-white rounded-none"
                >
                  <span
                    ref={ctaFillRef}
                    aria-hidden="true"
                    className="lwili-nav-cta-fill"
                  />
                  <span>{cta.navbarDesktop.label}</span>
                </VitrineCtaLink>
              )}

              <button
                type="button"
                aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
                aria-expanded={mobileMenuOpen}
                aria-controls="navbar-mobile-drawer"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="inline-flex md:hidden h-11 w-11 items-center justify-center border border-white/20 bg-white/5 text-white cursor-pointer rounded-none"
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

        {/* MEGA-MENU DESKTOP (absolute top-full, toujours monté, masque 100 % GPU translate3d) */}
        <div
          id="navbar-mega-menu"
          ref={panelRef}
          aria-hidden="true"
          className="absolute left-0 right-0 top-full z-10 hidden md:block overflow-hidden invisible pointer-events-none"
          onMouseEnter={handleHeaderMouseEnter}
          onMouseLeave={handleHeaderMouseLeave}
        >
          <div
            ref={panelDividerRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-white/10 opacity-0"
          />

          <div
            ref={panelMaskRef}
            className="w-full overflow-hidden will-change-transform"
          >
            <div
              ref={panelContentRef}
              className="relative max-w-7xl mx-auto px-8 sm:px-14 pt-8 pb-12 grid grid-cols-1 md:grid-cols-12 gap-12 items-start will-change-transform"
            >
            <div className="md:col-span-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-5 gap-x-8">
                {dropdownData.links.map((item, idx) => (
                  <Link
                    key={`${displayDropdown}-${idx}`}
                    data-dropdown-item
                    to={item.href}
                    hash={item.hash}
                    search={item.search}
                    onClick={(e) =>
                      handleDropdownLinkClick(e, item.href, item.hash)
                    }
                    onMouseEnter={(e) =>
                      animateDropdownItemHover(e.currentTarget, true)
                    }
                    onMouseLeave={(e) =>
                      animateDropdownItemHover(e.currentTarget, false)
                    }
                    onFocus={(e) =>
                      animateDropdownItemHover(e.currentTarget, true)
                    }
                    onBlur={(e) =>
                      animateDropdownItemHover(e.currentTarget, false)
                    }
                    className="lwili-dd-link relative block py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="lwili-dd-title text-base font-serif">
                        {item.title}
                      </span>
                      <ArrowUpRight className="lwili-dd-arrow w-4 h-4 shrink-0" />
                    </div>
                    {item.desc && (
                      <span className="lwili-dd-desc text-xs block mt-1 font-sans">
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
                hash={dropdownData.card.hash}
                onClick={(e) =>
                  handleDropdownLinkClick(
                    e,
                    dropdownData.card.href,
                    dropdownData.card.hash,
                  )
                }
                onMouseEnter={(e) =>
                  animateDropdownItemHover(e.currentTarget, true)
                }
                onMouseLeave={(e) =>
                  animateDropdownItemHover(e.currentTarget, false)
                }
                onFocus={(e) => animateDropdownItemHover(e.currentTarget, true)}
                onBlur={(e) => animateDropdownItemHover(e.currentTarget, false)}
                className="lwili-dd-link relative block w-full max-w-sm rounded-none overflow-hidden bg-stone-900 border border-white/15 p-4"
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
                <p className="lwili-dd-title text-base font-serif leading-snug mb-2">
                  {dropdownData.card.title}
                </p>
                <div className="inline-flex items-center gap-1.5 text-xs font-sans">
                  <span className="lwili-dd-desc">
                    {dropdownData.card.linkText}
                  </span>
                  <ArrowUpRight className="lwili-dd-arrow w-3.5 h-3.5" />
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
        </div>

        {/* TIROIR MOBILE (< 768px) */}
        {renderedMobile && (
          <nav
            id="navbar-mobile-drawer"
            ref={mobileDrawerRef}
            data-lenis-prevent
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

            {cta.navbarMobile.enabled && (
              <div data-mobile-item className="pt-4">
                <VitrineCtaLink
                  href={cta.navbarMobile.href}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex h-12 w-full items-center justify-center gap-2 bg-[#b45309] text-white text-xs font-medium uppercase tracking-[0.12em] rounded-none"
                >
                  <span>{cta.navbarMobile.label}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </VitrineCtaLink>
              </div>
            )}
          </nav>
        )}
      </div>
    </header>
  )
})
