import gsap from "gsap"

/**
 * Moteur d'animation 100 % GSAP réversible (`ease` + `.play()` / `.reverse()`)
 * pour la navbar et le menu déroulant de l'Hôtel Lwili.
 *
 * Chaque animation possède UNE timeline GSAP dédiée en `paused: true` avec un
 * easing symétrique (`power2.inOut` / `power3.inOut`) :
 * - À l'entrée / ouverture  : `timeline.play()`
 * - À la sortie / fermeture : `timeline.reverse()` (rembobinage exact en miroir)
 *
 * Avantages :
 * - Interruptible à la milliseconde près sans jamais sauter ni redémarrer.
 * - Aucun conflit CSS, zéro `clip-path: polygon()` sur le contenu (60 FPS GPU pur).
 * - Respect strict de `prefers-reduced-motion: reduce`.
 */

export const NAV_COLORS = {
  white: "#ffffff",
  whiteMuted: "rgba(255, 255, 255, 0.85)",
  chevronMuted: "rgba(255, 255, 255, 0.72)",
  amberHover: "#fcd34d",
  amberActive: "#fbbf24",
  amberDeep: "#f59e0b",
  descMuted: "#a8a29e",
  descHover: "#fef3c7",
  borderIdle: "rgba(255, 255, 255, 0.16)",
  borderActive: "rgba(245, 158, 11, 0.55)",
  ctaBorderIdle: "rgba(255, 255, 255, 0.25)",
  ctaBorderHover: "#f59e0b",
} as const

export const SMOOTH_EASE = "power2.inOut"
export const WAVE_EASE = "power3.inOut"

/** Durées exactes pilotées globalement par GSAP (toutes en ease + play / reverse) */
export const NAV_DURATIONS = {
  navbarBg: 1.1,
  navbarHide: 1.1,
  navbarItem: 1.1,
  dropdown: 1.1,
  dropdownItemBar: 1.1,
  dropdownItemText: 1.0,
  dropdownItemTextDelay: 1.1,
  mobileDrawer: 1.1,
} as const

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/**
 * Trace une courbe de vague organique SVG en bas du fond.
 * En `play()`, la vague descend avec amplitude douce puis s'aplatit à 0px ;
 * en `reverse()`, la même vague remonte en miroir parfait.
 */
function setSvgWavePaths(
  fillPath: SVGPathElement | null,
  linePath: SVGPathElement | null,
  amp: number,
  phase: number,
) {
  if (!fillPath && !linePath) return

  if (amp < 0.2) {
    if (fillPath) fillPath.setAttribute("d", "M0,0 L1440,0 L1440,0 L0,0 Z")
    if (linePath) linePath.setAttribute("d", "M0,0.5 L1440,0.5")
    return
  }

  const c1 = Math.max(0, amp * (0.85 + 0.25 * Math.sin(phase)))
  const mid = Math.max(0, amp * (0.55 + 0.22 * Math.cos(phase * 1.1)))
  const c2 = Math.max(0, mid + amp * 0.28 * Math.sin(phase + 1.2))
  const c3 = Math.max(0, amp * (0.75 + 0.25 * Math.sin(phase + 2.2)))
  // Courbe cubique C + S : continuité C1 mathématique à x=720 (aucun angle cassé)
  const curve = `C240,${c1.toFixed(1)} 480,${c2.toFixed(1)} 720,${mid.toFixed(1)} S1200,${c3.toFixed(1)} 1440,0`

  if (fillPath) fillPath.setAttribute("d", `M0,0 ${curve} L1440,0 Z`)
  if (linePath) linePath.setAttribute("d", `M0,0.5 ${curve}`)
}

/* ============================================================================
   1. TIMELINE RÉVERSIBLE : MASQUAGE / APPARITION NAVBAR AU SCROLL
   ============================================================================ */
export function createNavHideTimeline(
  headerEl: HTMLElement,
  reduced: boolean,
): gsap.core.Timeline {
  const tl = gsap.timeline({ paused: true })
  tl.fromTo(
    headerEl,
    { yPercent: 0 },
    {
      yPercent: -105,
      duration: reduced ? 0.14 : NAV_DURATIONS.navbarHide,
      ease: SMOOTH_EASE,
      force3D: true,
    },
  )
  return tl
}

/* ============================================================================
   2. TIMELINE RÉVERSIBLE : FOND LIQUIDE DE LA BARRE PRINCIPALE
   ============================================================================ */
export interface BarBackdropRefs {
  barBg: HTMLDivElement
  barWaveSvg: SVGSVGElement | null
  barWaveFill: SVGPathElement | null
  barWaveLine: SVGPathElement | null
  getBarHeight: () => number
}

