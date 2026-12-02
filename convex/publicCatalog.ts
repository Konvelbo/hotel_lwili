import { v } from 'convex/values'
import { query } from './_generated/server'
import { findAvailableRoomsForStay } from './lib/occupancy'
import { calculateStayPricing } from './lib/booking/pricing'
import { getTodayInOuagadougou } from './lib/booking/dates'

/**
 * Récupère les informations publiques d'un hôtel à partir de son slug (ex: "lwili").
 * Ne retourne jamais `adminPortalSlug` ni aucun champ interne sensible.
 */
export const getHotelBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()

    if (!hotel || !hotel.isActive) return null

    return {
      _id: hotel._id,
      slug: hotel.slug,
      name: hotel.name,
      timezone: hotel.timezone,
      currency: hotel.currency,
      defaultLocale: hotel.defaultLocale,
      supportedLocales: hotel.supportedLocales,
      logoUrl: hotel.logoUrl,
      primaryColor: hotel.primaryColor,
      secondaryColor: hotel.secondaryColor,
      address: hotel.address,
      city: hotel.city,
      country: hotel.country,
      phone: hotel.phone,
      whatsappPhone: hotel.whatsappPhone,
      email: hotel.email,
      checkInTime: hotel.checkInTime,
      checkOutTime: hotel.checkOutTime,
      touristTaxPerNightXof: hotel.touristTaxPerNightXof,
      depositPercent: hotel.depositPercent,
      freeCancelHours: hotel.freeCancelHours,
      lateCancelPenaltyPct: hotel.lateCancelPenaltyPct,
      allowPayOnArrival: hotel.allowPayOnArrival,
      ctaConfigJson: hotel.ctaConfigJson,
    }
  },
})

/**
 * Recherche les types de chambres réellement disponibles sur `[checkIn, checkOut)`
 * pour un nombre d'adultes et d'enfants donné, avec devis complet en FCFA.
 */
export const searchAvailability = query({
  args: {
    hotelSlug: v.string(),
    checkIn: v.string(),
    checkOut: v.string(),
    adults: v.number(),
    children: v.number(),
  },
  handler: async (ctx, args) => {
    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', args.hotelSlug))
      .unique()

    if (!hotel || !hotel.isActive) return []

    const totalGuests = args.adults + args.children

    const [roomTypes, availableRooms, seasons, rates] = await Promise.all([
      ctx.db
        .query('roomTypes')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      findAvailableRoomsForStay(ctx, {
        hotelId: hotel._id,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
      }),
      ctx.db
        .query('seasons')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('rates')
        .withIndex('by_hotel_room_type', (q) => q.eq('hotelId', hotel._id))
        .collect(),
    ])

    const availableByType = new Map<string, number>()
    for (const room of availableRooms) {
      availableByType.set(
        room.roomTypeId,
        (availableByType.get(room.roomTypeId) ?? 0) + 1,
      )
    }

    const seasonRules = seasons.map((s) => ({
      id: s._id,
      name: s.name,
      startDate: s.startDate,
      endDate: s.endDate,
      priority: s.priority,
    }))

    const todayIso = getTodayInOuagadougou()

    const eligibleTypes = roomTypes
      .filter((rt) => {
        if (!rt.isPublished) return false
        if (args.adults > rt.maxAdults) return false
        if (args.children > rt.maxChildren) return false
        if (totalGuests > rt.maxOccupancy) return false
        return (availableByType.get(rt._id) ?? 0) > 0
      })
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

    return await Promise.all(
      eligibleTypes.map(async (rt) => {
        const typeRates = rates
          .filter((r) => r.roomTypeId === rt._id)
          .map((r) => ({
            seasonId: r.seasonId,
            weekdayPriceXof: r.weekdayPriceXof,
            weekendPriceXof: r.weekendPriceXof,
            minNights: r.minNights,
            longStayMinNights: r.longStayMinNights,
            longStayDiscountPct: r.longStayDiscountPct,
          }))

        const quote = calculateStayPricing({
          checkIn: args.checkIn,
          checkOut: args.checkOut,
          adults: args.adults,
          children: args.children,
          basePriceXof: rt.basePriceXof,
          seasons: seasonRules,
          rates: typeRates,
          touristTaxPerNightXof: hotel.touristTaxPerNightXof,
          depositPercent: hotel.depositPercent,
          todayIso,
        })

        const rawPhotos = await ctx.db
          .query('roomPhotos')
          .withIndex('by_room_type', (q) => q.eq('roomTypeId', rt._id))
          .collect()
        const resolvedPhotos = (
          await Promise.all(
            rawPhotos
              .slice()
              .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
              .map(async (p) => {
                const url = p.storageId
                  ? ((await ctx.storage.getUrl(p.storageId)) ?? p.url ?? '')
                  : (p.url ?? '')
                return url ? { url, isCover: p.isCover } : null
              }),
          )
        ).filter((p): p is { url: string; isCover: boolean } => p !== null)

        const coverPhoto =
          resolvedPhotos.find((p) => p.isCover) ?? resolvedPhotos[0]
        const orderedPhotoUrls = coverPhoto
          ? [
              coverPhoto.url,
              ...resolvedPhotos
                .filter((p) => p !== coverPhoto)
                .map((p) => p.url),
            ]
          : []
        const primaryUnit = availableRooms.find((r) => r.roomTypeId === rt._id)

        return {
          roomType: rt,
          floor: primaryUnit?.floor,
          roomNumber: primaryUnit?.roomNumber,
          coverImageUrl: coverPhoto?.url,
          photoUrls: orderedPhotoUrls,
          availableCount: availableByType.get(rt._id) ?? 0,
          quote,
        }
      }),
    )
  },
})

