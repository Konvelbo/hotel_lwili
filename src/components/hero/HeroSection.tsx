import { useState } from "react"
import { IntroCurtain } from "./IntroCurtain"
import { HeroBackground, HERO_SLIDES, type SlideData } from "./HeroBackground"
import { HeroContent } from "./HeroContent"
import { Navbar } from "../navigation/Navbar"

export function HeroSection() {
  // Le rideau est actif au chargement et revient à chaque réactualisation (F5)
  const [isCurtainActive, setIsCurtainActive] = useState(true)
  const [currentSlide, setCurrentSlide] = useState<SlideData>(HERO_SLIDES[0])

  return (
    <section className="relative w-full min-h-screen h-screen overflow-hidden bg-stone-950">
      {/* 1. Le Carrousel Plein Écran 4K avec Swipe Right Ultra-Fluide */}
      <HeroBackground onSlideChange={(slide) => setCurrentSlide(slide)} />

      {/* 2. Le Contenu de la Hero Section (Typographie Monumentale & Card 0px radius) */}
      <HeroContent
        isVisible={true}
        currentSlide={currentSlide}
      />

      {/* 3. La Navbar Flottante (Transparente au niveau du Hero, colorée au scroll) */}
      <Navbar isVisible={true} />

      {/* 4. Le Rideau d'Ouverture Lwili (Se désactive totalement une fois terminé, ne compte pas dans la scrollbar) */}
      {isCurtainActive && (
        <IntroCurtain
          onFinished={() => setIsCurtainActive(false)}
        />
      )}
    </section>
  )
}