export function createBarBackdropTimeline(
  refs: BarBackdropRefs,
  reduced: boolean,
): gsap.core.Timeline {
  const { barBg, barWaveSvg, barWaveFill, barWaveLine, getBarHeight } = refs
  const proxy = { t: 0 }
  const easeFn = gsap.parseEase(WAVE_EASE)

  const paint = () => {
    const t = proxy.t
    const p = reduced ? (t > 0.5 ? 1 : 0) : easeFn(t)
    const barHeight = getBarHeight() || 76
    const waveAmp = reduced ? 0 : 14 * Math.sin(Math.PI * t)
    const phase = t * 3.6 + 0.3

    gsap.set(barBg, {
      scaleY: p,
      opacity: Math.min(1, p * 1.4),
      transformOrigin: "top center",
      force3D: true,
    })

    if (barWaveSvg) {
      gsap.set(barWaveSvg, {
        y: Math.max(0, p * barHeight - 0.5),
        opacity: p > 0.015 ? 1 : 0,
        force3D: true,
      })
    }
    setSvgWavePaths(barWaveFill, barWaveLine, waveAmp, phase)
  }

  paint()

  const tl = gsap.timeline({ paused: true })
  tl.to(proxy, {
    t: 1,
    duration: reduced ? 0.14 : NAV_DURATIONS.navbarBg,
    ease: "none",
    onUpdate: paint,
    onComplete: paint,
    onReverseComplete: paint,
  })

  return tl
}

/* ============================================================================
   3. TIMELINE RÉVERSIBLE : MENU DÉROULANT (VAGUE + CASCADE DES LIENS)
      - play()    : le fond en vague coule vers le bas -> les éléments émergent en cascade
      - reverse() : les éléments remontent en cascade inversée -> la vague reflue vers le haut
   ============================================================================ */
export interface DropdownRefs {
  panel: HTMLDivElement
  panelBg: HTMLDivElement
  panelContent: HTMLDivElement
  waveSvg: SVGSVGElement | null
  waveFill: SVGPathElement | null
  waveLine: SVGPathElement | null
  barWaveSvg?: SVGSVGElement | null
}

export function createDropdownTimeline(
  refs: DropdownRefs,
  reduced: boolean,
  onReverseComplete: () => void,
): gsap.core.Timeline {
  const {
    panel,
    panelBg,
    panelContent,
    waveSvg,
    waveFill,
    waveLine,
    barWaveSvg,
  } = refs
  const items = Array.from(
    panelContent.querySelectorAll<HTMLElement>("[data-gsap-item]"),
  )

  const proxy = { t: 0 }
  const easeFn = gsap.parseEase(WAVE_EASE)

  const paintWave = () => {
    const t = proxy.t
    const p = reduced ? (t > 0.5 ? 1 : 0) : easeFn(t)
    const panelHeight = panel.offsetHeight || 360
    const waveAmp = reduced ? 0 : 30 * Math.sin(Math.PI * t)
    const phase = t * 4.2 + 0.4

    if (barWaveSvg) {
      barWaveSvg.style.visibility = p > 0.01 ? "hidden" : ""
    }

    gsap.set(panelBg, {
      scaleY: p,
      opacity: p > 0.005 ? 1 : 0,
      transformOrigin: "top center",
      force3D: true,
    })

    // Masque rectangulaire GPU (inset) synchronisé à la vague : aucun texte ne déborde sous l'eau
    panelContent.style.clipPath =
      p >= 0.999 ? "none" : `inset(0 0 ${Math.max(0, (1 - p) * 100).toFixed(2)}% 0)`

    if (waveSvg) {
      gsap.set(waveSvg, {
        y: Math.max(0, p * panelHeight - 0.5),
        opacity: p > 0.015 ? 1 : 0,
        force3D: true,
      })
    }
    setSvgWavePaths(waveFill, waveLine, waveAmp, phase)
  }

  paintWave()

  const tl = gsap.timeline({
    paused: true,
    onReverseComplete: () => {
      if (barWaveSvg) barWaveSvg.style.visibility = ""
      onReverseComplete()
    },
  })

  // Phase 1 : descente en vague du fond (1.1s exact en play et en reverse)
  tl.to(
    proxy,
    {
      t: 1,
      duration: reduced ? 0.14 : NAV_DURATIONS.dropdown,
      ease: "none",
      onUpdate: paintWave,
      onComplete: paintWave,
      onReverseComplete: paintWave,
    },
    0,
  )

  // Phase 2 : apparition coordonnée des éléments dans les 1.1s exactes du dropdown
  if (items.length > 0) {
    const startAt = reduced ? 0 : 0.2
    const stagger = reduced ? 0 : 0.045
    const itemDuration = reduced
      ? 0.14
      : Math.max(
          0.45,
          NAV_DURATIONS.dropdown - startAt - Math.max(0, items.length - 1) * stagger,
        )

    tl.fromTo(
      items,
      {
        opacity: 0,
        y: reduced ? 0 : -16,
        force3D: true,
      },
      {
        opacity: 1,
        y: 0,
        duration: itemDuration,
        stagger,
        ease: SMOOTH_EASE,
        force3D: true,
      },
      startAt,
    )
  }

  return tl
}

