import { ConvexError, v } from 'convex/values'
import { mutation } from './_generated/server'
import { internal } from './_generated/api'
import { bookingSourceValidator, bookingStatusValidator } from './schema'
import { requireHotelRole } from './lib/auth'
import {
  allocateRoomNights,
  releaseBlockRoomNights,
  releaseBookingRoomNights,
} from './lib/occupancy'
import { recordAuditLog } from './lib/audit'
import {
  assertValidStatusTransition,
  statusOccupiesRoom,
} from './lib/booking/statusMachine'
import { countNights } from './lib/booking/dates'
import { generateBookingCode, generateFallbackBookingCode } from './lib/booking/bookingCode'
import {
  evaluateBookingNoShowState,
  generateNoShowActionToken,
} from './lib/booking/noShowPolicy'

/**
 * Création d'une réservation manuelle (téléphone / sur place / WhatsApp) depuis l'admin.
 */
export const createManualBooking = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomId: v.id('rooms'),
    checkIn: v.string(),
    checkOut: v.string(),
    adults: v.number(),
    children: v.number(),
    guestFullName: v.string(),
    guestPhone: v.string(),
    guestEmail: v.optional(v.string()),
    totalXof: v.number(),
    source: bookingSourceValidator,
    status: v.union(v.literal('pending'), v.literal('confirmed')),
    internalNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(args.hotelId)
    const room = await ctx.db.get(args.roomId)
    if (!hotel || !room || room.hotelId !== args.hotelId) {
      throw new Error('Hôtel ou chambre introuvable.')
    }

    const nights = countNights(args.checkIn, args.checkOut)
    const now = Date.now()
    const cleanPhone = args.guestPhone.replace(/\s+/g, '')

    let guest = await ctx.db
      .query('guests')
      .withIndex('by_hotel_phone', (q) =>
        q.eq('hotelId', args.hotelId).eq('phone', cleanPhone),
      )
      .first()

    if (!guest) {
      const guestId = await ctx.db.insert('guests', {
        hotelId: args.hotelId,
        fullName: args.guestFullName.trim(),
        phone: cleanPhone,
        email: args.guestEmail?.trim().toLowerCase() || undefined,
        createdAt: now,
        updatedAt: now,
      })
      guest = (await ctx.db.get(guestId))!
    }

    let bookingCode = generateBookingCode(hotel.bookingCodePrefix)
    const clash = await ctx.db
      .query('bookings')
      .withIndex('by_hotel_code', (q) =>
        q.eq('hotelId', args.hotelId).eq('bookingCode', bookingCode),
      )
      .unique()
    if (clash) {
      bookingCode = generateFallbackBookingCode(hotel.bookingCodePrefix)
    }

    const safeTotalXof = Math.max(0, Math.round(args.totalXof))

    const bookingId = await ctx.db.insert('bookings', {
      hotelId: args.hotelId,
      guestId: guest._id,
      bookingCode,
      status: args.status,
      source: args.source,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      nights,
      adults: args.adults,
      children: args.children,
      internalNotes: args.internalNotes,
      currency: hotel.currency,
      roomsSubtotalXof: safeTotalXof,
      extrasSubtotalXof: 0,
      discountXof: 0,
      taxesXof: 0,
      totalXof: safeTotalXof,
      depositRequiredXof: 0,
      amountPaidXof: 0,
      pricingSnapshotJson: JSON.stringify({ manual: true, totalXof: safeTotalXof }),
      cancellationPolicySnapshotJson: JSON.stringify({
        freeCancelHours: hotel.freeCancelHours,
        lateCancelPenaltyPct: hotel.lateCancelPenaltyPct,
      }),
      noShowActionToken: generateNoShowActionToken(),
      createdByUserId: user._id,
      createdAt: now,
      updatedAt: now,
    })

    const bookingRoomId = await ctx.db.insert('bookingRooms', {
      hotelId: args.hotelId,
      bookingId,
      roomTypeId: room.roomTypeId,
      roomId: room._id,
      nightlyRatesJson: JSON.stringify([]),
      subtotalXof: safeTotalXof,
    })

    // Verrouillage atomique ACID anti-double réservation
    await allocateRoomNights(ctx, {
      hotelId: args.hotelId,
      roomId: room._id,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      kind: 'booking',
      bookingId,
      bookingRoomId,
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'booking',
      entityId: bookingId,
      action: 'admin_manual_create',
      after: { bookingCode, roomNumber: room.roomNumber, status: args.status },
    })

    return { bookingId, bookingCode }
  },
})

