import { useEffect, useRef, useState } from "react"
import gsap from "gsap"

interface IntroCurtainProps {
  onOpened?: () => void
}

export function IntroCurtain({ onOpened }: IntroCurtainProps) {
  const [isRevealed, setIsRevealed] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const leftPanelRef = useRef<HTMLDivElement>(null)
  const rightPanelRef = useRef<HTMLDivElement>(null)
  const centerContentRef = useRef<HTMLDivElement>(null)
  const scrollIndicatorRef = useRef<HTMLDivElement>(null)
  const animatingRef = useRef(false)

  const triggerReveal = () => {
    if (animatingRef.current || isRevealed) return
    animatingRef.current = true

    // Timeline GSAP ultra-légère accélérée par le GPU (transform3d)
    const tl = gsap.timeline({
      onComplete: () => {
        setIsRevealed(true)
        if (onOpened) onOpened()
      },
    })

    // 1. Disparition fluide du contenu central et de l'indicateur
    tl.to([centerContentRef.current, scrollIndicatorRef.current], {
      opacity: 0,
      scale: 0.95,
      duration: 0.45,
      ease: "power2.out",
    })

    // 2. Séparation cinématique des deux moitiés du rideau Lwili
    tl.to(
      leftPanelRef.current,
      {
        xPercent: -100,
        duration: 1.1,
        ease: "power3.inOut",
        force3D: true,
      },
      "-=0.2"
    )

    tl.to(
      rightPanelRef.current,
      {
        xPercent: 100,
        duration: 1.1,
        ease: "power3.inOut",
        force3D: true,
      },
      "<"
    )
  }

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("opened=1")) {
      setIsRevealed(true)
      if (onOpened) onOpened()
    }
  }, [onOpened])

  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY > 15) {
        triggerReveal()
      }
    }

    let touchStartY = 0
    const handleTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0].clientY
    }
    const handleTouchMove = (e: TouchEvent) => {
      if (touchStartY - e.touches[0].clientY > 30) {
        triggerReveal()
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (["ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) {
        triggerReveal()
      }
    }

    window.addEventListener("wheel", handleWheel, { passive: true })
    window.addEventListener("touchstart", handleTouchStart, { passive: true })
    window.addEventListener("touchmove", handleTouchMove, { passive: true })
    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("wheel", handleWheel)
      window.removeEventListener("touchstart", handleTouchStart)
      window.removeEventListener("touchmove", handleTouchMove)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isRevealed])

  if (isRevealed) return null

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 overflow-hidden cursor-pointer select-none"
      onClick={triggerReveal}
      role="button"
      tabIndex={0}
      aria-label="Cliquer pour entrer et découvrir l'Hôtel Lwili"
    >
      {/* Moitié Gauche du Rideau Lwili */}
      <div
        ref={leftPanelRef}
        className="absolute top-0 left-0 w-1/2 h-full overflow-hidden bg-stone-950 will-change-transform border-r border-amber-950/20"
      >
        <div
          className="absolute top-0 left-0 w-[200vw] h-full bg-repeat bg-center"
          style={{
            backgroundImage: "url('/images/lwili-pattern.png')",
            backgroundSize: "280px auto",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/55 to-black/70" />
      </div>

      {/* Moitié Droite du Rideau Lwili */}
      <div
        ref={rightPanelRef}
        className="absolute top-0 right-0 w-1/2 h-full overflow-hidden bg-stone-950 will-change-transform border-l border-amber-950/20"
      >
        <div
          className="absolute top-0 right-0 w-[200vw] h-full bg-repeat bg-center"
          style={{
            backgroundImage: "url('/images/lwili-pattern.png')",
            backgroundSize: "280px auto",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-l from-black/75 via-black/55 to-black/70" />
      </div>

      {/* Contenu Central : "Lwili présente" */}
      <div
        ref={centerContentRef}
        className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none will-change-transform z-10"
      >
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/60 border border-amber-400/30 backdrop-blur-md mb-6">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <span className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.25em] text-amber-200/90 font-medium">
            Ouagadougou • Burkina Faso
          </span>
        </div>

        <h1 className="text-4xl sm:text-6xl md:text-8xl font-serif text-white tracking-tight leading-tight max-w-4xl drop-shadow-[0_10px_25px_rgba(0,0,0,0.8)]">
          Lwili <span className="italic font-light text-amber-300">présente</span>
        </h1>

        <p className="mt-4 sm:mt-6 text-sm sm:text-base md:text-lg text-stone-300 font-sans max-w-xl font-light tracking-wide px-4 drop-shadow-md">
          L’élégance authentique d’un sanctuaire soudano-sahélien.
        </p>
      </div>

      {/* Indicateur de Défilement (SVG animé en bas) */}
      <div
        ref={scrollIndicatorRef}
        className="absolute bottom-10 inset-x-0 flex flex-col items-center justify-center pointer-events-none z-10 text-white/80 transition-all duration-300"
      >
        <div className="flex flex-col items-center gap-2">
          {/* SVG Souris avec molette animée */}
          <div className="w-6 h-10 rounded-full border-2 border-white/60 flex items-start justify-center p-1.5 shadow-lg backdrop-blur-sm bg-black/30">
            <div className="w-1.5 h-2.5 rounded-full bg-amber-400 animate-bounce" />
          </div>
          <span className="text-[10px] sm:text-xs uppercase tracking-[0.2em] font-mono text-stone-300/80 font-medium">
            Défiler pour explorer ↓
          </span>
        </div>
      </div>
    </div>
  )
}
