import { useEffect, useRef } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowUpRight } from "lucide-react"
import gsap from "gsap"
import type { SlideData } from "./HeroBackground"

interface HeroContentProps {
  isVisible: boolean
  currentSlide: SlideData
}

export function HeroContent({ isVisible, currentSlide }: HeroContentProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const headlineRef = useRef<HTMLDivElement>(null)
  const widgetRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isVisible && contentRef.current) {
      const tl = gsap.timeline({ delay: 0.1 })

      tl.fromTo(
        headlineRef.current,
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          ease: "power3.out",
          force3D: true,
        }
      )

      tl.fromTo(
        widgetRef.current,
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          ease: "power3.out",
          force3D: true,
        },
        "-=0.6"
      )
    }
  }, [isVisible])

  return (
    <div
      ref={contentRef}
      className="relative z-20 min-h-screen w-full px-8 sm:px-14 flex flex-col justify-end pb-12 sm:pb-16 pt-32 pointer-events-none font-sans"
      style={{ opacity: isVisible ? 1 : 0 }}
    >
      <div className="w-full flex flex-col lg:flex-row lg:items-end justify-between gap-10">
        {/* Bas Gauche : Typographie Monumentale Pure (Exact Stellar : Sans-serif 81px + <i>home</i> en Serif Italique) */}
        <div ref={headlineRef} className="max-w-2xl pointer-events-auto">
          <h1 className="text-5xl sm:text-7xl lg:text-[80px] font-medium text-white tracking-[-0.04em] leading-[0.94] drop-shadow-sm">
            L'âme du Sahel au cœur d’un{" "}
            <i className="font-serif italic font-normal tracking-[-0.01em]">sanctuaire</i>
          </h1>

          <p className="mt-6 text-sm sm:text-base text-white/80 font-normal leading-relaxed max-w-lg">
            Depuis Ouagadougou, une résidence d'exception mêlant architecture bioclimatique en briques de terre crue, toits de chaume séculaires et hospitalité burkinabé.
          </p>
        </div>

        {/* Bas Droite : Card Widget Pinned (Exact Stellar Management "Affordable Housing / Rent now" layout) */}
        <div
          ref={widgetRef}
          className="w-full sm:w-[360px] lg:w-[380px] pointer-events-auto"
        >
          <div
            className="w-full p-5 text-white bg-black/60 backdrop-blur-xl border border-white/15 shadow-2xl"
            style={{ borderRadius: "var(--radius, 2.3rem)" }}
          >
            {/* Tag catégorie */}
            <span className="text-[11px] font-mono uppercase tracking-[0.15em] text-white/60 block mb-2">
              {currentSlide.category}
            </span>

            {/* Titre du widget */}
            <h3 className="text-lg font-medium text-white leading-snug mb-3.5">
              {currentSlide.title}
            </h3>

            {/* Miniature avec icône flèche en bas à droite */}
            <Link
              to="/chambres"
              className="group relative block w-full h-36 overflow-hidden mb-4 border border-white/10"
              style={{ borderRadius: "calc(var(--radius, 2.3rem) * 0.6)" }}
            >
              <img
                src={currentSlide.image}
                alt={currentSlide.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
              <div className="absolute bottom-2.5 right-2.5 w-7 h-7 rounded-full bg-black/70 backdrop-blur-sm flex items-center justify-center text-white group-hover:bg-white group-hover:text-black transition-colors">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </Link>

            {/* Bouton Blanc Pleine Largeur Arrondi (Exactement "Rent now" de Stellar) */}
            <Link
              to="/reservation"
              className="w-full py-3.5 bg-white text-stone-950 font-medium text-sm text-center block hover:bg-neutral-200 transition-colors shadow-md"
              style={{ borderRadius: "var(--radius, 2.3rem)" }}
            >
              Réserver votre séjour
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