/**
 * Fondu fluide lors du changement d'onglet (« L'Hôtel » ↔ « Chambres & Suites »)
 * alors que le menu est déjà ouvert.
 */
export function animateDropdownTabSwap(
  panel: HTMLDivElement | null,
  panelContent: HTMLDivElement | null,
  waveSvg: SVGSVGElement | null,
  reduced: boolean,
) {
  if (!panel || !panelContent) return
  const items = Array.from(
    panelContent.querySelectorAll<HTMLElement>("[data-gsap-item]"),
  )
  gsap.killTweensOf([panelContent, ...items])

  if (waveSvg) {
    gsap.to(waveSvg, {
      y: Math.max(0, (panel.offsetHeight || 360) - 0.5),
      duration: reduced ? 0.14 : 0.55,
      ease: SMOOTH_EASE,
      force3D: true,
    })
  }

  gsap.fromTo(
    items,
    { opacity: 0, y: reduced ? 0 : -10, force3D: true },
    {
      opacity: 1,
      y: 0,
      duration: reduced ? 0.14 : 0.55,
      stagger: reduced ? 0 : 0.04,
      ease: SMOOTH_EASE,
      force3D: true,
    },
  )
}

/* ============================================================================
   4. TIMELINES RÉVERSIBLES PAR ÉLÉMENT (WeakMap → 1 timeline persistante par nœud)
      Toutes fonctionnent strictement en `tl.play()` / `tl.reverse()` avec `ease` !
   ============================================================================ */
const elementTimelines = new WeakMap<HTMLElement, gsap.core.Timeline>()

/** Logo « Lwili » : play() -> ambre doux (1.1s), reverse() -> blanc pur (1.1s). */
export function playLogoHover(el: HTMLElement | null, active: boolean) {
  if (!el) return
  let tl = elementTimelines.get(el)
  if (!tl) {
    const reduced = prefersReducedMotion()
    tl = gsap.timeline({ paused: true }).fromTo(
      el,
      { color: NAV_COLORS.white },
      {
        color: NAV_COLORS.amberHover,
        duration: reduced ? 0.14 : NAV_DURATIONS.navbarItem,
        ease: SMOOTH_EASE,
      },
    )
    elementTimelines.set(el, tl)
  }
  if (active) tl.play()
  else tl.reverse()
}

/**
 * Bouton / lien de la barre principale + son chevron éventuel (1.1s en ease + reverse) :
 * - play()    : couleur glisse vers l'ambre + chevron pivote 0° -> 180° en ease
 * - reverse() : retour miroir exact vers la teinte de repos et 0°
 */
export function playNavItemHover(
  btnEl: HTMLElement | null,
  chevronEl: SVGSVGElement | null,
  active: boolean,
  baseColor: string,
) {
  if (!btnEl) return
  let tl = elementTimelines.get(btnEl)
  if (!tl) {
    const reduced = prefersReducedMotion()
    tl = gsap.timeline({ paused: true })
    tl.fromTo(
      btnEl,
      { color: baseColor },
      {
        color: NAV_COLORS.amberActive,
        duration: reduced ? 0.14 : NAV_DURATIONS.navbarItem,
        ease: SMOOTH_EASE,
      },
      0,
    )
    if (chevronEl) {
      tl.fromTo(
        chevronEl,
        { color: NAV_COLORS.chevronMuted, rotation: 0 },
        {
          color: NAV_COLORS.amberActive,
          rotation: 180,
          duration: reduced ? 0.14 : NAV_DURATIONS.navbarItem,
          ease: SMOOTH_EASE,
          force3D: true,
        },
        0,
      )
    }
    elementTimelines.set(btnEl, tl)
  }
  if (active) tl.play()
  else tl.reverse()
}

/** Bouton CTA « Réserver » (1.1s en ease + reverse). */
export function playCtaHover(
  ctaEl: HTMLElement | null,
  fillEl: HTMLElement | null,
  active: boolean,
) {
  if (!ctaEl) return
  let tl = elementTimelines.get(ctaEl)
  if (!tl) {
    const reduced = prefersReducedMotion()
    tl = gsap.timeline({ paused: true })
    tl.fromTo(
      ctaEl,
      { borderColor: NAV_COLORS.ctaBorderIdle },
      {
        borderColor: NAV_COLORS.ctaBorderHover,
        duration: reduced ? 0.14 : NAV_DURATIONS.navbarItem,
        ease: SMOOTH_EASE,
      },
      0,
    )
    if (fillEl) {
      tl.fromTo(
        fillEl,
        { scaleX: 0, transformOrigin: "left center" },
        {
          scaleX: 1,
          duration: reduced ? 0.14 : NAV_DURATIONS.navbarItem,
          ease: WAVE_EASE,
          force3D: true,
        },
        0,
      )
    }
    elementTimelines.set(ctaEl, tl)
  }
  if (active) tl.play()
  else tl.reverse()
}

