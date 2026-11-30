/**
 * Logique pure de disponibilité et détection de conflit sur les nuits occupées.
 * Partagée entre les requêtes Convex, le frontend et les tests Vitest.
 */

import { enumerateNights } from './dates'

export interface RoomRecordLike {
  id: string
  roomTypeId: string
  roomNumber: string
  status: 'active' | 'occupied' | 'maintenance' | 'out_of_service'
}

export interface ActiveNightLockLike {
  roomId: string
  nightDate: string
  isActive: boolean
}

/**
 * Vérifie si une chambre physique donnée est libre sur toutes les nuits `[checkIn, checkOut)`.
 */
export function isRoomAvailableForNights(
  room: RoomRecordLike,
  activeLocks: readonly ActiveNightLockLike[],
  checkIn: string,
  checkOut: string,
): boolean {
  if (room.status !== 'active') return false

  const requestedNights = new Set(enumerateNights(checkIn, checkOut))

  for (const lock of activeLocks) {
    if (
      lock.isActive &&
      lock.roomId === room.id &&
      requestedNights.has(lock.nightDate)
    ) {
      return false
    }
  }

  return true
}

/**
 * Filtre les chambres physiques réellement disponibles sur `[checkIn, checkOut)`.
 */
export function filterAvailableRooms<T extends RoomRecordLike>(
  rooms: readonly T[],
  activeLocks: readonly ActiveNightLockLike[],
  checkIn: string,
  checkOut: string,
  roomTypeId?: string,
): T[] {
  const requestedNights = new Set(enumerateNights(checkIn, checkOut))
  const occupiedRoomIds = new Set<string>()

  for (const lock of activeLocks) {
    if (lock.isActive && requestedNights.has(lock.nightDate)) {
      occupiedRoomIds.add(lock.roomId)
    }
  }

  return rooms.filter((room) => {
    if (room.status !== 'active') return false
    if (roomTypeId && room.roomTypeId !== roomTypeId) return false
    return !occupiedRoomIds.has(room.id)
  })
}

/**
 * Simule une allocation atomique en mémoire (utilisé par les tests unitaires
 * et vérifications pré-soumission pour garantir zéro double réservation).
 */
export function tryAllocateRoomNightsInMemory(
  room: RoomRecordLike,
  existingLocks: ActiveNightLockLike[],
  checkIn: string,
  checkOut: string,
): { ok: true; addedLocks: ActiveNightLockLike[] } | { ok: false; conflictNight: string } {
  if (room.status !== 'active') {
    return { ok: false, conflictNight: checkIn }
  }

  const nights = enumerateNights(checkIn, checkOut)
  for (const nightDate of nights) {
    const clash = existingLocks.find(
      (lock) =>
        lock.isActive &&
        lock.roomId === room.id &&
        lock.nightDate === nightDate,
    )
    if (clash) {
      return { ok: false, conflictNight: nightDate }
    }
  }

  const addedLocks: ActiveNightLockLike[] = nights.map((nightDate) => ({
    roomId: room.id,
    nightDate,
    isActive: true,
  }))
  existingLocks.push(...addedLocks)

  return { ok: true, addedLocks }
}
