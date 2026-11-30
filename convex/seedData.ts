/**
 * Données de démonstration réalistes pour le premier établissement pilote :
 * Résidence Hôtel Lwili (Ouagadougou, Burkina Faso).
 */

export const LWILI_HOTEL_SEED = {
  slug: 'lwili',
  name: 'Résidence Hôtel Lwili',
  subdomain: 'lwili.hotel-saas.bf',
  timezone: 'Africa/Ouagadougou',
  currency: 'XOF',
  defaultLocale: 'fr' as const,
  supportedLocales: ['fr', 'en'],
  primaryColor: '#8B3A2B',
  secondaryColor: '#D4AF37',
  address: '12-63 Avenue Sacré-Cœur de Dapoya',
  city: 'Ouagadougou',
  country: 'Burkina Faso',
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
  allowPayOnArrival: true,
  allowOverbooking: false,
  bookingCodePrefix: 'LWL',
  subscriptionPlan: 'starter',
  subscriptionStatus: 'active',
  isActive: true,
}

export const LWILI_ROOM_TYPES_SEED = [
  {
    slug: 'bungalow-chaume',
    nameFr: 'Bungalow Rond Toit de Chaume',
    nameEn: 'Round Thatched Bungalow',
    category: 'bungalow',
    descriptionFr:
      'Pavillon circulaire indépendant en briques de terre cuite et toit conique en chaume, terrasse privative sur le jardin tropical.',
    descriptionEn:
      'Independent circular pavilion crafted from earthen bricks with a conical thatched roof and private garden terrace.',
    maxAdults: 2,
    maxChildren: 1,
    maxOccupancy: 3,
    areaSqm: 34,
    bedConfigFr: '1 Grand lit Queen Size + moustiquaire',
    bedConfigEn: '1 Queen Size Bed + mosquito net',
    amenityCodes: ['ac', 'wifi', 'breakfast', 'tv', 'minibar', 'terrace'],
    basePriceXof: 48000,
    weekendPriceXof: 52000,
    breakfastIncluded: true,
    displayOrder: 1,
    rooms: [
      { roomNumber: 'B01', floor: 'Jardin' },
      { roomNumber: 'B02', floor: 'Jardin' },
      { roomNumber: 'B03', floor: 'Jardin' },
    ],
  },
  {
    slug: 'suite-prestige',
    nameFr: 'Suite Prestige Traditionnelle',
    nameEn: 'Traditional Prestige Suite',
    category: 'suite',
    descriptionFr:
      'Suite spacieuse avec coin salon séparé, mobilier sculpté en bois d’iroko, voilages en lin et douche à l’italienne.',
    descriptionEn:
      'Spacious suite featuring a separate lounge area, carved iroko wood furniture, linen drapery, and walk-in shower.',
    maxAdults: 3,
    maxChildren: 1,
    maxOccupancy: 4,
    areaSqm: 46,
    bedConfigFr: '1 Lit King Size + banquette salon',
    bedConfigEn: '1 King Size Bed + lounge daybed',
    amenityCodes: ['ac', 'wifi', 'breakfast', 'tv', 'minibar', 'desk', 'terrace'],
    basePriceXof: 55000,
    weekendPriceXof: 60000,
    breakfastIncluded: true,
    displayOrder: 2,
    rooms: [
      { roomNumber: 'S01', floor: 'Aile Nord' },
      { roomNumber: 'S02', floor: 'Terrasse' },
    ],
  },
  {
    slug: 'chambre-danfani',
    nameFr: 'Chambre Charme Faso Dan Fani',
    nameEn: 'Faso Dan Fani Charm Room',
    category: 'chambre',
    descriptionFr:
      'Chambre double parée de textiles burkinabè tissés main, vue patio fleuri ou piscine.',
    descriptionEn:
      'Double room adorned with handwoven Burkinabè Faso Dan Fani textiles, overlooking the patio or pool.',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 26,
    bedConfigFr: '1 Lit Double Grand Confort',
    bedConfigEn: '1 Double Bed',
    amenityCodes: ['ac', 'wifi', 'breakfast', 'tv', 'desk'],
    basePriceXof: 40000,
    weekendPriceXof: 44000,
    breakfastIncluded: true,
    displayOrder: 3,
    rooms: [
      { roomNumber: 'C01', floor: 'Patio' },
      { roomNumber: 'C02', floor: 'Patio' },
      { roomNumber: 'C03', floor: 'Piscine' },
    ],
  },
  {
    slug: 'chambre-twin',
    nameFr: 'Chambre Double Twin Confort',
    nameEn: 'Comfort Twin Room',
    category: 'chambre',
    descriptionFr:
      'Deux lits simples séparés avec literie grand confort et bureau de travail ergonomique, idéal missions professionnelles.',
    descriptionEn:
      'Two separate single beds with premium bedding and ergonomic desk, ideal for business missions.',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 28,
    bedConfigFr: '2 Lits simples séparés',
    bedConfigEn: '2 Separate Single Beds',
    amenityCodes: ['ac', 'wifi', 'breakfast', 'tv', 'desk'],
    basePriceXof: 35000,
    weekendPriceXof: 38000,
    breakfastIncluded: true,
    displayOrder: 4,
    rooms: [
      { roomNumber: 'T01', floor: 'RDC' },
      { roomNumber: 'T02', floor: 'RDC' },
    ],
  },
]

export const LWILI_EXTRAS_SEED = [
  {
    code: 'breakfast',
    labelFr: 'Petit-déjeuner Sahélien & Continental supplémentaire',
    labelEn: 'Extra Sahelian & Continental Breakfast',
    pricingMode: 'per_person_per_night' as const,
    priceXof: 5000,
  },
  {
    code: 'airport_shuttle',
    labelFr: 'Transfert Aéroport Thomas Sankara (Aller-retour)',
    labelEn: 'Thomas Sankara Airport Shuttle (Round-trip)',
    pricingMode: 'per_stay' as const,
    priceXof: 10000,
  },
  {
    code: 'baby_crib',
    labelFr: 'Lit bébé installé en chambre',
    labelEn: 'Baby crib in room',
    pricingMode: 'per_stay' as const,
    priceXof: 0,
  },
]
