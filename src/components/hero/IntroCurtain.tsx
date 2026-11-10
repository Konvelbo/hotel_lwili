import { useRef, useImperativeHandle, forwardRef } from "react"

export interface IntroCurtainHandle {
  setProgress: (progress: number) => void
}

interface IntroCurtainProps {
  onEnterClick?: () => void
}

export const IntroCurtain = forwardRef<IntroCurtainHandle, IntroCurtainProps>(
  function IntroCurtain({ onEnterClick }, ref) {
    const containerRef = useRef<HTMLDivElement>(null)
    const leftPanelRef = useRef<HTMLDivElement>(null)
    const rightPanelRef = useRef<HTMLDivElement>(null)
    const centerContentRef = useRef<HTMLDivElement>(null)
    const scrollIndicatorRef = useRef<HTMLDivElement>(null)

    // Contrôle direct haute performance sans re-render React (60 FPS GPU Compositor)
    useImperativeHandle(
      ref,
      () => ({
        setProgress: (progress: number) => {
          const clamped = Math.min(1, Math.max(0, progress))

          // 1. Déplacement cinématique des deux panneaux du rideau Lwili
          if (leftPanelRef.current) {
            leftPanelRef.current.style.transform = `translate3d(${-clamped * 101}%, 0, 0)`
          }
          if (rightPanelRef.current) {
            rightPanelRef.current.style.transform = `translate3d(${clamped * 101}%, 0, 0)`
          }

          // 2. Disparition fluide et douce du titre imposant au fur et à mesure du scroll
          if (centerContentRef.current) {
            const textOpacity = Math.max(0, 1 - clamped * 2.6)
            centerContentRef.current.style.opacity = textOpacity.toString()
            centerContentRef.current.style.transform = `translate3d(0, ${-clamped * 45}px, 0)`
            centerContentRef.current.style.pointerEvents = clamped > 0.35 ? "none" : "auto"
          }

          // 3. Disparition rapide de l'indicateur de défilement
          if (scrollIndicatorRef.current) {
            const indOpacity = Math.max(0, 1 - clamped * 3.8)
            scrollIndicatorRef.current.style.opacity = indOpacity.toString()
          }

          // 4. Désactivation des clics sur le rideau dès qu'il est ouvert à plus de 95%
          if (containerRef.current) {
            containerRef.current.style.pointerEvents = clamped >= 0.95 ? "none" : "auto"
          }
        },
      }),
      []
    )

    return (
      <div
        ref={containerRef}
        onClick={onEnterClick}
        className="absolute inset-0 z-30 overflow-hidden cursor-pointer select-none font-sans"
        role="button"
        tabIndex={0}
        aria-label="Cliquer ou faire défiler pour entrer et découvrir l'Hôtel Lwili"
      >
        {/* Moitié Gauche du Rideau Lwili */}
        <div
          ref={leftPanelRef}
          className="absolute top-0 left-0 w-1/2 h-full overflow-hidden bg-stone-950 will-change-transform border-r border-amber-950/20"
          style={{ transform: "translate3d(0%, 0, 0)" }}
        >
          <div
            className="absolute top-0 left-0 w-[200vw] h-full bg-repeat bg-center"
            style={{
              backgroundImage: "url('/images/lwili-pattern.png')",
              backgroundSize: "280px auto",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/60 to-black/75" />
        </div>

        {/* Moitié Droite du Rideau Lwili */}
        <div
          ref={rightPanelRef}
          className="absolute top-0 right-0 w-1/2 h-full overflow-hidden bg-stone-950 will-change-transform border-l border-amber-950/20"
          style={{ transform: "translate3d(0%, 0, 0)" }}
        >
          <div
            className="absolute top-0 right-0 w-[200vw] h-full bg-repeat bg-center"
            style={{
              backgroundImage: "url('/images/lwili-pattern.png')",
              backgroundSize: "280px auto",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-l from-black/80 via-black/60 to-black/75" />
        </div>

        {/* Contenu Central Monumental : "Lwili présente" (Sans le badge supprimé, grand et imposant) */}
        <div
          ref={centerContentRef}
          className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center select-none will-change-transform z-10"
          style={{ opacity: 1, transform: "translate3d(0, 0, 0)" }}
        >
          <h1 className="font-serif text-white tracking-[-0.04em] leading-none drop-shadow-[0_20px_45px_rgba(0,0,0,0.95)] max-w-6xl flex flex-wrap items-baseline justify-center gap-x-4 sm:gap-x-6 gap-y-2">
            <span className="font-medium text-7xl sm:text-9xl md:text-[10rem] lg:text-[12rem] xl:text-[14rem] text-white">
              Lwili
            </span>
            <span className="italic font-light text-amber-300 text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl tracking-tight">
              présente
            </span>
          </h1>

          <p className="mt-6 sm:mt-8 text-base sm:text-xl md:text-2xl text-stone-200 font-sans max-w-2xl font-light tracking-wide px-4 drop-shadow-lg leading-relaxed">
            L’élégance authentique d’un sanctuaire soudano-sahélien.
          </p>
        </div>

        {/* Indicateur de Défilement Scroll-Driven (0px radius strict) */}
        <div
          ref={scrollIndicatorRef}
          className="absolute bottom-10 inset-x-0 flex flex-col items-center justify-center pointer-events-none z-10 text-white/80 transition-opacity"
          style={{ opacity: 1 }}
        >
          <div className="flex flex-col items-center gap-2.5">
            <div className="w-5 h-9 border border-white/60 flex items-start justify-center p-1 bg-black/40 backdrop-blur-sm rounded-none">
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
)
