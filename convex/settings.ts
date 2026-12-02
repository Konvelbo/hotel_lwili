import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { internal } from './_generated/api'
import {
  requireHotelRole,
  resolveAdminPortalWithGrace,
  resolveHotelByAdminPortalSlug,
} from './lib/auth'
import { recordAuditLog } from './lib/audit'
import { generateAdminPortalSlug } from './lib/booking/bookingCode'
import { resolveNoShowPolicy } from './lib/booking/noShowPolicy'
import { resolveActivePortalRecipients } from './team'

/**
 * Résout un portail admin discret (Variante B : `/$portalSlug/admin`),
 * y compris pendant le délai de grâce d'1 heure de l'ancienne URL après rotation.
 * Retourne `null` si le préfixe est inconnu ou expiré → permet d'afficher une 404 neutre.
 */
export const resolveAdminPortal = query({
  args: { portalSlug: v.string() },
  handler: async (ctx, { portalSlug }) => {
    const resolved = await resolveAdminPortalWithGrace(ctx, portalSlug)
    if (!resolved) return null
    const { hotel, isGracePeriodSlug, graceEndsAt } = resolved
    return {
      hotelId: hotel._id,
      hotelName: hotel.name,
      hotelSlug: hotel.slug,
      activePortalSlug: hotel.adminPortalSlug,
      isGracePeriodSlug,
      graceEndsAt,
      currency: hotel.currency,
      timezone: hotel.timezone,
    }
  },
})

/**
 * Lie automatiquement le premier gérant authentifié Clerk à son établissement
 * uniquement lorsque l'hôtel n'a encore AUCUN membre enregistré (initialisation unique),
 * et vérifie qu'un compte existant possède bien un accès actif.
 */
export const ensureFirstHotelManager = mutation({
  args: { portalSlug: v.string() },
  handler: async (ctx, { portalSlug }) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new ConvexError('Authentification Clerk requise.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, portalSlug)
    if (!hotel) {
      throw new ConvexError('Portail établissement invalide.')
    }

    const now = Date.now()
    let user = await ctx.db
      .query('users')
      .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
      .unique()

    if (!user) {
      const existingMemberships = await ctx.db
        .query('memberships')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect()

      if (existingMemberships.length > 0) {
        throw new ConvexError(
          'Accès refusé : un gérant est déjà configuré pour cet établissement. Demandez une invitation.',
        )
      }

      const userId = await ctx.db.insert('users', {
        clerkUserId: identity.subject,
        email: identity.email ?? `${identity.subject}@clerk.local`,
        fullName: identity.name ?? identity.email ?? 'Gérant Hôtel Lwili',
        isSuperAdmin: false,
        createdAt: now,
        updatedAt: now,
      })
      user = (await ctx.db.get(userId))!
    }

    if (user.isSuperAdmin) {
      return { ok: true, hotelId: hotel._id, role: 'super_admin' as const }
    }

    const membership = await ctx.db
      .query('memberships')
      .withIndex('by_hotel_user', (q) =>
        q.eq('hotelId', hotel._id).eq('userId', user._id),
      )
      .unique()

    if (membership) {
      if (!membership.isActive) {
        throw new ConvexError('Votre accès à cet établissement a été désactivé.')
      }
      return { ok: true, hotelId: hotel._id, role: membership.role }
    }

    const hotelMemberships = await ctx.db
      .query('memberships')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
      .collect()

    if (hotelMemberships.length > 0) {
      throw new ConvexError('Accès refusé à cet établissement.')
    }

    await ctx.db.insert('memberships', {
      hotelId: hotel._id,
      userId: user._id,
      role: 'manager',
      isActive: true,
      createdAt: now,
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'membership',
      entityId: user._id,
      action: 'bootstrap_first_manager',
      after: { email: user.email, role: 'manager' },
    })

    return { ok: true, hotelId: hotel._id, role: 'manager' as const }
  },
})

/**
 * Snapshot temps réel complet de l'espace d'administration (protégé Clerk + rôle).
 * Alimente le tableau de bord, le planning, le calendrier, les réservations,
 * les chambres, les clients, les paiements et le journal d'audit.
 */
