/**
 * Catalogue consolidé de la Résidence Hôtel Lwili (Ouagadougou).
 * Source partagée côté frontend pour la barre de disponibilité, le tunnel 6 étapes
 * et le fallback local avant branchement d'un déploiement Convex distant.
 */

import type { ExtraPricingMode, RateRule } from './pricing'
import type { ActiveNightLockLike, RoomRecordLike } from './availability'
import { addDaysIso, enumerateNights, getTodayInOuagadougou } from './dates'

export interface LwiliRoomTypeDef {
  slug: string
  nameFr: string
  shortName: string
  subtitle: string
  image: string
  maxAdults: number
  maxChildren: number
  maxOccupancy: number
  areaSqm: number
  bedConfig: string
  basePriceXof: number
  weekendPriceXof: number
  breakfastIncluded: boolean
  amenities: string[]
  carouselRoomIds: string[]
}

export interface LwiliExtraDef {
  code: string
  labelFr: string
  descriptionFr: string
  pricingMode: ExtraPricingMode
  priceXof: number
  /** 'toggle' = option unique activable une seule fois (ex. transfert A/R), 'quantity' = compteur */
  selectionMode?: 'toggle' | 'quantity'
}

export const LWILI_HOTEL_CONFIG = {
  slug: 'lwili',
  name: 'Résidence Hôtel Lwili',
  address: '12-63 Avenue Sacré-Cœur de Dapoya, Ouagadougou',
  phone: '+226 70 00 00 00',
  whatsappPhone: '+22670000000',
  email: 'contact@hotellwili.bf',
  checkInTime: '14:00',
  checkOutTime: '12:00',
  touristTaxPerNightXof: 0,
  depositPercent: 30,
  holdDurationMinutes: 15,
  freeCancelHours: 48,
  lateCancelPenaltyPct: 50,
} as const

export const LWILI_ROOM_TYPES: LwiliRoomTypeDef[] = [
  {
    slug: 'bungalow-chaume',
    nameFr: 'Bungalow Rond Toit de Chaume',
    shortName: 'Bungalow Chaume',
    subtitle: 'Pavillon circulaire indépendant · Jardin tropical',
    image: '/images/hero_slide_01.webp',
    maxAdults: 2,
    maxChildren: 1,
    maxOccupancy: 3,
    areaSqm: 34,
    bedConfig: '1 Grand lit Queen Size + moustiquaire',
    basePriceXof: 48000,
    weekendPriceXof: 52000,
    breakfastIncluded: true,
    amenities: ['Clim Split', 'Wi-Fi Fibre', 'Petit-déj inclus', 'Terrasse privative'],
    carouselRoomIds: ['bungalow-chaume', 'bungalow-briques', 'bungalow-allee', 'pavillon-terrasse'],
  },
  {
    slug: 'suite-prestige',
    nameFr: 'Suite Prestige Traditionnelle',
    shortName: 'Suite Prestige',
    subtitle: 'Grand volume · Salon séparé & bois sculpté d’iroko',
    image: '/images/hero_slide_02.webp',
    maxAdults: 3,
    maxChildren: 1,
    maxOccupancy: 4,
    areaSqm: 46,
    bedConfig: '1 Lit King Size + banquette salon',
    basePriceXof: 55000,
    weekendPriceXof: 60000,
    breakfastIncluded: true,
    amenities: ['Clim Split', 'Wi-Fi Fibre', 'Petit-déj inclus', 'Salon & bureau', 'Douche italienne'],
    carouselRoomIds: ['suite-prestige', 'suite-voilages'],
  },
  {
    slug: 'chambre-danfani',
    nameFr: 'Chambre Charme Faso Dan Fani',
    shortName: 'Faso Dan Fani',
    subtitle: 'Textiles tissés main · Vue patio ou piscine',
    image: '/images/hero_slide_03.webp',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 26,
    bedConfig: '1 Lit Double Grand Confort',
    basePriceXof: 40000,
    weekendPriceXof: 44000,
    breakfastIncluded: true,
    amenities: ['Clim Split', 'Wi-Fi Fibre', 'Petit-déj inclus', 'Bureau travail'],
    carouselRoomIds: ['chambre-danfani'],
  },
  {
    slug: 'chambre-twin',
    nameFr: 'Chambre Double Twin Confort',
    shortName: 'Double Twin',
    subtitle: 'Deux lits simples séparés · Idéal missions pro',
    image: '/images/hero_slide_04.webp',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 28,
    bedConfig: '2 Lits simples séparés',
    basePriceXof: 35000,
    weekendPriceXof: 38000,
    breakfastIncluded: true,
    amenities: ['Clim Split', 'Wi-Fi Fibre', 'Petit-déj inclus', 'Bureau ergonomique'],
    carouselRoomIds: ['chambre-twin'],
  },
]