/**
 * Transition contrôlée du statut d'une réservation (confirmée, arrivée, terminée, annulée, no_show).
 * Libère automatiquement les nuits verrouillées si le nouveau statut n'occupe plus la chambre.
 */
export const transitionBookingStatus = mutation({
  args: {
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    nextStatus: bookingStatusValidator,
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const booking = await ctx.db.get(args.bookingId)
    if (!booking || booking.hotelId !== args.hotelId) {
      throw new Error('Réservation introuvable pour cet établissement.')
    }

    assertValidStatusTransition(booking.status, args.nextStatus)

    const now = Date.now()
    await ctx.db.patch(booking._id, {
      status: args.nextStatus,
      cancelledAt: args.nextStatus === 'cancelled' ? now : booking.cancelledAt,
      cancellationReason:
        args.nextStatus === 'cancelled' || args.nextStatus === 'no_show'
          ? (args.reason ?? booking.cancellationReason)
          : booking.cancellationReason,
      noShowMarkedAt: args.nextStatus === 'no_show' ? now : booking.noShowMarkedAt,
      noShowAutoProcessed:
        args.nextStatus === 'no_show' ? false : booking.noShowAutoProcessed,
      updatedAt: now,
    })

    if (!statusOccupiesRoom(args.nextStatus)) {
      await releaseBookingRoomNights(ctx, booking._id)
    }

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'transition_status',
      before: { status: booking.status },
      after: { status: args.nextStatus, reason: args.reason },
    })

    return { ok: true, status: args.nextStatus }
  },
})

/**
 * Blocage manuel de dates (maintenance, usage interne) avec contrôle ACID anti-conflit.
 */
export const createBlock = mutation({
  args: {
    hotelId: v.id('hotels'),
    roomId: v.id('rooms'),
    startDate: v.string(),
    endDate: v.string(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    countNights(args.startDate, args.endDate)

    const blockId = await ctx.db.insert('blocks', {
      hotelId: args.hotelId,
      roomId: args.roomId,
      startDate: args.startDate,
      endDate: args.endDate,
      reason: args.reason.trim() || 'Maintenance',
      createdByUserId: user._id,
      createdAt: Date.now(),
    })

    await allocateRoomNights(ctx, {
      hotelId: args.hotelId,
      roomId: args.roomId,
      checkIn: args.startDate,
      checkOut: args.endDate,
      kind: 'manual_block',
      blockId,
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'block',
      entityId: blockId,
      action: 'create_block',
      after: args,
    })

    return { blockId }
  },
})

/** Supprime un blocage manuel et libère immédiatement les nuits associées. */
export const deleteBlock = mutation({
  args: {
    hotelId: v.id('hotels'),
    blockId: v.id('blocks'),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const block = await ctx.db.get(args.blockId)
    if (!block || block.hotelId !== args.hotelId) {
      throw new Error('Blocage introuvable.')
    }

    await releaseBlockRoomNights(ctx, block._id)
    await ctx.db.delete(block._id)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'block',
      entityId: block._id,
      action: 'delete_block',
      before: block,
    })

    return { ok: true }
  },
})

/**
 * Permet à la réception ou au gérant de maintenir une réservation en retard d'arrivée
 * (désactive l'annulation automatique No-Show après confirmation téléphone/WhatsApp).
 */