/**
 * Retourne en temps réel l'état d'occupation, les photos complètes (illimitées)
 * et la visibilité vitrine de chaque chambre individuelle (sans aucune donnée privée)
 * pour la page d'accueil et `/chambres`.
 */
export const getPublicRoomsStatus = query({
  args: { hotelSlug: v.string() },
  handler: async (ctx, { hotelSlug }) => {
    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', hotelSlug))
      .unique()

    if (!hotel || !hotel.isActive) return []

    const todayIso = getTodayInOuagadougou()

    const [roomTypes, rooms, rates, tonightLocks] = await Promise.all([
      ctx.db
        .query('roomTypes')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('rooms')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('rates')
        .withIndex('by_hotel_room_type', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('roomNights')
        .withIndex('by_hotel_night_active', (q) =>
          q
            .eq('hotelId', hotel._id)
            .eq('nightDate', todayIso)
            .eq('isActive', true),
        )
        .collect(),
    ])

    const tonightLockedRoomIds = new Set(tonightLocks.map((lock) => lock.roomId))

    const baseRateByTypeId = new Map<string, (typeof rates)[number]>()
    for (const rate of rates) {
      if (!rate.seasonId) {
        baseRateByTypeId.set(rate.roomTypeId, rate)
      }
    }

    // SÉCURITÉ : ne jamais exposer publiquement les chambres masquées/brouillons (`isPublished === false`)
    const sortedRoomTypes = roomTypes
      .filter((rt) => rt.isPublished)
      .slice()
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))

    return await Promise.all(
      sortedRoomTypes.map(async (rt) => {
        const units = rooms.filter((r) => r.roomTypeId === rt._id)
        const primaryUnit = units[0]
        const activeUnits = units.filter((r) => r.status === 'active')
        const availableNowCount = activeUnits.filter(
          (r) => !tonightLockedRoomIds.has(r._id),
        ).length
        const occupiedNowCount = units.filter(
          (r) => r.status === 'occupied' || tonightLockedRoomIds.has(r._id),
        ).length
        const baseRate = baseRateByTypeId.get(rt._id)

        const rawPhotos = await ctx.db
          .query('roomPhotos')
          .withIndex('by_room_type', (q) => q.eq('roomTypeId', rt._id))
          .collect()
        const resolvedPhotos = (
          await Promise.all(
            rawPhotos
              .slice()
              .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
              .map(async (p) => {
                const url = p.storageId
                  ? ((await ctx.storage.getUrl(p.storageId)) ?? p.url ?? '')
                  : (p.url ?? '')
                return url ? { url, isCover: p.isCover } : null
              }),
          )
        ).filter((p): p is { url: string; isCover: boolean } => p !== null)
        const coverPhoto =
          resolvedPhotos.find((p) => p.isCover) ?? resolvedPhotos[0]
        const orderedPhotoUrls = coverPhoto
          ? [
              coverPhoto.url,
              ...resolvedPhotos
                .filter((p) => p !== coverPhoto)
                .map((p) => p.url),
            ]
          : []

        // Pour une chambre individuelle (1:1), 1 unité disponible = 'available' (et non 'limited')
        const availabilityStatus: 'hidden' | 'taken' | 'limited' | 'available' =
          !rt.isPublished
            ? 'hidden'
            : availableNowCount === 0
              ? 'taken'
              : units.length > 1 && availableNowCount === 1
                ? 'limited'
                : 'available'

        return {
          slug: rt.slug,
          nameFr: rt.nameFr,
          category: rt.category,
          floor: primaryUnit?.floor,
          roomNumber: primaryUnit?.roomNumber,
          displayOrder: rt.displayOrder,
          descriptionFr: rt.descriptionFr,
          rulesFr: rt.rulesFr,
          bedConfigFr: rt.bedConfigFr,
          areaSqm: rt.areaSqm,
          maxAdults: rt.maxAdults,
          maxChildren: rt.maxChildren,
          maxOccupancy: rt.maxOccupancy,
          amenityCodes: rt.amenityCodes,
          breakfastIncluded: rt.breakfastIncluded,
          coverImageUrl: coverPhoto?.url,
          photoUrls: orderedPhotoUrls,
          basePriceXof: baseRate?.weekdayPriceXof ?? rt.basePriceXof,
          weekendPriceXof: baseRate?.weekendPriceXof ?? rt.basePriceXof,
          isPublished: rt.isPublished,
          totalRooms: units.length,
          availableNowCount,
          occupiedNowCount,
          availabilityStatus,
        }
      }),
    )
  },
})
