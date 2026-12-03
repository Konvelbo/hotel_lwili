import { internalMutation } from './_generated/server'
import {
  LWILI_EXTRAS_SEED,
  LWILI_HOTEL_SEED,
  LWILI_ROOM_TYPES_SEED,
} from './seedData'
import {
  generateAdminPortalSlug,
  generateIcalExportToken,
} from './lib/booking/bookingCode'

/**
 * Initialise de manière idempotente l'établissement pilote Résidence Hôtel Lwili,
 * ses types de chambres, ses 10 chambres physiques, ses tarifs, ses options et son
 * préfixe secret d'administration (Variante B).
 *
 * STRICTEMENT `internalMutation` : jamais exposée aux clients publics afin de ne
 * jamais révéler `adminPortalSlug` ni permettre un déclenchement anonyme.
 */
export const seedLwiliHotel = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', LWILI_HOTEL_SEED.slug))
      .unique()

    if (existing) {
      return {
        alreadySeeded: true,
        hotelId: existing._id,
        adminPortalSlug: existing.adminPortalSlug,
      }
    }

    const now = Date.now()
    const adminPortalSlug = generateAdminPortalSlug(LWILI_HOTEL_SEED.slug)

    const hotelId = await ctx.db.insert('hotels', {
      ...LWILI_HOTEL_SEED,
      adminPortalSlug,
      adminPortalRotatedAt: now,
      createdAt: now,
      updatedAt: now,
    })

    for (const rt of LWILI_ROOM_TYPES_SEED) {
      const roomTypeId = await ctx.db.insert('roomTypes', {
        hotelId,
        slug: rt.slug,
        nameFr: rt.nameFr,
        nameEn: rt.nameEn,
        category: rt.category,
        descriptionFr: rt.descriptionFr,
        descriptionEn: rt.descriptionEn,
        rulesFr: rt.rulesFr,
        rulesEn: rt.rulesFr,
        maxAdults: rt.maxAdults,
        maxChildren: rt.maxChildren,
        maxOccupancy: rt.maxOccupancy,
        areaSqm: rt.areaSqm,
        bedConfigFr: rt.bedConfigFr,
        bedConfigEn: rt.bedConfigEn,
        amenityCodes: rt.amenityCodes,
        basePriceXof: rt.basePriceXof,
        breakfastIncluded: rt.breakfastIncluded,
        displayOrder: rt.displayOrder,
        isPublished: true,
        createdAt: now,
        updatedAt: now,
      })

      await ctx.db.insert('rates', {
        hotelId,
        roomTypeId,
        weekdayPriceXof: rt.basePriceXof,
        weekendPriceXof: rt.weekendPriceXof,
        minNights: 1,
        longStayMinNights: 7,
        longStayDiscountPct: 10,
      })

      for (let i = 0; i < rt.photos.length; i++) {
        const photo = rt.photos[i]
        await ctx.db.insert('roomPhotos', {
          hotelId,
          roomTypeId,
          url: photo.url,
          altFr: photo.altFr,
          altEn: photo.altFr,
          sortOrder: i,
          isCover: photo.isCover,
        })
      }

      for (const physical of rt.rooms) {
        await ctx.db.insert('rooms', {
          hotelId,
          roomTypeId,
          roomNumber: physical.roomNumber,
          floor: physical.floor,
          status: 'active',
          housekeepingStatus: 'clean',
          icalExportToken: generateIcalExportToken(),
          createdAt: now,
          updatedAt: now,
        })
      }
    }

    for (const extra of LWILI_EXTRAS_SEED) {
      await ctx.db.insert('extrasCatalog', {
        hotelId,
        code: extra.code,
        labelFr: extra.labelFr,
        labelEn: extra.labelEn,
        pricingMode: extra.pricingMode,
        priceXof: extra.priceXof,
        isActive: true,
      })
    }

    return {
      alreadySeeded: false,
      hotelId,
      adminPortalSlug,
    }
  },
})