export const getAdminPortalSnapshot = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    const { user, role } = await requireHotelRole(ctx, hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) return null

    const [
      roomTypes,
      rooms,
      rates,
      seasons,
      bookings,
      bookingRooms,
      guests,
      blocks,
      payments,
      auditLogs,
      users,
    ] = await Promise.all([
      ctx.db
        .query('roomTypes')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('rooms')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('rates')
        .withIndex('by_hotel_room_type', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('seasons')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('bookings')
        .withIndex('by_hotel_checkin', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('bookingRooms')
        .withIndex('by_hotel_room', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('guests')
        .withIndex('by_hotel_phone', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('blocks')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      ctx.db
        .query('payments')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .order('desc')
        .collect(),
      ctx.db
        .query('auditLogs')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .order('desc')
        .take(50),
      ctx.db.query('users').collect(),
    ])

    const roomTypeMap = new Map(roomTypes.map((rt) => [rt._id, rt]))
    const roomMap = new Map(rooms.map((r) => [r._id, r]))
    const guestMap = new Map(guests.map((g) => [g._id, g]))
    const bookingMap = new Map(bookings.map((b) => [b._id, b]))
    const userMap = new Map(users.map((u) => [u._id, u]))

    const bookingRoomByBookingId = new Map<string, (typeof bookingRooms)[number]>()
    for (const br of bookingRooms) {
      if (!bookingRoomByBookingId.has(br.bookingId)) {
        bookingRoomByBookingId.set(br.bookingId, br)
      }
    }

    const baseRateByTypeId = new Map<string, (typeof rates)[number]>()
    for (const rate of rates) {
      if (!rate.seasonId) {
        baseRateByTypeId.set(rate.roomTypeId, rate)
      }
    }

    // Résolution des photos Convex Storage / URL pour chaque catégorie de chambre
    const photosByTypeId = new Map<
      string,
      Array<{
        id: string
        storageId?: string
        url: string
        altFr: string
        isCover: boolean
      }>
    >()
    await Promise.all(
      roomTypes.map(async (rt) => {
        const rawPhotos = await ctx.db
          .query('roomPhotos')
          .withIndex('by_room_type', (q) => q.eq('roomTypeId', rt._id))
          .collect()
        const resolved = await Promise.all(
          rawPhotos
            .slice()
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
            .map(async (p) => {
              const url = p.storageId
                ? ((await ctx.storage.getUrl(p.storageId)) ?? p.url ?? '')
                : (p.url ?? '')
              if (!url) return null
              return {
                id: p._id as string,
                storageId: p.storageId as string | undefined,
                url,
                altFr: p.altFr,
                isCover: p.isCover,
              }
            }),
        )
        photosByTypeId.set(
          rt._id,
          resolved.filter(
            (x): x is NonNullable<typeof x> => x !== null,
          ),
        )
      }),
    )

    const mappedRooms = rooms
      .map((r) => {
        const rt = roomTypeMap.get(r.roomTypeId)
        const baseRate = baseRateByTypeId.get(r.roomTypeId)
        return {
          id: r._id,
          roomTypeId: r.roomTypeId,
          roomTypeSlug: rt?.slug ?? 'chambre',
          roomTypeName: rt?.nameFr ?? 'Chambre',
          roomNumber: r.roomNumber,
          floor: r.floor,
          status: r.status,
          housekeepingStatus: r.housekeepingStatus,
          basePriceXof: baseRate?.weekdayPriceXof ?? rt?.basePriceXof ?? 40000,
          weekendPriceXof: baseRate?.weekendPriceXof ?? rt?.basePriceXof ?? 44000,
          displayOrder: rt?.displayOrder ?? 999,
        }
      })
      .sort(
        (a, b) =>
          a.displayOrder - b.displayOrder ||
          a.roomNumber.localeCompare(b.roomNumber),
      )

    const mappedBookings = bookings
      .map((b) => {
        const guest = guestMap.get(b.guestId)
        const br = bookingRoomByBookingId.get(b._id)
        const room = br ? roomMap.get(br.roomId) : undefined
        const rt = br ? roomTypeMap.get(br.roomTypeId) : undefined
        const source: 'website' | 'phone' | 'walk_in' | 'whatsapp' | 'booking_com' =
          b.source === 'phone' ||
          b.source === 'walk_in' ||
          b.source === 'whatsapp' ||
          b.source === 'booking_com'
            ? b.source
            : 'website'
        return {
          id: b._id,
          bookingCode: b.bookingCode,
          status: b.status,
          source,
          roomId: br?.roomId ?? '',
          roomNumber: room?.roomNumber ?? '—',
          roomTypeSlug: rt?.slug ?? 'chambre',
          roomTypeName: rt?.nameFr ?? 'Hébergement Hôtel Lwili',
          checkIn: b.checkIn,
          checkOut: b.checkOut,
          nights: b.nights,
          adults: b.adults,
          children: b.children,
          guestName: guest?.fullName ?? 'Voyageur',
          guestPhone: guest?.phone ?? '',
          guestEmail: guest?.email ?? '',
          totalXof: b.totalXof,
          amountPaidXof: b.amountPaidXof,
          estimatedArrivalTime: b.estimatedArrivalTime ?? '',
          specialRequests: b.specialRequests ?? '',
          internalNotes: b.internalNotes ?? '',
          noShowReminderSentAt: b.noShowReminderSentAt,
          noShowReminderError: b.noShowReminderError,
          lateArrivalConfirmedAt: b.lateArrivalConfirmedAt,
          lateArrivalNote: b.lateArrivalNote,
          lateArrivalConfirmedBy: b.lateArrivalConfirmedBy,
          noShowMarkedAt: b.noShowMarkedAt,
          noShowAutoProcessed: b.noShowAutoProcessed,
          createdAt: b.createdAt,
        }
      })
      .sort((a, b) => b.createdAt - a.createdAt)

    const mappedBlocks = blocks
      .map((bl) => {
        const room = roomMap.get(bl.roomId)
        return {
          id: bl._id,
          roomId: bl.roomId,
          roomNumber: room?.roomNumber ?? '—',
          startDate: bl.startDate,
          endDate: bl.endDate,
          reason: bl.reason,
          createdAt: bl.createdAt,
        }
      })
      .sort((a, b) => b.createdAt - a.createdAt)

    const mappedPayments = await Promise.all(
      payments.map(async (p) => {
        const booking = bookingMap.get(p.bookingId)
        const guest = booking ? guestMap.get(booking.guestId) : undefined
        const invoicePdfUrl = p.invoiceStorageId
          ? await ctx.storage.getUrl(p.invoiceStorageId)
          : null
        let note = ''
        if (p.metadataJson) {
          try {
            const parsed = JSON.parse(p.metadataJson) as { note?: string }
            note = parsed.note ?? ''
          } catch {
            // ignore
          }
        }
        const method =
          p.method === 'orange_money' ||
          p.method === 'moov_money' ||
          p.method === 'bank_transfer' ||
          p.method === 'card'
            ? p.method
            : ('cash' as const)
        return {
          id: p._id,
          receiptNumber: p.receiptNumber ?? `REC-${booking?.bookingCode ?? 'LWL'}`,
          invoiceNumber:
            p.invoiceNumber ??
            p.receiptNumber ??
            `FAC-${booking?.bookingCode ?? 'LWL'}`,
          bookingCode: booking?.bookingCode ?? '—',
          guestName: guest?.fullName ?? 'Client',
          guestEmail: guest?.email ?? '',
          guestPhone: guest?.phone ?? '',
          amountXof: p.amountXof,
          method,
          note: note || undefined,
          paidAt: p.paidAt ?? p.createdAt,
          invoicePdfUrl: invoicePdfUrl ?? undefined,
          invoiceStickerNumber: p.invoiceStickerNumber,
          invoiceCustomerCompany: p.invoiceCustomerCompany,
          invoiceCustomerIfu: p.invoiceCustomerIfu,
          invoiceCustomerRccm: p.invoiceCustomerRccm,
          invoiceCustomerAddress: p.invoiceCustomerAddress,
          invoiceEmailStatus: p.invoiceEmailStatus ?? 'not_sent',
          invoiceEmailSentAt: p.invoiceEmailSentAt,
          invoiceEmailSentTo: p.invoiceEmailSentTo,
          invoiceEmailError: p.invoiceEmailError,
        }
      }),
    )

    const mappedSeasons = seasons.map((s) => ({
      id: s._id,
      name: s.name,
      startDate: s.startDate,
      endDate: s.endDate,
      weekdayDeltaPct: s.priority > 0 ? s.priority * 5 : 15,
      minNights: 1,
    }))

    const mappedAuditLogs = auditLogs.map((log) => {
      const actorUser = log.actorUserId ? userMap.get(log.actorUserId) : undefined
      return {
        id: log._id,
        actor: actorUser?.fullName ?? 'Système / Site public',
        action: log.action,
        target: `${log.entityType} · ${log.entityId}`,
        createdAt: log.createdAt,
      }
    })

    const noShowPolicy = resolveNoShowPolicy(hotel)

    return {
      hotelId: hotel._id,
      currentUserRole: role,
      currentUserName: user.fullName,
      currentUserEmail: user.email,
      ownerSecurityEmail: hotel.ownerSecurityEmail ?? hotel.email,
      hotelName: hotel.name,
      hotelPhone: hotel.phone,
      hotelWhatsapp: hotel.whatsappPhone,
      hotelEmail: hotel.email,
      freeCancelHours: hotel.freeCancelHours,
      lateCancelPenaltyPct: hotel.lateCancelPenaltyPct,
      depositPercent: hotel.depositPercent,
      touristTaxPerNightXof: hotel.touristTaxPerNightXof,
      autoCancelNoShowEnabled: noShowPolicy.autoCancelNoShowEnabled,
      noShowGraceDays: noShowPolicy.noShowGraceDays,
      noShowReminderHour: noShowPolicy.noShowReminderHour,
      noShowCutoffHour: noShowPolicy.noShowCutoffHour,
      autoCancelPaidBookings: noShowPolicy.autoCancelPaidBookings,
      ctaConfigJson: hotel.ctaConfigJson,
      adminPortalSlug: hotel.adminPortalSlug,
      roomTypes: roomTypes
        .slice()
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
        .map((rt) => {
          const baseRate = baseRateByTypeId.get(rt._id)
          const photos = photosByTypeId.get(rt._id) ?? []
          const coverPhoto = photos.find((p) => p.isCover) ?? photos[0]
          return {
            id: rt._id,
            slug: rt.slug,
            nameFr: rt.nameFr,
            category: rt.category,
            descriptionFr: rt.descriptionFr,
            rulesFr: rt.rulesFr,
            bedConfigFr: rt.bedConfigFr,
            areaSqm: rt.areaSqm,
            maxAdults: rt.maxAdults,
            maxChildren: rt.maxChildren,
            maxOccupancy: rt.maxOccupancy,
            basePriceXof: baseRate?.weekdayPriceXof ?? rt.basePriceXof,
            weekendPriceXof: baseRate?.weekendPriceXof ?? rt.basePriceXof,
            breakfastIncluded: rt.breakfastIncluded,
            amenityCodes: rt.amenityCodes,
            isPublished: rt.isPublished,
            coverImageUrl: coverPhoto?.url,
            photos,
          }
        }),
      rooms: mappedRooms,
      bookings: mappedBookings,
      blocks: mappedBlocks,
      payments: mappedPayments,
      seasons: mappedSeasons,
      auditLogs: mappedAuditLogs,
    }
  },
})

/** Met à jour les paramètres généraux de l'établissement (gérant / super-admin). */
export const updateHotelSettings = mutation({
  args: {
    hotelId: v.id('hotels'),
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    whatsappPhone: v.optional(v.string()),
    email: v.optional(v.string()),
    freeCancelHours: v.optional(v.number()),
    lateCancelPenaltyPct: v.optional(v.number()),
    depositPercent: v.optional(v.number()),
    touristTaxPerNightXof: v.optional(v.number()),
    autoCancelNoShowEnabled: v.optional(v.boolean()),
    noShowGraceDays: v.optional(v.number()),
    noShowReminderHour: v.optional(v.number()),
    noShowCutoffHour: v.optional(v.number()),
    autoCancelPaidBookings: v.optional(v.boolean()),
    ctaConfigJson: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(args.hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const patch: Record<string, unknown> = { updatedAt: Date.now() }
    if (args.name !== undefined) patch.name = args.name.trim()
    if (args.phone !== undefined) patch.phone = args.phone.trim()
    if (args.whatsappPhone !== undefined) patch.whatsappPhone = args.whatsappPhone.trim()
    if (args.email !== undefined) patch.email = args.email.trim()
    if (args.freeCancelHours !== undefined)
      patch.freeCancelHours = Math.max(0, Math.round(args.freeCancelHours))
    if (args.lateCancelPenaltyPct !== undefined)
      patch.lateCancelPenaltyPct = Math.min(100, Math.max(0, Math.round(args.lateCancelPenaltyPct)))
    if (args.depositPercent !== undefined)
      patch.depositPercent = Math.min(100, Math.max(0, Math.round(args.depositPercent)))
    if (args.touristTaxPerNightXof !== undefined)
      patch.touristTaxPerNightXof = Math.max(0, Math.round(args.touristTaxPerNightXof))
    if (
      args.autoCancelNoShowEnabled !== undefined ||
      args.noShowGraceDays !== undefined ||
      args.noShowReminderHour !== undefined ||
      args.noShowCutoffHour !== undefined ||
      args.autoCancelPaidBookings !== undefined
    ) {
      const normalizedNoShow = resolveNoShowPolicy({
        autoCancelNoShowEnabled:
          args.autoCancelNoShowEnabled ?? hotel.autoCancelNoShowEnabled,
        noShowGraceDays: args.noShowGraceDays ?? hotel.noShowGraceDays,
        noShowReminderHour: args.noShowReminderHour ?? hotel.noShowReminderHour,
        noShowCutoffHour: args.noShowCutoffHour ?? hotel.noShowCutoffHour,
        autoCancelPaidBookings:
          args.autoCancelPaidBookings ?? hotel.autoCancelPaidBookings,
      })
      patch.autoCancelNoShowEnabled = normalizedNoShow.autoCancelNoShowEnabled
      patch.noShowGraceDays = normalizedNoShow.noShowGraceDays
      patch.noShowReminderHour = normalizedNoShow.noShowReminderHour
      patch.noShowCutoffHour = normalizedNoShow.noShowCutoffHour
      patch.autoCancelPaidBookings = normalizedNoShow.autoCancelPaidBookings
    }
    if (args.ctaConfigJson !== undefined) {
      const trimmedJson = args.ctaConfigJson.trim()
      if (trimmedJson.length > 24000) {
        throw new ConvexError('Configuration CTA trop volumineuse.')
      }
      if (trimmedJson.length === 0) {
        patch.ctaConfigJson = undefined
      } else {
        try {
          const parsed = JSON.parse(trimmedJson)
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error('invalid')
          }
          patch.ctaConfigJson = JSON.stringify(parsed)
        } catch {
          throw new ConvexError('Format JSON de configuration CTA invalide.')
        }
      }
    }

    await ctx.db.patch(hotel._id, patch)

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'hotel',
      entityId: hotel._id,
      action: 'update_hotel_settings',
      after: patch,
    })

    return { ok: true }
  },
})

