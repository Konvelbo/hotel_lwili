import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import Lenis from '@studio-freight/lenis'
import { HeroSection } from '../components/hero/HeroSection'
import { Navbar } from '../components/navigation/Navbar'
import { ZoomParallax, type ParallaxImage } from '../components/ui/zoom-parallax'
import { Hero04 } from '../components/ui/hero-04'
import { SphereImageGrid, type ImageData } from '../components/ui/img-sphere'
import { SPHERE_REVIEWS, CLIENT_REVIEWS } from '../components/ui/img-sphere-demo'
import { ArrowUpRight, Compass, Utensils, Palette, Star, Quote, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  component: HomePage,
})

const PARALLAX_IMAGES: ParallaxImage[] = [
  {
    src: '/images/zoom-parallax/01_center_huttes_traditionnelles.webp',
    alt: 'Bungalows ronds traditionnels en terre cuite',
    title: 'Bungalows Soudano-Sahéliens',
    category: 'Architecture Traditionnelle',
  },
  {
    src: '/images/zoom-parallax/02_piscine_turquoise_oasis.webp',
    alt: 'Piscine turquoise et transats',
    title: 'Oasis Aquatique & Transats',
    category: 'Détente & Piscine',
  },
  {
    src: '/images/zoom-parallax/03_suite_prestige_luxe.webp',
    alt: 'Suite Prestige Traditionnelle',
    title: 'Suite Prestige & Voilages',
    category: 'Suites & Confort',
  },
  {
    src: '/images/zoom-parallax/04_patio_bougainvilliers.webp',
    alt: 'Patio arboré et bougainvilliers fuchsia',
    title: 'Patio Intérieur Végétalisé',
    category: 'Jardins & Nature',
  },
  {
    src: '/images/zoom-parallax/05_restaurant_paillote.webp',
    alt: 'Restaurant sous paillote et tables gourmandes',
    title: 'Table Gourmande & Paillotes',
    category: 'Gastronomie & Terroir',
  },
  {
    src: '/images/zoom-parallax/06_galerie_bronzes_art.webp',
    alt: 'Galerie de bronzes et sculptures du Burkina',
    title: 'Galerie d’Art & Bronzes',
    category: 'Artisanat & Sculptures',
  },
  {
    src: '/images/zoom-parallax/07_rooftop_sunset_ouaga.webp',
    alt: 'Rooftop terrasse et coucher de soleil doré',
    title: 'Rooftop & Coucher de Soleil',
    category: 'Terrasse Panoramique',
  },
]