/**
 * Nettoie toutes les données de test/jeu opérationnelles de l'hôtel pour une mise en
 * production vierge, tout en préservant intégralement :
 * - la fiche `hotels` (sauf remise à zéro du compteur `invoiceSequence`)
 * - les catégories `roomTypes`, `roomPhotos`, `rates` et `extrasCatalog`
 * - les 10 chambres physiques `rooms` (remises à `status: 'active'` et `housekeepingStatus: 'clean'`)
 * - les comptes `users`, `memberships` et `staffAccessCodes` (aucun verrouillage de compte).
 *
 * STRICTEMENT `internalMutation` : invocable uniquement depuis le CLI / Dashboard Convex.
 */
export const purgeTestDataForProduction = internalMutation({
  args: {},
  handler: async (ctx) => {
    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', LWILI_HOTEL_SEED.slug))
      .unique()

    if (!hotel) {
      return { ok: false, reason: 'hotel_not_found' }
    }

    const hotelId = hotel._id
    const [
      bookings,
      bookingRooms,
      bookingExtras,
      roomNights,
      blocks,
      payments,
      guests,
      guestMessages,
      pricingEvents,
      seasons,
      notifications,
      auditLogs,
      rooms,
      rateLimits,
    ] = await Promise.all([
      ctx.db
        .query('bookings')
        .withIndex('by_hotel_checkin', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('bookingRooms')
        .withIndex('by_hotel_room', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('bookingExtras')
        .filter((q) => q.eq(q.field('hotelId'), hotelId))
        .collect(),
      ctx.db
        .query('roomNights')
        .withIndex('by_hotel_night_active', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('blocks')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('payments')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('guests')
        .withIndex('by_hotel_phone', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('guestMessages')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('pricingEvents')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('seasons')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('notifications')
        .filter((q) => q.eq(q.field('hotelId'), hotelId))
        .collect(),
      ctx.db
        .query('auditLogs')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('rooms')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db.query('rateLimits').collect(),
    ])

    // Supprime également les PDFs de factures de test stockés dans Convex Storage
    let deletedStorageFiles = 0
    for (const p of payments) {
      if (p.invoiceStorageId) {
        try {
          await ctx.storage.delete(p.invoiceStorageId)
          deletedStorageFiles += 1
        } catch {
          // ignore si déjà supprimé
        }
      }
    }

    for (const doc of [
      ...bookings,
      ...bookingRooms,
      ...bookingExtras,
      ...roomNights,
      ...blocks,
      ...payments,
      ...guests,
      ...guestMessages,
      ...pricingEvents,
      ...seasons,
      ...notifications,
      ...auditLogs,
      ...rateLimits,
    ]) {
      await ctx.db.delete(doc._id)
    }

    const now = Date.now()
    let roomsReset = 0
    for (const room of rooms) {
      if (room.status !== 'active' || room.housekeepingStatus !== 'clean') {
        await ctx.db.patch(room._id, {
          status: 'active',
          housekeepingStatus: 'clean',
          updatedAt: now,
        })
        roomsReset += 1
      }
    }

    await ctx.db.patch(hotelId, {
      invoiceSequence: 0,
      updatedAt: now,
    })

    return {
      ok: true,
      deleted: {
        bookings: bookings.length,
        bookingRooms: bookingRooms.length,
        bookingExtras: bookingExtras.length,
        roomNights: roomNights.length,
        blocks: blocks.length,
        payments: payments.length,
        deletedStorageFiles,
        guests: guests.length,
        guestMessages: guestMessages.length,
        pricingEvents: pricingEvents.length,
        seasons: seasons.length,
        notifications: notifications.length,
        auditLogs: auditLogs.length,
        rateLimits: rateLimits.length,
      },
      roomsReset,
      totalRoomsKept: rooms.length,
    }
  },
})