export const LWILI_PHYSICAL_ROOMS: RoomRecordLike[] = [
  { id: 'room-b01', roomTypeId: 'bungalow-chaume', roomNumber: 'B01', status: 'active' },
  { id: 'room-b02', roomTypeId: 'bungalow-chaume', roomNumber: 'B02', status: 'active' },
  { id: 'room-b03', roomTypeId: 'bungalow-chaume', roomNumber: 'B03', status: 'active' },
  { id: 'room-s01', roomTypeId: 'suite-prestige', roomNumber: 'S01', status: 'active' },
  { id: 'room-s02', roomTypeId: 'suite-prestige', roomNumber: 'S02', status: 'active' },
  { id: 'room-c01', roomTypeId: 'chambre-danfani', roomNumber: 'C01', status: 'active' },
  { id: 'room-c02', roomTypeId: 'chambre-danfani', roomNumber: 'C02', status: 'active' },
  { id: 'room-c03', roomTypeId: 'chambre-danfani', roomNumber: 'C03', status: 'active' },
  { id: 'room-t01', roomTypeId: 'chambre-twin', roomNumber: 'T01', status: 'active' },
  { id: 'room-t02', roomTypeId: 'chambre-twin', roomNumber: 'T02', status: 'active' },
]

export const LWILI_EXTRAS: LwiliExtraDef[] = [
  {
    code: 'airport_shuttle',
    labelFr: 'Transfert Aéroport Thomas Sankara (A/R)',
    descriptionFr: 'Accueil personnalisé à l’aéroport OUA (10 min de l’hôtel)',
    pricingMode: 'per_stay',
    priceXof: 10000,
    selectionMode: 'toggle',
  },
  {
    code: 'breakfast',
    labelFr: 'Petit-déjeuner supplémentaire / invité',
    descriptionFr: 'Fruits frais, jus de bissap/gingembre, œufs minute (le 1er est déjà inclus)',
    pricingMode: 'per_person_per_night',
    priceXof: 5000,
  },
  {
    code: 'baby_crib',
    labelFr: 'Lit bébé installé en chambre',
    descriptionFr: 'Mis à disposition gracieusement sur demande',
    pricingMode: 'per_stay',
    priceXof: 0,
  },
]

export function getRateRulesForRoomType(roomType: LwiliRoomTypeDef): RateRule[] {
  return [
    {
      weekdayPriceXof: roomType.basePriceXof,
      weekendPriceXof: roomType.weekendPriceXof,
      minNights: 1,
      longStayMinNights: 7,
      longStayDiscountPct: 10,
    },
  ]
}

/**
 * Verrous d'occupation initiaux alignés sur les séjours affichés dans `/calendrier`.
 */
export function buildInitialDemoLocks(todayIso: string = getTodayInOuagadougou()): ActiveNightLockLike[] {
  const stays: Array<{ roomId: string; startOffset: number; endOffset: number }> = [
    { roomId: 'room-b01', startOffset: -1, endOffset: 2 },
    { roomId: 'room-s01', startOffset: 1, endOffset: 4 },
    { roomId: 'room-c01', startOffset: 3, endOffset: 5 },
    { roomId: 'room-b03', startOffset: 6, endOffset: 8 },
    { roomId: 'room-t01', startOffset: 8, endOffset: 11 },
    { roomId: 'room-s02', startOffset: 12, endOffset: 15 },
  ]

  const locks: ActiveNightLockLike[] = []
  for (const s of stays) {
    const start = addDaysIso(todayIso, s.startOffset)
    const end = addDaysIso(todayIso, s.endOffset)
    for (const nightDate of enumerateNights(start, end)) {
      locks.push({ roomId: s.roomId, nightDate, isActive: true })
    }
  }
  return locks
}
