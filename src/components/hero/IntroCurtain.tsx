import { useEffect, useRef, useState, useCallback } from "react"

interface IntroCurtainProps {
  onFinished: () => void
}

const TARGET_SCROLL_DELTA = 260 // Distance de scroll naturel pour ouvrir complètement les battants
const AUTO_FINISH_THRESHOLD = 0.65 // Au-delà de 65% d'ouverture, achèvement fluide automatique

export function IntroCurtain({ onFinished }: IntroCurtainProps) {
  const [isDeactivated, setIsDeactivated] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const leftPanelRef = useRef<HTMLDivElement>(null)
  const rightPanelRef = useRef<HTMLDivElement>(null)
  const scrollIndicatorRef = useRef<HTMLDivElement>(null)

  const accumulatedDelta = useRef(0)
  const animatingRef = useRef(false)
  const isFinishedRef = useRef(false)
  const touchStartY = useRef(0)
  const rafId = useRef<number | null>(null)

  // Mise à jour cinématique directe sur le GPU Compositor (ultra-légère, zéro layout thrashing)
  const applyStyles = useCallback((progress: number) => {
    const clamped = Math.min(1, Math.max(0, progress))
    const percent = clamped * 101

    // 1. Les battants gauche et droit emportent chacun leur moitié d'image et de texte vers l'extérieur
    if (leftPanelRef.current) {
      leftPanelRef.current.style.transform = `translate3d(-${percent}%, 0, 0)`
    }
    if (rightPanelRef.current) {
      rightPanelRef.current.style.transform = `translate3d(${percent}%, 0, 0)`
    }

    // 2. L'indicateur de défilement central s'estompe rapidement pour dégager la vue
    if (scrollIndicatorRef.current) {
      const indOpacity = Math.max(0, 1 - clamped * 2.8)
      scrollIndicatorRef.current.style.opacity = indOpacity.toString()
    }
  }, [])

  // Throttle des mises à jour à l'aide de requestAnimationFrame pour 60 FPS constants
  const queueApply = useCallback((progress: number) => {
    if (rafId.current !== null) return
    rafId.current = requestAnimationFrame(() => {
      applyStyles(progress)
      rafId.current = null
    })
  }, [applyStyles])

  // Désactivation totale de l'animation une fois terminée avec déverrouillage de Lenis
  const completeAnimation = useCallback(() => {
    if (isFinishedRef.current) return
    isFinishedRef.current = true

    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current)
      rafId.current = null
    }

    applyStyles(1)

    // Déverrouiller et synchroniser le défilement fluide Lenis
    document.documentElement.style.overflow = ""
    document.documentElement.style.height = ""
    document.body.style.overflow = ""
    document.body.style.height = ""
    window.scrollTo(0, 0)

    const win = window as unknown as {
      __lenis?: {
        scrollTo: (t: number, o?: { immediate: boolean }) => void
        start: () => void
      }
    }
    if (win.__lenis) {
      win.__lenis.scrollTo(0, { immediate: true })
      win.__lenis.start()
    }

    setIsDeactivated(true)
    onFinished()
  }, [applyStyles, onFinished])

  // Clic ou déclenchement assisté : ouverture fluide vers 100%
  const triggerSmoothOpen = useCallback(() => {
    if (animatingRef.current || isFinishedRef.current) return
    animatingRef.current = true

    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current)
      rafId.current = null
    }

    const startProgress = Math.min(1, Math.max(0, accumulatedDelta.current / TARGET_SCROLL_DELTA))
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
        requestAnimationFrame(animate)
      } else {
        completeAnimation()
      }
    }

    requestAnimationFrame(animate)
  }, [applyStyles, completeAnimation])

  // Support direct de prévisualisation (?opened=1)
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("opened=1")) {
      document.documentElement.style.overflow = ""
      document.documentElement.style.height = ""
      document.body.style.overflow = ""
      document.body.style.height = ""
      setIsDeactivated(true)
      onFinished()
    }
  }, [onFinished])

  // Gestion des gestes de défilement avec verrouillage absolu de la page sous-jacente
  useEffect(() => {
    if (isDeactivated) return

    // Mettre en pause Lenis tant que le rideau est actif
    const pauseLenis = () => {
      const win = window as unknown as {
        __lenis?: {
          stop: () => void
          scrollTo: (t: number, o?: { immediate: boolean }) => void
          start: () => void
        }
      }
      if (win.__lenis) {
        win.__lenis.stop()
        win.__lenis.scrollTo(0, { immediate: true })
      }
    }

    pauseLenis()
    const timer1 = setTimeout(pauseLenis, 60)
    const timer2 = setTimeout(pauseLenis, 180)

    // Verrouiller strictement le défilement de la page au sommet exact (0px)
    const origHtmlOverflow = document.documentElement.style.overflow
    const origHtmlHeight = document.documentElement.style.height
    const origBodyOverflow = document.body.style.overflow
    const origBodyHeight = document.body.style.height

    document.documentElement.style.overflow = "hidden"
    document.documentElement.style.height = "100%"
    document.body.style.overflow = "hidden"
    document.body.style.height = "100%"
    window.scrollTo(0, 0)

    // État initial fermé
    applyStyles(0)
    ;(window as unknown as { __curtainMounted?: boolean }).__curtainMounted = true

    const handleWheel = (e: WheelEvent) => {
      if (animatingRef.current || isFinishedRef.current) return
      // Bloquer tout défilement de la page en dessous pendant l'animation du rideau
      e.preventDefault()
      e.stopPropagation()
      window.scrollTo(0, 0)

      // Suivi direct et adaptatif au scroll de la molette / trackpad
      accumulatedDelta.current += e.deltaY * 0.85
      if (accumulatedDelta.current < 0) accumulatedDelta.current = 0

      const progress = Math.min(1, Math.max(0, accumulatedDelta.current / TARGET_SCROLL_DELTA))
      applyStyles(progress)

      // Si l'utilisateur dépasse le seuil ou donne un geste vif, achèvement fluide vers 100%
      if (progress >= AUTO_FINISH_THRESHOLD || e.deltaY > 150) {
        triggerSmoothOpen()
        return
      }
    }

    const handleTouchStart = (e: TouchEvent) => {
      touchStartY.current = e.touches[0].clientY
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (animatingRef.current || isFinishedRef.current) return
      e.preventDefault()
      e.stopPropagation()

      const currentY = e.touches[0].clientY
      const diff = touchStartY.current - currentY
      touchStartY.current = currentY

      accumulatedDelta.current += diff * 1.5
      if (accumulatedDelta.current < 0) accumulatedDelta.current = 0

      const progress = Math.min(1, Math.max(0, accumulatedDelta.current / TARGET_SCROLL_DELTA))
      applyStyles(progress)

      if (progress >= AUTO_FINISH_THRESHOLD || diff > 45) {
        triggerSmoothOpen()
        return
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
        const progress = Math.min(1, Math.max(0, accumulatedDelta.current / TARGET_SCROLL_DELTA))
        applyStyles(progress)
      }
    }

    window.addEventListener("wheel", handleWheel, { passive: false })
    window.addEventListener("touchstart", handleTouchStart, { passive: true })
    window.addEventListener("touchmove", handleTouchMove, { passive: false })
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current)
      }
      clearTimeout(timer1)
      clearTimeout(timer2)
      document.documentElement.style.overflow = origHtmlOverflow
      document.documentElement.style.height = origHtmlHeight
      document.body.style.overflow = origBodyOverflow
      document.body.style.height = origBodyHeight
      window.removeEventListener("wheel", handleWheel)
      window.removeEventListener("touchstart", handleTouchStart)
      window.removeEventListener("touchmove", handleTouchMove)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [applyStyles, completeAnimation, isDeactivated, triggerSmoothOpen])

  // Lorsque l'animation est totalement finie, elle se désactive totalement
  if (isDeactivated) {
    return null
  }

  return (
    <div
      ref={containerRef}
      onClick={triggerSmoothOpen}
      data-curtain-container="true"
      className="fixed inset-0 z-50 overflow-hidden cursor-pointer select-none font-sans"
      role="button"
      tabIndex={0}
      aria-label="Cliquer ou faire défiler pour entrer et découvrir l'Hôtel Lwili"
    >
      {/* 1. Battant Gauche (0 à 50% de l'écran) : emporte la moitié gauche de l'image et du texte vers la gauche sans aucune bande sombre */}
      <div
        ref={leftPanelRef}
        data-curtain-left="true"
        className="absolute top-0 left-0 w-1/2 h-full overflow-hidden bg-stone-950 will-change-transform"
        style={{ transform: "translate3d(0%, 0, 0)" }}
      >
        {/* Conteneur Pleine Largeur calé à gauche */}
        <div className="absolute top-0 left-0 w-[100vw] h-full pointer-events-none select-none">
          {/* Motif traditionnel Lwili avec voile uniforme 65% (sans dégradé sombre au centre) */}
          <div
            className="absolute inset-0 bg-repeat bg-center"
            style={{
              backgroundImage: "url('/images/lwili-pattern.png')",
              backgroundSize: "280px auto",
            }}
          />
          <div className="absolute inset-0 bg-black/65" />

          {/* Moitié Gauche du Titre Imposant (GPU-léger, sans filtre lourd) */}
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <h1
              className="font-serif text-white tracking-[-0.04em] leading-none max-w-6xl flex flex-wrap items-baseline justify-center gap-x-4 sm:gap-x-6 gap-y-2"
              style={{ textShadow: "0 2px 14px rgba(0,0,0,0.9)" }}
            >
              <span className="font-medium text-7xl sm:text-9xl md:text-[10rem] lg:text-[12rem] xl:text-[14rem] text-white">
                Lwili
              </span>
              <span className="italic font-light text-amber-300 text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl tracking-tight">
                présente
              </span>
            </h1>

            <p
              className="mt-6 sm:mt-8 text-base sm:text-xl md:text-2xl text-stone-200 font-sans max-w-2xl font-light tracking-wide px-4 leading-relaxed"
              style={{ textShadow: "0 1px 6px rgba(0,0,0,0.85)" }}
            >
              L’élégance authentique d’un sanctuaire soudano-sahélien.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Battant Droit (50% à 100% de l'écran) : emporte la moitié droite de l'image et du texte vers la droite sans aucune bande sombre */}
      <div
        ref={rightPanelRef}
        className="absolute top-0 right-0 w-1/2 h-full overflow-hidden bg-stone-950 will-change-transform"
        style={{ transform: "translate3d(0%, 0, 0)" }}
      >
        {/* Conteneur Pleine Largeur calé à droite */}
        <div className="absolute top-0 right-0 w-[100vw] h-full pointer-events-none select-none">
          {/* Motif traditionnel Lwili avec voile uniforme 65% (sans dégradé sombre au centre) */}
          <div
            className="absolute inset-0 bg-repeat bg-center"
            style={{
              backgroundImage: "url('/images/lwili-pattern.png')",
              backgroundSize: "280px auto",
            }}
          />
          <div className="absolute inset-0 bg-black/65" />

          {/* Moitié Droite du Titre Imposant (GPU-léger, sans filtre lourd) */}
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <h1
              className="font-serif text-white tracking-[-0.04em] leading-none max-w-6xl flex flex-wrap items-baseline justify-center gap-x-4 sm:gap-x-6 gap-y-2"
              style={{ textShadow: "0 2px 14px rgba(0,0,0,0.9)" }}
            >
              <span className="font-medium text-7xl sm:text-9xl md:text-[10rem] lg:text-[12rem] xl:text-[14rem] text-white">
                Lwili
              </span>
              <span className="italic font-light text-amber-300 text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl tracking-tight">
                présente
              </span>
            </h1>

            <p
              className="mt-6 sm:mt-8 text-base sm:text-xl md:text-2xl text-stone-200 font-sans max-w-2xl font-light tracking-wide px-4 leading-relaxed"
              style={{ textShadow: "0 1px 6px rgba(0,0,0,0.85)" }}
            >
              L’élégance authentique d’un sanctuaire soudano-sahélien.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Indicateur de Défilement (S'estompe dès le début du geste pour laisser l'ouverture dégagée) */}
      <div
        ref={scrollIndicatorRef}
        className="absolute bottom-10 inset-x-0 flex flex-col items-center justify-center pointer-events-none z-10 text-white/80 transition-opacity"
        style={{ opacity: 1 }}
      >
        <div className="flex flex-col items-center gap-2.5">
          <div className="w-5 h-9 border border-white/60 flex items-start justify-center p-1 bg-black/60 rounded-none">
            <div className="w-1 h-2.5 bg-amber-400 animate-bounce rounded-none" />
          </div>
          <span className="text-[10px] sm:text-xs uppercase tracking-[0.25em] font-mono text-stone-300/80 font-medium">
            Défiler pour explorer ↓
          </span>
        </div>
      </div>
    </div>
  )
}
