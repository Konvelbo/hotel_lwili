import { useMemo } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import {
  LWILI_HOTEL_CONFIG,
  type LwiliRoomTypeDef,
} from '@/lib/booking/lwili-catalog'
import { formatXof } from '@/lib/booking/pricing'
import type { ExperienceItem } from '@/components/ui/carousel-cards'

export interface PublicRoomTypeStatus {
  slug: string
  nameFr: string
  category?: string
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

const AMENITY_CODE_LABELS_FR: Record<string, string> = {
  ac: 'Climatisation Split',
  wifi: 'Wi-Fi Fibre',
  breakfast: 'Petit-déjeuner inclus',
  tv: 'TV écran plat',
  minibar: 'Mini-bar',
  desk: 'Bureau de travail',
  terrace: 'Terrasse privative',
  shower: 'Douche à l’italienne',
  safe: 'Coffre-fort',
}

export function formatPublicAmenityFr(code: string): string {
  return AMENITY_CODE_LABELS_FR[code.trim().toLowerCase()] ?? code.trim()
}

const BUILTIN_ROOM_SLUGS = new Set([
  'bungalow-chaume',
  'suite-prestige',
  'chambre-danfani',
  'chambre-twin',
])

const SLUG_ALIAS_MAP: Record<string, string> = {
  'bungalow-chaume': 'bungalow-chaume',
  'bungalow-rond-chaume': 'bungalow-chaume',
  'bungalow-briques': 'bungalow-chaume',
  'bungalow-briques-rouges': 'bungalow-chaume',
  'bungalow-porte-sculptee': 'bungalow-chaume',
  'suite-prestige': 'suite-prestige',
  'suite-prestige-1': 'suite-prestige',
  'suite-moustiquaire-design': 'suite-prestige',
  'pavillon-lumiere-doree': 'suite-prestige',
  'chambre-confort-patrimoine': 'suite-prestige',
  'chambre-danfani': 'chambre-danfani',
  'chambre-faso-dan-fani': 'chambre-danfani',
  'chambre-brique-damier': 'chambre-danfani',
  'chambre-porte-bois': 'chambre-danfani',
  'chambre-linge-brode': 'chambre-danfani',
  'chambre-twin': 'chambre-twin',
  'chambre-twin-confort': 'chambre-twin',
}

/**
 * Associe une carte de présentation (accueil / page `/chambres`) à sa catégorie Convex.
 * Retourne `null` pour les espaces communs inclus (`espace-*`) qui ne sont pas des chambres.
 */
export function resolveCatalogRoomSlug(
  itemId?: string,
  reservationRoomId?: string,
): string | null {
  if (itemId?.startsWith('espace-')) return null
  if (itemId && SLUG_ALIAS_MAP[itemId]) return SLUG_ALIAS_MAP[itemId]
  if (reservationRoomId && SLUG_ALIAS_MAP[reservationRoomId]) {
    return SLUG_ALIAS_MAP[reservationRoomId]
  }
  if (reservationRoomId) return reservationRoomId
  return null
}

/**
 * Hook temps réel branché sur `publicCatalog:getPublicRoomsStatus` (Convex).
 * Permet à la page d'accueil, `/chambres` et `/reservation` de refléter en direct
 * toute nouvelle chambre ajoutée, modifiée, retirée ou marquée « Déjà prise ».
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

  return {
    statuses: liveStatuses ?? [],
    statusBySlug,
    isLoaded: liveStatuses !== undefined,
  }
}

/**
 * Convertit une catégorie personnalisée créée depuis l'admin en carte `ExperienceItem`.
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
        : 'Nouveau'

  const photos =
    live.photoUrls && live.photoUrls.length > 0
      ? live.photoUrls
      : live.coverImageUrl
        ? [live.coverImageUrl]
        : ['/images/hero_slide_01.webp']

  return {
    id: live.slug,
    reservationRoomId: live.slug,
    title: live.nameFr,
    image: live.coverImageUrl || photos[0] || '/images/hero_slide_01.webp',
    photos,
    location: live.rulesFr || 'Résidence Hôtel Lwili · Ouagadougou',
    price: live.basePriceXof,
    priceLabel: formatXof(live.basePriceXof),
    priceEur: `≈ ${eurApprox} €`,
    unit: '/ nuit',
    badge,
    date: live.breakfastIncluded
      ? `Petit-déjeuner inclus${live.bedConfigFr ? ` • ${live.bedConfigFr}` : ''}`
      : live.bedConfigFr || 'Réservation directe sans commission',
    capacity: capParts.join(' • ') || undefined,
    description: live.descriptionFr,
    features:
      live.amenityCodes && live.amenityCodes.length > 0
        ? live.amenityCodes.map(formatPublicAmenityFr)
        : ['Climatisation', 'Wi-Fi Fibre', 'Salle de bain privative'],
    availabilityStatus:
      live.availabilityStatus === 'hidden'
        ? undefined
        : live.availabilityStatus,
    availableCount: live.availableNowCount,
  }
}

/**
 * Convertit un statut Convex en `LwiliRoomTypeDef` pour le tunnel `/reservation`.
 */
export function publicStatusToCatalogRoomType(
  live: PublicRoomTypeStatus,
): LwiliRoomTypeDef {
  return {
    slug: live.slug,
    nameFr: live.nameFr,
    shortName: live.nameFr,
    subtitle: live.rulesFr || live.descriptionFr || 'Résidence Hôtel Lwili',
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
        ? live.amenityCodes.map(formatPublicAmenityFr)
        : ['Clim Split', 'Wi-Fi Fibre'],
    carouselRoomIds: [live.slug],
  }
}

/**
 * Filtre les catégories retirées de la vitrine (`hidden`), enrichit chaque carte existante
 * avec son statut/tarif/photo Convex et insère les nouvelles chambres créées dans le dashboard.
 */
export function applyLiveStatusToExperienceItems(
  items: ExperienceItem[],
  statusBySlug: Map<string, PublicRoomTypeStatus>,
  dynamicSection?: 'signature' | 'patrimoine',
): ExperienceItem[] {
  if (statusBySlug.size === 0) return items

  const enriched: ExperienceItem[] = []
  for (const item of items) {
    const slug = resolveCatalogRoomSlug(item.id, item.reservationRoomId)
    if (!slug) {
      enriched.push(item)
      continue
    }

    const live = statusBySlug.get(slug)
    if (!live) {
      enriched.push(item)
      continue
    }

    if (live.availabilityStatus === 'hidden') {
      continue
    }

    const customPhotos =
      live.photoUrls && live.photoUrls.length > 0 ? live.photoUrls : undefined

    enriched.push({
      ...item,
      reservationRoomId: slug,
      image: live.coverImageUrl || item.image,
      photos: customPhotos ?? item.photos,
      price: live.basePriceXof,
      priceLabel: formatXof(live.basePriceXof),
      priceEur: `≈ ${Math.round(live.basePriceXof / 655.957)} €`,
      availabilityStatus: live.availabilityStatus,
      availableCount: live.availableNowCount,
      badge:
        live.availabilityStatus === 'taken'
          ? 'Déjà prise'
          : live.availabilityStatus === 'limited'
            ? 'Dernière libre'
            : item.badge,
    })
  }

  // Injecte en tête les nouvelles chambres créées depuis le dashboard admin
  if (dynamicSection) {
    const customEntries: ExperienceItem[] = []
    for (const live of statusBySlug.values()) {
      if (BUILTIN_ROOM_SLUGS.has(live.slug)) continue
      if (live.availabilityStatus === 'hidden') continue
      const entrySection =
        live.category === 'patrimoine' ? 'patrimoine' : 'signature'
      if (entrySection !== dynamicSection) continue
      customEntries.push(publicStatusToExperienceItem(live))
    }
    if (customEntries.length > 0) {
      return [...customEntries, ...enriched]
    }
  }

  return enriched
}
