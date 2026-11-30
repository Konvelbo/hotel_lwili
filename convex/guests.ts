import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireHotelRole } from './lib/auth'

/** Liste les fiches clients d'un hôtel avec le nombre de séjours et le total dépensé XOF. */
export const listGuestsWithHistory = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    await requireHotelRole(ctx, hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const [guests, bookings] = await Promise.all([
      ctx.db
        .query('guests')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('bookings')
        .withIndex('by_hotel_checkin', (q) => q.eq('hotelId', hotelId))
        .collect(),
    ])

    return guests.map((guest) => {
      const guestBookings = bookings.filter((b) => b.guestId === guest._id)
      const validBookings = guestBookings.filter(
        (b) => b.status !== 'cancelled' && b.status !== 'expired',
      )
      const totalSpentXof = validBookings.reduce((sum, b) => sum + b.totalXof, 0)
      const sortedCheckIns = guestBookings.map((b) => b.checkIn).sort()
      const lastStayDate =
        sortedCheckIns.length > 0
          ? sortedCheckIns[sortedCheckIns.length - 1]
          : undefined

      return {
        ...guest,
        staysCount: validBookings.length,
        totalSpentXof,
        lastStayDate,
      }
    })
  },
})

/** Met à jour les notes internes d'une fiche client. */
export const updateGuestNotes = mutation({
  args: {
    hotelId: v.id('hotels'),
    guestId: v.id('guests'),
    notes: v.string(),
  },
  handler: async (ctx, args) => {
    await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const guest = await ctx.db.get(args.guestId)
    if (!guest || guest.hotelId !== args.hotelId) {
      throw new Error('Fiche client introuvable.')
    }

    await ctx.db.patch(guest._id, {
      notes: args.notes.trim(),
      updatedAt: Date.now(),
    })

    return { ok: true }
  },
})
