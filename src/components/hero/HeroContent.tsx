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

  // Révélation en cascade avec GSAP dès que le rideau s'est ouvert
  useEffect(() => {
    if (isVisible && contentRef.current) {
      const tl = gsap.timeline({ delay: 0.15 })

      tl.fromTo(
        headlineRef.current,
        { y: 50, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.95,
          ease: "power3.out",
          force3D: true,
        }
      )

      tl.fromTo(
        widgetRef.current,
        { y: 50, opacity: 0, scale: 0.98 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.95,
          ease: "power3.out",
          force3D: true,
        },
        "-=0.7"
      )
    }
  }, [isVisible])

  return (
    <div
      ref={contentRef}
      className="relative z-20 min-h-screen max-w-7xl mx-auto px-6 sm:px-10 flex flex-col justify-end pb-12 sm:pb-16 pt-32 pointer-events-none"
      style={{ opacity: isVisible ? 1 : 0 }}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
        {/* Bas Gauche : Titre Monumental Style Stellar ("find home" en serif italique) */}
        <div ref={headlineRef} className="lg:col-span-7 xl:col-span-8 pointer-events-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-amber-300 font-mono text-[11px] uppercase tracking-[0.2em] mb-4">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
            Résidence & Galerie d’Art Lwili
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl xl:text-8xl font-sans font-bold text-white tracking-tight leading-[1.05] drop-shadow-[0_8px_30px_rgba(0,0,0,0.85)]">
            L'âme du Sahel au cœur d’un{" "}
            <span className="font-serif italic font-normal text-amber-200/95 tracking-normal">
              sanctuaire
            </span>
          </h1>

          <p className="mt-5 sm:mt-6 text-sm sm:text-base text-stone-200/90 font-sans font-light max-w-xl leading-relaxed drop-shadow-md">
            Depuis Ouagadougou, une immersion rare entre architecture traditionnelle en briques de
            terre crue, toits de chaume séculaires et hospitalité burkinabé de prestige.
          </p>

          <div className="mt-6 flex items-center gap-4 text-xs font-mono text-stone-300/80">
            <span>Ouagadougou, BF</span>
            <span>•</span>
            <span>Architecture Bio-Climatique</span>
            <span>•</span>
            <span>Galerie d'Art</span>
          </div>
        </div>

        {/* Bas Droite : Widget Flottant Style Stellar Management */}
        <div
          ref={widgetRef}
          className="lg:col-span-5 xl:col-span-4 flex justify-start lg:justify-end pointer-events-auto"
        >
          <div className="w-full max-w-md bg-stone-950/85 backdrop-blur-xl border border-white/15 rounded-3xl p-5 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.6)] text-white">
            <div className="flex items-center justify-between text-xs font-mono uppercase tracking-[0.15em] text-amber-300/90 mb-2">
              <span>{currentSlide.category}</span>
              <span className="text-white/40">01 / 05</span>
            </div>

            <h3 className="font-serif text-lg sm:text-xl font-normal text-white leading-snug mb-3">
              {currentSlide.title}
            </h3>

            {/* Aperçu miniature cliquable vers la galerie */}
            <Link
              to="/chambres"
              className="group relative block w-full h-32 rounded-2xl overflow-hidden mb-4 border border-white/10"
            >
              <img
                src={currentSlide.image}
                alt={currentSlide.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs">
                <span className="font-sans text-stone-200 text-xs font-light line-clamp-1">
                  {currentSlide.caption}
                </span>
                <span className="p-1 rounded-full bg-white/20 backdrop-blur-sm group-hover:bg-amber-400 group-hover:text-black transition-colors">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>

            {/* Tarifs et Grand Bouton Blanc Arrondi (Stellar style) */}
            <div className="flex items-center justify-between gap-4 pt-1 border-t border-white/10">
              <div className="flex flex-col">
                <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                  Tarif indicatif
                </span>
                <span className="font-mono text-sm text-white font-medium">
                  {currentSlide.roomPrice}
                </span>
              </div>

              <Link
                to="/reservation"
                className="inline-flex items-center justify-center px-6 py-3 rounded-full bg-white text-stone-950 font-sans text-xs uppercase tracking-[0.12em] font-semibold hover:bg-amber-300 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 shadow-lg shadow-black/40"
              >
                Réserver
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
