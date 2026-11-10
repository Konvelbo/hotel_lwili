import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import Lenis from '@studio-freight/lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { HeroSection } from '../components/hero/HeroSection'
import { Navbar } from '../components/navigation/Navbar'
import { ArrowUpRight, Compass, Utensils, Palette } from 'lucide-react'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  const navbarRef = useRef<HTMLElement>(null)
  const heroWrapperRef = useRef<HTMLDivElement>(null)
  const heroOverlayRef = useRef<HTMLDivElement>(null)
  const [isCurtainActive, setIsCurtainActive] = useState(true)

  // Moteur de défilement fluide et cinématique : Lenis synchronisé sur le GSAP Ticker
  // + Animation Zoom Out GPU ultra-soyeuse (60 FPS, zéro saccade)
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)

    // Lenis avec lerp pur pour une latence luxueuse et douce ("assez lente mais assez smooth")
    const lenis = new Lenis({
      lerp: 0.08,
      smoothWheel: true,
      wheelMultiplier: 0.85,
      touchMultiplier: 1.5,
    })
    ;(window as unknown as { __lenis?: Lenis }).__lenis = lenis

    // Synchronisation stricte de la RAF Lenis sur le Ticker GSAP
    lenis.on('scroll', ScrollTrigger.update)
    const tickerCallback = (time: number) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(tickerCallback)
    gsap.ticker.lagSmoothing(0)

    // Animation cinématique purement GPU (Zoom Out du Hero + fondu progressif de l'overlay)
    const heroEl = heroWrapperRef.current
    const overlayEl = heroOverlayRef.current

    let st: ScrollTrigger | null = null

    if (heroEl) {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: heroEl,
          start: 'top top',
          end: 'bottom top',
          scrub: 0, // scrub: 0 suit directement la position du scroll sans inertie discordante
        },
      })

      st = tl.scrollTrigger || null

      // 1. Zoom Out fluide 1.0 -> 0.90 sur le GPU
      tl.to(
        heroEl,
        {
          scale: 0.90,
          ease: 'none',
          force3D: true,
        },
        0
      )

      // 2. Fondu progressif de l'overlay sombre avec léger flou (modulé en opacité pure GPU)
      if (overlayEl) {
        tl.to(
          overlayEl,
          {
            opacity: 0.70,
            ease: 'none',
            force3D: true,
          },
          0
        )
      }
    }

    return () => {
      if (st) st.kill()
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill())
      gsap.ticker.remove(tickerCallback)
      lenis.destroy()
      delete (window as unknown as { __lenis?: Lenis }).__lenis
    }
  }, [])

  return (
    <div className="relative min-h-screen bg-stone-950 text-white selection:bg-amber-400 selection:text-stone-950 font-sans">
      {/* 0. NAVBAR FLOTTANTE Z-50 (Reste nette, hors du flou du hero, avec système smart hide/reveal au scroll) */}
      <Navbar
        ref={navbarRef}
        isAnimated={true}
        isVisible={!isCurtainActive}
      />

      {/* 1. HERO WRAPPER STICKY Z-0 (Reste accroché pendant le scroll, subit le zoom-out cinématique et le fondu sombre) */}
      <div
        ref={heroWrapperRef}
        className="sticky top-0 h-screen w-full z-0 will-change-transform origin-center overflow-hidden"
      >
        <HeroSection
          externalNavbarRef={navbarRef}
          onCurtainFinished={() => {
            setIsCurtainActive(false)
            ScrollTrigger.refresh()
          }}
        />

        {/* Overlay progressif avec léger backdrop-blur, contrôlé par GSAP sur son opacity (zéro re-rasterisation CPU) */}
        <div
          ref={heroOverlayRef}
          className="absolute inset-0 bg-stone-950/70 backdrop-blur-[3px] pointer-events-none opacity-0 will-change-opacity z-10"
        />
      </div>

      {/* 2. SECTION MANIFESTE PLEIN ÉCRAN (100VH) SURVOLANT LA HERO SECTION (STYLE STELLAR MANAGEMENT) */}
      <section className="relative z-20 w-full min-h-screen h-screen flex flex-col justify-center items-center bg-white text-[#181513] px-6 sm:px-12 shadow-[0_-35px_80px_rgba(0,0,0,0.65)] border-t border-black/10 selection:bg-[#181513] selection:text-white">
        <div className="max-w-6xl mx-auto w-full text-center flex flex-col items-center justify-center">
          {/* Kicker / Eyebrow (Style exact WHAT WE DO) */}
          <span className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.25em] text-stone-500 mb-8 sm:mb-12 block font-medium">
            L’Âme de la Résidence
          </span>

          {/* Grand Titre Monumental avec Images Intégrées (Prend majestueusement le plein écran) */}
          <h2 className="text-3xl sm:text-5xl md:text-6xl lg:text-[72px] font-sans font-medium text-[#181513] leading-[1.15] sm:leading-[1.12] tracking-[-0.035em] text-center max-w-5xl mx-auto">
            Des{" "}
            <i className="font-serif italic font-normal tracking-[-0.01em]">briques</i>{" "}
            de terre cuite{" "}
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em]">
              <img
                src="/images/image-pertinant/01-hero-et-architecture/07_bungalow_rond_briques_palmier_4k.jpg"
                alt="Bungalows ronds en terre cuite"
                className="w-full h-full object-cover hover:scale-110 transition-transform duration-500 rounded-none"
              />
            </span>{" "}
            aux toitures de{" "}
            <i className="font-serif italic font-normal tracking-[-0.01em]">chaume</i>{" "}
            ancestrales, nous sculptons le{" "}
            <i className="font-serif italic font-normal tracking-[-0.01em]">sanctuaire</i>{" "}
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em]">
              <img
                src="/images/gm_02_jardin_patio_ombre.jpg"
                alt="Patio ombragé et jardin tropical"
                className="w-full h-full object-cover hover:scale-110 transition-transform duration-500 rounded-none"
              />
            </span>{" "}
            où l’esprit du Sahel respire, vit{" "}
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em]">
              <img
                src="/images/booking-photos/booking_03_209378677.jpg"
                alt="Piscine turquoise et transats"
                className="w-full h-full object-cover hover:scale-110 transition-transform duration-500 rounded-none"
              />
            </span>{" "}
            &amp; s’épanouit
          </h2>
        </div>
      </section>

      {/* 2bis. SECTION NARRATIVE & CHIFFRES CLÉS (FOND BLANC CONTINU, STYLE STELLAR) */}
      <section className="relative z-20 w-full bg-white text-[#181513] py-24 sm:py-32 px-6 sm:px-12 border-t border-stone-200">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-block text-[11px] font-mono uppercase tracking-[0.2em] text-stone-600 bg-stone-100 px-3 py-1 rounded-none border border-stone-200">
              Patrimoine &amp; Confort
            </span>
            <p className="text-stone-700 text-base sm:text-lg leading-relaxed font-light">
              Érigée au cœur du quartier historique de Dapoya à Ouagadougou, la Résidence Hôtel Lwili réinvente l’art de vivre sahélien. Loin des standards hôteliers en béton, notre sanctuaire associe l’architecture bioclimatique des concessions voltaïques, la fraîcheur naturelle des toitures de chaume coniques et la noblesse de l’artisanat burkinabé.
            </p>
            <div className="pt-2">
              <Link
                to="/chambres"
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#181513] text-white hover:bg-stone-800 transition-colors font-medium text-xs font-mono uppercase tracking-wider rounded-none shadow-sm"
              >
                <span>Explorer les chambres &amp; pavillons</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-8 border-l border-stone-200 pl-0 lg:pl-12">
            <div>
              <span className="block text-4xl sm:text-5xl font-sans font-medium text-[#181513] tracking-tight">100%</span>
              <span className="text-xs font-mono uppercase tracking-wider text-stone-500 mt-2 block">Terre cuite &amp; Matériaux Nobles</span>
            </div>
            <div>
              <span className="block text-4xl sm:text-5xl font-sans font-medium text-[#181513] tracking-tight">24/7</span>
              <span className="text-xs font-mono uppercase tracking-wider text-stone-500 mt-2 block">Sérénité &amp; Gardiennage</span>
            </div>
            <div>
              <span className="block text-4xl sm:text-5xl font-sans font-medium text-[#181513] tracking-tight">~10 min</span>
              <span className="text-xs font-mono uppercase tracking-wider text-stone-500 mt-2 block">Aéroport International OUA</span>
            </div>
            <div>
              <span className="block text-4xl sm:text-5xl font-sans font-medium text-[#181513] tracking-tight">7.8 / 10</span>
              <span className="text-xs font-mono uppercase tracking-wider text-stone-500 mt-2 block">Note Moyenne Voyageurs</span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. APERÇU DES 3 PILIERS DE L'EXPÉRIENCE (FOND ÉLÉGANT IVOIRE CHAUD) */}
      <section className="relative z-20 py-24 sm:py-32 px-6 sm:px-10 bg-[#faf8f5] text-[#181513] border-t border-stone-200">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-amber-700 block mb-2 font-medium">
              L'Expérience Lwili
            </span>
            <h2 className="text-3xl sm:text-5xl font-serif text-[#181513] font-normal">L'art de vivre sahélien</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white border border-stone-200 rounded-none p-8 hover:border-[#181513]/40 shadow-sm transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-none bg-amber-50 text-amber-800 flex items-center justify-center mb-6 border border-amber-200/60">
                  <Utensils className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-serif text-[#181513] mb-3">Table Gourmande &amp; Paillotes</h3>
                <p className="text-stone-600 text-sm leading-relaxed font-light mb-6">
                  Petits-déjeuners tropicaux complets, jus naturels de fruits locaux, spécialités du terroir et bar extérieur sous les arbres pour des soirées conviviales.
                </p>
              </div>
              <Link to="/chambres" className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-800 hover:text-black uppercase tracking-wider font-medium">
                <span>Découvrir</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-white border border-stone-200 rounded-none p-8 hover:border-[#181513]/40 shadow-sm transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-none bg-amber-50 text-amber-800 flex items-center justify-center mb-6 border border-amber-200/60">
                  <Palette className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-serif text-[#181513] mb-3">Galerie d’Art &amp; Bronzes</h3>
                <p className="text-stone-600 text-sm leading-relaxed font-light mb-6">
                  Exposition permanente de statues en bronze coulé à la cire perdue, portes Dogon monumentales et peintures contemporaines d’artistes burkinabés.
                </p>
              </div>
              <Link to="/chambres" className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-800 hover:text-black uppercase tracking-wider font-medium">
                <span>Explorer la galerie</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-white border border-stone-200 rounded-none p-8 hover:border-[#181513]/40 shadow-sm transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-none bg-amber-50 text-amber-800 flex items-center justify-center mb-6 border border-amber-200/60">
                  <Compass className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-serif text-[#181513] mb-3">Rooftop &amp; Coucher de Soleil</h3>
                <p className="text-stone-600 text-sm leading-relaxed font-light mb-6">
                  Terrasse panoramique sur les toits pour admirer les spectaculaires crépuscules dorés du Sahel et la canopée arborée du quartier résidentiel.
                </p>
              </div>
              <Link to="/reservation" className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-800 hover:text-black uppercase tracking-wider font-medium">
                <span>Planifier un séjour</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER NOIR ÉLÉGANT STELLAR STYLE */}
      <footer className="relative z-20 bg-[#181513] border-t border-stone-800 py-16 px-6 sm:px-12 text-xs font-mono text-stone-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-8">
          <div>
            <span className="font-serif text-2xl text-white font-normal block mb-2">Hôtel Lwili</span>
            <span>12-63 Avenue Sacré-Cœur de Dapoya • Ouagadougou, Burkina Faso</span>
            <span className="block mt-1 text-stone-500">Coordonnées GPS : 12.3821° N, -1.5220° W</span>
          </div>
          <div className="flex items-center gap-8">
            <Link to="/" className="text-stone-300 hover:text-white transition-colors">Accueil</Link>
            <Link to="/chambres" className="text-stone-300 hover:text-white transition-colors">Chambres</Link>
            <Link to="/reservation" className="text-stone-300 hover:text-white transition-colors">Réservation</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
