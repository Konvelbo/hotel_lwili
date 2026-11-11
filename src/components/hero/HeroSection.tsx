import { useState, useRef, useCallback, useEffect } from "react"
import { IntroCurtain } from "./IntroCurtain"
import { HeroBackground, HERO_SLIDES, type SlideData } from "./HeroBackground"
import { HeroContent } from "./HeroContent"
import { Navbar } from "../navigation/Navbar"
import gsap from "gsap"

interface HeroSectionProps {
  externalNavbarRef?: React.RefObject<HTMLElement | null>
  onCurtainFinished?: () => void
}

export function HeroSection({ externalNavbarRef, onCurtainFinished }: HeroSectionProps = {}) {
  const [isCurtainActive, setIsCurtainActive] = useState(() => {
    if (typeof window !== "undefined" && window.location.search.includes("opened=1")) {
      return false
    }
    return true
  })
  const [currentSlide, setCurrentSlide] = useState<SlideData>(HERO_SLIDES[0])

  const internalNavbarRef = useRef<HTMLElement>(null)
  const navbarRef = externalNavbarRef || internalNavbarRef
  const textContentRef = useRef<HTMLDivElement>(null)
  const cardWidgetRef = useRef<HTMLDivElement>(null)

  // Prévisualisation immédiate en mode ?opened=1
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("opened=1")) {
      setIsCurtainActive(false)
      if (navbarRef.current) gsap.set(navbarRef.current, { y: 0, opacity: 1, pointerEvents: "auto" })
      if (textContentRef.current) gsap.set(textContentRef.current, { x: 0, opacity: 1, pointerEvents: "auto" })
      if (cardWidgetRef.current) gsap.set(cardWidgetRef.current, { y: 0, opacity: 1, pointerEvents: "auto" })
    }
  }, [])

  // À la fin du rideau : séquence chronologique ordonnée (Navbar -> Texte depuis la gauche -> Bannière en fade)
  const handleCurtainFinished = useCallback(() => {
    setIsCurtainActive(false)

    const navEl = navbarRef.current
    const textEl = textContentRef.current
    const cardEl = cardWidgetRef.current

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } })

    // 1. D'abord : La navbar apparaît de façon lente en descendant du haut (durée: 1.1s, délai: 0.15s)
    if (navEl) {
      tl.fromTo(
        navEl,
        { y: -70, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.1,
          force3D: true,
          onComplete: () => {
            navEl.style.pointerEvents = "auto"
          },
        },
        0.15
      )
    }

    // 2. Ensuite : Le texte à gauche apparaît en quittant la gauche pour venir à sa position initiale avec un fade (durée: 1.2s, démarre à 0.9s)
    if (textEl) {
      tl.fromTo(
        textEl,
        { x: -90, opacity: 0 },
        {
          x: 0,
          opacity: 1,
          duration: 1.2,
          force3D: true,
          onComplete: () => {
            textEl.style.pointerEvents = "auto"
          },
        },
        0.9
      )
    }

    // 3. Ensuite, après ça : La bannière en bas à droite apparaît avec un délicat effet de fade (durée: 1.1s, démarre à 1.85s)
    if (cardEl) {
      tl.fromTo(
        cardEl,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 1.1,
          force3D: true,
          onComplete: () => {
            cardEl.style.pointerEvents = "auto"
          },
        },
        1.85
      )
    }

    if (onCurtainFinished) {
      onCurtainFinished()
    }
  }, [onCurtainFinished])

  return (
    <section className="relative w-full min-h-screen h-screen overflow-hidden bg-stone-950">
      {/* 1. Le Carrousel Plein Écran WebP optimisé (Auto-play actif uniquement après l'ouverture du rideau) */}
      <HeroBackground
        isAutoPlayActive={!isCurtainActive}
        onSlideChange={(slide) => setCurrentSlide(slide)}
      />

      {/* 2. Le Contenu de la Hero Section (Textes & Petite Bannière contrôlés par GSAP avec isAnimated={true}) */}
      <HeroContent
        textContentRef={textContentRef}
        cardWidgetRef={cardWidgetRef}
        isAnimated={true}
        isVisible={!isCurtainActive}
        currentSlide={currentSlide}
      />

      {/* 3. La Navbar Flottante (Si non fournie depuis l'extérieur) */}
      {!externalNavbarRef && (
        <Navbar
          ref={navbarRef}
          isAnimated={true}
          isVisible={!isCurtainActive}
        />
      )}

      {/* 4. Le Rideau d'Ouverture Lwili (Sans bande noire centrale, se sépare en deux) */}
      {isCurtainActive && (
        <IntroCurtain
          onFinished={handleCurtainFinished}
        />
      )}
    </section>
  )
}
