import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireHotelRole } from './lib/auth'
import { recordAuditLog } from './lib/audit'

/** Liste les saisons, tarifs et codes promo d'un hôtel. */
export const listRatesAndSeasons = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    await requireHotelRole(ctx, hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const [seasons, rates, promoCodes] = await Promise.all([
      ctx.db
        .query('seasons')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('rates')
        .withIndex('by_hotel_room_type', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('promoCodes')
        .withIndex('by_hotel_code', (q) => q.eq('hotelId', hotelId))
        .collect(),
    ])

    return { seasons, rates, promoCodes }
  },
})

/** Met à jour un tarif semaine / week-end / séjour minimum (entiers XOF). */
export const upsertRoomTypeRate = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomTypeId: v.id('roomTypes'),
    seasonId: v.optional(v.id('seasons')),
    weekdayPriceXof: v.number(),
    weekendPriceXof: v.number(),
    minNights: v.number(),
    longStayMinNights: v.optional(v.number()),
    longStayDiscountPct: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const roomType = await ctx.db.get(args.roomTypeId)
    if (!roomType || roomType.hotelId !== args.hotelId) {
      throw new Error('Catégorie de chambre introuvable pour cet établissement.')
    }

    if (args.seasonId) {
      const season = await ctx.db.get(args.seasonId)
      if (!season || season.hotelId !== args.hotelId) {
        throw new Error('Saison tarifaire introuvable pour cet établissement.')
      }
    }

    const weekday = Math.max(1000, Math.round(args.weekdayPriceXof))
    const weekend = Math.max(1000, Math.round(args.weekendPriceXof))
    const minNights = Math.max(1, Math.round(args.minNights))

    const existingList = await ctx.db
      .query('rates')
      .withIndex('by_hotel_room_type', (q) =>
        q.eq('hotelId', args.hotelId).eq('roomTypeId', args.roomTypeId),
      )
      .collect()

    const match = existingList.find((r) => r.seasonId === args.seasonId)

    if (match) {
      await ctx.db.patch(match._id, {
        weekdayPriceXof: weekday,
        weekendPriceXof: weekend,
        minNights,
        longStayMinNights: args.longStayMinNights,
        longStayDiscountPct: args.longStayDiscountPct,
      })

      if (!args.seasonId) {
        await ctx.db.patch(args.roomTypeId, {
          basePriceXof: weekday,
          updatedAt: Date.now(),
        })
      }

      await recordAuditLog(ctx, {
        hotelId: args.hotelId,
        actorUserId: user._id,
        entityType: 'rate',
        entityId: match._id,
        action: 'update_rate',
        before: match,
        after: { weekday, weekend, minNights },
      })

      return { rateId: match._id }
    }

    const rateId = await ctx.db.insert('rates', {
      hotelId: args.hotelId,
      roomTypeId: args.roomTypeId,
      seasonId: args.seasonId,
      weekdayPriceXof: weekday,
      weekendPriceXof: weekend,
      minNights,
      longStayMinNights: args.longStayMinNights,
      longStayDiscountPct: args.longStayDiscountPct,
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'rate',
      entityId: rateId,
      action: 'create_rate',
      after: { weekday, weekend, minNights },
    })

    return { rateId }
  },
})

/** Crée une saison ou un événement tarifaire (ex: FESPACO, SIAO). */
export const createSeason = mutation({
  args: {
    hotelId: v.id('hotels'),
    name: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    priority: v.number(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    if (args.endDate < args.startDate) {
      throw new Error('La date de fin de saison doit être >= à la date de début.')
    }

    const seasonId = await ctx.db.insert('seasons', {
      hotelId: args.hotelId,
      name: args.name.trim(),
      startDate: args.startDate,
      endDate: args.endDate,
      priority: Math.round(args.priority),
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'season',
      entityId: seasonId,
      action: 'create_season',
      after: args,
    })

    return { seasonId }
  },
})

/** Supprime une saison tarifaire et ses tarifs spécifiques associés. */
export const deleteSeason = mutation({
  args: {
    hotelId: v.id('hotels'),
    seasonId: v.id('seasons'),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const season = await ctx.db.get(args.seasonId)
    if (!season || season.hotelId !== args.hotelId) {
      throw new Error('Saison tarifaire introuvable.')
    }

    const seasonRates = await ctx.db
      .query('rates')
      .withIndex('by_season', (q) => q.eq('seasonId', args.seasonId))
      .collect()
    for (const r of seasonRates) {
      await ctx.db.delete(r._id)
    }

    await ctx.db.delete(args.seasonId)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'season',
      entityId: args.seasonId,
      action: 'delete_season',
      before: { name: season.name, startDate: season.startDate, endDate: season.endDate },
    })

    return { ok: true }
  },
})
