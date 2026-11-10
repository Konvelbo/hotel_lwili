import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import Lenis from 'lenis'
import { HeroSection } from '../components/hero/HeroSection'
import { ArrowUpRight, Compass, Shield, Sparkles, Utensils, Palette, MapPin } from 'lucide-react'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  // Défilement fluide, direct et ultra-léger (zéro inertie lourde)
  useEffect(() => {
    const lenis = new Lenis({
      duration: 0.7,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    })
    ;(window as unknown as { __lenis?: Lenis }).__lenis = lenis

    let rafId: number
    function raf(time: number) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
      delete (window as unknown as { __lenis?: Lenis }).__lenis
    }
  }, [])

  return (
    <div className="min-h-screen bg-stone-950 text-white selection:bg-amber-400 selection:text-stone-950">
      {/* 1. HERO SECTION CINÉMATIQUE AVEC RIDEAU LWILI */}
      <HeroSection />

      {/* 2. SECTION HISTOIRE & ARCHITECTURE BIOCLIMATIQUE */}
      <section className="relative z-10 py-24 sm:py-32 px-6 sm:px-10 max-w-7xl mx-auto border-t border-white/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-none bg-amber-400/10 border border-amber-400/20 text-amber-300 font-mono text-xs uppercase tracking-[0.2em]">
              Sanctuaire & Patrimoine
            </div>
            <h2 className="text-3xl sm:text-5xl font-serif text-white tracking-tight leading-tight">
              Une architecture vivante façonnée dans la{" "}
              <span className="italic font-light text-amber-300">terre cuite</span>
            </h2>
            <p className="text-stone-300 text-sm sm:text-base leading-relaxed font-light">
              Inspirée des villages traditionnels voltaïques, la Résidence Hôtel Lwili est érigée
              selon les principes séculaires de la construction bioclimatique soudano-sahélienne.
              L’épaisseur protectrice des briques de terre et l’élévation des toitures en paille
              assurent une fraîcheur naturelle remarquable, créant un havre de paix au cœur
              d'Ouagadougou.
            </p>
            <div className="grid grid-cols-2 gap-6 pt-4 border-t border-white/10">
              <div>
                <span className="block text-2xl sm:text-3xl font-serif text-amber-300 font-medium">100%</span>
                <span className="text-xs font-mono uppercase tracking-wider text-stone-400">Terre & Matériaux Nobles</span>
              </div>
              <div>
                <span className="block text-2xl sm:text-3xl font-serif text-amber-300 font-medium">24/7</span>
                <span className="text-xs font-mono uppercase tracking-wider text-stone-400">Sérénité & Gardiennage</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="rounded-none overflow-hidden border border-white/10 h-72 sm:h-96">
              <img
                src="/images/image-pertinant/01-hero-et-architecture/07_bungalow_rond_briques_palmier_4k.jpg"
                alt="Bungalow rond et palmiers"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                loading="lazy"
              />
            </div>
            <div className="rounded-none overflow-hidden border border-white/10 h-72 sm:h-96 mt-8">
              <img
                src="/images/image-pertinant/01-hero-et-architecture/08_allee_bungalows_porte_sculptee_4k.jpg"
                alt="Allée et porte sculptée"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. APERÇU DES 3 PILIERS DE L'EXPÉRIENCE */}
      <section className="py-20 px-6 sm:px-10 max-w-7xl mx-auto border-t border-white/10">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-amber-400 block mb-2">
            L'Expérience Lwili
          </span>
          <h2 className="text-3xl sm:text-5xl font-serif text-white">L'art de vivre sahélien</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-stone-900/50 border border-white/10 rounded-none p-8 hover:border-amber-400/40 transition-all duration-300 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-none bg-amber-400/10 text-amber-400 flex items-center justify-center mb-6 border border-amber-400/20">
                <Utensils className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-serif text-white mb-3">Table Gourmande & Paillotes</h3>
              <p className="text-stone-300 text-sm leading-relaxed font-light mb-6">
                Petits-déjeuners tropicaux complets, jus naturels de fruits locaux, spécialités du terroir et bar extérieur sous les arbres pour des soirées conviviales.
              </p>
            </div>
            <Link to="/chambres" className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-300 hover:text-white uppercase tracking-wider">
              <span>Découvrir</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-stone-900/50 border border-white/10 rounded-none p-8 hover:border-amber-400/40 transition-all duration-300 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-none bg-amber-400/10 text-amber-400 flex items-center justify-center mb-6 border border-amber-400/20">
                <Palette className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-serif text-white mb-3">Galerie d’Art & Bronzes</h3>
              <p className="text-stone-300 text-sm leading-relaxed font-light mb-6">
                Exposition permanente de statues en bronze coulé à la cire perdue, portes Dogon monumentales et peintures contemporaines d’artistes burkinabés.
              </p>
            </div>
            <Link to="/chambres" className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-300 hover:text-white uppercase tracking-wider">
              <span>Explorer la galerie</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-stone-900/50 border border-white/10 rounded-none p-8 hover:border-amber-400/40 transition-all duration-300 flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-none bg-amber-400/10 text-amber-400 flex items-center justify-center mb-6 border border-amber-400/20">
                <Compass className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-serif text-white mb-3">Rooftop & Coucher de Soleil</h3>
              <p className="text-stone-300 text-sm leading-relaxed font-light mb-6">
                Terrasse panoramique sur les toits pour admirer les spectaculaires crépuscules dorés du Sahel et la canopée arborée du quartier résidentiel.
              </p>
            </div>
            <Link to="/reservation" className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-300 hover:text-white uppercase tracking-wider">
              <span>Planifier un séjour</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER RAFFINÉ */}
      <footer className="border-t border-white/10 py-12 px-6 sm:px-10 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6 text-xs font-mono text-stone-400">
        <div>
          <span className="font-serif text-lg text-white font-normal block mb-1">Hôtel Lwili</span>
          <span>Ouagadougou, Burkina Faso • Coordonnées : 12.3821° N, -1.5220° W</span>
        </div>
        <div className="flex items-center gap-6">
          <Link to="/" className="hover:text-amber-300 transition-colors">Accueil</Link>
          <Link to="/chambres" className="hover:text-amber-300 transition-colors">Chambres</Link>
          <Link to="/reservation" className="hover:text-amber-300 transition-colors">Réservation</Link>
        </div>
      </footer>
    </div>
  )
}