function HomePage() {
  const navbarRef = useRef<HTMLElement>(null)
  const heroWrapperRef = useRef<HTMLDivElement>(null)
  const heroInnerRef = useRef<HTMLDivElement>(null)
  const heroOverlayRef = useRef<HTMLDivElement>(null)
  const [isCurtainActive, setIsCurtainActive] = useState(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('opened=1')) {
      return false
    }
    return true
  })
  const [spotlightReview, setSpotlightReview] = useState<ImageData>(CLIENT_REVIEWS[0])

  // Moteur de défilement ultra-fluide et réactif (zéro saccade, vitesse naturelle et soyeuse)
  useEffect(() => {
    // Lenis configuré pour une réactivité immédiate sans lourdeur ("smooth et sans saccade")
    const lenis = new Lenis({
      lerp: 0.1, // Réactivité rapide et naturelle (fini l'effet gluant/trop lent)
      smoothWheel: true,
      wheelMultiplier: 1.05, // Vitesse de molette naturelle et vive
      touchMultiplier: 1.5,
    })
    ;(window as unknown as { __lenis?: Lenis }).__lenis = lenis

    // Mise à jour 100% GPU Compositor (scale3d + opacity) sans aucun layout thrashing
    const handleScroll = ({ scroll }: { scroll: number }) => {
      const vh = window.innerHeight || 900
      const progress = Math.min(1, Math.max(0, scroll / vh))

      // On scale l'élément INTERNE pour que le conteneur sticky ne change JAMAIS de dimensions
      if (heroInnerRef.current) {
        const scale = 1 - progress * 0.10 // 1.0 -> 0.90
        heroInnerRef.current.style.transform = `scale3d(${scale}, ${scale}, 1)`
      }

      // Voile sombre pure opacité GPU (zéro filtre dynamique CPU, zéro saccade)
      if (heroOverlayRef.current) {
        heroOverlayRef.current.style.opacity = `${progress * 0.70}`
      }
    }

    lenis.on('scroll', handleScroll)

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
    <div className="relative min-h-screen bg-stone-950 text-white selection:bg-amber-400 selection:text-stone-950 font-sans">
      {/* 0. NAVBAR FLOTTANTE Z-50 (Reste nette, hors du flou du hero, avec système smart hide/reveal au scroll) */}
      <Navbar
        ref={navbarRef}
        isAnimated={true}
        isVisible={!isCurtainActive}
      />

      {/* 1. HERO WRAPPER STICKY (Reste à 100vw x 100vh fixe sans changer de taille pour éviter tout jitter sticky) */}
      <div
        ref={heroWrapperRef}
        className="sticky top-0 h-screen w-full z-0 overflow-hidden"
      >
        {/* Conteneur interne qui subit le scale3d GPU pur */}
        <div
          ref={heroInnerRef}
          className="w-full h-full origin-top will-change-transform"
          style={{ transform: 'scale3d(1, 1, 1)' }}
        >
          <HeroSection
            externalNavbarRef={navbarRef}
            onCurtainFinished={() => setIsCurtainActive(false)}
          />
        </div>

        {/* Voile sombre d'assombrissement pur GPU (sans backdrop-blur pour 0ms de temps de rendu) */}
        <div
          ref={heroOverlayRef}
          className="absolute inset-0 bg-stone-950 pointer-events-none opacity-0 will-change-opacity z-10"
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
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em] transform-gpu">
              <img
                src="/images/image-pertinant/01-hero-et-architecture/07_bungalow_rond_briques_palmier_4k.jpg"
                alt="Bungalows ronds en terre cuite"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500 rounded-none will-change-transform transform-gpu"
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'translateZ(0)',
                  imageRendering: '-webkit-optimize-contrast',
                }}
              />
            </span>{" "}
            aux toitures de{" "}
            <i className="font-serif italic font-normal tracking-[-0.01em]">chaume</i>{" "}
            ancestrales, nous sculptons le{" "}
            <i className="font-serif italic font-normal tracking-[-0.01em]">sanctuaire</i>{" "}
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em] transform-gpu">
              <img
                src="/images/gm_02_jardin_patio_ombre.jpg"
                alt="Patio ombragé et jardin tropical"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500 rounded-none will-change-transform transform-gpu"
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'translateZ(0)',
                  imageRendering: '-webkit-optimize-contrast',
                }}
              />
            </span>{" "}
            où l’esprit du Sahel respire, vit{" "}
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em] transform-gpu">
              <img
                src="/images/booking-photos/booking_03_209378677.jpg"
                alt="Piscine turquoise et transats"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500 rounded-none will-change-transform transform-gpu"
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'translateZ(0)',
                  imageRendering: '-webkit-optimize-contrast',
                }}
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

      {/* 3. SECTION IMMERSION ZOOM PARALLAX CINÉMATIQUE (EFFET PARALLAX ZOOM SUR 7 PHOTOS D'EXCEPTION) */}
      <section className="relative z-20 w-full bg-stone-950 text-white border-t border-white/10">
        {/* En-tête de section */}
        <div className="pt-24 sm:pt-32 pb-16 px-6 sm:px-12 text-center max-w-4xl mx-auto">
          <span className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.25em] text-amber-400 mb-4 block font-medium">
            Immersion Visuelle • Résidence Lwili
          </span>
          <h2 className="text-3xl sm:text-5xl md:text-6xl font-serif text-white font-normal tracking-tight">
            Plongez au cœur de notre sanctuaire
          </h2>
          <p className="mt-5 text-stone-400 text-sm sm:text-base font-sans max-w-xl mx-auto leading-relaxed font-light">
            Découvrez nos bungalows bioclimatiques ronds, notre oasis aquatique et nos patios verdoyants à travers une traversée visuelle immersive en profondeur.
          </p>
        </div>

        {/* Composant Zoom Parallax avec les 7 photos compressées */}
        <ZoomParallax images={PARALLAX_IMAGES} />
      </section>

      {/* 4. SECTION MAÎTRESSE : L'HÔTEL LWILI & LE SYMBOLE DU LWILI PEENDÉ (HERO-04) */}
      <Hero04
        kicker="HÉRITAGE CULTUREL & HOSPITALITÉ SACRÉE"
        title="L'Hôtel Lwili"
        titleLine2="& la Noblesse du Lwili Peendé"
        description={
          <div className="space-y-4 text-stone-600 text-sm sm:text-base leading-relaxed font-light">
            <p>
              Né d’une fervente passion pour la terre du Burkina Faso et ses traditions séculaires,{' '}
              <strong className="text-stone-900 font-medium">l’Hôtel Lwili</strong> s’érige comme un véritable sanctuaire de sérénité au cœur de Ouagadougou. Inspiré des concessions traditionnelles soudano-sahéliennes, notre établissement privilégie les matériaux nobles du terroir : des bungalows circulaires maçonnés en terre cuite stabilisée et coiffés de majestueuses toitures coniques de chaume naturel. Cette architecture bioclimatique garantit une fraîcheur bienfaisante sans artifice, dans un cadre enchanteur composé de patios arborés, de bougainvilliers éclatants et d’une piscine oasis rafraîchissante.
            </p>
            <p>
              Notre maison tire son identité du <strong className="text-stone-900 font-medium">Lwili Peendé</strong> (ou <em>Lwili Pèènde</em> en langue Mooré parlée par les Mossi). Dans la riche cosmogonie burkinabè, <em>« Lwili »</em> désigne l'oiseau ou la colombe — symbole universel de paix (<em>laafia</em>), d'intentions pures, de protection divine et de félicité. <em>« Peendé »</em> désigne le pagne d'apparat tissé à la main sur les métiers traditionnels.
            </p>
            <div className="border-l-2 border-[#b45309] pl-4 py-2 bg-amber-50/60 rounded-none text-stone-700 italic text-xs sm:text-sm">
              « Arboré lors des réceptions solennelles à la cour du Mogho Naaba et offert aux personnalités d’honneur, le Lwili Peendé aux colombes en plein vol est l'emblème par excellence de la fraternité et de l'alliance sacrée. »
            </div>
            <p>
              En choisissant l’Hôtel Lwili, chaque voyageur est accueilli non pas comme un simple visiteur, mais comme un messager de paix reçu sous la bienveillance de la colombe. Une expérience singulière où l'art de vivre sahélien se savoure à travers une gastronomie locale parfumée, une galerie d'art aux bronzes à la cire perdue et la contemplation paisible des crépuscules ouagalais.
            </p>
          </div>
        }
        washImage="/images/lwili-pattern.png"
        primaryImage="/images/gm_09_architecture_traditionnelle.jpg"
        secondaryImage="/images/lwili-pattern.png"
        primaryAlt="Architecture traditionnelle des bungalows Hôtel Lwili"
        secondaryAlt="Pagne traditionnel burkinabè Lwili Peendé aux colombes sacrées"
        animation="subtle"
        primaryCTA={{
          ctaEnabled: true,
          text: 'Découvrir nos Chambres',
          link: '/chambres',
          variant: 'default',
        }}
        secondaryCTA={{
          ctaEnabled: true,
          text: 'Réserver un Séjour',
          link: '/reservation',
          variant: 'outline',
        }}
        variant="standard"
      />

      {/* 4bis. LES 3 PILIERS DE L'EXPÉRIENCE SAHÉLIENNE */}
      <section className="relative z-20 pb-24 sm:pb-32 pt-12 sm:pt-16 px-6 sm:px-10 bg-[#faf8f5] text-[#181513] border-t border-stone-200/60">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#b45309] block mb-2 font-medium">
              L'Expérience Lwili
            </span>
            <h2 className="text-2xl sm:text-4xl font-serif text-[#181513] font-normal">L'Art de Vivre Sahélien au Quotidien</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white border border-stone-200 rounded-none p-8 hover:border-[#181513]/40 shadow-sm transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-none bg-amber-50 text-[#b45309] flex items-center justify-center mb-6 border border-amber-200/60">
                  <Utensils className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-serif text-[#181513] mb-3">Table Gourmande &amp; Paillotes</h3>
                <p className="text-stone-600 text-sm leading-relaxed font-light mb-6">
                  Petits-déjeuners tropicaux complets, jus naturels de fruits locaux, spécialités du terroir et bar extérieur sous les arbres pour des soirées conviviales.
                </p>
              </div>
              <Link to="/chambres" className="inline-flex items-center gap-1.5 text-xs font-mono text-[#b45309] hover:text-black uppercase tracking-wider font-medium">
                <span>Découvrir</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-white border border-stone-200 rounded-none p-8 hover:border-[#181513]/40 shadow-sm transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-none bg-amber-50 text-[#b45309] flex items-center justify-center mb-6 border border-amber-200/60">
                  <Palette className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-serif text-[#181513] mb-3">Galerie d’Art &amp; Bronzes</h3>
                <p className="text-stone-600 text-sm leading-relaxed font-light mb-6">
                  Exposition permanente de statues en bronze coulé à la cire perdue, portes Dogon monumentales et peintures contemporaines d’artistes burkinabés.
                </p>
              </div>
              <Link to="/chambres" className="inline-flex items-center gap-1.5 text-xs font-mono text-[#b45309] hover:text-black uppercase tracking-wider font-medium">
                <span>Explorer la galerie</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="bg-white border border-stone-200 rounded-none p-8 hover:border-[#181513]/40 shadow-sm transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-none bg-amber-50 text-[#b45309] flex items-center justify-center mb-6 border border-amber-200/60">
                  <Compass className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-serif text-[#181513] mb-3">Rooftop &amp; Coucher de Soleil</h3>
                <p className="text-stone-600 text-sm leading-relaxed font-light mb-6">
                  Terrasse panoramique sur les toits pour admirer les spectaculaires crépuscules dorés du Sahel et la canopée arborée du quartier résidentiel.
                </p>
              </div>
              <Link to="/reservation" className="inline-flex items-center gap-1.5 text-xs font-mono text-[#b45309] hover:text-black uppercase tracking-wider font-medium">
                <span>Planifier un séjour</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. SECTION AVIS CLIENTS & SPHÈRE 3D INTERACTIVE (IMG-SPHERE) */}
      <section className="relative z-20 py-24 sm:py-32 px-6 sm:px-12 bg-[#12100e] text-white border-t border-stone-800 overflow-hidden">
        {/* Voile d'ambiance et motif de points subtils */}
        <div
          aria-hidden
          className="absolute inset-0 opacity-10 pointer-events-none select-none bg-[radial-gradient(#b45309_1px,transparent_1px)] [background-size:24px_24px]"
        />

        <div className="max-w-7xl mx-auto relative z-10">
          {/* En-tête de section */}
          <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-amber-950/60 border border-amber-500/30 text-amber-400 text-[11px] font-mono uppercase tracking-[0.22em] mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Avis Vérifiés • Paroles de Voyageurs</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-serif text-white font-normal tracking-tight mb-4">
              L'Expérience Vécue par nos Hôtes
            </h2>
            <p className="text-stone-400 text-sm sm:text-base font-light max-w-xl mx-auto leading-relaxed">
              Faites pivoter la sphère 3D interactive et touchez le portrait d’un voyageur pour découvrir son témoignage, ses impressions et sa note étoilée.
            </p>
          </div>

          {/* Grille : Colonne Avis Sélectionné (Gauche) + Sphère 3D (Droite) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Colonne Gauche : Card de l'avis sélectionné */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
              {/* Note globale & confiance */}
              <div className="flex items-center gap-6 p-4 bg-stone-900/80 border border-stone-800 rounded-none">
                <div>
                  <div className="text-3xl font-serif text-white font-medium">
                    4.9<span className="text-amber-400 text-lg">/5</span>
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                </div>
                <div className="h-10 w-[1px] bg-stone-800" />
                <div className="text-xs font-mono text-stone-400 space-y-0.5">
                  <div className="text-white font-medium">Excellence Recommandée</div>
                  <div>Basé sur plus de 1 250 séjours</div>
                </div>
              </div>

              {/* Card Témoignage Actif */}
              <div className="bg-[#181513] border border-amber-500/30 p-7 sm:p-8 rounded-none shadow-[0_20px_60px_rgba(0,0,0,0.5)] transition-all duration-300 relative group">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 shrink-0 border-2 border-amber-500/50 rounded-none overflow-hidden bg-stone-900 shadow-md">
                    <img
                      src={spotlightReview.src}
                      alt={spotlightReview.author || ''}
                      className="w-full h-full object-cover rounded-none"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1 mb-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={cn(
                            "w-4 h-4",
                            i < (spotlightReview.rating ?? 5)
                              ? "fill-amber-400 text-amber-400"
                              : "text-stone-700"
                          )}
                        />
                      ))}
                      <span className="text-xs font-mono text-amber-400 font-semibold ml-2">
                        {spotlightReview.rating ?? 5}.0 / 5.0
                      </span>
                    </div>
                    <h3 className="text-lg font-serif text-white font-medium">
                      {spotlightReview.author}
                    </h3>
                    <p className="text-xs font-mono text-amber-400/80 uppercase tracking-wider">
                      {spotlightReview.role}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Quote className="w-7 h-7 text-amber-500/30 shrink-0 -mt-1" />
                  <p className="text-sm sm:text-base text-stone-300 italic font-light leading-relaxed">
                    « {spotlightReview.review} »
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-stone-800/80 flex items-center justify-between text-[11px] font-mono text-stone-400">
                  <span className="text-amber-400/80">Chambre : {spotlightReview.room}</span>
                  <span>{spotlightReview.date}</span>
                </div>
              </div>

              {/* Guide d'interaction */}
              <div className="flex items-center gap-2 text-xs font-mono text-stone-400">
                <span className="w-2 h-2 bg-amber-500 rounded-none animate-pulse"></span>
                <span>Faites glisser la sphère pour explorer les 36 avis de nos voyageurs</span>
              </div>
            </div>

            {/* Colonne Droite : La Sphère 3D Interactive */}
            <div className="lg:col-span-7 flex justify-center items-center overflow-visible">
              <SphereImageGrid
                images={SPHERE_REVIEWS}
                containerSize={560}
                sphereRadius={220}
                autoRotate={true}
                autoRotateSpeed={0.2}
                dragSensitivity={0.7}
                onSelectReview={(img) => setSpotlightReview(img)}
              />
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
