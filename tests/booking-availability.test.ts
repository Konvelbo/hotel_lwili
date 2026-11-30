import { describe, expect, it } from 'vitest'
import {
  type ActiveNightLockLike,
  type RoomRecordLike,
  filterAvailableRooms,
  isRoomAvailableForNights,
  tryAllocateRoomNightsInMemory,
} from '../convex/lib/booking/availability'

const SAMPLE_ROOMS: RoomRecordLike[] = [
  { id: 'room-b01', roomTypeId: 'bungalow', roomNumber: 'B01', status: 'active' },
  { id: 'room-b02', roomTypeId: 'bungalow', roomNumber: 'B02', status: 'active' },
  {
    id: 'room-b03',
    roomTypeId: 'bungalow',
    roomNumber: 'B03',
    status: 'maintenance',
  },
  { id: 'room-s01', roomTypeId: 'suite', roomNumber: 'S01', status: 'active' },
]

describe('Disponibilité & garantie anti-double réservation', () => {
  it('exclut les chambres en maintenance et les chambres déjà verrouillées', () => {
    const locks: ActiveNightLockLike[] = [
      { roomId: 'room-b01', nightDate: '2026-12-11', isActive: true },
    ]

    const freeBungalows = filterAvailableRooms(
      SAMPLE_ROOMS,
      locks,
      '2026-12-10',
      '2026-12-13',
      'bungalow',
    )

    expect(freeBungalows.map((r) => r.roomNumber)).toEqual(['B02'])
  })

  it('bloque toute double réservation sur la même chambre et autorise le séjour contigu dès le départ', () => {
    const locks: ActiveNightLockLike[] = []
    const b01 = SAMPLE_ROOMS[0]

    // 1ère réservation : nuits du 10 et du 11
    const first = tryAllocateRoomNightsInMemory(
      b01,
      locks,
      '2026-12-10',
      '2026-12-12',
    )
    expect(first.ok).toBe(true)

    // Tentative concurrente chevauchante : du 11 au 13 -> REFUSÉE sur la nuit du 11
    const overlapping = tryAllocateRoomNightsInMemory(
      b01,
      locks,
      '2026-12-11',
      '2026-12-13',
    )
    expect(overlapping).toEqual({ ok: false, conflictNight: '2026-12-11' })

    // Séjour contigu démarrant exactement le 12 (date de départ de la 1ère) -> AUTORISÉ
    const adjacent = tryAllocateRoomNightsInMemory(
      b01,
      locks,
      '2026-12-12',
      '2026-12-14',
    )
    expect(adjacent.ok).toBe(true)
  })

  it('rend immédiatement la chambre disponible dès que les verrous sont désactivés (annulation/expiration)', () => {
    const locks: ActiveNightLockLike[] = [
      { roomId: 'room-s01', nightDate: '2026-12-20', isActive: true },
      { roomId: 'room-s01', nightDate: '2026-12-21', isActive: true },
    ]
    const s01 = SAMPLE_ROOMS[3]

    expect(
      isRoomAvailableForNights(s01, locks, '2026-12-20', '2026-12-22'),
    ).toBe(false)

    // Simulation de releaseBookingRoomNights (isActive = false)
    for (const lock of locks) lock.isActive = false

    expect(
      isRoomAvailableForNights(s01, locks, '2026-12-20', '2026-12-22'),
    ).toBe(true)
  })
})