export const confirmLateArrivalByStaff = mutation({
  args: {
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const booking = await ctx.db.get(args.bookingId)
    if (!booking || booking.hotelId !== args.hotelId) {
      throw new ConvexError('Réservation introuvable pour cet établissement.')
    }
    if (booking.status !== 'pending' && booking.status !== 'confirmed') {
      throw new ConvexError(
        'Seule une réservation en attente ou confirmée peut être maintenue en arrivée tardive.',
      )
    }

    const now = Date.now()
    const cleanNote = args.note?.trim() || 'Confirmée par la réception'
    await ctx.db.patch(booking._id, {
      lateArrivalConfirmedAt: now,
      lateArrivalNote: cleanNote,
      lateArrivalConfirmedBy: 'staff',
      updatedAt: now,
    })

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'staff_confirm_late_arrival',
      after: { lateArrivalNote: cleanNote },
    })

    return { ok: true }
  },
})

/**
 * Permet à la réception d'envoyer ou renvoyer immédiatement l'email de relance
 * d'arrivée manquée (J+1) avec boutons 1-clic au client.
 */
export const sendManualNoShowReminder = mutation({
  args: {
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    portalBaseUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const [hotel, booking] = await Promise.all([
      ctx.db.get(args.hotelId),
      ctx.db.get(args.bookingId),
    ])
    if (!hotel || !booking || booking.hotelId !== args.hotelId) {
      throw new ConvexError('Réservation ou établissement introuvable.')
    }
    if (booking.status !== 'pending' && booking.status !== 'confirmed') {
      throw new ConvexError(
        'Impossible de relancer une réservation déjà traitée ou clôturée.',
      )
    }

    const guest = await ctx.db.get(booking.guestId)
    if (!guest?.email) {
      throw new ConvexError(
        'Ce client n’a pas d’adresse email enregistrée. Utilisez la relance WhatsApp ou téléphone.',
      )
    }

    const bookingRooms = await ctx.db
      .query('bookingRooms')
      .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
      .collect()
    const firstRoomLink = bookingRooms[0]
    const [room, roomType] = firstRoomLink
      ? await Promise.all([
          ctx.db.get(firstRoomLink.roomId),
          ctx.db.get(firstRoomLink.roomTypeId),
        ])
      : [null, null]

    const now = Date.now()
    const actionToken = booking.noShowActionToken || generateNoShowActionToken()
    const evalState = evaluateBookingNoShowState(
      {
        status: booking.status,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        amountPaidXof: booking.amountPaidXof,
        noShowReminderSentAt: booking.noShowReminderSentAt,
        lateArrivalConfirmedAt: booking.lateArrivalConfirmedAt,
        noShowMarkedAt: booking.noShowMarkedAt,
      },
      hotel,
      now,
    )

    await ctx.db.patch(booking._id, {
      noShowActionToken: actionToken,
      noShowReminderSentAt: now,
      noShowReminderError: undefined,
      updatedAt: now,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.notifications.sendNoShowGraceReminderEmail,
      {
        hotelId: hotel._id,
        hotelName: hotel.name,
        hotelEmail: hotel.email,
        hotelWhatsapp: hotel.whatsappPhone,
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        actionToken,
        guestName: guest.fullName,
        guestPhone: guest.phone,
        guestEmail: guest.email,
        roomTypeName: roomType?.nameFr ?? 'Hébergement Hôtel Lwili',
        roomNumber: room?.roomNumber ?? '—',
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        nights: booking.nights,
        totalXof: booking.totalXof,
        amountPaidXof: booking.amountPaidXof,
        deadlineDateIso: evalState.deadlineDateIso,
        deadlineHour: evalState.deadlineHour,
        isProtectedByPayment: evalState.isProtectedByPayment,
        portalBaseUrl: args.portalBaseUrl,
      },
    )

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'staff_send_no_show_reminder',
      after: { recipient: guest.email },
    })

    return { ok: true, sentTo: guest.email }
  },
})
