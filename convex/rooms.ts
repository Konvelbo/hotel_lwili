import { v } from 'convex/values'
import { internalMutation, mutation, query } from './_generated/server'
import { requireHotelRole } from './lib/auth'
import { recordAuditLog } from './lib/audit'
import { generateIcalExportToken } from './lib/booking/bookingCode'
import { INDIVIDUAL_ROOM_DEFAULTS_BY_NUMBER } from './seedData'

function slugifyRoomName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return base || `chambre-${Date.now().toString(36)}`
}

/**
 * Génère automatiquement un code de chambre court et unique (ex. B04, S03, C04)
 * à partir du nom saisi (« Bungalow n°4 ») sans obliger le gérant à gérer des codes techniques.
 */
function generateUniqueRoomCode(
  nameFr: string,
  existingNumbers: Set<string>,
): string {
  const normalized = nameFr
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
  const prefix = normalized.includes('BUNGALOW')
    ? 'B'
    : normalized.includes('SUITE')
      ? 'S'
      : normalized.includes('TWIN')
        ? 'T'
        : normalized.includes('PAVILLON')
          ? 'P'
          : 'C'

  const digitMatch = normalized.match(/\d+/)
  if (digitMatch) {
    const num = Number(digitMatch[0])
    if (Number.isFinite(num) && num > 0 && num < 1000) {
      const candidate = `${prefix}${String(num).padStart(2, '0')}`
      if (!existingNumbers.has(candidate)) {
        return candidate
      }
    }
  }

  for (let i = 1; i <= 999; i++) {
    const candidate = `${prefix}${String(i).padStart(2, '0')}`
    if (!existingNumbers.has(candidate)) {
      return candidate
    }
  }
  return `CH${Date.now().toString(36).slice(-4).toUpperCase()}`
}

const roomPhotoInputValidator = v.object({
  storageId: v.optional(v.id('_storage')),
  url: v.optional(v.string()),
  altFr: v.string(),
  isCover: v.boolean(),
})

/** Liste complète des types de chambres et chambres physiques pour l'admin. */
export const listHotelRooms = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    await requireHotelRole(ctx, hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const [roomTypes, rooms] = await Promise.all([
      ctx.db
        .query('roomTypes')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('rooms')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
    ])

    return { roomTypes, rooms }
  },
})

/** Met à jour l'état de ménage d'une chambre physique (sale / propre / inspectée). */
export const updateHousekeepingStatus = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomId: v.id('rooms'),
    housekeepingStatus: v.union(
      v.literal('dirty'),
      v.literal('clean'),
      v.literal('inspected'),
    ),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const room = await ctx.db.get(args.roomId)
    if (!room || room.hotelId !== args.hotelId) {
      throw new Error('Chambre introuvable pour cet établissement.')
    }

    await ctx.db.patch(room._id, {
      housekeepingStatus: args.housekeepingStatus,
      updatedAt: Date.now(),
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'room',
      entityId: room._id,
      action: 'update_housekeeping',
      before: { housekeepingStatus: room.housekeepingStatus },
      after: { housekeepingStatus: args.housekeepingStatus },
    })

    return { ok: true }
  },
})

/** Crée une chambre physique rattachée à un type (gérant / super-admin uniquement). */
export const createPhysicalRoom = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomTypeId: v.id('roomTypes'),
    roomNumber: v.string(),
    floor: v.string(),
    notes: v.optional(v.string()),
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

    const existing = await ctx.db
      .query('rooms')
      .withIndex('by_hotel', (q) =>
        q.eq('hotelId', args.hotelId).eq('roomNumber', args.roomNumber.trim()),
      )
      .first()

    if (existing) {
      throw new Error(`Le numéro de chambre ${args.roomNumber} existe déjà.`)
    }

    const now = Date.now()
    const roomId = await ctx.db.insert('rooms', {
      hotelId: args.hotelId,
      roomTypeId: args.roomTypeId,
      roomNumber: args.roomNumber.trim(),
      floor: args.floor.trim() || 'RDC',
      status: 'active',
      housekeepingStatus: 'clean',
      icalExportToken: generateIcalExportToken(),
      notes: args.notes,
      createdAt: now,
      updatedAt: now,
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'room',
      entityId: roomId,
      action: 'create_room',
      after: { roomNumber: args.roomNumber.trim(), floor: args.floor },
    })

    return { roomId }
  },
})

