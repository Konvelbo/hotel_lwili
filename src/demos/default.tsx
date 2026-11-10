'use client'

import { useEffect } from 'react'
import { cn } from '@/lib/utils'
import Lenis from '@studio-freight/lenis'
import { ZoomParallax } from '@/components/ui/zoom-parallax'

export default function DefaultDemo() {
  useEffect(() => {
    const lenis = new Lenis()

    let rafId: number
    function raf(time: number) {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }

    rafId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [])

  const images = [
    {
      src: '/images/zoom-parallax/01_center_huttes_traditionnelles.webp',
      alt: 'Bungalows ronds traditionnels en terre cuite',
      title: 'Bungalows Soudano-Sahéliens',
    },
    {
      src: '/images/zoom-parallax/02_piscine_turquoise_oasis.webp',
      alt: 'Piscine turquoise et transats',
      title: 'Oasis Aquatique & Transats',
    },
    {
      src: '/images/zoom-parallax/03_suite_prestige_luxe.webp',
      alt: 'Suite Prestige Traditionnelle',
      title: 'Suite Prestige & Voilages',
    },
    {
      src: '/images/zoom-parallax/04_patio_bougainvilliers.webp',
      alt: 'Patio arboré et bougainvilliers fuchsia',
      title: 'Patio Intérieur Végétalisé',
    },
    {
      src: '/images/zoom-parallax/05_restaurant_paillote.webp',
      alt: 'Restaurant sous paillote et tables gourmandes',
      title: 'Table Gourmande & Paillotes',
    },
    {
      src: '/images/zoom-parallax/06_galerie_bronzes_art.webp',
      alt: 'Galerie de bronzes et sculptures du Burkina',
      title: 'Galerie d’Art & Bronzes',
    },
    {
      src: '/images/zoom-parallax/07_rooftop_sunset_ouaga.webp',
      alt: 'Rooftop terrasse et coucher de soleil doré',
      title: 'Rooftop & Coucher de Soleil',
    },
  ]

  return (
    <main className="min-h-screen w-full bg-stone-950 text-white">
      <div className="relative flex h-[50vh] flex-col items-center justify-center text-center px-6">
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute -top-1/2 left-1/2 h-[120vmin] w-[120vmin] -translate-x-1/2 rounded-none',
            'bg-[radial-gradient(ellipse_at_center,rgba(251,191,36,0.15),transparent_50%)]',
            'blur-[30px]'
          )}
        />
        <span className="text-xs font-mono uppercase tracking-[0.25em] text-amber-400 mb-3 block">
          Immersion Visuelle
        </span>
        <h1 className="text-center text-4xl sm:text-6xl font-serif font-normal">
          Galerie Parallaxe Cinématique
        </h1>
        <p className="mt-4 text-stone-400 text-sm font-sans max-w-md">
          Faites défiler vers le bas pour plonger au cœur des pavillons et des jardins de la Résidence Hôtel Lwili.
        </p>
      </div>
      <ZoomParallax images={images} />
      <div className="h-[50vh] flex items-center justify-center bg-stone-900 border-t border-white/10">
        <p className="text-xs font-mono uppercase tracking-widest text-stone-500">
          Fin de l’immersion • Hôtel Lwili Dapoya
        </p>
      </div>
    </main>
  )
}
