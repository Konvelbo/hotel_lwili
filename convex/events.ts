import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireHotelRole } from './lib/auth'
import { recordAuditLog } from './lib/audit'
import { getTodayInOuagadougou } from './lib/booking/dates'
import {
  MAX_EVENT_DISCOUNT_PERCENT,
  MAX_EVENT_SURCHARGE_PERCENT,
  computePricingEventStatus,
  formatPricingEventBadge,
  type PricingEventAdjustmentKind,
  type PricingEventTriggerMode,
} from './lib/booking/pricing'

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const PROMO_CODE_REGEX = /^[A-Z0-9_-]{3,28}$/

const adjustmentKindValidator = v.union(
  v.literal('discount_percent'),
  v.literal('discount_fixed_xof'),
  v.literal('surcharge_percent'),
)

const triggerModeValidator = v.union(
  v.literal('automatic'),
  v.literal('promo_code'),
)

function validateEventPayload(args: {
  name: string
  description?: string
  startDate: string
  endDate: string
  adjustmentKind: PricingEventAdjustmentKind
  adjustmentValue: number
  triggerMode: PricingEventTriggerMode
  promoCode?: string
  appliesToAllRooms: boolean
  roomTypeSlugs: string[]
  minNights: number
  priority: number
  maxUses?: number
}) {
  const cleanName = args.name.trim().replace(/\s+/g, ' ')
  if (cleanName.length < 2 || cleanName.length > 120) {
    throw new ConvexError(
      'Le nom de l’événement doit contenir entre 2 et 120 caractères.',
    )
  }

  const cleanDescription = args.description?.trim().slice(0, 260) || undefined

  if (!ISO_DATE_REGEX.test(args.startDate) || !ISO_DATE_REGEX.test(args.endDate)) {
    throw new ConvexError('Dates d’événement invalides (format YYYY-MM-DD requis).')
  }
  if (args.endDate < args.startDate) {
    throw new ConvexError(
      'La date de fin doit être postérieure ou égale à la date de début.',
    )
  }

  const value = Math.round(args.adjustmentValue)
  if (!Number.isFinite(value) || value <= 0) {
    throw new ConvexError('La valeur de l’ajustement doit être strictement positive.')
  }

  if (
    args.adjustmentKind === 'discount_percent' &&
    value > MAX_EVENT_DISCOUNT_PERCENT
  ) {
    throw new ConvexError(
      `Par sécurité, une réduction en pourcentage ne peut pas dépasser ${MAX_EVENT_DISCOUNT_PERCENT} %.`,
    )
  }
  if (
    args.adjustmentKind === 'surcharge_percent' &&
    value > MAX_EVENT_SURCHARGE_PERCENT
  ) {
    throw new ConvexError(
      `Une majoration ne peut pas dépasser ${MAX_EVENT_SURCHARGE_PERCENT} %.`,
    )
  }
  if (
    args.adjustmentKind === 'discount_fixed_xof' &&
    (value < 500 || value > 500_000)
  ) {
    throw new ConvexError(
      'Une réduction fixe doit être comprise entre 500 et 500 000 FCFA par nuit.',
    )
  }

  if (
    args.triggerMode === 'promo_code' &&
    args.adjustmentKind === 'surcharge_percent'
  ) {
    throw new ConvexError(
      'Un événement avec code promo doit proposer une réduction (pas une majoration).',
    )
  }

  let normalizedCode: string | undefined
  if (args.triggerMode === 'promo_code') {
    normalizedCode = (args.promoCode ?? '').trim().toUpperCase().replace(/\s+/g, '')
    if (!PROMO_CODE_REGEX.test(normalizedCode)) {
      throw new ConvexError(
        'Le code promo doit contenir 3 à 28 caractères alphanumériques (lettres, chiffres, - ou _).',
      )
    }
  }

  const cleanSlugs = args.appliesToAllRooms
    ? []
    : Array.from(
        new Set(args.roomTypeSlugs.map((s) => s.trim()).filter(Boolean)),
      )
  if (!args.appliesToAllRooms && cleanSlugs.length === 0) {
    throw new ConvexError(
      'Sélectionnez au moins une chambre ou activez « Toutes les chambres ».',
    )
  }

  const minNights = Math.max(1, Math.min(30, Math.round(args.minNights)))
  const priority = Math.max(0, Math.min(100, Math.round(args.priority)))
  const maxUses =
    args.maxUses !== undefined && Number.isFinite(args.maxUses) && args.maxUses > 0
      ? Math.min(10_000, Math.round(args.maxUses))
      : undefined

  return {
    cleanName,
    cleanDescription,
    value,
    normalizedCode,
    cleanSlugs,
    minNights,
    priority,
    maxUses,
  }
}

