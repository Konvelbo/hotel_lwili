import { useEffect, useRef, useState, useCallback } from "react"
import gsap from "gsap"

export type SlideData = {
  id: string
  image: string
  title: string
  category: string
  caption: string
  roomPrice?: string
}

export const HERO_SLIDES: SlideData[] = [
  {
    id: "huttes-nuit",
    image: "/images/hero_slide_01.webp",
    title: "Bungalows ronds sous les étoiles",
    category: "Architecture Soudano-Sahélienne",
    caption: "Briques de terre cuite et toitures coniques de paille illuminées.",
    roomPrice: "35 000 FCFA / nuit",
  },
  {
    id: "suite-luxe",
    image: "/images/hero_slide_02.webp",
    title: "Suite Prestige & Voilages de soie",
    category: "Chambres & Suites d’Art",
    caption: "Confort contemporain, climatisation, salle de bain privée et lit king-size.",
    roomPrice: "45 000 FCFA / nuit",
  },
  {
    id: "facade-doree",
    image: "/images/hero_slide_03.webp",
    title: "Lumière crépusculaire d'Ouagadougou",
    category: "Sanctuaire de Sérénité",
    caption: "Une oasis de fraîcheur et de paix préservée du tumulte urbain.",
    roomPrice: "38 000 FCFA / nuit",
  },
  {
    id: "chambre-danfani",
    image: "/images/hero_slide_04.webp",
    title: "Chambre d'Hôte & Faso Dan Fani",
    category: "Patrimoine Textile",
    caption: "Linge de lit artisanal tissé à la main selon la grande tradition burkinabé.",
    roomPrice: "40 000 FCFA / nuit",
  },
  {
    id: "jardin-bougainvilliers",
    image: "/images/hero_slide_05.webp",
    title: "Patio arboré & Bougainvilliers",
    category: "Jardin Tropical",
    caption: "Espaces de détente ombragés pour savourer le petit-déjeuner et nos cocktails.",
    roomPrice: "Restaurant & Bar",
  },
]

interface HeroBackgroundProps {
  isAutoPlayActive?: boolean
  onSlideChange?: (slide: SlideData, index: number) => void
}

export function HeroBackground({ isAutoPlayActive = true, onSlideChange }: HeroBackgroundProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const currentIndexRef = useRef(0)
  const slideRefs = useRef<(HTMLDivElement | null)[]>([])
  const isTransitioningRef = useRef(false)
  const currentTimelineRef = useRef<gsap.core.Timeline | null>(null)

  // Transition cinématique GSAP : réponse instantanée (zéro latence) et glissement ultra-soyeux
  const goToSlide = useCallback((targetIndex: number) => {
    const current = currentIndexRef.current
    if (targetIndex === current) return

    const currentSlideEl = slideRefs.current[current]
    const nextSlideEl = slideRefs.current[targetIndex]

    if (!currentSlideEl || !nextSlideEl) return

    // 1. Réactivité immédiate : mise à jour instantanée de l'index pour les indicateurs (zéro délai perçu)
    currentIndexRef.current = targetIndex
    setCurrentIndex(targetIndex)
    if (onSlideChange) {
      onSlideChange(HERO_SLIDES[targetIndex], targetIndex)
    }

    // 2. Interrompre toute transition en cours pour obéir immédiatement au clic
    if (currentTimelineRef.current) {
      currentTimelineRef.current.kill()
    }

    isTransitioningRef.current = true

    // 3. Préparer la diapositive entrante au-dessus de la diapositive actuelle
    gsap.set(nextSlideEl, {
      xPercent: -100,
      autoAlpha: 1,
      zIndex: 2,
      force3D: true,
    })

    // 4. Diapositive actuelle sous-jacente (couvre l'écran à 100%, zéro trou noir)
    gsap.set(currentSlideEl, {
      zIndex: 1,
      autoAlpha: 1,
      xPercent: 0,
      force3D: true,
    })

    const tl = gsap.timeline({
      defaults: { ease: "power2.out", duration: 0.65 },
      onComplete: () => {
        // Nettoyage après fin parfaite de l'animation
        gsap.set(currentSlideEl, { autoAlpha: 0, zIndex: 0, xPercent: 0 })
        gsap.set(nextSlideEl, { zIndex: 1, xPercent: 0 })
        isTransitioningRef.current = false
      },
    })

    currentTimelineRef.current = tl

    // La nouvelle diapositive glisse fluidement par-dessus
    tl.to(nextSlideEl, { xPercent: 0, force3D: true }, 0)

    // La diapositive actuelle glisse légèrement en retrait dessous
    tl.to(currentSlideEl, { xPercent: 12, autoAlpha: 0.45, force3D: true }, 0)
  }, [onSlideChange])

  const goToNextSlide = useCallback(() => {
    const next = (currentIndexRef.current + 1) % HERO_SLIDES.length
    goToSlide(next)
  }, [goToSlide])

  // Défilement automatique uniquement quand le rideau est ouvert (évite tout défilement parasite au chargement)
  useEffect(() => {
    if (!isAutoPlayActive) return

    const timer = setInterval(() => {
      goToNextSlide()
    }, 6000)
    return () => clearInterval(timer)
  }, [goToNextSlide, isAutoPlayActive])

  return (
    <div className="absolute inset-0 overflow-hidden select-none bg-stone-950">
      {/* 5 Slides préchargées et gardées en mémoire GPU (zéro pop-in, 60 FPS constants) */}
      {HERO_SLIDES.map((slide, idx) => (
        <div
          key={slide.id}
          ref={(el) => {
            slideRefs.current[idx] = el
          }}
          className="absolute inset-0 overflow-hidden will-change-transform"
          style={{
            zIndex: idx === 0 ? 1 : 0,
            visibility: idx === 0 ? "visible" : "hidden",
            opacity: idx === 0 ? 1 : 0,
          }}
        >
          <img
            src={slide.image}
            alt={slide.title}
            className="w-full h-full object-cover object-center"
            loading="eager"
            decoding="async"
          />
          {/* Voile sobre pour garantir la lisibilité absolue des textes */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/40 pointer-events-none" />
        </div>
      ))}

      {/* Indicateurs de progression en bas au centre */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-30 hidden md:flex items-center gap-2">
        {HERO_SLIDES.map((slide, idx) => (
          <button
            key={slide.id}
            onClick={() => goToSlide(idx)}
            className="group py-2 px-1 focus:outline-none cursor-pointer"
            aria-label={`Aller à la diapositive ${idx + 1}`}
          >
            <div
              className={`h-1 rounded-none transition-all duration-300 ${
                idx === currentIndex
                  ? "w-10 bg-amber-400 shadow-md shadow-amber-400/50"
                  : "w-3 bg-white/30 group-hover:bg-white/60"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}
