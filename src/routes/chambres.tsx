import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { Navbar } from '../components/navigation/Navbar'
import { Footer } from '#/components/sections/footer'
import {
  ExperienceSection,
  defaultRoomHighlights,
  defaultHeritageRooms,
  defaultIncludedSpaces,
  type ExperienceItem,
} from '@/components/ui/carousel-cards'
import {
  applyLiveStatusToExperienceItems,
  resolveCatalogRoomSlug,
  usePublicRoomStatus,
} from '@/lib/booking/use-public-room-status'
import { usePublicPricingEvents } from '@/lib/booking/use-public-pricing-events'
import { countNights, getTodayInOuagadougou } from '@/lib/booking/dates'
import { evaluateVitrineRoomOffer, formatXof } from '@/lib/booking/pricing'
import { VitrineEventBanner } from '@/components/common/VitrineEventBanner'
import { groupAmenitiesForDisplay } from '@/lib/booking/room-amenities'
import { RoomModalPhotoCarousel } from '@/components/ui/room-auto-photo-carousel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  ArrowUpRight,
  Check,
  Heart,
  MapPin,
  Snowflake,
  Star,
  Tv,
  Wifi,
  Coffee,
  X,
} from 'lucide-react'
import {
  AvailabilitySearchBar,
  type AvailabilitySearchValues,
} from '@/components/booking/AvailabilitySearchBar'
import { AvailabilityResultsGrid } from '@/components/booking/AvailabilityResultsGrid'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'
import { predecodeImagesIdle } from '@/lib/imagePredecode'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/chambres')({
  component: ChambresPage,
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    chambre?: string
    checkIn?: string
    checkOut?: string
    adults?: number
    children?: number
  } => ({
    chambre: typeof search.chambre === 'string' ? search.chambre : undefined,
    checkIn: typeof search.checkIn === 'string' ? search.checkIn : undefined,
    checkOut: typeof search.checkOut === 'string' ? search.checkOut : undefined,
    adults:
      typeof search.adults === 'number'
        ? search.adults
        : typeof search.adults === 'string' && !Number.isNaN(Number(search.adults))
          ? Number(search.adults)
          : undefined,
    children:
      typeof search.children === 'number'
        ? search.children
        : typeof search.children === 'string' && !Number.isNaN(Number(search.children))
          ? Number(search.children)
          : undefined,
  }),
})

type FilterKey = 'all' | 'signature' | 'patrimoine' | 'espaces' | 'favoris'

const ALL_ITEMS: ExperienceItem[] = [
  ...defaultRoomHighlights,
  ...defaultHeritageRooms,
  ...defaultIncludedSpaces,
]

function findRoomByParam(chambre?: string): ExperienceItem | null {
  if (!chambre) return null
  return (
    ALL_ITEMS.find((item) => item.id === chambre) ??
    ALL_ITEMS.find((item) => item.reservationRoomId === chambre) ??
    null
  )
}

const STANDARD_AMENITIES = [
  { icon: Snowflake, label: 'Climatisation Split silencieuse' },
  { icon: Wifi, label: 'Wi-Fi Fibre haut débit' },
  { icon: Coffee, label: 'Petit-déjeuner sous paillote' },
  { icon: Tv, label: 'TV écran plat & chaînes satellite' },
]

