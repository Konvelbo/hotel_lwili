import { forwardRef } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowUpRight } from "lucide-react"
import type { SlideData } from "./HeroBackground"
import { VitrineCtaLink } from "@/components/common/VitrineCtaLink"
import { usePublicVitrineConfig } from "@/lib/use-public-vitrine-config"

interface HeroContentProps {
  isVisible?: boolean
  currentSlide: SlideData
  textContentRef?: React.RefObject<HTMLDivElement | null>
  cardWidgetRef?: React.RefObject<HTMLDivElement | null>
  isAnimated?: boolean
}

export const HeroContent = forwardRef<HTMLDivElement, HeroContentProps>(
  function HeroContent(
    { isVisible = true, currentSlide, textContentRef, cardWidgetRef, isAnimated = false },
    ref
  ) {
    const { hotel, cta } = usePublicVitrineConfig()
    const heroCta = cta.homeHeroCard

    return (
      <div
        ref={ref}
        className="relative z-20 min-h-screen w-full px-8 sm:px-14 flex flex-col justify-end pb-12 sm:pb-16 pt-32 pointer-events-none font-sans"
      >
        <div className="w-full flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          {/* Bas Gauche : Typographie Monumentale Pure (Arrive depuis la gauche avec un fade) */}
          <div
            ref={textContentRef}
            className="max-w-2xl pointer-events-auto"
            style={
              isAnimated
                ? {
                    opacity: 0,
                    transform: "translate3d(-90px, 0, 0)",
                    pointerEvents: "none",
                  }
                : {
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? "translate3d(0, 0, 0)" : "translate3d(-90px, 0, 0)",
                  }
            }
          >
            <h1 className="text-5xl sm:text-7xl lg:text-[80px] font-medium text-white tracking-[-0.035em] leading-[0.96] drop-shadow-sm">
              L'âme du Sahel au cœur d’un{" "}
              <span className="font-serif font-normal text-amber-300 tracking-[-0.01em]">sanctuaire</span>
            </h1>

            <p className="mt-6 text-sm sm:text-base text-white/90 font-normal leading-relaxed max-w-[54ch]">
              Depuis Ouagadougou, une résidence d'exception mêlant architecture bioclimatique en briques de terre crue, toits de chaume séculaires et hospitalité burkinabé.
            </p>
          </div>

          {/* Bas Droite : Petite Bannière Réservation (Apparaît ensuite avec un fade délicat) */}
          <div
            ref={cardWidgetRef}
            className="w-full sm:w-[360px] lg:w-[380px] pointer-events-auto"
            style={
              isAnimated
                ? {
                    opacity: 0,
                    transform: "translate3d(0, 20px, 0)",
                    pointerEvents: "none",
                  }
                : {
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? "translate3d(0, 0, 0)" : "translate3d(0, 20px, 0)",
                  }
            }
          >
            <div className="w-full p-5 text-white bg-stone-950/95 border border-white/15 shadow-xl rounded-none">
              {/* Tag catégorie */}
              <span className="text-[11px] font-sans uppercase tracking-[0.14em] text-stone-300 block mb-1.5">
                {currentSlide.category}
              </span>

              {/* Titre du widget */}
              <h2 className="text-lg font-medium text-white leading-snug mb-3.5">
                {currentSlide.title}
              </h2>

              {/* Miniature avec icône flèche en bas à droite (0px radius) */}
              <Link
                to="/chambres"
                className="group relative block w-full h-36 overflow-hidden mb-4 border border-white/10 rounded-none"
              >
                <img
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                <div className="absolute bottom-2.5 right-2.5 w-7 h-7 rounded-none bg-stone-900 border border-white/10 flex items-center justify-center text-white group-hover:bg-white group-hover:text-black transition-colors">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </Link>

              {/* CTA Principal configuré en direct (0px radius) */}
              {heroCta.enabled && (
                <VitrineCtaLink
                  href={heroCta.href}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  className="group flex w-full items-center justify-center gap-2 py-3.5 bg-[#b45309] text-white font-medium text-xs uppercase tracking-[0.12em] text-center hover:bg-[#92400e] transition-colors shadow-md rounded-none"
                >
                  <span>{heroCta.label}</span>
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </VitrineCtaLink>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }
)
