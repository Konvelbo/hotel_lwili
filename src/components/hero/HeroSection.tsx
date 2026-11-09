import { useState } from "react"
import { IntroCurtain } from "./IntroCurtain"
import { HeroBackground, HERO_SLIDES, type SlideData } from "./HeroBackground"
import { HeroContent } from "./HeroContent"
import { Navbar } from "../navigation/Navbar"

export function HeroSection() {
  const [isCurtainOpened, setIsCurtainOpened] = useState(false)
  const [currentSlide, setCurrentSlide] = useState<SlideData>(HERO_SLIDES[0])

  return (
    <section className="relative w-full min-h-screen overflow-hidden bg-stone-950">
      {/* 1. Le Rideau d'Ouverture Lwili (Split Curtain Reveal) */}
      <IntroCurtain onOpened={() => setIsCurtainOpened(true)} />

      {/* 2. La Navbar Flottante (Stellar Style avec descente douce) */}
      <Navbar isVisible={isCurtainOpened} />

      {/* 3. Le Carrousel Plein Écran 4K avec Swipe Right Ultra-Fluide */}
      <HeroBackground onSlideChange={(slide) => setCurrentSlide(slide)} />

      {/* 4. Le Contenu de la Hero Section (Stellar Disposition & Typographie) */}
      <HeroContent isVisible={isCurtainOpened} currentSlide={currentSlide} />
    </section>
  )
}
