import { describe, expect, it } from 'vitest'
import {
  ALL_PREDEFINED_ROOM_AMENITIES,
  formatRoomAmenityLabel,
  groupAmenitiesForDisplay,
  normalizeRoomAmenities,
} from '../src/lib/booking/room-amenities'
import {
  computePingPongStep,
  computeProgressSegments,
} from '../src/components/ui/room-auto-photo-carousel'
import {
  applyLiveStatusToExperienceItems,
  type PublicRoomTypeStatus,
} from '../src/lib/booking/use-public-room-status'

describe('Catalogue enrichi des équipements de chambre', () => {
  it('inclut bien la baignoire, la couchette bébé et le chauffage', () => {
    expect(ALL_PREDEFINED_ROOM_AMENITIES).toContain('Baignoire')
    expect(ALL_PREDEFINED_ROOM_AMENITIES).toContain(
      'Couchette / Lit bébé disponible',
    )
    expect(ALL_PREDEFINED_ROOM_AMENITIES).toContain('Chauffage')
    expect(ALL_PREDEFINED_ROOM_AMENITIES.length).toBeGreaterThanOrEqual(30)
  })

  it('normalise et déduplique les anciens codes techniques et libellés', () => {
    expect(formatRoomAmenityLabel('bathtub')).toBe('Baignoire')
    expect(formatRoomAmenityLabel('heating')).toBe('Chauffage')
    expect(formatRoomAmenityLabel('baby_crib')).toBe(
      'Couchette / Lit bébé disponible',
    )

    const normalized = normalizeRoomAmenities([
      'ac',
      'Climatisation Split',
      'bathtub',
      'Baignoire',
      '  Jacuzzi privatif  ',
    ])
    expect(normalized).toEqual([
      'Climatisation Split',
      'Baignoire',
      'Jacuzzi privatif',
    ])
  })

  it('regroupe proprement les équipements par thème et conserve les ajouts personnalisés', () => {
    const grouped = groupAmenitiesForDisplay([
      'Baignoire',
      'Chauffage',
      'Couchette / Lit bébé disponible',
      'Machine Nespresso',
    ])
    const ids = grouped.map((g) => g.id)
    expect(ids).toContain('climate_comfort')
    expect(ids).toContain('bedding_family')
    expect(ids).toContain('bathroom_hygiene')
    expect(ids).toContain('custom')
    expect(grouped.find((g) => g.id === 'custom')?.items).toEqual([
      'Machine Nespresso',
    ])
  })
})

describe('Défilement automatique en avancée et recul (ping-pong)', () => {
  it('fait aller-retour proprement sur 4 photos sans saut brutal', () => {
    const visited: number[] = [0]
    let idx = 0
    let dir: 1 | -1 = 1
    for (let step = 0; step < 8; step++) {
      const next = computePingPongStep(idx, dir, 4)
      idx = next.nextIndex
      dir = next.nextDirection
      visited.push(idx)
    }
    expect(visited).toEqual([0, 1, 2, 3, 2, 1, 0, 1, 2])
  })

  it('gère 1, 2 et 15 photos sans jamais sortir des bornes', () => {
    expect(computePingPongStep(0, 1, 1)).toEqual({
      nextIndex: 0,
      nextDirection: 1,
    })
    expect(computePingPongStep(0, 1, 2)).toEqual({
      nextIndex: 1,
      nextDirection: -1,
    })
    expect(computePingPongStep(1, -1, 2)).toEqual({
      nextIndex: 0,
      nextDirection: 1,
    })

    let idx = 0
    let dir: 1 | -1 = 1
    for (let step = 0; step < 40; step++) {
      const next = computePingPongStep(idx, dir, 15)
      expect(next.nextIndex).toBeGreaterThanOrEqual(0)
      expect(next.nextIndex).toBeLessThan(15)
      idx = next.nextIndex
      dir = next.nextDirection
    }
  })
})

describe('Synchronisation vitrine 1 chambre = 1 fiche et photos illimitées', () => {
  it('conserve toutes les photos sans limite et trie par displayOrder', () => {
    const twelvePhotos = Array.from(
      { length: 12 },
      (_, i) => `/images/photo-${i + 1}.webp`,
    )
    const map = new Map<string, PublicRoomTypeStatus>([
      [
        'bungalow-2',
        {
          slug: 'bungalow-2',
          nameFr: 'Bungalow n°2',
          category: 'signature',
          floor: 'Jardin',
          displayOrder: 2,
          basePriceXof: 48000,
          weekendPriceXof: 52000,
          isPublished: true,
          totalRooms: 1,
          availableNowCount: 1,
          occupiedNowCount: 0,
          availabilityStatus: 'available',
          coverImageUrl: twelvePhotos[0],
          photoUrls: twelvePhotos,
          amenityCodes: ['Baignoire', 'Chauffage'],
        },
      ],
      [
        'bungalow-1',
        {
          slug: 'bungalow-1',
          nameFr: 'Bungalow n°1',
          category: 'signature',
          floor: 'Jardin',
          displayOrder: 1,
          basePriceXof: 48000,
          weekendPriceXof: 52000,
          isPublished: true,
          totalRooms: 1,
          availableNowCount: 0,
          occupiedNowCount: 1,
          availabilityStatus: 'taken',
          coverImageUrl: '/images/b1.webp',
          photoUrls: ['/images/b1.webp', '/images/b1-2.webp'],
          amenityCodes: ['Couchette / Lit bébé disponible'],
        },
      ],
      [
        'bungalow-cache',
        {
          slug: 'bungalow-cache',
          nameFr: 'Bungalow Masqué',
          category: 'signature',
          floor: 'Jardin',
          displayOrder: 3,
          basePriceXof: 48000,
          weekendPriceXof: 52000,
          isPublished: false,
          totalRooms: 1,
          availableNowCount: 1,
          occupiedNowCount: 0,
          availabilityStatus: 'hidden',
        },
      ],
    ])

    const items = applyLiveStatusToExperienceItems([], map, 'signature')
    expect(items.map((i) => i.id)).toEqual(['bungalow-1', 'bungalow-2'])
    expect(items[1].photos).toHaveLength(12)
    expect(items[0].availabilityStatus).toBe('taken')
  })
})

describe('Indicateurs rectangulaires animés (max 3 rectangles)', () => {
  it('retourne 0 segment pour 1 photo, 2 pour 2 photos et 3 pour 3 photos', () => {
    expect(computeProgressSegments(0, 1)).toEqual([])
    expect(computeProgressSegments(1, 2).map((s) => s.state)).toEqual([
      'completed',
      'active',
    ])
    expect(computeProgressSegments(1, 3).map((s) => s.state)).toEqual([
      'completed',
      'active',
      'upcoming',
    ])
  })

  it('conserve exactement 3 rectangles en fenêtre glissante pour 10+ photos', () => {
    const start = computeProgressSegments(0, 12)
    expect(start).toHaveLength(3)
    expect(start.map((s) => s.state)).toEqual(['active', 'upcoming', 'upcoming'])

    const middle = computeProgressSegments(5, 12)
    expect(middle).toHaveLength(3)
    expect(middle.map((s) => s.state)).toEqual([
      'completed',
      'active',
      'upcoming',
    ])

    const end = computeProgressSegments(11, 12)
    expect(end).toHaveLength(3)
    expect(end.map((s) => s.state)).toEqual([
      'completed',
      'completed',
      'active',
    ])
  })
})
