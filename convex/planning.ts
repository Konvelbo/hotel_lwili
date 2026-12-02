import { v } from 'convex/values'
import { query } from './_generated/server'
import { requireHotelRole } from './lib/auth'
import { addDaysIso, getTodayInOuagadougou } from './lib/booking/dates'

/**
 * Vue calendrier PUBLIQUE anonymisée pour la page `/calendrier` (`comp-542`).
 * - Inclut en temps réel toutes les réservations actives (`pending`, `confirmed`, `checked_in`),
 *   tous les blocages manuels (`blocks`) et les chambres publiées marquées manuellement
 *   occupées ou en maintenance aujourd'hui.
 * - Ne retourne JAMAIS le nom, téléphone, email ni les notes internes des clients.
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

    const todayIso = getTodayInOuagadougou()
    const tomorrowIso = addDaysIso(todayIso, 1)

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
    const coveredTodayRoomIds = new Set<string>()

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

        return bRooms
          .map((br) => {
            const room = roomMap.get(br.roomId)
            const rt = typeMap.get(br.roomTypeId)
            if (!rt || !rt.isPublished) return null

            if (b.checkIn <= todayIso && b.checkOut > todayIso) {
              coveredTodayRoomIds.add(br.roomId)
            }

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
              title: `${rt.nameFr} (${room?.roomNumber ?? ''}) — ${statusLabel}`,
              startDate: b.checkIn,
              endDate: b.checkOut,
              color,
              roomTypeSlug: rt.slug,
              roomNumber: room?.roomNumber ?? '',
              location: `${rt.nameFr} · ${room?.roomNumber ?? ''}`,
              status: b.status,
            }
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
      }),
    )

    const publicBlocks = blocks
      .filter((bl) => bl.startDate < args.toDate && bl.endDate > args.fromDate)
      .map((bl) => {
        const room = roomMap.get(bl.roomId)
        const rt = room ? typeMap.get(room.roomTypeId) : undefined
        if (!rt || !rt.isPublished) return null

        if (bl.startDate <= todayIso && bl.endDate > todayIso) {
          coveredTodayRoomIds.add(bl.roomId)
        }

        return {
          id: `block-${bl._id}`,
          title: `${rt.nameFr} (${room?.roomNumber ?? ''}) — Entretien`,
          startDate: bl.startDate,
          endDate: bl.endDate,
          color: 'violet' as const,
          roomTypeSlug: rt.slug,
          roomNumber: room?.roomNumber ?? '',
          location: `${rt.nameFr} · ${room?.roomNumber ?? ''}`,
          status: 'manual_block',
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)

    // Chambres publiées marquées manuellement Occupée ou Maintenance depuis Admin → Chambres
    const manualStatusTodayItems =
      todayIso < args.toDate && tomorrowIso > args.fromDate
        ? rooms
            .filter(
              (r) =>
                r.status !== 'active' && !coveredTodayRoomIds.has(r._id),
            )
            .map((r) => {
              const rt = typeMap.get(r.roomTypeId)
              if (!rt || !rt.isPublished) return null
              const isOccupied = r.status === 'occupied'
              return {
                id: `room-status-${r._id}-${todayIso}`,
                title: isOccupied
                  ? `${rt.nameFr} (${r.roomNumber}) — Occupé`
                  : `${rt.nameFr} (${r.roomNumber}) — Entretien`,
                startDate: todayIso,
                endDate: tomorrowIso,
                color: isOccupied ? ('sky' as const) : ('violet' as const),
                roomTypeSlug: rt.slug,
                roomNumber: r.roomNumber,
                location: `${rt.nameFr} · ${r.roomNumber}`,
                status: isOccupied ? 'room_occupied' : 'manual_block',
              }
            })
            .filter((item): item is NonNullable<typeof item> => item !== null)
        : []

    return [
      ...publicBookingItems.flat(),
      ...publicBlocks,
      ...manualStatusTodayItems,
    ]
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