/**
 * Flux public temps réel pour la vitrine (`/chambres`, `/reservation`).
 * - Renvoie les événements actifs non expirés & non épuisés.
 * - SÉCURITÉ : ne divulgue JAMAIS un code promo privé (`showOnVitrine: false`).
 */
export const listPublicPricingEvents = query({
  args: { hotelSlug: v.string() },
  handler: async (ctx, { hotelSlug }) => {
    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', hotelSlug))
      .unique()

    if (!hotel || !hotel.isActive) return []

    const todayIso = getTodayInOuagadougou()
    const rows = await ctx.db
      .query('pricingEvents')
      .withIndex('by_hotel_active', (q) =>
        q.eq('hotelId', hotel._id).eq('isActive', true),
      )
      .collect()

    return rows
      .filter((ev) => {
        if (ev.endDate < todayIso) return false
        if (ev.maxUses !== undefined && ev.currentUses >= ev.maxUses) {
          return false
        }
        // Ne renvoie pas les codes promo privés non affichés sur la vitrine
        if (ev.triggerMode === 'promo_code' && !ev.showOnVitrine) {
          return false
        }
        return true
      })
      .sort((a, b) => {
        if (b.priority !== a.priority) return b.priority - a.priority
        return a.startDate.localeCompare(b.startDate)
      })
      .map((ev) => ({
        id: ev._id,
        name: ev.name,
        description: ev.description,
        startDate: ev.startDate,
        endDate: ev.endDate,
        adjustmentKind: ev.adjustmentKind,
        adjustmentValue: ev.adjustmentValue,
        triggerMode: ev.triggerMode,
        promoCode: ev.showOnVitrine ? ev.promoCode : undefined,
        appliesToAllRooms: ev.appliesToAllRooms,
        roomTypeSlugs: ev.roomTypeSlugs,
        minNights: ev.minNights,
        priority: ev.priority,
        showOnVitrine: ev.showOnVitrine,
        isActive: ev.isActive,
        maxUses: ev.maxUses,
        currentUses: ev.currentUses,
        status: computePricingEventStatus(ev, todayIso),
      }))
  },
})

/**
 * Vérifie un code promo saisi par un client sur `/reservation` sans jamais exposer
 * la liste complète des codes promo privés de l'établissement.
 */
export const validatePublicPromoCode = query({
  args: {
    hotelSlug: v.string(),
    code: v.string(),
  },
  handler: async (ctx, { hotelSlug, code }) => {
    const normalizedCode = code.trim().toUpperCase().replace(/\s+/g, '')
    if (normalizedCode.length < 3) return null

    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', hotelSlug))
      .unique()

    if (!hotel || !hotel.isActive) return null

    const ev = await ctx.db
      .query('pricingEvents')
      .withIndex('by_hotel_code', (q) =>
        q.eq('hotelId', hotel._id).eq('promoCode', normalizedCode),
      )
      .first()

    if (ev && ev.triggerMode === 'promo_code') {
      return {
        source: 'pricing_event' as const,
        event: {
          id: ev._id,
          name: ev.name,
          description: ev.description,
          startDate: ev.startDate,
          endDate: ev.endDate,
          adjustmentKind: ev.adjustmentKind,
          adjustmentValue: ev.adjustmentValue,
          triggerMode: ev.triggerMode,
          promoCode: ev.promoCode,
          appliesToAllRooms: ev.appliesToAllRooms,
          roomTypeSlugs: ev.roomTypeSlugs,
          minNights: ev.minNights,
          priority: ev.priority,
          showOnVitrine: ev.showOnVitrine,
          isActive: ev.isActive,
          maxUses: ev.maxUses,
          currentUses: ev.currentUses,
        },
      }
    }

    // Compatibilité avec les anciens codes promo (`promoCodes`)
    const legacyPromo = await ctx.db
      .query('promoCodes')
      .withIndex('by_hotel_code', (q) =>
        q.eq('hotelId', hotel._id).eq('code', normalizedCode),
      )
      .unique()

    if (legacyPromo) {
      return {
        source: 'legacy_promo' as const,
        promo: {
          code: legacyPromo.code,
          discountType: legacyPromo.discountType,
          discountValue: legacyPromo.discountValue,
          validFrom: legacyPromo.validFrom,
          validUntil: legacyPromo.validUntil,
          minNights: legacyPromo.minNights,
          isActive:
            legacyPromo.isActive &&
            (legacyPromo.maxUses === undefined ||
              legacyPromo.currentUses < legacyPromo.maxUses),
        },
      }
    }

    return null
  },
})