/** Met à jour le statut opérationnel d'une chambre (libre / prise / maintenance / hors service). */
export const updateRoomOperationalStatus = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomId: v.id('rooms'),
    status: v.union(
      v.literal('active'),
      v.literal('occupied'),
      v.literal('maintenance'),
      v.literal('out_of_service'),
    ),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const room = await ctx.db.get(args.roomId)
    if (!room || room.hotelId !== args.hotelId) {
      throw new Error('Chambre introuvable.')
    }

    await ctx.db.patch(room._id, {
      status: args.status,
      updatedAt: Date.now(),
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'room',
      entityId: room._id,
      action: 'update_room_status',
      before: { status: room.status },
      after: { roomNumber: room.roomNumber, status: args.status },
    })

    return { ok: true }
  },
})

/**
 * Marque toutes les chambres opérationnelles d'une catégorie comme prises (occupées)
 * ou les libère en un clic (reflété immédiatement sur la page de présentation).
 */
export const setRoomTypeOccupancy = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomTypeId: v.id('roomTypes'),
    occupied: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const roomType = await ctx.db.get(args.roomTypeId)
    if (!roomType || roomType.hotelId !== args.hotelId) {
      throw new Error('Catégorie de chambre introuvable.')
    }

    const rooms = await ctx.db
      .query('rooms')
      .withIndex('by_hotel_type', (q) =>
        q.eq('hotelId', args.hotelId).eq('roomTypeId', args.roomTypeId),
      )
      .collect()

    const targetStatus = args.occupied ? 'occupied' : 'active'
    const now = Date.now()
    let updatedCount = 0

    for (const room of rooms) {
      if (room.status === 'maintenance' || room.status === 'out_of_service') {
        continue
      }
      if (room.status !== targetStatus) {
        await ctx.db.patch(room._id, {
          status: targetStatus,
          updatedAt: now,
        })
        updatedCount += 1
      }
    }

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'roomType',
      entityId: roomType._id,
      action: args.occupied ? 'mark_category_occupied' : 'mark_category_free',
      after: {
        slug: roomType.slug,
        nameFr: roomType.nameFr,
        updatedCount,
        status: targetStatus,
      },
    })

    return { ok: true, updatedCount }
  },
})

/**
 * Affiche ou retire complètement une catégorie de chambres de la page de présentation
 * publique (accueil + /chambres + moteur de réservation).
 */
export const setRoomTypePublished = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomTypeId: v.id('roomTypes'),
    isPublished: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const roomType = await ctx.db.get(args.roomTypeId)
    if (!roomType || roomType.hotelId !== args.hotelId) {
      throw new Error('Catégorie de chambre introuvable.')
    }

    await ctx.db.patch(roomType._id, {
      isPublished: args.isPublished,
      updatedAt: Date.now(),
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'roomType',
      entityId: roomType._id,
      action: args.isPublished ? 'publish_room_type' : 'hide_room_type',
      before: { isPublished: roomType.isPublished },
      after: { nameFr: roomType.nameFr, isPublished: args.isPublished },
    })

    return { ok: true }
  },
})

/** Génère une URL signée Convex Storage pour uploader une photo de chambre. */
export const generateRoomPhotoUploadUrl = mutation({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    await requireHotelRole(ctx, hotelId, ['manager', 'super_admin'])
    return await ctx.storage.generateUploadUrl()
  },
})

/**
 * Crée une nouvelle chambre individuelle complète (1 chambre = 1 fiche autonome :
 * nom, emplacement, description, galerie photos illimitée Convex Storage, tarifs semaine/week-end
 * et équipements) en une seule transaction ACID.
 */
