import { useMemo } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import {
  LWILI_HOTEL_CONFIG,
  type LwiliRoomTypeDef,
} from '@/lib/booking/lwili-catalog'
import { formatXof } from '@/lib/booking/pricing'
import {
  formatRoomAmenityLabel,
  normalizeRoomAmenities,
} from '@/lib/booking/room-amenities'
import type { ExperienceItem } from '@/components/ui/carousel-cards'

export interface PublicRoomTypeStatus {
  slug: string
  nameFr: string
  category?: string
  floor?: string
  roomNumber?: string
  displayOrder?: number
  descriptionFr?: string
  rulesFr?: string
  bedConfigFr?: string
  areaSqm?: number
  maxAdults?: number
  maxChildren?: number
  maxOccupancy?: number
  amenityCodes?: string[]
  breakfastIncluded?: boolean
  coverImageUrl?: string
  photoUrls?: string[]
  basePriceXof: number
  weekendPriceXof: number
  isPublished: boolean
  totalRooms: number
  availableNowCount: number
  occupiedNowCount: number
  availabilityStatus: 'hidden' | 'taken' | 'limited' | 'available'
}

export function formatPublicAmenityFr(code: string): string {
  return formatRoomAmenityLabel(code)
}

const SLUG_ALIAS_MAP: Record<string, string> = {
  'bungalow-chaume': 'bungalow-1',
  'bungalow-rond-chaume': 'bungalow-1',
  'bungalow-briques': 'bungalow-2',
  'bungalow-briques-rouges': 'bungalow-2',
  'bungalow-porte-sculptee': 'bungalow-1',
  'pavillon-lumiere-doree': 'bungalow-3',
  'suite-prestige': 'suite-1',
  'suite-prestige-1': 'suite-1',
  'suite-moustiquaire-design': 'suite-2',
  'chambre-confort-patrimoine': 'chambre-3',
  'chambre-danfani': 'chambre-1',
  'chambre-faso-dan-fani': 'chambre-1',
  'chambre-brique-damier': 'chambre-2',
  'chambre-porte-bois': 'chambre-twin-2',
  'chambre-linge-brode': 'chambre-2',
  'chambre-twin': 'chambre-twin-1',
  'chambre-twin-confort': 'chambre-twin-1',
}

/**
 * Associe un identifiant de carte ou ancien slug au slug Convex actuel.
 * Retourne `null` pour les espaces communs inclus (`espace-*`) qui ne sont pas des chambres.
 */
export function resolveCatalogRoomSlug(
  itemId?: string,
  reservationRoomId?: string,
): string | null {
  if (itemId?.startsWith('espace-')) return null
  if (reservationRoomId && !SLUG_ALIAS_MAP[reservationRoomId]) {
    return reservationRoomId
  }
  if (itemId && SLUG_ALIAS_MAP[itemId]) return SLUG_ALIAS_MAP[itemId]
  if (reservationRoomId && SLUG_ALIAS_MAP[reservationRoomId]) {
    return SLUG_ALIAS_MAP[reservationRoomId]
  }
  return itemId || reservationRoomId || null
}

/**
 * Hook temps réel branché sur `publicCatalog:getPublicRoomsStatus` (Convex).
 * Alimente la page d'accueil, `/chambres` et `/reservation` en direct avec
 * toutes les chambres individuelles publiées et leurs galeries photos illimitées.
 */
export function usePublicRoomStatus() {
  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
  const hasLiveConvex =
    convexUrl.startsWith('https://') &&
    !convexUrl.includes('placeholder') &&
    !convexUrl.includes('lwili.convex.cloud')

  const liveStatuses = useQuery(
    api.publicCatalog.getPublicRoomsStatus,
    hasLiveConvex ? { hotelSlug: LWILI_HOTEL_CONFIG.slug } : 'skip',
  )

  const statusBySlug = useMemo(() => {
    const map = new Map<string, PublicRoomTypeStatus>()
    if (!liveStatuses) return map
    for (const entry of liveStatuses) {
      map.set(entry.slug, entry)
    }
    return map
  }, [liveStatuses])

  const publishedStatuses = useMemo(() => {
    if (!liveStatuses) return []
    return liveStatuses
      .filter((entry) => entry.availabilityStatus !== 'hidden')
      .slice()
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
  }, [liveStatuses])

  return {
    statuses: liveStatuses ?? [],
    publishedStatuses,
    statusBySlug,
    isLoaded: liveStatuses !== undefined,
  }
}

/**
 * Convertit une chambre individuelle Convex en carte `ExperienceItem` pour `/chambres`.
 */
