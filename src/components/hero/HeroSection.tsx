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

  // À la fin du scroll : apparition douce de la navbar (descend du haut) et des textes (montent du bas)
  const handleCurtainFinished = useCallback(() => {
    setIsCurtainActive(false)

    // Animation d'apparition de la navbar qui quitte du haut pour venir à sa position initiale
    if (navbarRef.current) {
      gsap.fromTo(
        navbarRef.current,
        { y: -80, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: "power3.out",
          force3D: true,
          onComplete: () => {
            if (navbarRef.current) navbarRef.current.style.pointerEvents = "auto"
          },
        }
      )
    }

    // Animation d'apparition des textes et du widget en bas
    if (heroContentRef.current) {
      gsap.fromTo(
        heroContentRef.current,
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          delay: 0.1,
          ease: "power3.out",
          force3D: true,
          onComplete: () => {
            if (heroContentRef.current) heroContentRef.current.style.pointerEvents = "auto"
          },
        }
      )
    }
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
          onFinished={handleCurtainFinished}
        />
      )}
    </section>
  )
}