export const createRoomWithDetails = mutation({
  args: {
    hotelId: v.id('hotels'),
    nameFr: v.string(),
    category: v.string(),
    descriptionFr: v.string(),
    rulesFr: v.optional(v.string()),
    bedConfigFr: v.optional(v.string()),
    areaSqm: v.optional(v.number()),
    maxAdults: v.number(),
    maxChildren: v.number(),
    maxOccupancy: v.number(),
    weekdayPriceXof: v.number(),
    weekendPriceXof: v.number(),
    breakfastIncluded: v.boolean(),
    amenityCodes: v.array(v.string()),
    isPublished: v.boolean(),
    floor: v.optional(v.string()),
    roomNumber: v.optional(v.string()),
    initialRooms: v.optional(
      v.array(
        v.object({
          roomNumber: v.string(),
          floor: v.string(),
          notes: v.optional(v.string()),
        }),
      ),
    ),
    photos: v.array(roomPhotoInputValidator),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const cleanName = args.nameFr.trim()
    if (cleanName.length < 2) {
      throw new Error('Le nom de la chambre est requis.')
    }

    const allHotelRooms = await ctx.db
      .query('rooms')
      .withIndex('by_hotel', (q) => q.eq('hotelId', args.hotelId))
      .collect()
    const existingNumbers = new Set(
      allHotelRooms.map((r) => r.roomNumber.trim().toUpperCase()),
    )

    let cleanUnits = (args.initialRooms ?? [])
      .map((u) => ({
        roomNumber: u.roomNumber.trim().toUpperCase(),
        floor: u.floor.trim() || args.floor?.trim() || 'Jardin',
        notes: u.notes?.trim() || undefined,
      }))
      .filter((u) => u.roomNumber.length > 0)

    if (cleanUnits.length === 0) {
      const requestedCode = args.roomNumber?.trim().toUpperCase()
      const generatedCode =
        requestedCode && requestedCode.length > 0
          ? requestedCode
          : generateUniqueRoomCode(cleanName, existingNumbers)
      cleanUnits = [
        {
          roomNumber: generatedCode,
          floor: args.floor?.trim() || 'Jardin',
          notes: undefined,
        },
      ]
    }

    const seenInPayload = new Set<string>()
    for (const unit of cleanUnits) {
      if (seenInPayload.has(unit.roomNumber)) {
        throw new Error(`Le code interne ${unit.roomNumber} est en double.`)
      }
      seenInPayload.add(unit.roomNumber)

      if (existingNumbers.has(unit.roomNumber)) {
        throw new Error(`Le code de chambre ${unit.roomNumber} existe déjà.`)
      }
    }

    const existingTypes = await ctx.db
      .query('roomTypes')
      .withIndex('by_hotel', (q) => q.eq('hotelId', args.hotelId))
      .collect()

    const baseSlug = slugifyRoomName(cleanName)
    let slug = baseSlug
    let suffix = 2
    while (existingTypes.some((rt) => rt.slug === slug)) {
      slug = `${baseSlug}-${suffix}`
      suffix += 1
    }

    const weekdayPrice = Math.max(5000, Math.round(args.weekdayPriceXof))
    const weekendPrice = Math.max(5000, Math.round(args.weekendPriceXof))
    const maxAdults = Math.max(1, Math.min(10, Math.round(args.maxAdults)))
    const maxChildren = Math.max(0, Math.min(6, Math.round(args.maxChildren)))
    const maxOccupancy = Math.max(
      maxAdults,
      Math.min(12, Math.round(args.maxOccupancy)),
    )
    const now = Date.now()
    const maxDisplayOrder = existingTypes.reduce(
      (max, rt) => Math.max(max, rt.displayOrder),
      0,
    )

    const roomTypeId = await ctx.db.insert('roomTypes', {
      hotelId: args.hotelId,
      slug,
      nameFr: cleanName,
      nameEn: cleanName,
      category: args.category.trim() || 'signature',
      descriptionFr: args.descriptionFr.trim(),
      descriptionEn: args.descriptionFr.trim(),
      rulesFr: args.rulesFr?.trim() || undefined,
      rulesEn: args.rulesFr?.trim() || undefined,
      maxAdults,
      maxChildren,
      maxOccupancy,
      areaSqm:
        args.areaSqm && Number.isFinite(args.areaSqm)
          ? Math.max(10, Math.round(args.areaSqm))
          : 30,
      bedConfigFr: args.bedConfigFr?.trim() || '1 Lit Double Grand Confort',
      bedConfigEn: args.bedConfigFr?.trim() || '1 Lit Double Grand Confort',
      amenityCodes: args.amenityCodes
        .map((c) => c.trim())
        .filter((c) => c.length > 0),
      basePriceXof: weekdayPrice,
      breakfastIncluded: args.breakfastIncluded,
      displayOrder: maxDisplayOrder + 1,
      isPublished: args.isPublished,
      createdAt: now,
      updatedAt: now,
    })

    // Tarif par défaut semaine / week-end
    await ctx.db.insert('rates', {
      hotelId: args.hotelId,
      roomTypeId,
      weekdayPriceXof: weekdayPrice,
      weekendPriceXof: weekendPrice,
      minNights: 1,
      longStayMinNights: 7,
      longStayDiscountPct: 10,
    })

    // Enregistrement des photos (storageId Convex ou URL)
    const validPhotos = args.photos.filter((p) => p.storageId || p.url)
    const hasExplicitCover = validPhotos.some((p) => p.isCover)
    for (let i = 0; i < validPhotos.length; i++) {
      const p = validPhotos[i]
      await ctx.db.insert('roomPhotos', {
        hotelId: args.hotelId,
        roomTypeId,
        storageId: p.storageId,
        url: p.url,
        altFr: p.altFr.trim() || cleanName,
        altEn: p.altFr.trim() || cleanName,
        sortOrder: i,
        isCover: hasExplicitCover ? p.isCover : i === 0,
      })
    }

    // Création des unités physiques
    const roomIds: string[] = []
    for (const unit of cleanUnits) {
      const roomId = await ctx.db.insert('rooms', {
        hotelId: args.hotelId,
        roomTypeId,
        roomNumber: unit.roomNumber,
        floor: unit.floor,
        status: 'active',
        housekeepingStatus: 'clean',
        icalExportToken: generateIcalExportToken(),
        notes: unit.notes,
        createdAt: now,
        updatedAt: now,
      })
      roomIds.push(roomId)
    }

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'roomType',
      entityId: roomTypeId,
      action: 'create_room_with_details',
      after: {
        slug,
        nameFr: cleanName,
        weekdayPrice,
        weekendPrice,
        unitsCount: cleanUnits.length,
        photosCount: validPhotos.length,
      },
    })

    return { roomTypeId, slug, roomIds }
  },
})

