import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AvailabilitySearchBar } from '@/components/booking/AvailabilitySearchBar'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getLenisInstance,
  subscribeSmoothScroll,
} from '@/lib/smoothScroll'
import { HeroSection } from '../components/hero/HeroSection'
import { IntroCurtain } from '../components/hero/IntroCurtain'
import { Navbar } from '../components/navigation/Navbar'
import { isIntroCompleted } from '@/lib/introState'
import {
  ZoomParallax,
  type ParallaxImage,
} from '../components/ui/zoom-parallax'
import { Hero04 } from '../components/ui/hero-04'
import { Gallery4 } from '../components/ui/gallery4'
import { ClientReviewsSection } from '../components/sections/ClientReviewsSection'
import { PhotoGallery } from '../components/ui/gallery'
import { ArrowUpRight } from 'lucide-react'
import { Footer } from '#/components/sections/footer'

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
  const navigate = useNavigate()
  const { hotel, cta } = usePublicVitrineConfig()
  const navbarRef = useRef<HTMLElement>(null)
  const heroWrapperRef = useRef<HTMLDivElement>(null)
  const heroInnerRef = useRef<HTMLDivElement>(null)
  const heroOverlayRef = useRef<HTMLDivElement>(null)
  const [startedWithCurtain] = useState(
    () =>
      !isIntroCompleted() &&
      !(typeof window !== 'undefined' && Boolean(window.location.hash)),
  )
  const [isCurtainActive, setIsCurtainActive] = useState(
    () =>
      !isIntroCompleted() &&
      !(typeof window !== 'undefined' && Boolean(window.location.hash)),
  )
  const isCurtainActiveRef = useRef(isCurtainActive)
  isCurtainActiveRef.current = isCurtainActive

  const handleCurtainFinished = useCallback(() => {
    setIsCurtainActive(false)
  }, [])

  // Animation GPU du Hero (scale3d + assombrissement) synchronisée sur la MÊME frame que Lenis + GSAP
  useEffect(() => {
    const hasHash = Boolean(window.location.hash)
    if (!hasHash) {
      window.scrollTo(0, 0)
    }
    if (heroInnerRef.current) {
      heroInnerRef.current.style.transform = 'scale3d(1, 1, 1)'
    }
    if (heroOverlayRef.current) {
      heroOverlayRef.current.style.opacity = '0'
    }

    const lenis = getLenisInstance()
    if (lenis) {
      if (!hasHash) {
        lenis.scrollTo(0, { immediate: true, force: true })
      }
      if (isCurtainActiveRef.current) {
        lenis.stop()
      }
    }

    let isHeroHidden = false
    let cachedVh = window.innerHeight || 900
    const onResize = () => {
      cachedVh = window.innerHeight || 900
    }
    window.addEventListener('resize', onResize, { passive: true })

    // Mise à jour 100 % GPU Compositor (scale3d + opacity) sans aucun layout thrashing
    const handleScroll = (scroll: number) => {
      if (isCurtainActiveRef.current) {
        if (heroWrapperRef.current && isHeroHidden) {
          heroWrapperRef.current.style.visibility = 'visible'
          isHeroHidden = false
        }
        if (heroInnerRef.current) {
          heroInnerRef.current.style.transform = 'scale3d(1, 1, 1)'
        }
        if (heroOverlayRef.current) {
          heroOverlayRef.current.style.opacity = '0'
        }
        return
      }

      const shouldHideHero = scroll > cachedVh + 80

      // Masquer le hero sticky dès qu'il est totalement recouvert par la section 2
      // pour éviter au navigateur de recompositer 5 calques plein écran en permanence
      if (shouldHideHero) {
        if (!isHeroHidden && heroWrapperRef.current) {
          heroWrapperRef.current.style.visibility = 'hidden'
          isHeroHidden = true
        }
        return
      }

      if (isHeroHidden && heroWrapperRef.current) {
        heroWrapperRef.current.style.visibility = 'visible'
        isHeroHidden = false
      }

      const progress = Math.min(1, Math.max(0, scroll / cachedVh))

      // On scale l'élément INTERNE pour que le conteneur sticky ne change JAMAIS de dimensions
      if (heroInnerRef.current) {
        const scale = 1 - progress * 0.1 // 1.0 -> 0.90
        heroInnerRef.current.style.transform = `scale3d(${scale.toFixed(4)}, ${scale.toFixed(4)}, 1)`
      }

      // Voile sombre pure opacité GPU (zéro filtre dynamique CPU, zéro saccade)
      if (heroOverlayRef.current) {
        heroOverlayRef.current.style.opacity = (progress * 0.7).toFixed(3)
      }
    }

    const unsubscribe = subscribeSmoothScroll((scroll) => handleScroll(scroll))

    return () => {
      unsubscribe()
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <div className="relative min-h-screen bg-stone-950 text-white selection:bg-amber-400 selection:text-stone-950 font-sans">
      {/* 0. RIDEAU D'OUVERTURE LWILI (Rendu hors de tout parent transformé pour un position:fixed viewport exact) */}
      {isCurtainActive && <IntroCurtain onFinished={handleCurtainFinished} />}

      {/* 0bis. NAVBAR FLOTTANTE Z-40 (Reste nette, hors du flou du hero, avec système smart hide/reveal au scroll) */}
      <Navbar
        ref={navbarRef}
        isAnimated={startedWithCurtain}
        isVisible={!isCurtainActive}
      />

      {/* 1. HERO WRAPPER STICKY (Reste à 100% x 100vh fixe sans changer de taille pour éviter tout jitter sticky) */}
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
            isCurtainActive={isCurtainActive}
            animateEntrance={startedWithCurtain}
          />
        </div>

        {/* Voile sombre d'assombrissement pur GPU (sans backdrop-blur pour 0ms de temps de rendu) */}
        <div
          ref={heroOverlayRef}
          className="absolute inset-0 bg-stone-950 pointer-events-none opacity-0 will-change-opacity z-10"
        />
      </div>

      {/* 2. SECTION MANIFESTE PLEIN ÉCRAN (100VH) SURVOLANT LA HERO SECTION */}
      <section className="relative z-20 w-full min-h-screen h-screen flex flex-col justify-center items-center bg-white text-[#181513] px-6 sm:px-12 shadow-[0_-18px_40px_rgba(0,0,0,0.45)] border-t border-black/10 selection:bg-[#181513] selection:text-white [contain:layout_style]">
        <div className="max-w-6xl mx-auto w-full text-center flex flex-col items-center justify-center">
          {/* Grand Titre Monumental avec Images Intégrées */}
          <h2 className="text-3xl sm:text-5xl md:text-6xl lg:text-[72px] font-sans font-medium text-[#181513] leading-[1.15] sm:leading-[1.12] tracking-[-0.035em] text-center max-w-5xl mx-auto">
            Des{' '}
            <span className="font-serif font-normal text-[#b45309] tracking-[-0.01em]">
              briques
            </span>{' '}
            de terre cuite{' '}
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em]">
              <img
                src="/images/optimized/pill-bungalow.webp"
                alt="Bungalows ronds en terre cuite"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500 rounded-none"
              />
            </span>{' '}
            aux toitures de{' '}
            <span className="font-serif font-normal text-[#b45309] tracking-[-0.01em]">
              chaume
            </span>{' '}
            ancestrales, nous sculptons le{' '}
            <span className="font-serif font-normal text-[#b45309] tracking-[-0.01em]">
              sanctuaire
            </span>{' '}
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em]">
              <img
                src="/images/optimized/pill-patio.webp"
                alt="Patio ombragé et jardin tropical"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500 rounded-none"
              />
            </span>{' '}
            où l’esprit du Sahel respire, vit{' '}
            <span className="inline-flex align-middle mx-1.5 sm:mx-3.5 w-16 sm:w-24 md:w-32 h-10 sm:h-14 md:h-18 overflow-hidden border border-black/15 shadow-sm rounded-none align-[-0.15em] sm:align-[-0.18em]">
              <img
                src="/images/optimized/pill-piscine.webp"
                alt="Piscine turquoise et transats"
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover hover:scale-105 transition-transform duration-500 rounded-none"
              />
            </span>{' '}
            &amp; s’épanouit
          </h2>
        </div>
      </section>

      {/* 2bis. BARRE DE RECHERCHE DISPONIBILITÉ + SECTION NARRATIVE & CHIFFRES CLÉS */}
      <section className="relative z-20 w-full bg-[#faf8f5] px-6 sm:px-12 py-12 border-t border-stone-200">
        <div className="max-w-6xl mx-auto">
          <div className="mb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#181513] font-normal">
                Vérifiez nos disponibilités à Ouagadougou
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-stone-600">
                Réservation directe sans commission · Meilleur tarif garanti.
              </p>
            </div>
            {cta.homeAvailabilityLink.enabled && (
              <VitrineCtaLink
                href={cta.homeAvailabilityLink.href}
                whatsappPhone={hotel.whatsappPhone}
                whatsappMessage={cta.floatingWhatsApp.message}
                className="inline-flex items-center gap-1.5 text-xs font-sans font-medium uppercase tracking-[0.12em] text-stone-700 hover:text-[#b45309] underline underline-offset-4"
              >
                <span>{cta.homeAvailabilityLink.label}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </VitrineCtaLink>
            )}
          </div>
          <AvailabilitySearchBar
            onSearch={(values) => {
              navigate({
                to: '/chambres',
                search: {
                  checkIn: values.checkIn,
                  checkOut: values.checkOut,
                  adults: values.adults,
                  children: values.children,
                },
              })
            }}
          />
        </div>
      </section>

      <section
        id="architecture-bioclimatique"
        className="relative z-20 w-full bg-white text-[#181513] py-24 sm:py-32 px-6 sm:px-12 border-t border-stone-200 scroll-mt-20"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-6 space-y-6">
            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#181513]">
              Patrimoine &amp; Confort à Dapoya
            </h2>
            <p className="text-stone-700 text-base sm:text-lg leading-relaxed font-normal max-w-[60ch]">
              Érigée au cœur du quartier historique de Dapoya à Ouagadougou, la
              Résidence Hôtel Lwili réinvente l’art de vivre sahélien. Loin des
              standards hôteliers en béton, notre sanctuaire associe
              l’architecture bioclimatique des concessions voltaïques, la
              fraîcheur naturelle des toitures de chaume coniques et la noblesse
              de l’artisanat burkinabé.
            </p>
            {cta.homeArchitecture.enabled && (
              <div className="pt-2">
                <VitrineCtaLink
                  href={cta.homeArchitecture.href}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  className="group inline-flex items-center gap-2 px-6 py-3.5 bg-[#181513] text-white hover:bg-[#b45309] transition-colors font-medium text-xs font-sans uppercase tracking-[0.12em] rounded-none shadow-sm"
                >
                  <span>{cta.homeArchitecture.label}</span>
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </VitrineCtaLink>
              </div>
            )}
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-8 border-l border-stone-200 pl-0 lg:pl-12">
            <div>
              <span className="block text-4xl sm:text-5xl font-sans font-semibold tabular-nums text-[#181513] tracking-[-0.02em]">
                100%
              </span>
              <span className="text-xs font-sans uppercase tracking-[0.1em] text-stone-600 mt-2 block font-medium">
                Terre cuite &amp; Matériaux Nobles
              </span>
            </div>
            <div>
              <span className="block text-4xl sm:text-5xl font-sans font-semibold tabular-nums text-[#181513] tracking-[-0.02em]">
                24/7
              </span>
              <span className="text-xs font-sans uppercase tracking-[0.1em] text-stone-600 mt-2 block font-medium">
                Sérénité &amp; Gardiennage
              </span>
            </div>
            <div>
              <span className="block text-4xl sm:text-5xl font-sans font-semibold tabular-nums text-[#181513] tracking-[-0.02em]">
                ~10 min
              </span>
              <span className="text-xs font-sans uppercase tracking-[0.1em] text-stone-600 mt-2 block font-medium">
                Aéroport International OUA
              </span>
            </div>
            <div>
              <span className="block text-4xl sm:text-5xl font-sans font-semibold tabular-nums text-[#181513] tracking-[-0.02em]">
                7.8 / 10
              </span>
              <span className="text-xs font-sans uppercase tracking-[0.1em] text-stone-600 mt-2 block font-medium">
                Note Moyenne Voyageurs
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. SECTION IMMERSION ZOOM PARALLAX CINÉMATIQUE */}
      <section
        id="jardins-patios"
        className="relative z-20 w-full bg-stone-950 text-white border-t border-white/10 scroll-mt-20"
      >
        <div className="pt-24 sm:pt-32 pb-16 px-6 sm:px-12 text-center max-w-4xl mx-auto">
          <h2 className="text-3xl sm:text-5xl md:text-6xl font-serif text-white font-normal tracking-tight">
            Plongez au cœur de notre sanctuaire
          </h2>
          <p className="mt-5 text-stone-300 text-sm sm:text-base font-sans max-w-[58ch] mx-auto leading-relaxed font-normal">
            Découvrez nos bungalows bioclimatiques ronds, notre oasis aquatique
            et nos patios verdoyants à travers une traversée visuelle immersive
            en profondeur.
          </p>
          {cta.homeImmersion.enabled && (
            <div className="mt-8 flex justify-center">
              <VitrineCtaLink
                href={cta.homeImmersion.href}
                whatsappPhone={hotel.whatsappPhone}
                whatsappMessage={cta.floatingWhatsApp.message}
                className="group inline-flex h-11 items-center gap-2 rounded-none border border-amber-300/45 bg-white/5 px-6 font-sans text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:border-[#b45309] hover:bg-[#b45309]"
              >
                <span>{cta.homeImmersion.label}</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </VitrineCtaLink>
            </div>
          )}
        </div>

        <ZoomParallax images={PARALLAX_IMAGES} />
      </section>

      {/* 4. SECTION MAÎTRESSE : L'HÔTEL LWILI & LE SYMBOLE DU LWILI PEENDÉ (HERO-04) */}
      <Hero04
        id="histoire-heritage"
        title="L'Hôtel Lwili"
        titleLine2="& la Noblesse du Lwili Peendé"
        description={
          <div className="space-y-4 text-stone-600 text-sm sm:text-base leading-relaxed font-light">
            <p>
              Né d’une fervente passion pour la terre du Burkina Faso et ses
              traditions séculaires,{' '}
              <strong className="text-stone-900 font-medium">
                l’Hôtel Lwili
              </strong>{' '}
              s’érige comme un véritable sanctuaire de sérénité au cœur de
              Ouagadougou. Inspiré des concessions traditionnelles
              soudano-sahéliennes, notre établissement privilégie les matériaux
              nobles du terroir : des bungalows circulaires maçonnés en terre
              cuite stabilisée et coiffés de majestueuses toitures coniques de
              chaume naturel. Cette architecture bioclimatique garantit une
              fraîcheur bienfaisante sans artifice, dans un cadre enchanteur
              composé de patios arborés, de bougainvilliers éclatants et d’une
              piscine oasis rafraîchissante.
            </p>
            <p>
              Notre maison tire son identité du{' '}
              <strong className="text-stone-900 font-medium">
                Lwili Peendé
              </strong>{' '}
              (ou <em>Lwili Pèènde</em> en langue Mooré parlée par les Mossi).
              Dans la riche cosmogonie burkinabè, <em>« Lwili »</em> désigne
              l'oiseau ou la colombe — symbole universel de paix (
              <em>laafia</em>), d'intentions pures, de protection divine et de
              félicité. <em>« Peendé »</em> désigne le pagne d'apparat tissé à
              la main sur les métiers traditionnels.
            </p>
            <div className="border-l-2 border-[#b45309] pl-4 py-2 bg-amber-50/60 rounded-none text-stone-700 italic text-xs sm:text-sm">
              « Arboré lors des réceptions solennelles à la cour du Mogho Naaba
              et offert aux personnalités d’honneur, le Lwili Peendé aux
              colombes en plein vol est l'emblème par excellence de la
              fraternité et de l'alliance sacrée. »
            </div>
            <p>
              En choisissant l’Hôtel Lwili, chaque voyageur est accueilli non
              pas comme un simple visiteur, mais comme un messager de paix reçu
              sous la bienveillance de la colombe. Une expérience singulière où
              l'art de vivre sahélien se savoure à travers une gastronomie
              locale parfumée, une galerie d'art aux bronzes à la cire perdue et
              la contemplation paisible des crépuscules ouagalais.
            </p>
          </div>
        }
        washImage="/images/lwili-pattern.webp"
        primaryImage="/images/optimized/hero04-architecture.webp"
        secondaryImage="/images/lwili-pattern.webp"
        primaryAlt="Architecture traditionnelle des bungalows Hôtel Lwili"
        secondaryAlt="Pagne traditionnel burkinabè Lwili Peendé aux colombes sacrées"
        animation="none"
        primaryCTA={{
          ctaEnabled: cta.homeHeritagePrimary.enabled,
          text: cta.homeHeritagePrimary.label,
          link: cta.homeHeritagePrimary.href,
          variant: 'terracotta',
        }}
        secondaryCTA={{
          ctaEnabled: cta.homeHeritageSecondary.enabled,
          text: cta.homeHeritageSecondary.label,
          link: cta.homeHeritageSecondary.href,
          variant: 'outline',
        }}
        variant="standard"
      />

      {/* 4bis. GALERIE DES CHAMBRES & BUNGALOWS (AUTO-SCROLL + GLISSEMENT CURSEUR + ANIMATION AU SCROLL) */}
      <Gallery4 />

      {/* 5. SECTION AVIS CLIENTS GOOGLE MAPS & SPHÈRE 3D INTERACTIVE */}
      <ClientReviewsSection />

      {/* 6. SECTION L'EXPÉRIENCE LWILI (GALERIE PHOTO INTERACTIVE) */}
      <PhotoGallery
        id="experience-lwili"
        ctaEnabled={cta.homeExperience.enabled}
        buttonText={cta.homeExperience.label}
        buttonLink={cta.homeExperience.href}
      />

      {/* FOOTER ÉDITORIAL & RIDEAU GRAVÉ LWILI HOTEL */}
      <Footer />
    </div>
  )
}
