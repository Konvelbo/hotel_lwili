import { useEffect, useRef, useState, useCallback } from "react"
import { IntroCurtain, type IntroCurtainHandle } from "./IntroCurtain"
import { HeroBackground, HERO_SLIDES, type SlideData } from "./HeroBackground"
import { HeroContent } from "./HeroContent"
import { Navbar } from "../navigation/Navbar"

export function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const curtainRef = useRef<IntroCurtainHandle>(null)
  const heroContentRef = useRef<HTMLDivElement>(null)
  const navbarRef = useRef<HTMLElement>(null)

  const [currentSlide, setCurrentSlide] = useState<SlideData>(HERO_SLIDES[0])
  const rafIdRef = useRef<number | null>(null)

  // Gestion du défilement dirigé ultra-léger (60 FPS GPU Compositor)
  const updateScrollProgress = useCallback(() => {
    const section = sectionRef.current
    if (!section) return

    const rect = section.getBoundingClientRect()
    const totalDistance = section.offsetHeight - window.innerHeight
    const currentScrolled = -rect.top
    const rawProgress = totalDistance > 0 ? currentScrolled / totalDistance : 0
    const progress = Math.min(1, Math.max(0, rawProgress))

    // 1. Piloter le rideau Lwili
    if (curtainRef.current) {
      curtainRef.current.setProgress(progress)
    }

    // 2. Piloter l'apparition et la position du contenu Hero (Stellar style)
    if (heroContentRef.current) {
      const contentProgress = Math.min(1, Math.max(0, (progress - 0.2) / 0.65))
      heroContentRef.current.style.opacity = contentProgress.toString()
      heroContentRef.current.style.transform = `translate3d(0, ${(1 - contentProgress) * 30}px, 0)`
      heroContentRef.current.style.pointerEvents = contentProgress > 0.7 ? "auto" : "none"
    }

    // 3. Piloter la descente douce de la Navbar (Stellar style)
    if (navbarRef.current) {
      const navProgress = Math.min(1, Math.max(0, (progress - 0.35) / 0.55))
      navbarRef.current.style.opacity = navProgress.toString()
      navbarRef.current.style.transform = `translate3d(0, ${(1 - navProgress) * -100}%, 0)`
      navbarRef.current.style.pointerEvents = navProgress > 0.7 ? "auto" : "none"
    }
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      if (rafIdRef.current) return
      rafIdRef.current = requestAnimationFrame(() => {
        updateScrollProgress()
        rafIdRef.current = null
      })
    }

    // État initial dès le montage
    updateScrollProgress()

    // Support paramètre direct d'aperçu (?opened=1)
    if (typeof window !== "undefined" && window.location.search.includes("opened=1")) {
      setTimeout(() => {
        if (sectionRef.current) {
          const target = sectionRef.current.offsetHeight - window.innerHeight
          window.scrollTo({ top: target, behavior: "instant" })
        }
      }, 50)
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    window.addEventListener("resize", handleScroll, { passive: true })

    return () => {
      window.removeEventListener("scroll", handleScroll)
      window.removeEventListener("resize", handleScroll)
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current)
    }
  }, [updateScrollProgress])

  // Clic sur le rideau ou l'indicateur pour ouvrir en défilement assisté
  const handleEnterClick = () => {
    if (sectionRef.current) {
      const target = sectionRef.current.offsetHeight - window.innerHeight
      window.scrollTo({ top: target, behavior: "smooth" })
    }
  }

  return (
    <section
      ref={sectionRef}
      className="relative w-full h-[220vh] bg-stone-950"
    >
      {/* Viewport Sticky pleine hauteur */}
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        {/* 1. Le Carrousel Plein Écran 4K avec Swipe Right Ultra-Fluide */}
        <HeroBackground onSlideChange={(slide) => setCurrentSlide(slide)} />

        {/* 2. Le Contenu de la Hero Section (Typographie Monumentale & Card 0px radius) */}
        <HeroContent
          ref={heroContentRef}
          isVisible={false}
          currentSlide={currentSlide}
        />

        {/* 3. La Navbar Flottante (Descente douce dirigée par scroll) */}
        <Navbar
          ref={navbarRef}
          isVisible={false}
        />

        {/* 4. Le Rideau d'Ouverture Lwili Dirigé On-Scroll */}
        <IntroCurtain
          ref={curtainRef}
          onEnterClick={handleEnterClick}
        />
      </div>
    </section>
  )
}