/**
 * Met à jour les informations détaillées, l'emplacement et les photos (nombre illimité)
 * d'une chambre individuelle existante.
 */
export const updateRoomTypeDetails = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomTypeId: v.id('roomTypes'),
    roomId: v.optional(v.id('rooms')),
    floor: v.optional(v.string()),
    roomNumber: v.optional(v.string()),
    nameFr: v.string(),
    category: v.string(),
    descriptionFr: v.string(),
    rulesFr: v.optional(v.string()),
    bedConfigFr: v.optional(v.string()),
    areaSqm: v.optional(v.number()),
    maxAdults: v.number(),
    maxChildren: v.number(),
    maxOccupancy: v.number(),
    weekdayPriceXof: v.number(),
    weekendPriceXof: v.number(),
    breakfastIncluded: v.boolean(),
    amenityCodes: v.array(v.string()),
    isPublished: v.boolean(),
    photos: v.optional(v.array(roomPhotoInputValidator)),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const roomType = await ctx.db.get(args.roomTypeId)
    if (!roomType || roomType.hotelId !== args.hotelId) {
      throw new Error('Fiche chambre introuvable.')
    }

    const cleanName = args.nameFr.trim()
    if (cleanName.length < 2) {
      throw new Error('Le nom de la chambre est requis.')
    }

    const weekdayPrice = Math.max(5000, Math.round(args.weekdayPriceXof))
    const weekendPrice = Math.max(5000, Math.round(args.weekendPriceXof))
    const maxAdults = Math.max(1, Math.min(10, Math.round(args.maxAdults)))
    const maxChildren = Math.max(0, Math.min(6, Math.round(args.maxChildren)))
    const maxOccupancy = Math.max(
      maxAdults,
      Math.min(12, Math.round(args.maxOccupancy)),
    )

    await ctx.db.patch(roomType._id, {
      nameFr: cleanName,
      nameEn: cleanName,
      category: args.category.trim() || roomType.category,
      descriptionFr: args.descriptionFr.trim(),
      descriptionEn: args.descriptionFr.trim(),
      rulesFr: args.rulesFr?.trim() || undefined,
      rulesEn: args.rulesFr?.trim() || undefined,
      bedConfigFr: args.bedConfigFr?.trim() || roomType.bedConfigFr,
      bedConfigEn: args.bedConfigFr?.trim() || roomType.bedConfigEn,
      areaSqm:
        args.areaSqm && Number.isFinite(args.areaSqm)
          ? Math.max(10, Math.round(args.areaSqm))
          : roomType.areaSqm,
      maxAdults,
      maxChildren,
      maxOccupancy,
      basePriceXof: weekdayPrice,
      breakfastIncluded: args.breakfastIncluded,
      amenityCodes: args.amenityCodes
        .map((c) => c.trim())
        .filter((c) => c.length > 0),
      isPublished: args.isPublished,
      updatedAt: Date.now(),
    })

    // Mise à jour éventuelle de l'emplacement (floor) et/ou du code interne de la chambre physique
    if (args.floor !== undefined || args.roomNumber !== undefined) {
      let physicalRoom = args.roomId ? await ctx.db.get(args.roomId) : null
      if (!physicalRoom || physicalRoom.hotelId !== args.hotelId) {
        const linked = await ctx.db
          .query('rooms')
          .withIndex('by_hotel_type', (q) =>
            q.eq('hotelId', args.hotelId).eq('roomTypeId', roomType._id),
          )
          .collect()
        if (linked.length === 1) {
          physicalRoom = linked[0]
        }
      }
      if (physicalRoom && physicalRoom.hotelId === args.hotelId) {
        const roomPatch: {
          floor?: string
          roomNumber?: string
          updatedAt: number
        } = { updatedAt: Date.now() }

        if (args.floor !== undefined && args.floor.trim().length > 0) {
          roomPatch.floor = args.floor.trim()
        }
        if (args.roomNumber !== undefined && args.roomNumber.trim().length > 0) {
          const nextNum = args.roomNumber.trim().toUpperCase()
          if (nextNum !== physicalRoom.roomNumber) {
            const clash = await ctx.db
              .query('rooms')
              .withIndex('by_hotel', (q) =>
                q.eq('hotelId', args.hotelId).eq('roomNumber', nextNum),
              )
              .first()
            if (clash && clash._id !== physicalRoom._id) {
              throw new Error(`Le code de chambre ${nextNum} existe déjà.`)
            }
            roomPatch.roomNumber = nextNum
          }
        }
        await ctx.db.patch(physicalRoom._id, roomPatch)
      }
    }

    // Mise à jour du tarif par défaut associé
    const rates = await ctx.db
      .query('rates')
      .withIndex('by_hotel_room_type', (q) =>
        q.eq('hotelId', args.hotelId).eq('roomTypeId', roomType._id),
      )
      .collect()
    const baseRate = rates.find((r) => !r.seasonId)
    if (baseRate) {
      await ctx.db.patch(baseRate._id, {
        weekdayPriceXof: weekdayPrice,
        weekendPriceXof: weekendPrice,
      })
    } else {
      await ctx.db.insert('rates', {
        hotelId: args.hotelId,
        roomTypeId: roomType._id,
        weekdayPriceXof: weekdayPrice,
        weekendPriceXof: weekendPrice,
        minNights: 1,
        longStayMinNights: 7,
        longStayDiscountPct: 10,
      })
    }

    // Remplacement propre des photos (nombre illimité, ordre exact préservé)
    if (args.photos !== undefined) {
      const existingPhotos = await ctx.db
        .query('roomPhotos')
        .withIndex('by_room_type', (q) => q.eq('roomTypeId', roomType._id))
        .collect()
      for (const oldPhoto of existingPhotos) {
        await ctx.db.delete(oldPhoto._id)
      }

      const validPhotos = args.photos.filter((p) => p.storageId || p.url)
      const hasExplicitCover = validPhotos.some((p) => p.isCover)
      for (let i = 0; i < validPhotos.length; i++) {
        const p = validPhotos[i]
        await ctx.db.insert('roomPhotos', {
          hotelId: args.hotelId,
          roomTypeId: roomType._id,
          storageId: p.storageId,
          url: p.url,
          altFr: p.altFr.trim() || cleanName,
          altEn: p.altFr.trim() || cleanName,
          sortOrder: i,
          isCover: hasExplicitCover ? p.isCover : i === 0,
        })
      }
    }

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'roomType',
      entityId: roomType._id,
      action: 'update_room_type_details',
      after: {
        slug: roomType.slug,
        nameFr: cleanName,
        weekdayPrice,
        weekendPrice,
        photosCount: args.photos?.length,
      },
    })

    return { ok: true }
  },
})