/**
 * Liste complète des événements tarifaires de l'hôtel pour l'administration.
 * Accessible en lecture aux réceptionnistes (renseignement client) et en gestion au gérant.
 */
export const listHotelEvents = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    await requireHotelRole(ctx, hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const todayIso = getTodayInOuagadougou()
    const rows = await ctx.db
      .query('pricingEvents')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
      .collect()

    const events = rows
      .map((ev) => ({
        id: ev._id,
        name: ev.name,
        description: ev.description ?? '',
        startDate: ev.startDate,
        endDate: ev.endDate,
        adjustmentKind: ev.adjustmentKind,
        adjustmentValue: ev.adjustmentValue,
        triggerMode: ev.triggerMode,
        promoCode: ev.promoCode ?? '',
        appliesToAllRooms: ev.appliesToAllRooms,
        roomTypeSlugs: ev.roomTypeSlugs,
        minNights: ev.minNights,
        priority: ev.priority,
        showOnVitrine: ev.showOnVitrine,
        isActive: ev.isActive,
        maxUses: ev.maxUses ?? null,
        currentUses: ev.currentUses,
        totalDiscountGrantedXof: ev.totalDiscountGrantedXof,
        status: computePricingEventStatus(ev, todayIso),
        createdAt: ev.createdAt,
        updatedAt: ev.updatedAt,
      }))
      .sort((a, b) => {
        const rank: Record<string, number> = {
          active: 0,
          scheduled: 1,
          paused: 2,
          ended: 3,
        }
        const diff = (rank[a.status] ?? 9) - (rank[b.status] ?? 9)
        if (diff !== 0) return diff
        return b.createdAt - a.createdAt
      })

    const activeCount = events.filter((e) => e.status === 'active').length
    const scheduledCount = events.filter((e) => e.status === 'scheduled').length
    const totalUses = events.reduce((sum, e) => sum + e.currentUses, 0)
    const totalDiscountGrantedXof = events.reduce(
      (sum, e) => sum + e.totalDiscountGrantedXof,
      0,
    )

    return {
      todayIso,
      events,
      summary: {
        totalCount: events.length,
        activeCount,
        scheduledCount,
        totalUses,
        totalDiscountGrantedXof,
      },
    }
  },
})

/** Crée un nouvel événement tarifaire / promotionnel (Direction / Super-Admin). */
export const createPricingEvent = mutation({
  args: {
    hotelId: v.id('hotels'),
    name: v.string(),
    description: v.optional(v.string()),
    startDate: v.string(),
    endDate: v.string(),
    adjustmentKind: adjustmentKindValidator,
    adjustmentValue: v.number(),
    triggerMode: triggerModeValidator,
    promoCode: v.optional(v.string()),
    appliesToAllRooms: v.boolean(),
    roomTypeSlugs: v.array(v.string()),
    minNights: v.number(),
    priority: v.number(),
    showOnVitrine: v.boolean(),
    isActive: v.boolean(),
    maxUses: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const validated = validateEventPayload(args)

    if (validated.normalizedCode) {
      const duplicate = await ctx.db
        .query('pricingEvents')
        .withIndex('by_hotel_code', (q) =>
          q.eq('hotelId', args.hotelId).eq('promoCode', validated.normalizedCode),
        )
        .first()
      if (duplicate) {
        throw new ConvexError(
          `Le code promo « ${validated.normalizedCode} » est déjà utilisé par l’événement « ${duplicate.name} ».`,
        )
      }
    }

    const now = Date.now()
    const eventId = await ctx.db.insert('pricingEvents', {
      hotelId: args.hotelId,
      name: validated.cleanName,
      description: validated.cleanDescription,
      startDate: args.startDate,
      endDate: args.endDate,
      adjustmentKind: args.adjustmentKind,
      adjustmentValue: validated.value,
      triggerMode: args.triggerMode,
      promoCode: validated.normalizedCode,
      appliesToAllRooms: args.appliesToAllRooms,
      roomTypeSlugs: validated.cleanSlugs,
      minNights: validated.minNights,
      priority: validated.priority,
      showOnVitrine: args.showOnVitrine,
      isActive: args.isActive,
      maxUses: validated.maxUses,
      currentUses: 0,
      totalDiscountGrantedXof: 0,
      createdByUserId: user._id,
      createdAt: now,
      updatedAt: now,
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'pricing_event',
      entityId: eventId,
      action: 'create_pricing_event',
      after: {
        name: validated.cleanName,
        badge: formatPricingEventBadge(args.adjustmentKind, validated.value),
        startDate: args.startDate,
        endDate: args.endDate,
        triggerMode: args.triggerMode,
        promoCode: validated.normalizedCode,
      },
    })

    return { ok: true, eventId }
  },
})