/**
 * Lien ou carte du menu déroulant : UNE seule timeline séquentielle réversible !
 * - play()    : 1) la barre se remplit en ease (1.1s) -> 2) les couleurs du texte & flèche s'infusent (1.0s, décalage 1.1s)
 * - reverse() : 1) les couleurs du texte & flèche refluent (1.0s) -> 2) la barre se vide en miroir exact (1.1s) !
 * Si le visiteur quitte en cours de route, `reverse()` repart du point exact atteint sans aucune coupure.
 */
export function playDropdownLinkHover(
  linkEl: HTMLElement | null,
  active: boolean,
) {
  if (!linkEl) return
  let tl = elementTimelines.get(linkEl)
  if (!tl) {
    const reduced = prefersReducedMotion()
    const bar = linkEl.querySelector<HTMLElement>("[data-dd-bar]")
    const title = linkEl.querySelector<HTMLElement>("[data-dd-title]")
    const desc = linkEl.querySelector<HTMLElement>("[data-dd-desc]")
    const arrow = linkEl.querySelector<HTMLElement>("[data-dd-arrow]")
    const img = linkEl.querySelector<HTMLElement>("[data-dd-img]")
    const isCard = linkEl.hasAttribute("data-dd-card")

    const barDuration = reduced ? 0.14 : NAV_DURATIONS.dropdownItemBar
    const textDuration = reduced ? 0.14 : NAV_DURATIONS.dropdownItemText
    const textStart = reduced ? 0 : NAV_DURATIONS.dropdownItemTextDelay

    tl = gsap.timeline({ paused: true })

    if (bar) {
      tl.fromTo(
        bar,
        { scaleX: 0, transformOrigin: "left center" },
        {
          scaleX: 1,
          duration: barDuration,
          ease: SMOOTH_EASE,
          force3D: true,
        },
        0,
      )
    }

    if (isCard) {
      tl.fromTo(
        linkEl,
        { borderColor: NAV_COLORS.borderIdle },
        {
          borderColor: NAV_COLORS.borderActive,
          duration: barDuration,
          ease: SMOOTH_EASE,
        },
        0,
      )
    }

    if (img && !reduced) {
      tl.fromTo(
        img,
        { scale: 1 },
        {
          scale: 1.05,
          duration: barDuration,
          ease: SMOOTH_EASE,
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
          color: NAV_COLORS.amberDeep,
          duration: textDuration,
          ease: SMOOTH_EASE,
        },
        textStart,
      )
    }

    if (desc) {
      tl.fromTo(
        desc,
        { color: NAV_COLORS.descMuted },
        {
          color: NAV_COLORS.descHover,
          duration: textDuration,
          ease: SMOOTH_EASE,
        },
        textStart,
      )
    }

    if (arrow) {
      tl.fromTo(
        arrow,
        { color: NAV_COLORS.descMuted, x: 0, y: 0 },
        {
          color: NAV_COLORS.amberDeep,
          x: reduced ? 0 : 3,
          y: reduced ? 0 : -3,
          duration: textDuration,
          ease: SMOOTH_EASE,
          force3D: true,
        },
        textStart,
      )
    }

    elementTimelines.set(linkEl, tl)
  }

  if (active) tl.play()
  else tl.reverse()
}

/** Tiroir mobile réversible (`play()` / `reverse()`). */
export function createMobileDrawerTimeline(
  drawerEl: HTMLElement,
  reduced: boolean,
  onReverseComplete: () => void,
): gsap.core.Timeline {
  const items = Array.from(
    drawerEl.querySelectorAll<HTMLElement>("[data-mobile-item]"),
  )
  const tl = gsap.timeline({
    paused: true,
    onReverseComplete,
  })

  tl.fromTo(
    drawerEl,
    { opacity: 0, y: reduced ? 0 : -14 },
    {
      opacity: 1,
      y: 0,
      duration: reduced ? 0.14 : NAV_DURATIONS.mobileDrawer,
      ease: SMOOTH_EASE,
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
        duration: reduced ? 0.14 : 0.5,
        stagger: reduced ? 0 : 0.05,
        ease: SMOOTH_EASE,
        force3D: true,
      },
      reduced ? 0 : 0.08,
    )
  }

  return tl
}
