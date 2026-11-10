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
  const textContentRef = useRef<HTMLDivElement>(null)
  const cardWidgetRef = useRef<HTMLDivElement>(null)

  // À la fin de l'ouverture du rideau : apparition progressive, lente, feutrée et soyeuse
  const handleCurtainFinished = useCallback(() => {
    setIsCurtainActive(false)

    // 1. La Navbar descend gracieusement du haut (délicat, smooth, durée 1.1s, délai 0.15s)
    if (navbarRef.current) {
      gsap.fromTo(
        navbarRef.current,
        { y: -70, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.1,
          delay: 0.15,
          ease: "power3.out",
          force3D: true,
          onComplete: () => {
            if (navbarRef.current) navbarRef.current.style.pointerEvents = "auto"
          },
        }
      )
    }

    // 2. Les textes (titre majestueux + description) montent délicatement du bas (durée 1.25s, délai 0.35s)
    if (textContentRef.current) {
      gsap.fromTo(
        textContentRef.current,
        { y: 55, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.25,
          delay: 0.35,
          ease: "power3.out",
          force3D: true,
        }
      )
    }

    // 3. La petite bannière en bas à droite monte à son tour avec élégance (durée 1.25s, délai 0.55s)
    if (cardWidgetRef.current) {
      gsap.fromTo(
        cardWidgetRef.current,
        { y: 65, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.25,
          delay: 0.55,
          ease: "power3.out",
          force3D: true,
          onComplete: () => {
            if (cardWidgetRef.current) cardWidgetRef.current.style.pointerEvents = "auto"
          },
        }
      )
    }
  }, [])

  return (
    <section className="relative w-full min-h-screen h-screen overflow-hidden bg-stone-950">
      {/* 1. Le Carrousel Plein Écran WebP optimisé (Auto-play actif uniquement après l'ouverture du rideau) */}
      <HeroBackground
        isAutoPlayActive={!isCurtainActive}
        onSlideChange={(slide) => setCurrentSlide(slide)}
      />

      {/* 2. Le Contenu de la Hero Section (Textes & Petite Bannière animés avec un délai feutré) */}
      <HeroContent
        textContentRef={textContentRef}
        cardWidgetRef={cardWidgetRef}
        isVisible={!isCurtainActive}
        currentSlide={currentSlide}
      />

      {/* 3. La Navbar Flottante (Descend doucement du haut, 100% transparente au sommet) */}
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