/** Met à jour un événement existant (sans jamais modifier les réservations déjà confirmées). */
export const updatePricingEvent = mutation({
  args: {
    hotelId: v.id('hotels'),
    eventId: v.id('pricingEvents'),
    name: v.string(),
    description: v.optional(v.string()),
    startDate: v.string(),
    endDate: v.string(),
    adjustmentKind: adjustmentKindValidator,
    adjustmentValue: v.number(),
    triggerMode: triggerModeValidator,
    promoCode: v.optional(v.string()),
    appliesToAllRooms: v.boolean(),
    roomTypeSlugs: v.array(v.string()),
    minNights: v.number(),
    priority: v.number(),
    showOnVitrine: v.boolean(),
    isActive: v.boolean(),
    maxUses: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const existing = await ctx.db.get(args.eventId)
    if (!existing || existing.hotelId !== args.hotelId) {
      throw new ConvexError('Événement introuvable pour cet établissement.')
    }

    const validated = validateEventPayload(args)

    if (validated.normalizedCode) {
      const duplicate = await ctx.db
        .query('pricingEvents')
        .withIndex('by_hotel_code', (q) =>
          q.eq('hotelId', args.hotelId).eq('promoCode', validated.normalizedCode),
        )
        .first()
      if (duplicate && duplicate._id !== existing._id) {
        throw new ConvexError(
          `Le code promo « ${validated.normalizedCode} » est déjà utilisé par l’événement « ${duplicate.name} ».`,
        )
      }
    }

    await ctx.db.patch(existing._id, {
      name: validated.cleanName,
      description: validated.cleanDescription,
      startDate: args.startDate,
      endDate: args.endDate,
      adjustmentKind: args.adjustmentKind,
      adjustmentValue: validated.value,
      triggerMode: args.triggerMode,
      promoCode: validated.normalizedCode,
      appliesToAllRooms: args.appliesToAllRooms,
      roomTypeSlugs: validated.cleanSlugs,
      minNights: validated.minNights,
      priority: validated.priority,
      showOnVitrine: args.showOnVitrine,
      isActive: args.isActive,
      maxUses: validated.maxUses,
      updatedAt: Date.now(),
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'pricing_event',
      entityId: existing._id,
      action: 'update_pricing_event',
      before: {
        name: existing.name,
        startDate: existing.startDate,
        endDate: existing.endDate,
      },
      after: {
        name: validated.cleanName,
        badge: formatPricingEventBadge(args.adjustmentKind, validated.value),
        startDate: args.startDate,
        endDate: args.endDate,
      },
    })

    return { ok: true }
  },
})

/** Active ou met en pause un événement en 1 clic (Direction / Super-Admin). */
export const togglePricingEventActive = mutation({
  args: {
    hotelId: v.id('hotels'),
    eventId: v.id('pricingEvents'),
    isActive: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const existing = await ctx.db.get(args.eventId)
    if (!existing || existing.hotelId !== args.hotelId) {
      throw new ConvexError('Événement introuvable pour cet établissement.')
    }

    await ctx.db.patch(existing._id, {
      isActive: args.isActive,
      updatedAt: Date.now(),
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'pricing_event',
      entityId: existing._id,
      action: args.isActive ? 'activate_pricing_event' : 'pause_pricing_event',
      after: {
        name: existing.name,
        badge: formatPricingEventBadge(
          existing.adjustmentKind,
          existing.adjustmentValue,
        ),
      },
    })

    return { ok: true, isActive: args.isActive }
  },
})

/** Supprime définitivement un événement (les dossiers déjà confirmés conservent leur tarif figé). */
export const deletePricingEvent = mutation({
  args: {
    hotelId: v.id('hotels'),
    eventId: v.id('pricingEvents'),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const existing = await ctx.db.get(args.eventId)
    if (!existing || existing.hotelId !== args.hotelId) {
      throw new ConvexError('Événement introuvable pour cet établissement.')
    }

    await ctx.db.delete(existing._id)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'pricing_event',
      entityId: existing._id,
      action: 'delete_pricing_event',
      before: {
        name: existing.name,
        badge: formatPricingEventBadge(
          existing.adjustmentKind,
          existing.adjustmentValue,
        ),
        startDate: existing.startDate,
        endDate: existing.endDate,
      },
    })

    return { ok: true }
  },
})
