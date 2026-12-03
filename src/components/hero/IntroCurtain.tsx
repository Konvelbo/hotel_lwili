import { useEffect, useRef, useState, useCallback } from "react"
import { isIntroCompleted, markIntroCompleted } from "@/lib/introState"

interface IntroCurtainProps {
  onFinished: () => void
}

const TARGET_SCROLL_DELTA = 260 // Distance de scroll molette pour ouvrir complètement les battants
const TOUCH_TARGET_SCROLL_DELTA = 140 // Distance tactile naturelle sur smartphone
const AUTO_FINISH_THRESHOLD = 0.65 // Au-delà de 65% (molette), achèvement fluide automatique
const TOUCH_AUTO_FINISH_THRESHOLD = 0.35 // Au-delà de 35% (tactile), achèvement fluide automatique

/**
 * Contenu visuel identique partagé entre les deux battants (gauche et droit).
 * Les deux battants occupent exactement le même cadre `inset-0` (100% × 100%)
 * découpé par `clip-path: inset(...)` : alignement garanti au sous-pixel près,
 * indépendamment de la barre de défilement Windows, du zoom ou du DPI.
 */
function CurtainContent() {
  return (
    <div className="absolute inset-0 pointer-events-none select-none">
      {/* Motif traditionnel Lwili avec voile uniforme 65% */}
      <div
        className="absolute inset-0 bg-repeat bg-center"
        style={{
          backgroundImage: "url('/images/lwili-pattern.webp')",
          backgroundSize: "280px auto",
        }}
      />
      <div className="absolute inset-0 bg-black/65" />

      {/* Titre central imposant */}
      <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
        <p
          aria-hidden="true"
          className="font-serif text-white tracking-[-0.04em] leading-none max-w-6xl flex flex-wrap items-baseline justify-center gap-x-4 sm:gap-x-6 gap-y-2"
          style={{ textShadow: "0 2px 14px rgba(0,0,0,0.9)" }}
        >
          <span className="font-medium text-7xl sm:text-9xl md:text-[10rem] lg:text-[12rem] xl:text-[14rem] text-white">
            Lwili
          </span>
          <span className="font-light text-amber-300 text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl tracking-tight">
            présente
          </span>
        </p>

        <p
          className="mt-6 sm:mt-8 text-base sm:text-xl md:text-2xl text-stone-200 font-sans max-w-2xl font-light tracking-wide px-4 leading-relaxed"
          style={{ textShadow: "0 1px 6px rgba(0,0,0,0.85)" }}
        >
          L’élégance authentique d’un sanctuaire soudano-sahélien.
        </p>
      </div>
    </div>
  )
}

