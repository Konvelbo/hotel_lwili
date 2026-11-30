import { useState, useRef, useEffect } from "react"
import { HeroBackground, HERO_SLIDES, type SlideData } from "./HeroBackground"
import { HeroContent } from "./HeroContent"
import { Navbar } from "../navigation/Navbar"
import gsap from "gsap"

interface HeroSectionProps {
  externalNavbarRef?: React.RefObject<HTMLElement | null>
  isCurtainActive?: boolean
  animateEntrance?: boolean
}

export function HeroSection({
  externalNavbarRef,
  isCurtainActive = false,
  animateEntrance = false,
}: HeroSectionProps = {}) {
  const [currentSlide, setCurrentSlide] = useState<SlideData>(HERO_SLIDES[0])

  const internalNavbarRef = useRef<HTMLElement>(null)
  const navbarRef = externalNavbarRef || internalNavbarRef
  const textContentRef = useRef<HTMLDivElement>(null)
  const cardWidgetRef = useRef<HTMLDivElement>(null)
  const hasPlayedEntranceRef = useRef(false)

  // À la fin du rideau (uniquement si la page a démarré avec le rideau) :
  // séquence chronologique ordonnée (Navbar -> Texte depuis la gauche -> Bannière en fade)
  useEffect(() => {
    if (!animateEntrance || isCurtainActive || hasPlayedEntranceRef.current) {
      return
    }
    hasPlayedEntranceRef.current = true

    const navEl = navbarRef.current
    const textEl = textContentRef.current
    const cardEl = cardWidgetRef.current

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } })

    // 1. D'abord : La navbar apparaît de façon lente en descendant du haut
    if (navEl) {
      tl.fromTo(
        navEl,
        { y: -32, yPercent: 0, opacity: 0 },
        {
          y: 0,
          yPercent: 0,
          opacity: 1,
          duration: 1.1,
          ease: "expo.out",
          force3D: true,
          onComplete: () => {
            navEl.style.pointerEvents = "auto"
          },
        },
        0.15
      )

      // Puis ses éléments ondulent en vague de gauche à droite, comme portés par l'eau
      const navItems = navEl.querySelectorAll<HTMLElement>("[data-nav-item]")
      if (navItems.length > 0) {
        tl.fromTo(
          navItems,
          { y: -14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.95,
            ease: "expo.out",
            stagger: { each: 0.07, from: "start" },
            force3D: true,
            clearProps: "transform",
          },
          0.3
        )
      }
    }

    // 2. Ensuite : Le texte à gauche apparaît depuis la gauche avec un fade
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

    // 3. Enfin : La bannière en bas à droite apparaît avec un délicat effet de fade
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

    return () => {
      tl.kill()
    }
  }, [animateEntrance, isCurtainActive, navbarRef])

  return (
    <section className="relative w-full min-h-screen h-screen overflow-hidden bg-stone-950">
      {/* 1. Le Carrousel Plein Écran WebP optimisé (Auto-play actif dès que le rideau est ouvert) */}
      <HeroBackground
        isAutoPlayActive={!isCurtainActive}
        onSlideChange={(slide) => setCurrentSlide(slide)}
      />

      {/* 2. Le Contenu de la Hero Section */}
      <HeroContent
        textContentRef={textContentRef}
        cardWidgetRef={cardWidgetRef}
        isAnimated={animateEntrance}
        isVisible={!isCurtainActive}
        currentSlide={currentSlide}
      />

      {/* 3. La Navbar Flottante (Si non fournie depuis l'extérieur) */}
      {!externalNavbarRef && (
        <Navbar
          ref={navbarRef}
          isAnimated={animateEntrance}
          isVisible={!isCurtainActive}
        />
      )}
    </section>
  )
}
