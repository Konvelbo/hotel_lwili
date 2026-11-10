import { useState, useRef, useCallback } from "react"
import { IntroCurtain } from "./IntroCurtain"
import { HeroBackground, HERO_SLIDES, type SlideData } from "./HeroBackground"
import { HeroContent } from "./HeroContent"
import { Navbar } from "../navigation/Navbar"

export function HeroSection() {
  const [isCurtainActive, setIsCurtainActive] = useState(true)
  const [currentSlide, setCurrentSlide] = useState<SlideData>(HERO_SLIDES[0])

  const navbarRef = useRef<HTMLElement>(null)
  const heroContentRef = useRef<HTMLDivElement>(null)

  // Progression de l'ouverture : le background 4K apparaît d'abord en plein écran à travers la fente,
  // puis la navbar et le hero content glissent délicatement en place à la fin de la séparation
  const handleCurtainProgress = useCallback((progress: number) => {
    // Avant 65% d'ouverture, seul le background (photo 4K) est visible à travers la séparation
    // À partir de 65%, la navbar descend doucement du haut et le texte de la page apparaît
    const appearProgress = Math.min(1, Math.max(0, (progress - 0.65) / 0.35))

    if (navbarRef.current) {
      navbarRef.current.style.opacity = appearProgress.toString()
      navbarRef.current.style.transform = `translate3d(0, ${(1 - appearProgress) * -80}px, 0)`
      navbarRef.current.style.pointerEvents = appearProgress > 0.8 ? "auto" : "none"
    }

    if (heroContentRef.current) {
      heroContentRef.current.style.opacity = appearProgress.toString()
      heroContentRef.current.style.transform = `translate3d(0, ${(1 - appearProgress) * 40}px, 0)`
      heroContentRef.current.style.pointerEvents = appearProgress > 0.8 ? "auto" : "none"
    }
  }, [])

  const handleCurtainFinished = useCallback(() => {
    setIsCurtainActive(false)
    if (navbarRef.current) {
      navbarRef.current.style.opacity = "1"
      navbarRef.current.style.transform = "translate3d(0, 0, 0)"
      navbarRef.current.style.pointerEvents = "auto"
    }
    if (heroContentRef.current) {
      heroContentRef.current.style.opacity = "1"
      heroContentRef.current.style.transform = "translate3d(0, 0, 0)"
      heroContentRef.current.style.pointerEvents = "auto"
    }
  }, [])

  return (
    <section className="relative w-full min-h-screen h-screen overflow-hidden bg-stone-950">
      {/* 1. Le Carrousel Plein Écran 4K avec Swipe Right Ultra-Fluide */}
      <HeroBackground onSlideChange={(slide) => setCurrentSlide(slide)} />

      {/* 2. Le Contenu de la Hero Section (Apparaît doucement après la séparation) */}
      <HeroContent
        ref={heroContentRef}
        isVisible={!isCurtainActive}
        currentSlide={currentSlide}
      />

      {/* 3. La Navbar Flottante (Descend doucement après la séparation, 100% transparente sur le Hero) */}
      <Navbar
        ref={navbarRef}
        isVisible={!isCurtainActive}
      />

      {/* 4. Le Rideau d'Ouverture Lwili (L'image ET le texte se séparent en deux !) */}
      {isCurtainActive && (
        <IntroCurtain
          onProgress={handleCurtainProgress}
          onFinished={handleCurtainFinished}
        />
      )}
    </section>
  )
}