/**
 * Migration douce et idempotente vers le modèle « 1 chambre = 1 fiche individuelle ».
 * Sépare chaque ancienne catégorie multi-unités (ex. B01, B02, B03) en fiches propres
 * (Bungalow n°1, Bungalow n°2, Bungalow n°3...) tout en préservant 100 % des
 * réservations, bookingRooms, verrous roomNights, paiements et photos déjà téléversées.
 */
export const normalizeRoomsToOneToOne = internalMutation({
  args: {
    hotelSlug: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const slug = args.hotelSlug ?? 'lwili'
    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()

    if (!hotel) {
      return { ok: false, reason: 'hotel_not_found' }
    }

    const [roomTypes, rooms, allRates, allBookingRooms] = await Promise.all([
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
        .query('bookingRooms')
        .withIndex('by_hotel_room', (q) => q.eq('hotelId', hotel._id))
        .collect(),
    ])

    const usedSlugs = new Set(roomTypes.map((rt) => rt.slug))
    const now = Date.now()
    let splitCount = 0
    let normalizedExistingCount = 0
    let photosSeededCount = 0
    let bookingRoomsRepointed = 0

    const makeUniqueSlug = (desired: string, currentSlug?: string) => {
      if (desired === currentSlug || !usedSlugs.has(desired)) {
        if (currentSlug && currentSlug !== desired) usedSlugs.delete(currentSlug)
        usedSlugs.add(desired)
        return desired
      }
      let i = 2
      let candidate = `${desired}-${i}`
      while (usedSlugs.has(candidate)) {
        i += 1
        candidate = `${desired}-${i}`
      }
      usedSlugs.add(candidate)
      return candidate
    }

    for (const rt of roomTypes) {
      const units = rooms
        .filter((r) => r.roomTypeId === rt._id)
        .sort((a, b) => a.roomNumber.localeCompare(b.roomNumber))

      if (units.length === 0) continue

      const existingPhotos = await ctx.db
        .query('roomPhotos')
        .withIndex('by_room_type', (q) => q.eq('roomTypeId', rt._id))
        .collect()
      const hasUploadedStoragePhotos = existingPhotos.some((p) =>
        Boolean(p.storageId),
      )

      const typeRates = allRates.filter((r) => r.roomTypeId === rt._id)

      // 1. Premier logement : conserve l'ID roomType existant (mise à jour propre si modèle hérité)
      const firstUnit = units[0]
      const firstDefault = INDIVIDUAL_ROOM_DEFAULTS_BY_NUMBER[firstUnit.roomNumber]
      const isLegacySlug =
        rt.slug === 'bungalow-chaume' ||
        rt.slug === 'suite-prestige' ||
        rt.slug === 'chambre-danfani' ||
        rt.slug === 'chambre-twin'

      if (firstDefault && (units.length > 1 || isLegacySlug)) {
        const nextSlug = makeUniqueSlug(firstDefault.slug, rt.slug)
        await ctx.db.patch(rt._id, {
          slug: nextSlug,
          nameFr: firstDefault.nameFr,
          nameEn: firstDefault.nameEn,
          category: firstDefault.category,
          rulesFr: rt.rulesFr || firstDefault.rulesFr,
          rulesEn: rt.rulesEn || firstDefault.rulesFr,
          descriptionFr: firstDefault.descriptionFr,
          descriptionEn: firstDefault.descriptionEn,
          amenityCodes:
            rt.amenityCodes.every((c) => c.length <= 12 && !c.includes(' '))
              ? firstDefault.amenityCodes
              : rt.amenityCodes,
          displayOrder: firstDefault.displayOrder,
          updatedAt: now,
        })
        normalizedExistingCount += 1
      }

      if (existingPhotos.length === 0 && firstDefault) {
        for (let i = 0; i < firstDefault.photos.length; i++) {
          const photo = firstDefault.photos[i]
          await ctx.db.insert('roomPhotos', {
            hotelId: hotel._id,
            roomTypeId: rt._id,
            url: photo.url,
            altFr: photo.altFr,
            altEn: photo.altFr,
            sortOrder: i,
            isCover: photo.isCover,
          })
          photosSeededCount += 1
        }
      }

      // 2. Unités supplémentaires : création d'une fiche 1:1 indépendante par chambre physique
      for (let idx = 1; idx < units.length; idx++) {
        const unit = units[idx]
        const preset = INDIVIDUAL_ROOM_DEFAULTS_BY_NUMBER[unit.roomNumber]
        const nextName = preset?.nameFr ?? `${rt.nameFr} (${unit.roomNumber})`
        const nextSlug = makeUniqueSlug(
          preset?.slug ?? slugifyRoomName(nextName),
        )

        const newRoomTypeId = await ctx.db.insert('roomTypes', {
          hotelId: hotel._id,
          slug: nextSlug,
          nameFr: nextName,
          nameEn: preset?.nameEn ?? nextName,
          category: preset?.category ?? rt.category,
          descriptionFr: preset?.descriptionFr ?? rt.descriptionFr,
          descriptionEn: preset?.descriptionEn ?? rt.descriptionEn,
          rulesFr: preset?.rulesFr ?? rt.rulesFr ?? unit.floor,
          rulesEn: preset?.rulesFr ?? rt.rulesEn ?? unit.floor,
          maxAdults: preset?.maxAdults ?? rt.maxAdults,
          maxChildren: preset?.maxChildren ?? rt.maxChildren,
          maxOccupancy: preset?.maxOccupancy ?? rt.maxOccupancy,
          areaSqm: preset?.areaSqm ?? rt.areaSqm,
          bedConfigFr: preset?.bedConfigFr ?? rt.bedConfigFr,
          bedConfigEn: preset?.bedConfigEn ?? rt.bedConfigEn,
          amenityCodes:
            preset &&
            rt.amenityCodes.every((c) => c.length <= 12 && !c.includes(' '))
              ? preset.amenityCodes
              : rt.amenityCodes,
          basePriceXof: rt.basePriceXof,
          breakfastIncluded: rt.breakfastIncluded,
          displayOrder: preset?.displayOrder ?? rt.displayOrder + idx,
          isPublished: rt.isPublished,
          createdAt: now,
          updatedAt: now,
        })

        // Copie des tarifs associés (tarif de base + éventuels tarifs saisonniers)
        for (const rate of typeRates) {
          await ctx.db.insert('rates', {
            hotelId: hotel._id,
            roomTypeId: newRoomTypeId,
            seasonId: rate.seasonId,
            weekdayPriceXof: rate.weekdayPriceXof,
            weekendPriceXof: rate.weekendPriceXof,
            minNights: rate.minNights,
            longStayMinNights: rate.longStayMinNights,
            longStayDiscountPct: rate.longStayDiscountPct,
          })
        }

        // Photos : si le gérant avait déjà téléversé ses photos Storage on les copie, sinon photos uniques du preset
        if (hasUploadedStoragePhotos) {
          for (let i = 0; i < existingPhotos.length; i++) {
            const p = existingPhotos[i]
            await ctx.db.insert('roomPhotos', {
              hotelId: hotel._id,
              roomTypeId: newRoomTypeId,
              storageId: p.storageId,
              url: p.url,
              altFr: p.altFr || nextName,
              altEn: p.altEn || nextName,
              sortOrder: p.sortOrder ?? i,
              isCover: p.isCover,
            })
            photosSeededCount += 1
          }
        } else if (preset) {
          for (let i = 0; i < preset.photos.length; i++) {
            const photo = preset.photos[i]
            await ctx.db.insert('roomPhotos', {
              hotelId: hotel._id,
              roomTypeId: newRoomTypeId,
              url: photo.url,
              altFr: photo.altFr,
              altEn: photo.altFr,
              sortOrder: i,
              isCover: photo.isCover,
            })
            photosSeededCount += 1
          }
        }

        // Rattache la chambre physique à sa nouvelle fiche 1:1
        await ctx.db.patch(unit._id, {
          roomTypeId: newRoomTypeId,
          updatedAt: now,
        })

        // Réaligne toutes les lignes bookingRooms de cette chambre physique pour 0 perte d'historique
        for (const br of allBookingRooms) {
          if (br.roomId === unit._id && br.roomTypeId !== newRoomTypeId) {
            await ctx.db.patch(br._id, {
              roomTypeId: newRoomTypeId,
            })
            bookingRoomsRepointed += 1
          }
        }

        splitCount += 1
      }
    }

    return {
      ok: true,
      splitCount,
      normalizedExistingCount,
      photosSeededCount,
      bookingRoomsRepointed,
    }
  },
})