/**
 * Variante B : régénération en 1 clic du préfixe secret `/$portalSlug/admin`
 * par le gérant ou le super-admin (ex. en cas de départ d'un employé).
 */
export const rotateAdminPortalSlug = mutation({
  args: {
    hotelId: v.id('hotels'),
    portalBaseUrl: v.optional(v.string()),
  },
  handler: async (ctx, { hotelId, portalBaseUrl }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const previousSlug = hotel.adminPortalSlug
    const nextSlug = generateAdminPortalSlug(hotel.slug)
    const now = Date.now()
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000
    const previousValidUntil = now + 60 * 60 * 1000
    const { ownerEmail, recipients } = await resolveActivePortalRecipients(
      ctx,
      hotel,
    )
    const sentToLabel =
      recipients.length > 1
        ? `${recipients.length} membres actifs (direction + équipe)`
        : ownerEmail

    await ctx.db.patch(hotel._id, {
      adminPortalSlug: nextSlug,
      adminPortalRotatedAt: now,
      adminPortalExpiresAt: expiresAt,
      previousAdminPortalSlug: previousSlug,
      previousAdminPortalValidUntil: previousValidUntil,
      adminPortalEmailSentTo: sentToLabel,
      adminPortalEmailStatus: 'queued',
      adminPortalEmailError: undefined,
      updatedAt: now,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.notifications.sendWeeklyAdminPortalLinkEmail,
      {
        hotelId: hotel._id,
        hotelName: hotel.name,
        portalSlug: nextSlug,
        portalBaseUrl,
        recipientEmail: ownerEmail,
        recipientEmails: recipients,
        expiresAt,
        reason: 'manual_rotation',
      },
    )

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'hotel',
      entityId: hotel._id,
      action: 'rotate_admin_portal_slug',
      before: { adminPortalSlug: previousSlug },
      after: {
        adminPortalSlug: nextSlug,
        recipientCount: recipients.length,
        recipients,
      },
    })

    return {
      newAdminPortalSlug: nextSlug,
      rotatedAt: now,
      expiresAt,
      recipientCount: recipients.length,
    }
  },
})