export function IntroCurtain({ onFinished }: IntroCurtainProps) {
  const [isDeactivated, setIsDeactivated] = useState(() => isIntroCompleted())
  const containerRef = useRef<HTMLDivElement>(null)
  const leftPanelRef = useRef<HTMLDivElement>(null)
  const rightPanelRef = useRef<HTMLDivElement>(null)
  const scrollIndicatorRef = useRef<HTMLDivElement>(null)

  const onFinishedRef = useRef(onFinished)
  onFinishedRef.current = onFinished

  const accumulatedDelta = useRef(0)
  const animatingRef = useRef(false)
  const isFinishedRef = useRef(false)
  const touchStartY = useRef(0)
  const touchGestureStartY = useRef(0)
  const isTouchGestureRef = useRef(false)
  const rafId = useRef<number | null>(null)

  // Mise à jour cinématique directe sur le GPU Compositor (zéro layout thrashing)
  const applyStyles = useCallback((progress: number) => {
    const clamped = Math.min(1, Math.max(0, progress))
    // Chaque panneau fait 100% de largeur avec un clip-path sur sa moitié (50%) :
    // un déplacement de 51% suffit à faire sortir totalement chaque battant hors de l'écran.
    const shiftPercent = clamped * 51

    if (leftPanelRef.current) {
      // À l'arrêt (clamped === 0), léger recouvrement d'1px masqué sous le battant droit opaque
      // afin d'éviter toute fine ligne de jointure subpixel ; découpe nette à 50% dès l'ouverture.
      leftPanelRef.current.style.clipPath =
        clamped === 0 ? "inset(0 calc(50% - 1px) 0 0)" : "inset(0 50% 0 0)"
      leftPanelRef.current.style.transform = `translate3d(-${shiftPercent}%, 0, 0)`
    }
    if (rightPanelRef.current) {
      rightPanelRef.current.style.transform = `translate3d(${shiftPercent}%, 0, 0)`
    }

    if (scrollIndicatorRef.current) {
      const indOpacity = Math.max(0, 1 - clamped * 2.8)
      scrollIndicatorRef.current.style.opacity = indOpacity.toString()
    }
  }, [])

  // Désactivation totale de l'animation une fois terminée avec déverrouillage de Lenis
  const completeAnimation = useCallback(() => {
    if (isFinishedRef.current) return
    isFinishedRef.current = true
    markIntroCompleted()

    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current)
      rafId.current = null
    }

    applyStyles(1)

    // Déverrouiller et synchroniser le défilement fluide Lenis + tactile mobile
    document.documentElement.style.overflow = ""
    document.documentElement.style.height = ""
    document.documentElement.style.overscrollBehavior = ""
    document.body.style.overflow = ""
    document.body.style.height = ""
    document.body.style.overscrollBehavior = ""
    document.documentElement.classList.remove("lenis-stopped")
    window.scrollTo(0, 0)

    const win = window as unknown as {
      __lenis?: {
        scrollTo: (t: number, o?: { immediate: boolean }) => void
        start: () => void
        resize?: () => void
      }
    }
    if (win.__lenis) {
      win.__lenis.scrollTo(0, { immediate: true })
      win.__lenis.start()
      win.__lenis.resize?.()
    }

    setIsDeactivated(true)
    onFinishedRef.current()
  }, [applyStyles])

  // Clic ou déclenchement assisté : ouverture fluide vers 100%
  const triggerSmoothOpen = useCallback(() => {
    if (animatingRef.current || isFinishedRef.current) return
    animatingRef.current = true

    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current)
      rafId.current = null
    }

    const targetDelta = isTouchGestureRef.current
      ? TOUCH_TARGET_SCROLL_DELTA
      : TARGET_SCROLL_DELTA
    const startProgress = Math.min(
      1,
      Math.max(0, accumulatedDelta.current / targetDelta)
    )
    const startTime = performance.now()
    const duration = 240 // Animation vive et légère

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const t = Math.min(1, elapsed / duration)
      // Ease-out quad doux
      const ease = t * (2 - t)
      const currentP = startProgress + (1 - startProgress) * ease

      applyStyles(currentP)

      if (t < 1) {
        rafId.current = requestAnimationFrame(animate)
      } else {
        completeAnimation()
      }
    }

    rafId.current = requestAnimationFrame(animate)
  }, [applyStyles, completeAnimation])

  // Support direct de prévisualisation (?opened=1) ou retour SPA si déjà ouvert
  useEffect(() => {
    if (isIntroCompleted()) {
      document.documentElement.style.overflow = ""
      document.documentElement.style.height = ""
      document.body.style.overflow = ""
      document.body.style.height = ""
      setIsDeactivated(true)
      onFinishedRef.current()
    }
  }, [])

  // Gestion des gestes de défilement avec verrouillage absolu de la page sous-jacente
  useEffect(() => {
    if (isDeactivated) return

    // Empêcher la restauration automatique du scroll par le navigateur lors d'un F5
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual"
    }

    // Mettre en pause Lenis tant que le rideau est actif
    const resetAndPauseScroll = () => {
      if (isFinishedRef.current) return
      window.scrollTo(0, 0)
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
      const win = window as unknown as {
        __lenis?: {
          stop: () => void
          scrollTo: (t: number, o?: { immediate: boolean }) => void
          start: () => void
        }
      }
      if (win.__lenis) {
        win.__lenis.scrollTo(0, { immediate: true })
        win.__lenis.stop()
      }
    }

    // Remonter à 0 AVANT de verrouiller overflow:hidden (sinon Chrome peut rester bloqué au scroll restauré)
    resetAndPauseScroll()

    const origHtmlOverflow = document.documentElement.style.overflow
    const origBodyOverflow = document.body.style.overflow
    const origHtmlOverscroll = document.documentElement.style.overscrollBehavior
    const origBodyOverscroll = document.body.style.overscrollBehavior

    document.documentElement.style.overflow = "hidden"
    document.body.style.overflow = "hidden"
    document.documentElement.style.overscrollBehavior = "none"
    document.body.style.overscrollBehavior = "none"
    resetAndPauseScroll()

    const timer1 = setTimeout(resetAndPauseScroll, 60)
    const timer2 = setTimeout(resetAndPauseScroll, 200)

    const handleNativeScroll = () => {
      if (!isFinishedRef.current && window.scrollY !== 0) {
        window.scrollTo(0, 0)
      }
    }
    window.addEventListener("scroll", handleNativeScroll, { passive: true })
    window.addEventListener("load", resetAndPauseScroll)

    // État initial fermé
    applyStyles(0)
    ;(window as unknown as { __curtainMounted?: boolean }).__curtainMounted = true

    const handleWheel = (e: WheelEvent) => {
      if (animatingRef.current || isFinishedRef.current) return
      e.preventDefault()
      e.stopPropagation()
      window.scrollTo(0, 0)

      accumulatedDelta.current += e.deltaY * 0.85
      if (accumulatedDelta.current < 0) accumulatedDelta.current = 0

      const progress = Math.min(
        1,
        Math.max(0, accumulatedDelta.current / TARGET_SCROLL_DELTA)
      )
      applyStyles(progress)

      if (progress >= AUTO_FINISH_THRESHOLD || e.deltaY > 150) {
        triggerSmoothOpen()
        return
      }
    }

    const handleTouchStart = (e: TouchEvent) => {
      if (animatingRef.current || isFinishedRef.current) return
      if (e.touches.length === 0) return
      const y = e.touches[0].clientY
      touchStartY.current = y
      touchGestureStartY.current = y
      isTouchGestureRef.current = true
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (animatingRef.current || isFinishedRef.current) return
      if (e.touches.length === 0) return
      if (e.cancelable) {
        e.preventDefault()
      }
      e.stopPropagation()

      const currentY = e.touches[0].clientY
      if (!isTouchGestureRef.current) {
        touchStartY.current = currentY
        touchGestureStartY.current = currentY
        isTouchGestureRef.current = true
        return
      }

      const diff = touchStartY.current - currentY
      const totalSwipeUp = touchGestureStartY.current - currentY
      touchStartY.current = currentY

      // Sensibilité tactile fluide adaptée aux écrans mobiles 60Hz & 120Hz
      accumulatedDelta.current = Math.max(0, accumulatedDelta.current + diff * 2.2)

      const progress = Math.min(
        1,
        Math.max(0, accumulatedDelta.current / TOUCH_TARGET_SCROLL_DELTA)
      )
      applyStyles(progress)

      if (
        progress >= TOUCH_AUTO_FINISH_THRESHOLD ||
        totalSwipeUp >= 52 ||
        diff >= 22
      ) {
        triggerSmoothOpen()
        return
      }
    }

    const handleTouchEnd = () => {
      if (animatingRef.current || isFinishedRef.current) return
      if (!isTouchGestureRef.current) return

      const totalSwipeUp = touchGestureStartY.current - touchStartY.current
      const progress = accumulatedDelta.current / TOUCH_TARGET_SCROLL_DELTA

      // Un simple glissement du pouce vers le haut (>= 22px) suffit à ouvrir le rideau
      if (totalSwipeUp >= 22 || progress >= 0.16) {
        triggerSmoothOpen()
        return
      }

      // Micro-mouvement involontaire : refermer proprement sans rester bloqué à mi-chemin
      isTouchGestureRef.current = false
      if (accumulatedDelta.current > 0) {
        accumulatedDelta.current = 0
        applyStyles(0)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (animatingRef.current || isFinishedRef.current) return

      if (["ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) {
        e.preventDefault()
        triggerSmoothOpen()
      } else if (["ArrowUp", "PageUp"].includes(e.key)) {
        e.preventDefault()
        accumulatedDelta.current = Math.max(0, accumulatedDelta.current - 80)
        const progress = Math.min(
          1,
          Math.max(0, accumulatedDelta.current / TARGET_SCROLL_DELTA)
        )
        applyStyles(progress)
      }
    }

    const containerEl = containerRef.current
    window.addEventListener("wheel", handleWheel, { passive: false })
    window.addEventListener("touchstart", handleTouchStart, { passive: true })
    window.addEventListener("touchmove", handleTouchMove, { passive: false })
    window.addEventListener("touchend", handleTouchEnd, { passive: true })
    window.addEventListener("touchcancel", handleTouchEnd, { passive: true })
    containerEl?.addEventListener("touchmove", handleTouchMove, { passive: false })
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current)
      }
      clearTimeout(timer1)
      clearTimeout(timer2)
      document.documentElement.style.overflow = isFinishedRef.current ? "" : origHtmlOverflow
      document.body.style.overflow = isFinishedRef.current ? "" : origBodyOverflow
      document.documentElement.style.overscrollBehavior = isFinishedRef.current
        ? ""
        : origHtmlOverscroll
      document.body.style.overscrollBehavior = isFinishedRef.current
        ? ""
        : origBodyOverscroll
      document.documentElement.classList.remove("lenis-stopped")
      const win = window as unknown as {
        __lenis?: { start: () => void; resize?: () => void }
      }
      if (win.__lenis) {
        win.__lenis.start()
        win.__lenis.resize?.()
      }
      window.removeEventListener("scroll", handleNativeScroll)
      window.removeEventListener("load", resetAndPauseScroll)
      window.removeEventListener("wheel", handleWheel)
      window.removeEventListener("touchstart", handleTouchStart)
      window.removeEventListener("touchmove", handleTouchMove)
      window.removeEventListener("touchend", handleTouchEnd)
      window.removeEventListener("touchcancel", handleTouchEnd)
      containerEl?.removeEventListener("touchmove", handleTouchMove)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [applyStyles, isDeactivated, triggerSmoothOpen])

  if (isDeactivated) {
    return null
  }

  return (
    <div
      ref={containerRef}
      onClick={triggerSmoothOpen}
      data-curtain-container="true"
      className="fixed inset-0 z-[100] overflow-hidden touch-none overscroll-none cursor-pointer select-none font-sans"
      style={{ touchAction: "none" }}
      role="button"
      tabIndex={0}
      aria-label="Cliquer ou faire défiler pour entrer et découvrir l'Hôtel Lwili"
    >
      {/* 1. Battant Gauche (0% → 50%) : même cadre inset-0 découpé par clip-path */}
      <div
        ref={leftPanelRef}
        data-curtain-left="true"
        className="absolute inset-0 bg-stone-950 will-change-transform"
        style={{
          clipPath: "inset(0 calc(50% - 1px) 0 0)",
          transform: "translate3d(0%, 0, 0)",
        }}
      >
        <CurtainContent />
      </div>

      {/* 2. Battant Droit (50% → 100%) : même cadre inset-0 découpé par clip-path */}
      <div
        ref={rightPanelRef}
        data-curtain-right="true"
        className="absolute inset-0 bg-stone-950 will-change-transform"
        style={{
          clipPath: "inset(0 0 0 50%)",
          transform: "translate3d(0%, 0, 0)",
        }}
      >
        <CurtainContent />
      </div>

      {/* 3. Indicateur de Défilement */}
      <div
        ref={scrollIndicatorRef}
        className="absolute bottom-10 inset-x-0 flex flex-col items-center justify-center pointer-events-none z-10 text-white/80 transition-opacity"
        style={{ opacity: 1 }}
      >
        <div className="flex flex-col items-center gap-2.5">
          <div className="w-5 h-9 border border-white/60 flex items-start justify-center p-1 bg-black/60 rounded-full">
            <div className="w-1 h-2.5 bg-amber-400 lwili-scroll-cue rounded-full" />
          </div>
          <span className="text-xs uppercase tracking-[0.2em] font-sans text-stone-200 font-medium">
            Défiler pour explorer
          </span>
        </div>
      </div>
    </div>
  )
}
