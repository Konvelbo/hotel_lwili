import { v } from 'convex/values'
import { query } from './_generated/server'
import { requireHotelRole } from './lib/auth'

/**
 * Vue calendrier PUBLIQUE anonymisée pour la page `/calendrier` (`comp-542`).
 * Ne retourne JAMAIS le nom, téléphone, email ni les notes internes des clients.
 */
export const getPublicCalendarEvents = query({
  args: {
    hotelSlug: v.string(),
    fromDate: v.string(),
    toDate: v.string(),
  },
  handler: async (ctx, args) => {
    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', args.hotelSlug))
      .unique()

    if (!hotel || !hotel.isActive) return []

    const [rooms, roomTypes, bookings, blocks] = await Promise.all([
      ctx.db
        .query('rooms')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('roomTypes')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('bookings')
        .withIndex('by_hotel_checkin', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('blocks')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
    ])

    const roomMap = new Map(rooms.map((r) => [r._id, r]))
    const typeMap = new Map(roomTypes.map((rt) => [rt._id, rt]))

    const activeBookings = bookings.filter(
      (b) =>
        (b.status === 'pending' ||
          b.status === 'confirmed' ||
          b.status === 'checked_in') &&
        b.checkIn < args.toDate &&
        b.checkOut > args.fromDate,
    )

    const publicBookingItems = await Promise.all(
      activeBookings.map(async (b) => {
        const bRooms = await ctx.db
          .query('bookingRooms')
          .withIndex('by_booking', (q) => q.eq('bookingId', b._id))
          .collect()

        return bRooms.map((br) => {
          const room = roomMap.get(br.roomId)
          const rt = typeMap.get(br.roomTypeId)
          const statusLabel =
            b.status === 'pending' ? 'Option en cours' : 'Occupé'
          const color =
            b.status === 'pending'
              ? 'amber'
              : b.status === 'checked_in'
                ? 'sky'
                : 'emerald'

          return {
            id: `booking-${br._id}`,
            title: `${rt?.nameFr ?? 'Chambre'} (${room?.roomNumber ?? ''}) — ${statusLabel}`,
            startDate: b.checkIn,
            endDate: b.checkOut,
            color,
            roomTypeSlug: rt?.slug ?? 'all',
            roomNumber: room?.roomNumber ?? '',
            location: `${rt?.nameFr ?? 'Hébergement'} · ${room?.roomNumber ?? ''}`,
            status: b.status,
          }
        })
      }),
    )

    const publicBlocks = blocks
      .filter((bl) => bl.startDate < args.toDate && bl.endDate > args.fromDate)
      .map((bl) => {
        const room = roomMap.get(bl.roomId)
        const rt = room ? typeMap.get(room.roomTypeId) : undefined
        return {
          id: `block-${bl._id}`,
          title: `${rt?.nameFr ?? 'Chambre'} (${room?.roomNumber ?? ''}) — Entretien`,
          startDate: bl.startDate,
          endDate: bl.endDate,
          color: 'violet' as const,
          roomTypeSlug: rt?.slug ?? 'all',
          roomNumber: room?.roomNumber ?? '',
          location: `${rt?.nameFr ?? 'Hébergement'} · ${room?.roomNumber ?? ''}`,
          status: 'manual_block',
        }
      })

    return [...publicBookingItems.flat(), ...publicBlocks]
  },
})

/**
 * Vue calendrier & planning ADMIN complète (protégée par Clerk + rôle membership).
 */
export const getAdminPlanningData = query({
  args: {
    hotelId: v.id('hotels'),
    fromDate: v.string(),
    toDate: v.string(),
  },
  handler: async (ctx, args) => {
    await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const [rooms, roomTypes, bookings, blocks] = await Promise.all([
      ctx.db
        .query('rooms')
        .withIndex('by_hotel', (q) => q.eq('hotelId', args.hotelId))
        .collect(),
      ctx.db
        .query('roomTypes')
        .withIndex('by_hotel', (q) => q.eq('hotelId', args.hotelId))
        .collect(),
      ctx.db
        .query('bookings')
        .withIndex('by_hotel_checkin', (q) => q.eq('hotelId', args.hotelId))
        .collect(),
      ctx.db
        .query('blocks')
        .withIndex('by_hotel', (q) => q.eq('hotelId', args.hotelId))
        .collect(),
    ])

    const visibleBookings = bookings.filter(
      (b) => b.checkIn < args.toDate && b.checkOut > args.fromDate,
    )

    const enrichedBookings = await Promise.all(
      visibleBookings.map(async (b) => {
        const [guest, bookingRooms] = await Promise.all([
          ctx.db.get(b.guestId),
          ctx.db
            .query('bookingRooms')
            .withIndex('by_booking', (q) => q.eq('bookingId', b._id))
            .collect(),
        ])
        return { ...b, guest, bookingRooms }
      }),
    )

    const visibleBlocks = blocks.filter(
      (bl) => bl.startDate < args.toDate && bl.endDate > args.fromDate,
    )

    return {
      rooms,
      roomTypes,
      bookings: enrichedBookings,
      blocks: visibleBlocks,
    }
  },
})