export function publicStatusToExperienceItem(
  live: PublicRoomTypeStatus,
): ExperienceItem {
  const eurApprox = Math.round(live.basePriceXof / 655.957)
  const capParts: string[] = []
  if (live.maxOccupancy) {
    capParts.push(
      `${live.maxOccupancy} voyageur${live.maxOccupancy > 1 ? 's' : ''}`,
    )
  }
  if (live.areaSqm) capParts.push(`${live.areaSqm} m²`)
  if (live.bedConfigFr) capParts.push(live.bedConfigFr)

  const badge =
    live.availabilityStatus === 'taken'
      ? 'Déjà prise'
      : live.availabilityStatus === 'limited'
        ? 'Dernière libre'
        : live.floor || 'Disponible'

  const photos =
    live.photoUrls && live.photoUrls.length > 0
      ? live.photoUrls
      : live.coverImageUrl
        ? [live.coverImageUrl]
        : ['/images/hero_slide_01.webp']

  const location = live.floor
    ? `Résidence Hôtel Lwili · ${live.floor}`
    : live.rulesFr || 'Résidence Hôtel Lwili · Ouagadougou'

  return {
    id: live.slug,
    reservationRoomId: live.slug,
    title: live.nameFr,
    image: live.coverImageUrl || photos[0] || '/images/hero_slide_01.webp',
    photos,
    location,
    price: live.basePriceXof,
    priceLabel: formatXof(live.basePriceXof),
    priceEur: `≈ ${eurApprox} €`,
    unit: '/ nuit',
    badge,
    date: live.breakfastIncluded
      ? `Petit-déjeuner inclus${live.bedConfigFr ? ` · ${live.bedConfigFr}` : ''}`
      : live.bedConfigFr || 'Réservation directe sans commission',
    capacity: capParts.join(' · ') || undefined,
    description: live.descriptionFr,
    features:
      live.amenityCodes && live.amenityCodes.length > 0
        ? normalizeRoomAmenities(live.amenityCodes)
        : ['Climatisation Split', 'Wi-Fi Fibre haut débit', 'Douche à l’italienne'],
    availabilityStatus:
      live.availabilityStatus === 'hidden'
        ? undefined
        : live.availabilityStatus,
    availableCount: live.availableNowCount,
  }
}

/**
 * Convertit une chambre Convex en `LwiliRoomTypeDef` pour le tunnel `/reservation`.
 */
export function publicStatusToCatalogRoomType(
  live: PublicRoomTypeStatus,
): LwiliRoomTypeDef {
  return {
    slug: live.slug,
    nameFr: live.nameFr,
    shortName: live.nameFr,
    subtitle:
      live.floor
        ? `Emplacement : ${live.floor}${live.bedConfigFr ? ` · ${live.bedConfigFr}` : ''}`
        : live.rulesFr || live.descriptionFr || 'Résidence Hôtel Lwili',
    image:
      live.coverImageUrl ||
      live.photoUrls?.[0] ||
      '/images/hero_slide_01.webp',
    maxAdults: live.maxAdults ?? 2,
    maxChildren: live.maxChildren ?? 0,
    maxOccupancy: live.maxOccupancy ?? 2,
    areaSqm: live.areaSqm ?? 32,
    bedConfig: live.bedConfigFr || '1 Lit Double Grand Confort',
    basePriceXof: live.basePriceXof,
    weekendPriceXof: live.weekendPriceXof,
    breakfastIncluded: live.breakfastIncluded ?? true,
    amenities:
      live.amenityCodes && live.amenityCodes.length > 0
        ? normalizeRoomAmenities(live.amenityCodes)
        : ['Climatisation Split', 'Wi-Fi Fibre haut débit'],
    carouselRoomIds: [live.slug],
  }
}

/**
 * Construit les cartes publiques d'une section (`signature` = Bungalows & Suites,
 * `patrimoine` = Chambres) directement depuis les chambres individuelles publiées
 * dans Convex — et ne bascule sur le repli statique qu'en mode hors-ligne.
 */
export function applyLiveStatusToExperienceItems(
  fallbackItems: ExperienceItem[],
  statusBySlug: Map<string, PublicRoomTypeStatus>,
  dynamicSection?: 'signature' | 'patrimoine',
): ExperienceItem[] {
  if (statusBySlug.size === 0) return fallbackItems

  if (dynamicSection) {
    const liveSectionItems = Array.from(statusBySlug.values())
      .filter((live) => {
        if (live.availabilityStatus === 'hidden') return false
        const entrySection =
          live.category === 'patrimoine' || live.category === 'chambre'
            ? 'patrimoine'
            : 'signature'
        return entrySection === dynamicSection
      })
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
      .map(publicStatusToExperienceItem)

    return liveSectionItems
  }

  return Array.from(statusBySlug.values())
    .filter((live) => live.availabilityStatus !== 'hidden')
    .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
    .map(publicStatusToExperienceItem)
}
