/**
 * Verrouillage atomique nuit par nuit (`roomNights`) garantissant l'anti-double réservation
 * au niveau du moteur ACID sérialisable de Convex.
 *
 * Règle métier :
 * - Intervalle semi-ouvert `[checkIn, checkOut)` : la nuit de départ est exclue.
 * - Toute mutation Convex qui lit puis insère dans l'index `by_room_night_active`
 *   est protégée par l'isolation sérialisable (SSI) : en cas d'accès concurrents
 *   sur la même chambre et les mêmes nuits, Convex rejette la seconde transaction.
 */

import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'
import { enumerateNights } from './booking/dates'

export interface AllocateRoomNightsParams {
  hotelId: Id<'hotels'>
  roomId: Id<'rooms'>
  checkIn: string
  checkOut: string
  kind: 'booking' | 'manual_block' | 'ical_block'
  bookingId?: Id<'bookings'>
  bookingRoomId?: Id<'bookingRooms'>
  blockId?: Id<'blocks'>
  icalEventId?: Id<'icalEvents'>
  /** Autorise la réallocation sur une chambre déjà marquée `occupied` (ex. prolongation d'un client déjà en séjour). */
  allowOccupiedRoom?: boolean
}

/**
 * Vérifie qu'aucune nuit de `[checkIn, checkOut)` n'est occupée pour cette chambre physique,
 * puis verrouille toutes les nuits dans la même transaction atomique.
 */
export async function allocateRoomNights(
  ctx: MutationCtx,
  params: AllocateRoomNightsParams,
): Promise<string[]> {
  const nights = enumerateNights(params.checkIn, params.checkOut)
  const room = await ctx.db.get(params.roomId)

  if (!room || room.hotelId !== params.hotelId) {
    throw new Error('Chambre introuvable pour cet établissement.')
  }

  const roomBlockedForBooking =
    params.kind === 'booking' &&
    room.status !== 'active' &&
    !(params.allowOccupiedRoom && room.status === 'occupied')

  if (roomBlockedForBooking) {
    throw new Error(
      `La chambre ${room.roomNumber} est actuellement indisponible (${room.status}).`,
    )
  }

  // 1) Lecture sérialisable de chaque nuit sur l'index composé
  for (const nightDate of nights) {
    const existing = await ctx.db
      .query('roomNights')
      .withIndex('by_room_night_active', (q) =>
        q
          .eq('roomId', params.roomId)
          .eq('nightDate', nightDate)
          .eq('isActive', true),
      )
      .first()

    if (existing) {
      throw new Error(
        `ROOM_CONFLICT: La chambre ${room.roomNumber} est déjà occupée ou bloquée pour la nuit du ${nightDate}.`,
      )
    }
  }

  // 2) Insertion atomique de chaque verrou nuit par nuit
  const now = Date.now()
  for (const nightDate of nights) {
    await ctx.db.insert('roomNights', {
      hotelId: params.hotelId,
      roomId: params.roomId,
      nightDate,
      kind: params.kind,
      bookingId: params.bookingId,
      bookingRoomId: params.bookingRoomId,
      blockId: params.blockId,
      icalEventId: params.icalEventId,
      isActive: true,
      createdAt: now,
    })
  }

  return nights
}

/** Libère toutes les nuits verrouillées d'une réservation (annulation, expiration, no-show). */
export async function releaseBookingRoomNights(
  ctx: MutationCtx,
  bookingId: Id<'bookings'>,
): Promise<number> {
  const locked = await ctx.db
    .query('roomNights')
    .withIndex('by_booking', (q) => q.eq('bookingId', bookingId))
    .collect()

  let released = 0
  for (const night of locked) {
    if (night.isActive) {
      await ctx.db.patch(night._id, { isActive: false })
      released += 1
    }
  }
  return released
}

/** Libère toutes les nuits verrouillées d'un blocage manuel. */
export async function releaseBlockRoomNights(
  ctx: MutationCtx,
  blockId: Id<'blocks'>,
): Promise<number> {
  const locked = await ctx.db
    .query('roomNights')
    .withIndex('by_block', (q) => q.eq('blockId', blockId))
    .collect()

  let released = 0
  for (const night of locked) {
    if (night.isActive) {
      await ctx.db.patch(night._id, { isActive: false })
      released += 1
    }
  }
  return released
}

/**
 * Retourne toutes les chambres physiques actives réellement libres sur l'intégralité
 * de l'intervalle `[checkIn, checkOut)` (aucune nuit bloquée ni réservée).
 */
export async function findAvailableRoomsForStay(
  ctx: QueryCtx | MutationCtx,
  params: {
    hotelId: Id<'hotels'>
    roomTypeId?: Id<'roomTypes'>
    checkIn: string
    checkOut: string
  },
): Promise<Doc<'rooms'>[]> {
  const nights = enumerateNights(params.checkIn, params.checkOut)

  const candidateRooms = params.roomTypeId
    ? await ctx.db
        .query('rooms')
        .withIndex('by_hotel_type', (q) =>
          q.eq('hotelId', params.hotelId).eq('roomTypeId', params.roomTypeId!),
        )
        .collect()
    : await ctx.db
        .query('rooms')
        .withIndex('by_hotel', (q) => q.eq('hotelId', params.hotelId))
        .collect()

  const activeRooms = candidateRooms.filter((r) => r.status === 'active')
  const occupiedRoomIds = new Set<string>()

  for (const nightDate of nights) {
    const locks = await ctx.db
      .query('roomNights')
      .withIndex('by_hotel_night_active', (q) =>
        q
          .eq('hotelId', params.hotelId)
          .eq('nightDate', nightDate)
          .eq('isActive', true),
      )
      .collect()

    for (const lock of locks) {
      occupiedRoomIds.add(lock.roomId)
    }
  }

  return activeRooms.filter((room) => !occupiedRoomIds.has(room._id))
}
