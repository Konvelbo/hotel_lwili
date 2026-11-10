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

  // À la fin du rideau : séquence chronologique ordonnée (Navbar -> Texte depuis la gauche -> Bannière en fade)
  const handleCurtainFinished = useCallback(() => {
    setIsCurtainActive(false)

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } })

    // 1. D'abord : La navbar apparaît de façon lente en descendant du haut (durée: 1.1s, délai: 0.1s)
    if (navbarRef.current) {
      tl.fromTo(
        navbarRef.current,
        { y: -70, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.1,
          force3D: true,
          onComplete: () => {
            if (navbarRef.current) navbarRef.current.style.pointerEvents = "auto"
          },
        },
        0.1
      )
    }

    // 2. Ensuite : Le texte à gauche apparaît en quittant la gauche pour venir à sa position initiale avec un fade (durée: 1.15s, démarre à 0.85s)
    if (textContentRef.current) {
      tl.fromTo(
        textContentRef.current,
        { x: -90, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 1.15,
          force3D: true,
          onComplete: () => {
            if (textContentRef.current) textContentRef.current.style.pointerEvents = "auto"
          },
        },
        0.85
      )
    }

    // 3. Ensuite, après ça : La bannière en bas à droite apparaît avec un délicat effet de fade (durée: 1.1s, démarre à 1.75s)
    if (cardWidgetRef.current) {
      tl.fromTo(
        cardWidgetRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 1.1,
          force3D: true,
          onComplete: () => {
            if (cardWidgetRef.current) cardWidgetRef.current.style.pointerEvents = "auto"
          },
        },
        1.75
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
