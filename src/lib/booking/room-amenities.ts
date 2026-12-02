/**
 * Catalogue structuré des équipements de chambre pour Résidence Hôtel Lwili.
 * Utilisé aussi bien dans le formulaire d'administration que sur les fiches
 * publiques (/chambres, /, /reservation).
 */

export interface RoomAmenityGroup {
  id: string
  label: string
  items: readonly string[]
}

export const ROOM_AMENITY_GROUPS: readonly RoomAmenityGroup[] = [
  {
    id: 'climate_comfort',
    label: 'Climat & Confort',
    items: [
      'Climatisation Split',
      'Chauffage',
      'Ventilateur silencieux',
      'Eau chaude permanente',
      'Moustiquaire',
      'Rideaux occultants',
      'Isolation phonique',
    ],
  },
  {
    id: 'bedding_family',
    label: 'Literie & Famille',
    items: [
      'Couchette / Lit bébé disponible',
      'Lit supplémentaire possible',
      'Literie grand confort',
      'Berceau sur demande',
      'Chambres communicantes',
    ],
  },
  {
    id: 'bathroom_hygiene',
    label: 'Salle de bain & Hygiène',
    items: [
      'Baignoire',
      'Douche à l’italienne',
      'Sèche-cheveux',
      'Serviettes & produits d’accueil',
      'Peignoirs & chaussons',
      'WC séparés',
    ],
  },
  {
    id: 'connectivity_work',
    label: 'Connectivité & Bureau',
    items: [
      'Wi-Fi Fibre haut débit',
      'TV écran plat',
      'Chaînes satellite / internationales',
      'Bureau de travail',
      'Prises USB / adaptateur universel',
    ],
  },
  {
    id: 'dining_amenities',
    label: 'Restauration & Commodités',
    items: [
      'Petit-déjeuner inclus',
      'Mini-bar / Réfrigérateur',
      'Bouilloire & plateau café/thé',
      'Coffre-fort sécurisé',
      'Fer & planche à repasser',
      'Armoire / Penderie',
      'Service d’étage',
    ],
  },
  {
    id: 'spaces_access',
    label: 'Espaces & Accès',
    items: [
      'Terrasse ou balcon privatif',
      'Vue jardin',
      'Accès piscine',
      'Parking privé sécurisé',
      'Accès rez-de-chaussée (PMR)',
      'Navette aéroport sur demande',
    ],
  },
] as const

export const ALL_PREDEFINED_ROOM_AMENITIES: readonly string[] =
  ROOM_AMENITY_GROUPS.flatMap((group) => group.items)

export const DEFAULT_NEW_ROOM_AMENITIES: readonly string[] = [
  'Climatisation Split',
  'Eau chaude permanente',
  'Moustiquaire',
  'Wi-Fi Fibre haut débit',
  'TV écran plat',
  'Douche à l’italienne',
  'Serviettes & produits d’accueil',
  'Petit-déjeuner inclus',
]

const LEGACY_AMENITY_MAP: Record<string, string> = {
  ac: 'Climatisation Split',
  climatisation: 'Climatisation Split',
  heating: 'Chauffage',
  chauffage: 'Chauffage',
  fan: 'Ventilateur silencieux',
  hot_water: 'Eau chaude permanente',
  mosquito_net: 'Moustiquaire',
  baby_crib: 'Couchette / Lit bébé disponible',
  crib: 'Couchette / Lit bébé disponible',
  extra_bed: 'Lit supplémentaire possible',
  bathtub: 'Baignoire',
  baignoire: 'Baignoire',
  shower: 'Douche à l’italienne',
  hairdryer: 'Sèche-cheveux',
  wifi: 'Wi-Fi Fibre haut débit',
  'wi-fi fibre': 'Wi-Fi Fibre haut débit',
  breakfast: 'Petit-déjeuner inclus',
  tv: 'TV écran plat',
  minibar: 'Mini-bar / Réfrigérateur',
  'mini-bar': 'Mini-bar / Réfrigérateur',
  kettle: 'Bouilloire & plateau café/thé',
  safe: 'Coffre-fort sécurisé',
  'coffre-fort': 'Coffre-fort sécurisé',
  iron: 'Fer & planche à repasser',
  desk: 'Bureau de travail',
  terrace: 'Terrasse ou balcon privatif',
  'terrasse privative': 'Terrasse ou balcon privatif',
  pool: 'Accès piscine',
  parking: 'Parking privé sécurisé',
  pmr: 'Accès rez-de-chaussée (PMR)',
  shuttle: 'Navette aéroport sur demande',
}

/**
 * Convertit un ancien code technique (ex. `ac`, `wifi`, `bathtub`) ou un libellé
 * existant vers son libellé français harmonisé.
 */
export function formatRoomAmenityLabel(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  const key = trimmed.toLowerCase()
  return LEGACY_AMENITY_MAP[key] ?? trimmed
}

/** Déduplique et normalise une liste d'équipements en conservant l'ordre. */
export function normalizeRoomAmenities(codes: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of codes) {
    const label = formatRoomAmenityLabel(raw)
    if (!label) continue
    const dedupeKey = label.toLowerCase()
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)
    result.push(label)
  }
  return result
}

/**
 * Regroupe les équipements sélectionnés d'une chambre selon les thèmes du catalogue
 * (les équipements personnalisés saisis par l'hôtel vont dans « Autres atouts »).
 */
export function groupAmenitiesForDisplay(
  amenities: readonly string[],
): Array<{ id: string; label: string; items: string[] }> {
  const normalized = normalizeRoomAmenities(amenities)
  const matchedSet = new Set<string>()
  const groups: Array<{ id: string; label: string; items: string[] }> = []

  for (const group of ROOM_AMENITY_GROUPS) {
    const groupLookup = new Set(group.items.map((item) => item.toLowerCase()))
    const present = normalized.filter((am) => {
      if (groupLookup.has(am.toLowerCase())) {
        matchedSet.add(am.toLowerCase())
        return true
      }
      return false
    })
    if (present.length > 0) {
      groups.push({ id: group.id, label: group.label, items: present })
    }
  }

  const customItems = normalized.filter(
    (am) => !matchedSet.has(am.toLowerCase()),
  )
  if (customItems.length > 0) {
    groups.push({ id: 'custom', label: 'Autres atouts', items: customItems })
  }

  return groups
}
