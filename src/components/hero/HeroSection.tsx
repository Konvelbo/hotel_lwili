import { useState, useRef, useCallback } from "react"
import { IntroCurtain } from "./IntroCurtain"
import { HeroBackground, HERO_SLIDES, type SlideData } from "./HeroBackground"
import { HeroContent } from "./HeroContent"
import { Navbar } from "../navigation/Navbar"
import gsap from "gsap"

export function HeroSection() {
  const [isCurtainActive, setIsCurtainActive] = useState(true)
  const [currentSlide, setCurrentSlide] = useState<SlideData>(HERO_SLIDES[0])

  const navbarRef = useRef<HTMLElement>(null)
  const heroContentRef = useRef<HTMLDivElement>(null)
  const hasRevealedRef = useRef(false)

  // Apparition immédiate, ultra-fluide et sans saccade de la navbar et des textes
  const handleStartReveal = useCallback(() => {
    if (hasRevealedRef.current) return
    hasRevealedRef.current = true

    // Animation vive de la navbar qui descend à sa position initiale (0.32s)
    if (navbarRef.current) {
      gsap.fromTo(
        navbarRef.current,
        { y: -50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.32,
          ease: "power2.out",
          force3D: true,
          onComplete: () => {
            if (navbarRef.current) navbarRef.current.style.pointerEvents = "auto"
          },
        }
      )
    }

    // Animation vive des textes et du widget en bas (0.32s)
    if (heroContentRef.current) {
      gsap.fromTo(
        heroContentRef.current,
        { y: 25, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.32,
          ease: "power2.out",
          force3D: true,
          onComplete: () => {
            if (heroContentRef.current) heroContentRef.current.style.pointerEvents = "auto"
          },
        }
      )
    }
  }, [])

  const handleCurtainFinished = useCallback(() => {
    setIsCurtainActive(false)
  }, [])

  return (
    <section className="relative w-full min-h-screen h-screen overflow-hidden bg-stone-950">
      {/* 1. Le Carrousel Plein Écran 4K avec Swipe Right Ultra-Fluide */}
      <HeroBackground onSlideChange={(slide) => setCurrentSlide(slide)} />

      {/* 2. Le Contenu de la Hero Section (Apparaît à la fin de l'ouverture du rideau) */}
      <HeroContent
        ref={heroContentRef}
        isVisible={!isCurtainActive}
        currentSlide={currentSlide}
      />

      {/* 3. La Navbar Flottante (Apparaît à la fin en quittant du haut, 100% transparente au sommet) */}
      <Navbar
        ref={navbarRef}
        isVisible={!isCurtainActive}
      />

      {/* 4. Le Rideau d'Ouverture Lwili (Sans bande noire centrale, se sépare en deux) */}
      {isCurtainActive && (
        <IntroCurtain
          onStartReveal={handleStartReveal}
          onFinished={handleCurtainFinished}
        />
      )}
    </section>
  )
}