function ChambresPage() {
  const { chambre, checkIn, checkOut, adults, children } = Route.useSearch()
  const navigate = Route.useNavigate()
  const { statusBySlug } = usePublicRoomStatus()
  const { events: publicPricingEvents, vitrineEvents } =
    usePublicPricingEvents()
  const { hotel, cta } = usePublicVitrineConfig()
  const patternParallaxRef = useRef<HTMLDivElement>(null)

  const [activeFilter, setActiveFilter] = useState<FilterKey>('all')
  const [availabilitySearch, setAvailabilitySearch] =
    useState<AvailabilitySearchValues | null>(() =>
      checkIn && checkOut
        ? {
            checkIn,
            checkOut,
            adults: adults ?? 2,
            children: children ?? 0,
          }
        : null,
    )
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set())
  const [selectedItem, setSelectedItem] = useState<ExperienceItem | null>(() =>
    findRoomByParam(chambre),
  )

  const pricingTargetDate =
    availabilitySearch?.checkIn || checkIn || getTodayInOuagadougou()
  const pricingTargetNights = useMemo(() => {
    const start = availabilitySearch?.checkIn || checkIn
    const end = availabilitySearch?.checkOut || checkOut
    if (!start || !end) return 1
    try {
      return Math.max(1, countNights(start, end))
    } catch {
      return 1
    }
  }, [availabilitySearch, checkIn, checkOut])

  const applyEventPricingToItems = useMemo(
    () => (items: ExperienceItem[]) =>
      items.map((item) => {
        if (!item.price || item.price <= 0) return item
        const roomSlug =
          resolveCatalogRoomSlug(item.id, item.reservationRoomId) ?? undefined
        const offer = evaluateVitrineRoomOffer({
          basePriceXof: item.price,
          roomTypeSlug: roomSlug,
          targetDateIso: pricingTargetDate,
          nights: pricingTargetNights,
          events: publicPricingEvents,
        })
        if (!offer.hasDiscount && !offer.hasSurcharge) return item
        return {
          ...item,
          price: offer.finalPriceXof,
          priceLabel: formatXof(offer.finalPriceXof),
          priceEur: `≈ ${Math.round(offer.finalPriceXof / 655.957)} €`,
          originalPrice: offer.hasDiscount ? offer.originalPriceXof : undefined,
          originalPriceLabel: offer.hasDiscount
            ? formatXof(offer.originalPriceXof)
            : undefined,
          eventBadge: offer.badgeLabel,
        }
      }),
    [publicPricingEvents, pricingTargetDate, pricingTargetNights],
  )

  const liveRoomHighlights = useMemo(
    () =>
      applyEventPricingToItems(
        applyLiveStatusToExperienceItems(
          defaultRoomHighlights,
          statusBySlug,
          'signature',
        ),
      ),
    [statusBySlug, applyEventPricingToItems],
  )
  const liveHeritageRooms = useMemo(
    () =>
      applyEventPricingToItems(
        applyLiveStatusToExperienceItems(
          defaultHeritageRooms,
          statusBySlug,
          'patrimoine',
        ),
      ),
    [statusBySlug, applyEventPricingToItems],
  )
  const liveAllItems = useMemo(
    () => [
      ...liveRoomHighlights,
      ...liveHeritageRooms,
      ...defaultIncludedSpaces,
    ],
    [liveRoomHighlights, liveHeritageRooms],
  )

  // Pré-décode progressivement les cartes hors écran une par une pour un scroll 60 FPS sans aucun gel
  useEffect(() => {
    predecodeImagesIdle(
      liveAllItems.map((item) => item.image),
      350,
    )
  }, [liveAllItems])

  const minLivePriceXof = useMemo(() => {
    const prices = [...liveRoomHighlights, ...liveHeritageRooms]
      .map((item) => item.price)
      .filter((p): p is number => typeof p === 'number' && p > 0)
    return prices.length > 0 ? Math.min(...prices) : 35000
  }, [liveRoomHighlights, liveHeritageRooms])

  // Parallaxe ambiante ultra-fluide GSAP (60 FPS) sur le motif Lwili d'en-tête au défilement
  useEffect(() => {
    const parallaxEl = patternParallaxRef.current
    if (!parallaxEl) return

    const movePatternY = gsap.quickTo(parallaxEl, 'y', {
      duration: 0.45,
      ease: 'power3.out',
    })
    const handleScroll = () => {
      const y = window.scrollY
      if (y <= 760) {
        movePatternY(Math.min(84, y * 0.14))
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      gsap.killTweensOf(parallaxEl)
    }
  }, [])

  useEffect(() => {
    if (checkIn && checkOut) {
      setAvailabilitySearch({
        checkIn,
        checkOut,
        adults: adults ?? 2,
        children: children ?? 0,
      })
    }
  }, [checkIn, checkOut, adults, children])

  const handleAvailabilitySearch = (values: AvailabilitySearchValues) => {
    setAvailabilitySearch(values)
    navigate({
      search: (prev) => ({
        ...prev,
        checkIn: values.checkIn,
        checkOut: values.checkOut,
        adults: values.adults,
        children: values.children,
      }),
      replace: true,
    })
  }

  const handleResetAvailability = () => {
    setAvailabilitySearch(null)
    navigate({ search: {}, replace: true })
  }

  // Synchroniser l'ouverture immédiate de la modale si un paramètre ?chambre= est présent (y compris chambres créées en admin)
  useEffect(() => {
    if (chambre) {
      const matched =
        liveAllItems.find((item) => item.id === chambre) ??
        liveAllItems.find((item) => item.reservationRoomId === chambre) ??
        findRoomByParam(chambre)
      if (matched) {
        setSelectedItem(matched)
        window.scrollTo(0, 0)
      }
    }
  }, [chambre, liveAllItems])

  const handleCloseModal = () => {
    setSelectedItem(null)
    if (chambre) {
      navigate({ search: {}, replace: true })
    }
  }

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  // Fermer le modal de détails avec la touche Échap
  useEffect(() => {
    if (!selectedItem) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseModal()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedItem, chambre])

  const favoriteItems = liveAllItems.filter((item) => favorites.has(item.id))

  const liveSelectedItem = useMemo(() => {
    if (!selectedItem) return null
    return (
      liveAllItems.find((item) => item.id === selectedItem.id) ?? selectedItem
    )
  }, [liveAllItems, selectedItem])

  const filterButtons: { key: FilterKey; label: string }[] = [
    { key: 'all', label: 'Toute la collection' },
    { key: 'signature', label: 'Bungalows & Suites' },
    { key: 'patrimoine', label: 'Chambres Patrimoine' },
    { key: 'espaces', label: 'Espaces & Prestations' },
    {
      key: 'favoris',
      label: `Favoris (${favorites.size})`,
    },
  ]

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#181513] font-sans">
      <Navbar isVisible={true} />

      {/* En-tête éditorial sombre (chorégraphie architecturale GPU dès le premier rendu) */}
      <header className="relative overflow-hidden bg-[#141210] text-white border-b border-stone-800 pt-28 sm:pt-36 pb-14 sm:pb-18">
        {/* Motif subtil Lwili avec parallaxe GSAP au défilement + mise en place architecturale */}
        <div
          ref={patternParallaxRef}
          aria-hidden
          data-chambres-pattern-parallax
          className="pointer-events-none absolute -inset-y-12 inset-x-0"
        >
          <div
            data-chambres-pattern
            className="lwili-ch-pattern-in absolute inset-0 bg-repeat bg-center"
            style={{
              backgroundImage: "url('/images/lwili-pattern.webp')",
              backgroundSize: '260px auto',
            }}
          />
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#141210]/85 via-[#141210]/90 to-[#141210]"
        />
        {/* Balayage lumineux architectural Sahel (chaud et discret, 0px géométrie) */}
        <div
          aria-hidden
          data-chambres-sunbeam
          className="lwili-ch-sunbeam-in pointer-events-none absolute -inset-y-10 -left-1/4 w-[135%]"
          style={{
            background:
              'linear-gradient(122deg, transparent 22%, rgba(252, 211, 77, 0.085) 47%, rgba(180, 83, 9, 0.145) 55%, transparent 74%)',
          }}
        />
        {/* Filet architectural or & terre cuite au pied de l'en-tête */}
        <div
          aria-hidden
          data-chambres-bottom-rule
          className="lwili-ch-rule-x pointer-events-none absolute bottom-0 left-0 right-0 z-20 h-[2px] bg-gradient-to-r from-[#b45309] via-[#fcd34d] to-transparent"
          style={{ animationDelay: '60ms' }}
        />

        <div className="relative z-10 mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-3xl">
              <nav
                aria-label="Fil d'Ariane"
                data-chambres-breadcrumb
                className="lwili-ch-slide-r mb-3 flex items-center gap-2 font-sans text-xs text-stone-300"
                style={{ animationDelay: '80ms' }}
              >
                <Link className="hover:text-white transition-colors" to="/">
                  Accueil
                </Link>
                <span aria-hidden="true" className="text-stone-500">
                  /
                </span>
                <span className="text-amber-300">Chambres &amp; Suites</span>
              </nav>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-normal tracking-[-0.015em] text-white leading-[1.14] text-balance">
                <span className="inline-block overflow-hidden align-bottom pb-[0.1em] -mb-[0.1em]">
                  <span
                    data-chambres-title-word
                    className="lwili-ch-word-up inline-block"
                    style={{ animationDelay: '120ms' }}
                  >
                    Chambres,
                  </span>
                </span>{' '}
                <span className="inline-block overflow-hidden align-bottom pb-[0.1em] -mb-[0.1em]">
                  <span
                    data-chambres-title-word
                    className="lwili-ch-word-up inline-block"
                    style={{ animationDelay: '240ms' }}
                  >
                    Suites &amp;
                  </span>
                </span>{' '}
                <span className="relative inline-block overflow-hidden align-bottom pb-[0.22em] -mb-[0.22em]">
                  <span
                    data-chambres-title-word
                    className="lwili-ch-word-up inline-block font-normal text-amber-300"
                    style={{ animationDelay: '360ms' }}
                  >
                    Bungalows
                  </span>
                  <span
                    aria-hidden="true"
                    data-chambres-title-underline
                    className="lwili-ch-rule-x pointer-events-none absolute bottom-[0.02em] left-0 right-0 h-[2px] bg-gradient-to-r from-[#fcd34d] via-[#f59e0b] to-[#b45309]/60"
                    style={{
                      animationDelay: '560ms',
                      animationDuration: '860ms',
                    }}
                  />
                </span>
              </h1>
              <p
                data-chambres-lead
                className="lwili-ch-rise mt-5 max-w-[60ch] font-sans text-sm sm:text-base text-stone-200 font-normal leading-relaxed"
                style={{ animationDelay: '420ms' }}
              >
                Explorez nos pavillons en briques de terre cuite, toitures
                coniques en chaume et chambres parées de Faso Dan Fani. Faites
                glisser les rangées avec votre curseur ou cliquez sur une carte
                pour découvrir les détails.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                data-chambres-price-box
                className="lwili-ch-shutter-up relative rounded-none border border-white/15 bg-white/5 px-4 py-2.5 font-sans text-xs text-stone-200"
                style={{ animationDelay: '380ms' }}
              >
                <span
                  aria-hidden="true"
                  className="lwili-ch-search-rule-x pointer-events-none absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-[#fcd34d] via-[#b45309] to-transparent"
                  style={{ animationDelay: '540ms' }}
                />
                <span className="text-stone-300 block text-xs uppercase tracking-[0.1em]">
                  Tarifs directs dès
                </span>
                <span className="text-base font-semibold tabular-nums text-white">
                  {formatXof(minLivePriceXof)}{' '}
                  <span className="text-xs font-normal text-amber-300">
                    / nuit
                  </span>
                </span>
              </div>

              {cta.chambresHeader.enabled && (
                <div
                  data-chambres-cta
                  className="lwili-ch-shutter-right inline-flex"
                  style={{ animationDelay: '500ms' }}
                >
                  <Button
                    asChild
                    variant="terracotta"
                    className="group relative h-[54px] overflow-hidden px-6 rounded-none"
                  >
                    <VitrineCtaLink
                      href={cta.chambresHeader.href}
                      whatsappPhone={hotel.whatsappPhone}
                      whatsappMessage={cta.floatingWhatsApp.message}
                      className="inline-flex items-center gap-2"
                    >
                      <span
                        aria-hidden="true"
                        data-chambres-cta-sheen
                        className="lwili-ch-cta-sheen pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 bg-gradient-to-r from-transparent via-amber-200/35 to-transparent"
                        style={{ animationDelay: '1080ms' }}
                      />
                      <span className="relative z-10">
                        {cta.chambresHeader.label}
                      </span>
                      <ArrowUpRight className="relative z-10 w-4 h-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </VitrineCtaLink>
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Barre de recherche de disponibilité réelle (dates + hôtes) */}
          <div
            data-chambres-search-wrap
            className="lwili-ch-shutter-down relative mt-8"
            style={{ animationDelay: '560ms' }}
          >
            <div
              aria-hidden="true"
              data-chambres-search-highlight
              className="lwili-ch-search-rule-x pointer-events-none absolute top-0 left-0 right-0 z-10 h-px bg-gradient-to-r from-[#fcd34d] via-[#b45309] to-transparent"
              style={{ animationDelay: '700ms' }}
            />
            <AvailabilitySearchBar
              hasActiveSearch={Boolean(availabilitySearch)}
              initialValues={availabilitySearch ?? undefined}
              onReset={handleResetAvailability}
              onSearch={handleAvailabilitySearch}
              variant="dark"
            />
          </div>

          {/* Barre de filtres strictement 0px border-radius */}
          <div className="relative mt-6 flex flex-wrap items-center gap-2 pt-6">
            <div
              aria-hidden="true"
              data-chambres-filter-divider
              className="lwili-ch-rule-x pointer-events-none absolute top-0 left-0 right-0 h-px bg-white/15"
              style={{
                animationDelay: '760ms',
                animationDuration: '860ms',
              }}
            />
            {filterButtons.map((btn, idx) => {
              const isActive = activeFilter === btn.key
              return (
                <button
                  key={btn.key}
                  type="button"
                  data-chambres-filter-btn
                  onClick={() => setActiveFilter(btn.key)}
                  style={{
                    animationDelay: `${820 + idx * 70}ms`,
                    animationDuration: '660ms',
                  }}
                  className={cn(
                    'lwili-ch-rise h-10 cursor-pointer rounded-none border px-4 font-sans text-xs font-medium tracking-[0.08em] uppercase tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400',
                    isActive
                      ? 'border-amber-400 bg-amber-400 text-[#141210] font-semibold'
                      : 'border-white/20 bg-white/5 text-stone-200 hover:border-white/45 hover:text-white',
                  )}
                >
                  {btn.label}
                </button>
              )
            })}
          </div>
        </div>
      </header>

      {/* Bandeau équipements inclus de série (0px border-radius) */}
      <div className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12 py-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {STANDARD_AMENITIES.map((item, idx) => {
              const Icon = item.icon
              return (
                <div
                  key={idx}
                  data-chambres-amenity
                  className="lwili-ch-rise flex items-center gap-3 font-sans text-xs sm:text-sm text-stone-700"
                  style={{
                    animationDelay: `${960 + idx * 80}ms`,
                    animationDuration: '680ms',
                  }}
                >
                  <div
                    data-chambres-amenity-icon
                    className="lwili-ch-icon-pop flex h-8 w-8 shrink-0 items-center justify-center rounded-none border border-stone-200 bg-[#faf8f5] text-[#b45309]"
                    style={{ animationDelay: `${1010 + idx * 80}ms` }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-light">{item.label}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Contenu principal : Bandeau événement vitrine, Résultats de disponibilité réelle OU Carrousels horizontaux */}
      <main id="collection-chambres" className="py-10 sm:py-14 space-y-10 scroll-mt-24">
        {vitrineEvents.length > 0 && (
          <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
            <VitrineEventBanner events={vitrineEvents} />
          </div>
        )}

        {availabilitySearch && (
          <AvailabilityResultsGrid
            onReset={handleResetAvailability}
            search={availabilitySearch}
          />
        )}

        {(activeFilter === 'all' || activeFilter === 'signature') &&
          liveRoomHighlights.length > 0 && (
          <ExperienceSection
            autoScrollPaused={Boolean(liveSelectedItem)}
            title="Bungalows & Suites"
            subtitle="Pavillons circulaires en terre crue, toits de chaume coniques et suites spacieuses"
            items={liveRoomHighlights}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onSelectItem={setSelectedItem}
          />
        )}

        {(activeFilter === 'all' || activeFilter === 'patrimoine') &&
          liveHeritageRooms.length > 0 && (
          <ExperienceSection
            autoScrollPaused={Boolean(liveSelectedItem)}
            title="Chambres de l’hôtel"
            subtitle="Textiles Faso Dan Fani tissés main, briques apparentes et confort contemporain"
            items={liveHeritageRooms}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onSelectItem={setSelectedItem}
          />
        )}

        {(activeFilter === 'all' || activeFilter === 'espaces') && (
          <ExperienceSection
            autoScrollPaused={Boolean(liveSelectedItem)}
            title="Espaces & Prestations Incluses"
            subtitle="Salles d'eau modernes, petit-déjeuner sous paillote, patio fleuri, rooftop et galerie d'art"
            items={defaultIncludedSpaces}
            favorites={favorites}
            onToggleFavorite={toggleFavorite}
            onSelectItem={setSelectedItem}
          />
        )}

        {activeFilter === 'favoris' && (
          <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
            {favoriteItems.length > 0 ? (
              <ExperienceSection
                autoScrollPaused={Boolean(liveSelectedItem)}
                title={`Vos Coups de Cœur (${favoriteItems.length})`}
                subtitle="Retrouvez ici les hébergements et espaces que vous avez sélectionnés"
                items={favoriteItems}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onSelectItem={setSelectedItem}
              />
            ) : (
              <div className="rounded-none border border-stone-200 bg-white p-12 text-center">
                <Heart className="mx-auto mb-3 h-8 w-8 text-stone-300" />
                <h2 className="font-serif text-2xl text-[#181513] mb-2">
                  Aucun favori enregistré
                </h2>
                <p className="font-sans text-sm text-[#57534e] max-w-md mx-auto mb-6">
                  Cliquez sur l'icône cœur en haut à droite d'une chambre ou
                  d'un bungalow pour l'ajouter à votre sélection personnelle.
                </p>
                <Button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="rounded-none"
                >
                  Explorer toute la collection
                </Button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal Aperçu Rapide & Réservation Directe (0px border-radius strict, barre de conversion toujours visible) */}
      {liveSelectedItem && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-2.5 sm:p-5"
          onClick={handleCloseModal}
          role="dialog"
          aria-modal="true"
          aria-label={liveSelectedItem.title}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-none border border-stone-300 bg-white text-[#181513] shadow-2xl md:grid md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Bouton fermer (44px tactile, contraste élevé) */}
            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="Fermer les détails"
              className="absolute top-3 right-3 z-30 flex h-11 w-11 cursor-pointer items-center justify-center rounded-none border border-stone-300 bg-white/95 text-[#181513] transition-colors hover:bg-[#181513] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]"
            >
              <X className="h-4 w-4" />
            </button>

            {/* Colonne Photo : galerie illimitée en avancée et recul automatique + flèches Précédent / Suivant */}
            <div className="relative flex shrink-0 flex-col bg-stone-950 md:col-span-6">
              <RoomModalPhotoCarousel
                dimmed={liveSelectedItem.availabilityStatus === 'taken'}
                overlay={
                  <>
                    {(liveSelectedItem.availabilityStatus === 'taken' ||
                      liveSelectedItem.badge) && (
                      <Badge
                        className={cn(
                          'absolute top-3 left-3 z-20 rounded-none border px-2.5 py-1 font-sans text-xs font-semibold uppercase tracking-[0.08em]',
                          liveSelectedItem.availabilityStatus === 'taken'
                            ? 'border-rose-950 bg-rose-900 text-white'
                            : 'border-white/25 bg-[#141210]/85 text-white',
                        )}
                      >
                        {liveSelectedItem.availabilityStatus === 'taken'
                          ? 'Déjà prise'
                          : liveSelectedItem.badge}
                      </Badge>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleFavorite(liveSelectedItem.id)}
                      aria-label="Ajouter aux favoris"
                      className={cn(
                        'absolute bottom-3 left-3 z-20 flex h-10 items-center gap-1.5 cursor-pointer rounded-none border px-3 font-sans text-xs font-medium uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400',
                        favorites.has(liveSelectedItem.id)
                          ? 'border-[#b45309] bg-[#b45309] text-white'
                          : 'border-white/30 bg-[#141210]/85 text-white hover:bg-[#141210]',
                      )}
                    >
                      <Heart
                        className={cn(
                          'h-3.5 w-3.5',
                          favorites.has(liveSelectedItem.id) && 'fill-current',
                        )}
                      />
                      <span>
                        {favorites.has(liveSelectedItem.id)
                          ? 'Enregistré'
                          : 'Favori'}
                      </span>
                    </button>
                  </>
                }
                photos={
                  liveSelectedItem.photos && liveSelectedItem.photos.length > 0
                    ? liveSelectedItem.photos
                    : [liveSelectedItem.image]
                }
                title={liveSelectedItem.title}
              />
            </div>

            {/* Colonne Détails (zone scrollable + pied de conversion sticky toujours accessible) */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:col-span-6">
              <div className="flex-1 overflow-y-auto p-5 sm:p-7">
                <div className="mb-1.5 flex items-center gap-2 pr-12 font-sans text-xs text-[#57534e]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#b45309]" />
                  <span>{liveSelectedItem.location}</span>
                </div>

                <h2 className="pr-10 font-serif text-2xl font-normal leading-tight text-[#181513] text-balance sm:text-3xl">
                  {liveSelectedItem.title}
                </h2>

                {liveSelectedItem.availabilityStatus === 'taken' && (
                  <div className="mt-3 border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-900">
                    <strong>Chambre actuellement prise</strong> — cette chambre
                    est occupée pour le moment. Vous pouvez choisir d’autres
                    dates directement dans le tunnel de réservation.
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-xs tabular-nums">
                  {liveSelectedItem.rating && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#181513]">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      {liveSelectedItem.rating.toFixed(2)}
                    </span>
                  )}
                  {liveSelectedItem.reviewCount && (
                    <span className="text-[#57534e]">
                      ({liveSelectedItem.reviewCount} avis vérifiés)
                    </span>
                  )}
                  {liveSelectedItem.capacity && (
                    <span
                      className={cn(
                        'text-[#57534e]',
                        Boolean(
                          liveSelectedItem.rating ||
                            liveSelectedItem.reviewCount,
                        ) && 'border-l border-stone-300 pl-3',
                      )}
                    >
                      {liveSelectedItem.capacity}
                    </span>
                  )}
                </div>

                {liveSelectedItem.description && (
                  <p className="mt-4 max-w-[60ch] font-sans text-sm leading-relaxed text-[#57534e] font-normal">
                    {liveSelectedItem.description}
                  </p>
                )}

                {liveSelectedItem.features &&
                  liveSelectedItem.features.length > 0 && (
                  <div className="mt-5 border-t border-stone-200 pt-5">
                    <span className="mb-3 block font-sans text-xs font-semibold uppercase tracking-[0.12em] text-[#181513]">
                      Équipements &amp; Atouts Inclus ({liveSelectedItem.features.length})
                    </span>
                    <div className="space-y-4">
                      {groupAmenitiesForDisplay(liveSelectedItem.features).map(
                        (group) => (
                          <div key={group.id}>
                            <span className="mb-2 block font-sans text-xs font-semibold uppercase tracking-[0.08em] text-[#b45309]">
                              {group.label}
                            </span>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {group.items.map((feat) => (
                                <div
                                  key={feat}
                                  className="flex items-center gap-2 font-sans text-xs text-[#181513]"
                                >
                                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-none border border-stone-300 bg-[#faf8f5] text-[#b45309]">
                                    <Check className="h-3 w-3" />
                                  </span>
                                  <span>{feat}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Barre de conversion fixe en bas (prix grand format très lisible + CTA) */}
              <div className="flex shrink-0 items-center justify-between gap-4 border-t border-stone-200 bg-[#faf8f5] px-5 py-4 sm:px-7 sm:py-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-sans text-xs font-semibold uppercase tracking-[0.1em] text-[#57534e]">
                      Tarif direct hôtel
                    </span>
                    {liveSelectedItem.eventBadge && (
                      <span className="border border-stone-300 bg-[#faf8f5] px-2 py-0.5 text-xs font-medium text-[#181513]">
                        {liveSelectedItem.eventBadge}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    {liveSelectedItem.originalPriceLabel && (
                      <span className="whitespace-nowrap font-sans text-base font-normal tabular-nums text-[#78716c] line-through">
                        {liveSelectedItem.originalPriceLabel}
                      </span>
                    )}
                    <span className="whitespace-nowrap font-sans text-2xl font-bold tracking-[-0.02em] tabular-nums text-[#181513] sm:text-3xl">
                      {liveSelectedItem.priceLabel || 'Sur demande'}
                    </span>
                    {liveSelectedItem.unit && (
                      <span className="text-sm font-medium text-[#57534e]">
                        {liveSelectedItem.unit}
                      </span>
                    )}
                  </div>
                  {liveSelectedItem.priceEur && (
                    <span className="mt-0.5 block font-sans text-sm font-semibold tabular-nums text-[#b45309]">
                      {liveSelectedItem.priceEur}
                    </span>
                  )}
                </div>

                {liveSelectedItem.availabilityStatus === 'taken' ? (
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 shrink-0 rounded-none border-rose-800/50 px-4 text-xs text-rose-900 hover:bg-rose-900 hover:text-white"
                  >
                    <Link
                      to="/reservation"
                      search={{
                        chambre:
                          liveSelectedItem.reservationRoomId ||
                          liveSelectedItem.id,
                        carte: liveSelectedItem.id,
                      }}
                      className="inline-flex items-center gap-2"
                    >
                      <span>Autres dates</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    asChild
                    variant="terracotta"
                    className="h-11 shrink-0 rounded-none px-5 text-xs"
                  >
                    <Link
                      to="/reservation"
                      search={{
                        chambre:
                          liveSelectedItem.reservationRoomId ||
                          liveSelectedItem.id,
                        carte: liveSelectedItem.id,
                        ...((availabilitySearch?.checkIn || checkIn)
                          ? { checkIn: availabilitySearch?.checkIn || checkIn }
                          : {}),
                        ...((availabilitySearch?.checkOut || checkOut)
                          ? { checkOut: availabilitySearch?.checkOut || checkOut }
                          : {}),
                        ...((availabilitySearch?.adults ?? adults) !== undefined
                          ? { adults: availabilitySearch?.adults ?? adults }
                          : {}),
                        ...((availabilitySearch?.children ?? children) !==
                        undefined
                          ? {
                              children:
                                availabilitySearch?.children ?? children,
                            }
                          : {}),
                      }}
                      className="inline-flex items-center gap-2"
                    >
                      <span>Réserver</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  )
}
