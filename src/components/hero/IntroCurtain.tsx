import { useEffect, useRef, useState, useCallback } from "react"
import { isIntroCompleted, markIntroCompleted } from "@/lib/introState"

interface IntroCurtainProps {
  onFinished: () => void
}

const TARGET_SCROLL_DELTA = 260 // Distance de traction (molette & tactile) pour ouvrir les battants
const AUTO_FINISH_THRESHOLD = 0.65 // Au-delà de 65%, achèvement fluide automatique (identique desktop & mobile)
const TOUCH_TRACTION_FACTOR = 1.15 // Traction tactile proportionnelle 1:1 sous le doigt
const TOUCH_FLICK_MIN_PX = 85 // Distance minimale avant qu'un geste très rapide n'achève l'ouverture
const TOUCH_FLICK_VELOCITY = 1.35 // Vitesse (px/ms) d'un lancer franc vers le haut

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
  const targetProgressRef = useRef(0)
  const displayedProgressRef = useRef(0)
  const tractionRafId = useRef<number | null>(null)
  const lastTractionFrameRef = useRef(0)

  const animatingRef = useRef(false)
  const isFinishedRef = useRef(false)
  const touchStartY = useRef(0)
  const touchGestureStartY = useRef(0)
  const lastTouchTimeRef = useRef(0)
  const touchVelocityRef = useRef(0)
  const isTouchGestureRef = useRef(false)
  const suppressNextClickRef = useRef(false)
  const suppressClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rafId = useRef<number | null>(null)

  // Mise à jour cinématique directe sur le GPU Compositor (zéro layout thrashing)
  const applyStyles = useCallback((progress: number) => {
    const clamped = Math.min(1, Math.max(0, progress))
    displayedProgressRef.current = clamped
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
      const indOpacity = Math.max(0, 1 - clamped * 2.4)
      scrollIndicatorRef.current.style.opacity = indOpacity.toString()
    }
  }, [])

  // Interpolation fluide de la traction (identique molette desktop & doigt mobile)
  const setTractionProgress = useCallback(
    (nextTarget: number) => {
      targetProgressRef.current = Math.min(1, Math.max(0, nextTarget))
      if (tractionRafId.current !== null || animatingRef.current || isFinishedRef.current) {
        return
      }
      lastTractionFrameRef.current = performance.now()
      const step = (now: number) => {
        if (animatingRef.current || isFinishedRef.current) {
          tractionRafId.current = null
          return
        }
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTractionFrameRef.current) / 1000))
        lastTractionFrameRef.current = now

        const target = targetProgressRef.current
        const current = displayedProgressRef.current
        const diff = target - current

        if (Math.abs(diff) < 0.0008) {
          applyStyles(target)
          tractionRafId.current = null
          return
        }

        // Lissage exponentiel indépendant du taux de rafraîchissement (60Hz / 120Hz)
        const alpha = 1 - Math.exp(-22 * dt)
        applyStyles(current + diff * alpha)
        tractionRafId.current = requestAnimationFrame(step)
      }
      tractionRafId.current = requestAnimationFrame(step)
    },
    [applyStyles]
  )

  // Désactivation totale de l'animation une fois terminée avec déverrouillage de Lenis
  const completeAnimation = useCallback(() => {
    if (isFinishedRef.current) return
    isFinishedRef.current = true
    markIntroCompleted()

    if (tractionRafId.current !== null) {
      cancelAnimationFrame(tractionRafId.current)
      tractionRafId.current = null
    }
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

  // Clic ou déclenchement assisté : achèvement fluide depuis la position exacte des battants
  const triggerSmoothOpen = useCallback(() => {
    if (animatingRef.current || isFinishedRef.current) return
    animatingRef.current = true

    if (tractionRafId.current !== null) {
      cancelAnimationFrame(tractionRafId.current)
      tractionRafId.current = null
    }
    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current)
      rafId.current = null
    }

    const startProgress = displayedProgressRef.current
    const startTime = performance.now()
    // Durée proportionnelle à la distance restante pour une sortie soyeuse sans à-coup
    const duration = Math.max(240, Math.round((1 - startProgress) * 420))

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime
      const t = Math.min(1, elapsed / duration)
      // Ease-out cubique fluide
      const ease = 1 - Math.pow(1 - t, 3)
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

  const handleContainerClick = useCallback(() => {
    if (suppressNextClickRef.current) return
    triggerSmoothOpen()
  }, [triggerSmoothOpen])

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

      accumulatedDelta.current = Math.min(
        TARGET_SCROLL_DELTA,
        Math.max(0, accumulatedDelta.current + e.deltaY * 0.85)
      )

      const progress = accumulatedDelta.current / TARGET_SCROLL_DELTA
      setTractionProgress(progress)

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
      lastTouchTimeRef.current = performance.now()
      touchVelocityRef.current = 0
      isTouchGestureRef.current = true
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (animatingRef.current || isFinishedRef.current) return
      if (e.touches.length === 0) return
      if (e.cancelable) {
        e.preventDefault()
      }
      e.stopPropagation()

      const now = performance.now()
      const currentY = e.touches[0].clientY
      if (!isTouchGestureRef.current) {
        touchStartY.current = currentY
        touchGestureStartY.current = currentY
        lastTouchTimeRef.current = now
        touchVelocityRef.current = 0
        isTouchGestureRef.current = true
        return
      }

      const diff = touchStartY.current - currentY
      const dt = Math.max(4, now - lastTouchTimeRef.current)
      const instantVelocity = diff / dt
      touchVelocityRef.current =
        touchVelocityRef.current * 0.45 + instantVelocity * 0.55

      touchStartY.current = currentY
      lastTouchTimeRef.current = now

      if (Math.abs(touchGestureStartY.current - currentY) >= 8) {
        suppressNextClickRef.current = true
      }

      // Même effet de traction bidirectionnelle que sur desktop :
      // glisser vers le haut écarte les battants proportionnellement,
      // glisser vers le bas les referme en douceur sous le doigt.
      accumulatedDelta.current = Math.min(
        TARGET_SCROLL_DELTA,
        Math.max(0, accumulatedDelta.current + diff * TOUCH_TRACTION_FACTOR)
      )

      const progress = accumulatedDelta.current / TARGET_SCROLL_DELTA
      setTractionProgress(progress)

      // Achèvement fluide automatique uniquement au-delà de 65% (identique desktop)
      if (progress >= AUTO_FINISH_THRESHOLD) {
        triggerSmoothOpen()
        return
      }
    }

    const handleTouchEnd = () => {
      if (animatingRef.current || isFinishedRef.current) return
      if (!isTouchGestureRef.current) return

      const totalSwipeUp = touchGestureStartY.current - touchStartY.current
      const progress = accumulatedDelta.current / TARGET_SCROLL_DELTA
      const releaseVelocity = touchVelocityRef.current
      isTouchGestureRef.current = false

      if (suppressNextClickRef.current) {
        if (suppressClickTimerRef.current !== null) {
          clearTimeout(suppressClickTimerRef.current)
        }
        suppressClickTimerRef.current = setTimeout(() => {
          suppressNextClickRef.current = false
          suppressClickTimerRef.current = null
        }, 350)
      }

      // Seul un lancer franc et ample vers le haut achève l'ouverture au relâchement ;
      // sinon les battants restent maintenus à leur degré d'ouverture exact (comme à la molette desktop)
      if (
        progress >= AUTO_FINISH_THRESHOLD ||
        (releaseVelocity >= TOUCH_FLICK_VELOCITY &&
          totalSwipeUp >= TOUCH_FLICK_MIN_PX &&
          progress >= 0.3)
      ) {
        triggerSmoothOpen()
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
        setTractionProgress(accumulatedDelta.current / TARGET_SCROLL_DELTA)
      }
    }

    const touchTarget: EventTarget = containerRef.current ?? window
    window.addEventListener("wheel", handleWheel, { passive: false })
    touchTarget.addEventListener("touchstart", handleTouchStart as EventListener, {
      passive: true,
    })
    touchTarget.addEventListener("touchmove", handleTouchMove as EventListener, {
      passive: false,
    })
    touchTarget.addEventListener("touchend", handleTouchEnd as EventListener, {
      passive: true,
    })
    touchTarget.addEventListener("touchcancel", handleTouchEnd as EventListener, {
      passive: true,
    })
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      if (tractionRafId.current !== null) {
        cancelAnimationFrame(tractionRafId.current)
        tractionRafId.current = null
      }
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current)
        rafId.current = null
      }
      if (suppressClickTimerRef.current !== null) {
        clearTimeout(suppressClickTimerRef.current)
        suppressClickTimerRef.current = null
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
      touchTarget.removeEventListener("touchstart", handleTouchStart as EventListener)
      touchTarget.removeEventListener("touchmove", handleTouchMove as EventListener)
      touchTarget.removeEventListener("touchend", handleTouchEnd as EventListener)
      touchTarget.removeEventListener("touchcancel", handleTouchEnd as EventListener)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [applyStyles, isDeactivated, setTractionProgress, triggerSmoothOpen])

  if (isDeactivated) {
    return null
  }

  return (
    <div
      ref={containerRef}
      onClick={handleContainerClick}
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
