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
