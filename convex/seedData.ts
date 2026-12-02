/**
 * Données de démonstration réalistes pour le premier établissement pilote :
 * Résidence Hôtel Lwili (Ouagadougou, Burkina Faso).
 *
 * Modèle unifié « 1 chambre = 1 fiche individuelle » :
 * chaque hébergement dispose de son propre nom, son emplacement, sa description,
 * ses tarifs, ses équipements et sa galerie photos illimitée.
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

export interface IndividualRoomSeed {
  slug: string
  nameFr: string
  nameEn: string
  category: 'signature' | 'patrimoine'
  rulesFr: string
  descriptionFr: string
  descriptionEn: string
  maxAdults: number
  maxChildren: number
  maxOccupancy: number
  areaSqm: number
  bedConfigFr: string
  bedConfigEn: string
  amenityCodes: string[]
  basePriceXof: number
  weekendPriceXof: number
  breakfastIncluded: boolean
  displayOrder: number
  photos: Array<{ url: string; altFr: string; isCover: boolean }>
  rooms: Array<{ roomNumber: string; floor: string }>
}

export const LWILI_ROOM_TYPES_SEED: IndividualRoomSeed[] = [
  {
    slug: 'bungalow-1',
    nameFr: 'Bungalow n°1',
    nameEn: 'Bungalow #1',
    category: 'signature',
    rulesFr: 'Pavillon Indépendant · Jardin',
    descriptionFr:
      'Pavillon circulaire indépendant en briques de terre cuite et toit conique en chaume, avec terrasse privative ombragée donnant sur le jardin tropical.',
    descriptionEn:
      'Independent circular pavilion crafted from earthen bricks with a conical thatched roof and private garden terrace.',
    maxAdults: 2,
    maxChildren: 1,
    maxOccupancy: 3,
    areaSqm: 34,
    bedConfigFr: '1 Lit Queen Size + moustiquaire',
    bedConfigEn: '1 Queen Size Bed + mosquito net',
    amenityCodes: [
      'Climatisation Split',
      'Eau chaude permanente',
      'Moustiquaire',
      'Couchette / Lit bébé disponible',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Mini-bar / Réfrigérateur',
      'Douche à l’italienne',
      'Petit-déjeuner inclus',
      'Terrasse ou balcon privatif',
      'Vue jardin',
    ],
    basePriceXof: 48000,
    weekendPriceXof: 52000,
    breakfastIncluded: true,
    displayOrder: 1,
    photos: [
      {
        url: '/images/optimized/rooms/bungalow-chaume.webp',
        altFr: 'Bungalow n°1 — Vue extérieure et toiture en chaume',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/bungalow-porte.webp',
        altFr: 'Bungalow n°1 — Entrée en briques et boiseries',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-sdb.webp',
        altFr: 'Bungalow n°1 — Salle d’eau moderne',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'B01', floor: 'Jardin' }],
  },
  {
    slug: 'bungalow-2',
    nameFr: 'Bungalow n°2',
    nameEn: 'Bungalow #2',
    category: 'signature',
    rulesFr: 'Pavillon Indépendant · Jardin',
    descriptionFr:
      'Bungalow de charme en briques rouges apparentes et fraîcheur bioclimatique naturelle, idéal pour un séjour au calme au cœur de Dapoya.',
    descriptionEn:
      'Charming red-brick bungalow with natural bioclimatic cooling, ideal for a peaceful stay in Dapoya.',
    maxAdults: 2,
    maxChildren: 1,
    maxOccupancy: 3,
    areaSqm: 34,
    bedConfigFr: '1 Lit Queen Size + moustiquaire',
    bedConfigEn: '1 Queen Size Bed + mosquito net',
    amenityCodes: [
      'Climatisation Split',
      'Ventilateur silencieux',
      'Eau chaude permanente',
      'Moustiquaire',
      'Couchette / Lit bébé disponible',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Mini-bar / Réfrigérateur',
      'Douche à l’italienne',
      'Petit-déjeuner inclus',
      'Terrasse ou balcon privatif',
      'Vue jardin',
    ],
    basePriceXof: 48000,
    weekendPriceXof: 52000,
    breakfastIncluded: true,
    displayOrder: 2,
    photos: [
      {
        url: '/images/optimized/rooms/bungalow-briques.webp',
        altFr: 'Bungalow n°2 — Intérieur en briques de terre cuite',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/pavillon-terrasse.webp',
        altFr: 'Bungalow n°2 — Terrasse privée ombragée',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-patio.webp',
        altFr: 'Bungalow n°2 — Accès patio fleuri',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'B02', floor: 'Jardin' }],
  },
  {
    slug: 'bungalow-3',
    nameFr: 'Bungalow n°3',
    nameEn: 'Bungalow #3',
    category: 'signature',
    rulesFr: 'Pavillon Terrasse · Jardin',
    descriptionFr:
      'Pavillon indépendant baigné de lumière dorée avec grande terrasse privative, mobilier artisanal burkinabè et calme absolu.',
    descriptionEn:
      'Sunlit independent pavilion with spacious private terrace and handcrafted Burkinabè furniture.',
    maxAdults: 2,
    maxChildren: 1,
    maxOccupancy: 3,
    areaSqm: 36,
    bedConfigFr: '1 Lit Queen Size + banquette repos',
    bedConfigEn: '1 Queen Size Bed + lounge bench',
    amenityCodes: [
      'Climatisation Split',
      'Eau chaude permanente',
      'Moustiquaire',
      'Couchette / Lit bébé disponible',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Mini-bar / Réfrigérateur',
      'Bouilloire & plateau café/thé',
      'Douche à l’italienne',
      'Petit-déjeuner inclus',
      'Terrasse ou balcon privatif',
      'Vue jardin',
    ],
    basePriceXof: 48000,
    weekendPriceXof: 52000,
    breakfastIncluded: true,
    displayOrder: 3,
    photos: [
      {
        url: '/images/optimized/rooms/pavillon-terrasse.webp',
        altFr: 'Bungalow n°3 — Pavillon et terrasse arborée',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/bungalow-chaume.webp',
        altFr: 'Bungalow n°3 — Toiture conique en chaume',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-petit-dej.webp',
        altFr: 'Bungalow n°3 — Espace petit-déjeuner',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'B03', floor: 'Jardin' }],
  },
  {
    slug: 'suite-1',
    nameFr: 'Suite n°1',
    nameEn: 'Suite #1',
    category: 'signature',
    rulesFr: 'Suite Prestige · Aile Nord',
    descriptionFr:
      'Suite spacieuse avec coin salon séparé, mobilier sculpté en bois d’iroko, literie King Size grand confort et douche à l’italienne.',
    descriptionEn:
      'Spacious suite featuring a separate lounge area, carved iroko wood furniture, King Size bedding, and walk-in shower.',
    maxAdults: 3,
    maxChildren: 1,
    maxOccupancy: 4,
    areaSqm: 46,
    bedConfigFr: '1 Lit King Size + banquette salon',
    bedConfigEn: '1 King Size Bed + lounge daybed',
    amenityCodes: [
      'Climatisation Split',
      'Chauffage',
      'Eau chaude permanente',
      'Rideaux occultants',
      'Couchette / Lit bébé disponible',
      'Lit supplémentaire possible',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Bureau de travail',
      'Mini-bar / Réfrigérateur',
      'Bouilloire & plateau café/thé',
      'Coffre-fort sécurisé',
      'Douche à l’italienne',
      'Peignoirs & chaussons',
      'Petit-déjeuner inclus',
      'Terrasse ou balcon privatif',
    ],
    basePriceXof: 55000,
    weekendPriceXof: 60000,
    breakfastIncluded: true,
    displayOrder: 4,
    photos: [
      {
        url: '/images/optimized/rooms/suite-prestige.webp',
        altFr: 'Suite n°1 — Chambre et salon Prestige',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/espace-sdb.webp',
        altFr: 'Suite n°1 — Salle de bain privative',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-patio.webp',
        altFr: 'Suite n°1 — Patio et verdure',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'S01', floor: 'Aile Nord' }],
  },
  {
    slug: 'suite-2',
    nameFr: 'Suite n°2',
    nameEn: 'Suite #2',
    category: 'signature',
    rulesFr: 'Suite Voilages · Terrasse',
    descriptionFr:
      'Grande suite lumineuse habillée de voilages en lin et de boiseries nobles, avec accès privilégié à la terrasse panoramique.',
    descriptionEn:
      'Bright spacious suite dressed in linen drapery and warm woodwork, with direct access to the terrace.',
    maxAdults: 3,
    maxChildren: 1,
    maxOccupancy: 4,
    areaSqm: 48,
    bedConfigFr: '1 Lit King Size + coin détente',
    bedConfigEn: '1 King Size Bed + lounge corner',
    amenityCodes: [
      'Climatisation Split',
      'Chauffage',
      'Eau chaude permanente',
      'Rideaux occultants',
      'Couchette / Lit bébé disponible',
      'Lit supplémentaire possible',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Bureau de travail',
      'Mini-bar / Réfrigérateur',
      'Bouilloire & plateau café/thé',
      'Coffre-fort sécurisé',
      'Douche à l’italienne',
      'Sèche-cheveux',
      'Petit-déjeuner inclus',
      'Terrasse ou balcon privatif',
    ],
    basePriceXof: 55000,
    weekendPriceXof: 60000,
    breakfastIncluded: true,
    displayOrder: 5,
    photos: [
      {
        url: '/images/optimized/rooms/suite-voilages.webp',
        altFr: 'Suite n°2 — Voilages en lin et literie King Size',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/espace-rooftop.webp',
        altFr: 'Suite n°2 — Vue et terrasse haute',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-sdb.webp',
        altFr: 'Suite n°2 — Salle d’eau moderne',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'S02', floor: 'Terrasse' }],
  },
  {
    slug: 'chambre-1',
    nameFr: 'Chambre n°1',
    nameEn: 'Room #1',
    category: 'patrimoine',
    rulesFr: 'Chambre Charme · Patio',
    descriptionFr:
      'Chambre double parée de textiles Faso Dan Fani tissés main, atmosphère chaleureuse et accès direct au patio fleuri.',
    descriptionEn:
      'Double room adorned with handwoven Faso Dan Fani textiles overlooking the flowered patio.',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 26,
    bedConfigFr: '1 Lit Double Grand Confort',
    bedConfigEn: '1 Double Bed',
    amenityCodes: [
      'Climatisation Split',
      'Eau chaude permanente',
      'Moustiquaire',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Bureau de travail',
      'Douche à l’italienne',
      'Serviettes & produits d’accueil',
      'Petit-déjeuner inclus',
    ],
    basePriceXof: 40000,
    weekendPriceXof: 44000,
    breakfastIncluded: true,
    displayOrder: 6,
    photos: [
      {
        url: '/images/optimized/rooms/chambre-danfani.webp',
        altFr: 'Chambre n°1 — Décoration Faso Dan Fani',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/chambre-porte-bois.webp',
        altFr: 'Chambre n°1 — Boiseries artisanales',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-sdb.webp',
        altFr: 'Chambre n°1 — Salle d’eau',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'C01', floor: 'Patio' }],
  },
  {
    slug: 'chambre-2',
    nameFr: 'Chambre n°2',
    nameEn: 'Room #2',
    category: 'patrimoine',
    rulesFr: 'Chambre Charme · Patio',
    descriptionFr:
      'Chambre double lumineuse au sol damier artisanal et linge brodé, associant esthétique patrimoniale et confort moderne.',
    descriptionEn:
      'Bright double room with artisanal tiled floor and embroidered linens blending heritage charm and modern comfort.',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 26,
    bedConfigFr: '1 Lit Double Grand Confort',
    bedConfigEn: '1 Double Bed',
    amenityCodes: [
      'Climatisation Split',
      'Eau chaude permanente',
      'Moustiquaire',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Bureau de travail',
      'Douche à l’italienne',
      'Serviettes & produits d’accueil',
      'Petit-déjeuner inclus',
    ],
    basePriceXof: 40000,
    weekendPriceXof: 44000,
    breakfastIncluded: true,
    displayOrder: 7,
    photos: [
      {
        url: '/images/optimized/rooms/chambre-damier.webp',
        altFr: 'Chambre n°2 — Chambre double lumineuse',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/chambre-linge-brode.webp',
        altFr: 'Chambre n°2 — Détail literie et linge brodé',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-patio.webp',
        altFr: 'Chambre n°2 — Patio ombragé',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'C02', floor: 'Patio' }],
  },
  {
    slug: 'chambre-3',
    nameFr: 'Chambre n°3',
    nameEn: 'Room #3',
    category: 'patrimoine',
    rulesFr: 'Chambre Patrimoine · Piscine',
    descriptionFr:
      'Chambre double paisible située côté piscine, avec murs de terre cuite, bureau de travail et accès immédiat aux transats.',
    descriptionEn:
      'Quiet poolside double room with terracotta brick walls, work desk, and direct access to the pool.',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 27,
    bedConfigFr: '1 Lit Double Grand Confort',
    bedConfigEn: '1 Double Bed',
    amenityCodes: [
      'Climatisation Split',
      'Eau chaude permanente',
      'Rideaux occultants',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Bureau de travail',
      'Douche à l’italienne',
      'Accès piscine',
      'Petit-déjeuner inclus',
    ],
    basePriceXof: 40000,
    weekendPriceXof: 44000,
    breakfastIncluded: true,
    displayOrder: 8,
    photos: [
      {
        url: '/images/optimized/rooms/chambre-patrimoine.webp',
        altFr: 'Chambre n°3 — Chambre côté piscine',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/chambre-porte-bois.webp',
        altFr: 'Chambre n°3 — Entrée en bois sculpté',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-bar.webp',
        altFr: 'Chambre n°3 — Espace détente & bar',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'C03', floor: 'Piscine' }],
  },
  {
    slug: 'chambre-twin-1',
    nameFr: 'Chambre Twin n°1',
    nameEn: 'Twin Room #1',
    category: 'patrimoine',
    rulesFr: 'Deux lits séparés · RDC',
    descriptionFr:
      'Deux lits simples séparés avec literie grand confort, bureau ergonomique et accès de plain-pied — idéal pour les missions professionnelles ou voyages entre amis.',
    descriptionEn:
      'Two separate single beds with ergonomic desk and ground-floor access, ideal for business trips.',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 28,
    bedConfigFr: '2 Lits simples séparés',
    bedConfigEn: '2 Separate Single Beds',
    amenityCodes: [
      'Climatisation Split',
      'Eau chaude permanente',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Bureau de travail',
      'Prises USB / adaptateur universel',
      'Douche à l’italienne',
      'Accès rez-de-chaussée (PMR)',
      'Petit-déjeuner inclus',
    ],
    basePriceXof: 35000,
    weekendPriceXof: 38000,
    breakfastIncluded: true,
    displayOrder: 9,
    photos: [
      {
        url: '/images/optimized/rooms/chambre-twin.webp',
        altFr: 'Chambre Twin n°1 — Deux lits séparés',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/chambre-linge-brode.webp',
        altFr: 'Chambre Twin n°1 — Literie et finitions',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-sdb.webp',
        altFr: 'Chambre Twin n°1 — Salle d’eau privative',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'T01', floor: 'RDC' }],
  },
  {
    slug: 'chambre-twin-2',
    nameFr: 'Chambre Twin n°2',
    nameEn: 'Twin Room #2',
    category: 'patrimoine',
    rulesFr: 'Deux lits séparés · RDC',
    descriptionFr:
      'Chambre fonctionnelle de plain-pied avec deux lits individuels, porte en bois massif artisanal et connexion Wi-Fi Fibre stable.',
    descriptionEn:
      'Functional ground-floor room with two single beds, solid carved wood door, and high-speed fiber Wi-Fi.',
    maxAdults: 2,
    maxChildren: 0,
    maxOccupancy: 2,
    areaSqm: 28,
    bedConfigFr: '2 Lits simples séparés',
    bedConfigEn: '2 Separate Single Beds',
    amenityCodes: [
      'Climatisation Split',
      'Eau chaude permanente',
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Bureau de travail',
      'Douche à l’italienne',
      'Accès rez-de-chaussée (PMR)',
      'Parking privé sécurisé',
      'Petit-déjeuner inclus',
    ],
    basePriceXof: 35000,
    weekendPriceXof: 38000,
    breakfastIncluded: true,
    displayOrder: 10,
    photos: [
      {
        url: '/images/optimized/rooms/chambre-porte-bois.webp',
        altFr: 'Chambre Twin n°2 — Boiseries et entrée',
        isCover: true,
      },
      {
        url: '/images/optimized/rooms/chambre-twin.webp',
        altFr: 'Chambre Twin n°2 — Deux lits simples',
        isCover: false,
      },
      {
        url: '/images/optimized/rooms/espace-petit-dej.webp',
        altFr: 'Chambre Twin n°2 — Petit-déjeuner sous paillote',
        isCover: false,
      },
    ],
    rooms: [{ roomNumber: 'T02', floor: 'RDC' }],
  },
]

export const INDIVIDUAL_ROOM_DEFAULTS_BY_NUMBER: Record<
  string,
  IndividualRoomSeed
> = Object.fromEntries(
  LWILI_ROOM_TYPES_SEED.map((item) => [item.rooms[0].roomNumber, item]),
)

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
