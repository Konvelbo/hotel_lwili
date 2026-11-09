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
    image: "/images/image-pertinant/01-hero-et-architecture/01_hero_huttes_traditionnelles_nuit_4k.jpg",
    title: "Bungalows ronds sous les étoiles",
    category: "Architecture Soudano-Sahélienne",
    caption: "Briques de terre cuite et toitures coniques de paille illuminées.",
    roomPrice: "35 000 FCFA / nuit",
  },
  {
    id: "suite-luxe",
    image: "/images/image-pertinant/02-chambres-et-suites/01_suite_luxe_chambre_violette_4k.jpg",
    title: "Suite Prestige & Voilages de soie",
    category: "Chambres & Suites d’Art",
    caption: "Confort contemporain, climatisation, salle de bain privée et lit king-size.",
    roomPrice: "45 000 FCFA / nuit",
  },
  {
    id: "facade-doree",
    image: "/images/image-pertinant/01-hero-et-architecture/02_facade_nocturne_eclairage_dore_4k.jpg",
    title: "Lumière crépusculaire d'Ouagadougou",
    category: "Sanctuaire de Sérénité",
    caption: "Une oasis de fraîcheur et de paix préservée du tumulte urbain.",
    roomPrice: "38 000 FCFA / nuit",
  },
  {
    id: "chambre-danfani",
    image: "/images/image-pertinant/02-chambres-et-suites/04_chambre_tissus_faso_dan_fani_4k.jpg",
    title: "Chambre d'Hôte & Faso Dan Fani",
    category: "Patrimoine Textile",
    caption: "Linge de lit artisanal tissé à la main selon la grande tradition burkinabé.",
    roomPrice: "40 000 FCFA / nuit",
  },
  {
    id: "jardin-bougainvilliers",
    image: "/images/image-pertinant/03-jardins-et-cours/01_patio_cour_bougainvilliers_fuchsia_4k.jpg",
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
  const [prevIndex, setPrevIndex] = useState<number | null>(null)
  const slidesContainerRef = useRef<HTMLDivElement>(null)
  const isTransitioningRef = useRef(false)

  const goToNextSlide = useCallback(() => {
    if (isTransitioningRef.current) return
    isTransitioningRef.current = true

    const next = (currentIndex + 1) % HERO_SLIDES.length
    setPrevIndex(currentIndex)
    setCurrentIndex(next)

    if (onSlideChange) {
      onSlideChange(HERO_SLIDES[next], next)
    }

    // Déverrouiller la transition après le swipe GSAP
    setTimeout(() => {
      isTransitioningRef.current = false
      setPrevIndex(null)
    }, 1100)
  }, [currentIndex, onSlideChange])

  // Défilement automatique toutes les 7 secondes
  useEffect(() => {
    const timer = setInterval(() => {
      goToNextSlide()
    }, 7000)
    return () => clearInterval(timer)
  }, [goToNextSlide])

  return (
    <div
      ref={slidesContainerRef}
      className="absolute inset-0 overflow-hidden select-none bg-stone-950"
    >
      {/* Slides empilées optimisées avec Swipe Right hardware-accelerated */}
      {HERO_SLIDES.map((slide, idx) => {
        const isCurrent = idx === currentIndex
        const isPrev = idx === prevIndex

        // Ne rendre visibles que les diapositives actives pour économiser la mémoire GPU
        if (!isCurrent && !isPrev) return null

        return (
          <div
            key={slide.id}
            className={`absolute inset-0 will-change-transform ${
              isCurrent
                ? "z-10 animate-swipe-right"
                : isPrev
                ? "z-0 animate-swipe-exit"
                : "hidden"
            }`}
          >
            <img
              src={slide.image}
              alt={slide.title}
              className="w-full h-full object-cover object-center transform scale-105 transition-transform duration-[8000ms] ease-out will-change-transform"
              loading={idx === 0 ? "eager" : "lazy"}
              decoding="async"
            />
            {/* Dégradés superposés pour lisibilité Awwwards */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/60 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/30 to-transparent pointer-events-none" />
          </div>
        )
      })}

      {/* Indicateurs de progression en bas au centre */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 hidden md:flex items-center gap-2">
        {HERO_SLIDES.map((slide, idx) => (
          <button
            key={slide.id}
            onClick={() => {
              if (idx !== currentIndex && !isTransitioningRef.current) {
                isTransitioningRef.current = true
                setPrevIndex(currentIndex)
                setCurrentIndex(idx)
                if (onSlideChange) onSlideChange(HERO_SLIDES[idx], idx)
                setTimeout(() => {
                  isTransitioningRef.current = false
                  setPrevIndex(null)
                }, 1100)
              }
            }}
            className="group py-2 px-1 focus:outline-none"
            aria-label={`Aller à la diapositive ${idx + 1}`}
          >
            <div
              className={`h-1 rounded-full transition-all duration-500 ${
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
