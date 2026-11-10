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
  onSlideChange?: (slide: SlideData, index: number) => void
}

export function HeroBackground({ onSlideChange }: HeroBackgroundProps) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const currentIndexRef = useRef(0)
  const slideRefs = useRef<(HTMLDivElement | null)[]>([])
  const imageRefs = useRef<(HTMLImageElement | null)[]>([])
  const isTransitioningRef = useRef(false)
  const currentTimelineRef = useRef<gsap.core.Timeline | null>(null)

  // Transition cinématique GSAP hardware-accelerated sans aucune saccade ni décalage
  const goToSlide = useCallback((targetIndex: number) => {
    const current = currentIndexRef.current
    if (targetIndex === current || isTransitioningRef.current) return

    const currentSlideEl = slideRefs.current[current]
    const nextSlideEl = slideRefs.current[targetIndex]
    const nextImgEl = imageRefs.current[targetIndex]
    const currentImgEl = imageRefs.current[current]

    if (!currentSlideEl || !nextSlideEl) return

    isTransitioningRef.current = true

    // Interrompre toute animation précédente en cours
    if (currentTimelineRef.current) {
      currentTimelineRef.current.kill()
    }

    // Direction : swipe right (la nouvelle image glisse depuis la gauche vers la droite)
    const fromX = -100
    const toCurrentX = 25

    // Préparer la diapositive entrante au-dessus de la diapositive actuelle
    gsap.set(nextSlideEl, {
      xPercent: fromX,
      autoAlpha: 1,
      zIndex: 2,
      force3D: true,
    })
    if (nextImgEl) {
      gsap.set(nextImgEl, {
        xPercent: 18,
        force3D: true,
      })
    }

    // Diapositive actuelle sous-jacente (garde 100% de la surface couverte, zéro trou noir)
    gsap.set(currentSlideEl, {
      zIndex: 1,
      autoAlpha: 1,
      xPercent: 0,
      force3D: true,
    })

    const tl = gsap.timeline({
      defaults: { ease: "power2.out", duration: 0.75 },
      onComplete: () => {
        // Nettoyage après fin parfaite de l'animation
        gsap.set(currentSlideEl, { autoAlpha: 0, zIndex: 0, xPercent: 0 })
        if (currentImgEl) gsap.set(currentImgEl, { xPercent: 0 })
        gsap.set(nextSlideEl, { zIndex: 1, xPercent: 0 })

        currentIndexRef.current = targetIndex
        setCurrentIndex(targetIndex)
        isTransitioningRef.current = false
      },
    })

    currentTimelineRef.current = tl

    // 1. La diapositive entrante glisse au-dessus (zéro décalage, zéro trou)
    tl.to(nextSlideEl, { xPercent: 0, force3D: true }, 0)

    // 2. Parallaxe interne sur l'image pour un effet de profondeur luxueux
    if (nextImgEl) {
      tl.to(nextImgEl, { xPercent: 0, force3D: true }, 0)
    }

    // 3. La diapositive sortante glisse délicatement dessous avec léger fondu
    tl.to(currentSlideEl, { xPercent: toCurrentX, autoAlpha: 0.6, force3D: true }, 0)

    if (onSlideChange) {
      onSlideChange(HERO_SLIDES[targetIndex], targetIndex)
    }
  }, [onSlideChange])

  const goToNextSlide = useCallback(() => {
    const next = (currentIndexRef.current + 1) % HERO_SLIDES.length
    goToSlide(next)
  }, [goToSlide])

  // Défilement automatique toutes les 6 secondes
  useEffect(() => {
    const timer = setInterval(() => {
      goToNextSlide()
    }, 6000)
    return () => clearInterval(timer)
  }, [goToNextSlide])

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
            ref={(el) => {
              imageRefs.current[idx] = el
            }}
            src={slide.image}
            alt={slide.title}
            className="w-full h-full object-cover object-center will-change-transform"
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
