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
      after: {
        bookingCode,
        guestName: args.guestFullName.trim(),
        roomNumber: room.roomNumber,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        nights,
        totalXof: safeTotalXof,
        status: args.status,
      },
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

    const guest = await ctx.db.get(booking.guestId)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'transition_status',
      before: { status: booking.status },
      after: {
        status: args.nextStatus,
        bookingCode: booking.bookingCode,
        guestName: guest?.fullName,
        reason: args.reason,
      },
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

    const room = await ctx.db.get(args.roomId)
    if (!room || room.hotelId !== args.hotelId) {
      throw new ConvexError('Chambre introuvable pour cet établissement.')
    }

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
      after: {
        roomNumber: room.roomNumber,
        startDate: args.startDate,
        endDate: args.endDate,
        reason: args.reason.trim() || 'Maintenance',
      },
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

    const blockedRoom = await ctx.db.get(block.roomId)
    await releaseBlockRoomNights(ctx, block._id)
    await ctx.db.delete(block._id)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'block',
      entityId: block._id,
      action: 'delete_block',
      before: {
        ...block,
        roomNumber: blockedRoom?.roomNumber,
      },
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

    const guest = await ctx.db.get(booking.guestId)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'staff_confirm_late_arrival',
      after: {
        bookingCode: booking.bookingCode,
        guestName: guest?.fullName,
        lateArrivalNote: cleanNote,
      },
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
      after: {
        bookingCode: booking.bookingCode,
        guestName: guest.fullName,
        recipient: guest.email,
      },
    })

    return { ok: true, sentTo: guest.email }
  },
})

/**
 * Modification complète et atomique (ACID) d'une réservation depuis l'administration :
 * - Dates d'arrivée / départ (y compris arrivée anticipée ou prolongation)
 * - Chambre physique assignée (réallocation atomique de `roomNights` avec contrôle anti-conflit)
 * - Nombre d'adultes / enfants, heure d'arrivée estimée, source
 * - Coordonnées client (nom complet, téléphone, email)
 * - Montant total XOF (ajustement tarifaire manuel ou recalculé), demandes spéciales & notes internes
 * - Envoi optionnel d'un email récapitulatif de mise à jour au client via Resend.
 */
export const updateBookingDetails = mutation({
  args: {
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    roomId: v.id('rooms'),
    checkIn: v.string(),
    checkOut: v.string(),
    adults: v.number(),
    children: v.number(),
    guestFullName: v.string(),
    guestPhone: v.string(),
    guestEmail: v.optional(v.string()),
    estimatedArrivalTime: v.optional(v.string()),
    specialRequests: v.optional(v.string()),
    internalNotes: v.optional(v.string()),
    source: bookingSourceValidator,
    totalXof: v.number(),
    notifyGuestByEmail: v.optional(v.boolean()),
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
      throw new ConvexError('Réservation introuvable pour cet établissement.')
    }

    const cleanGuestName = args.guestFullName.trim()
    const cleanPhone = args.guestPhone.replace(/\s+/g, '')
    const cleanEmail = args.guestEmail?.trim().toLowerCase() || undefined
    if (cleanGuestName.length < 2) {
      throw new ConvexError('Le nom complet du client doit contenir au moins 2 caractères.')
    }
    if (cleanPhone.replace(/[^\d]/g, '').length < 6) {
      throw new ConvexError('Veuillez saisir un numéro de téléphone valide.')
    }

    const safeAdults = Math.max(1, Math.round(args.adults))
    const safeChildren = Math.max(0, Math.round(args.children))
    const safeTotalXof = Math.max(0, Math.round(args.totalXof))

    let nights: number
    try {
      nights = countNights(args.checkIn, args.checkOut)
    } catch (err) {
      throw new ConvexError(
        err instanceof Error
          ? err.message
          : 'La date de départ doit être postérieure à la date d’arrivée.',
      )
    }

    const [guest, bookingRooms, targetRoom] = await Promise.all([
      ctx.db.get(booking.guestId),
      ctx.db
        .query('bookingRooms')
        .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
        .collect(),
      ctx.db.get(args.roomId),
    ])

    if (!guest) {
      throw new ConvexError('Fiche client liée introuvable.')
    }
    if (!targetRoom || targetRoom.hotelId !== args.hotelId) {
      throw new ConvexError('Chambre sélectionnée introuvable pour cet établissement.')
    }

    const targetRoomType = await ctx.db.get(targetRoom.roomTypeId)
    const primaryBookingRoom = bookingRooms[0]
    const previousRoomId = primaryBookingRoom?.roomId
    const previousRoom = previousRoomId ? await ctx.db.get(previousRoomId) : null

    const datesChanged =
      booking.checkIn !== args.checkIn || booking.checkOut !== args.checkOut
    const roomChanged = previousRoomId !== targetRoom._id
    const occupiesRoom = statusOccupiesRoom(booking.status)

    if ((datesChanged || roomChanged) && !occupiesRoom) {
      throw new ConvexError(
        'Les dates et la chambre ne peuvent plus être modifiées sur un dossier clôturé ou annulé.',
      )
    }

    const now = Date.now()

    // 1) Réallocation ACID atomique des nuits si les dates ou la chambre changent
    if ((datesChanged || roomChanged) && occupiesRoom) {
      await releaseBookingRoomNights(ctx, booking._id)

      let activeBookingRoomId = primaryBookingRoom?._id
      if (activeBookingRoomId) {
        await ctx.db.patch(activeBookingRoomId, {
          roomId: targetRoom._id,
          roomTypeId: targetRoom.roomTypeId,
          subtotalXof: safeTotalXof,
        })
      } else {
        activeBookingRoomId = await ctx.db.insert('bookingRooms', {
          hotelId: args.hotelId,
          bookingId: booking._id,
          roomTypeId: targetRoom.roomTypeId,
          roomId: targetRoom._id,
          nightlyRatesJson: JSON.stringify([]),
          subtotalXof: safeTotalXof,
        })
      }

      try {
        await allocateRoomNights(ctx, {
          hotelId: args.hotelId,
          roomId: targetRoom._id,
          checkIn: args.checkIn,
          checkOut: args.checkOut,
          kind: 'booking',
          bookingId: booking._id,
          bookingRoomId: activeBookingRoomId,
          allowOccupiedRoom:
            booking.status === 'checked_in' && !roomChanged,
        })
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message.replace(/^ROOM_CONFLICT:\s*/i, '')
            : 'Conflit de disponibilité sur ces nouvelles dates.'
        throw new ConvexError(msg)
      }
    } else if (primaryBookingRoom && safeTotalXof !== booking.totalXof) {
      await ctx.db.patch(primaryBookingRoom._id, {
        subtotalXof: safeTotalXof,
      })
    }

    // 2) Mise à jour des coordonnées client liées
    await ctx.db.patch(guest._id, {
      fullName: cleanGuestName,
      phone: cleanPhone,
      email: cleanEmail,
      updatedAt: now,
    })

    // 3) Construction du résumé lisible des changements (audit + email client)
    const changeSummary: string[] = []
    if (booking.checkIn !== args.checkIn || booking.checkOut !== args.checkOut) {
      changeSummary.push(
        `Dates : ${booking.checkIn} → ${booking.checkOut} remplacées par ${args.checkIn} → ${args.checkOut} (${nights} nuit${nights > 1 ? 's' : ''})`,
      )
    }
    if (roomChanged) {
      changeSummary.push(
        `Chambre : ${previousRoom?.roomNumber ?? '—'} remplacée par ${targetRoom.roomNumber} (${targetRoomType?.nameFr ?? 'Chambre'})`,
      )
    }
    if (booking.adults !== safeAdults || booking.children !== safeChildren) {
      changeSummary.push(
        `Voyageurs : ${safeAdults} adulte${safeAdults > 1 ? 's' : ''}${safeChildren > 0 ? `, ${safeChildren} enfant${safeChildren > 1 ? 's' : ''}` : ''}`,
      )
    }
    if ((booking.estimatedArrivalTime ?? '') !== (args.estimatedArrivalTime?.trim() ?? '')) {
      changeSummary.push(
        `Heure d’arrivée estimée : ${args.estimatedArrivalTime?.trim() || 'Non précisée'}`,
      )
    }
    if (booking.totalXof !== safeTotalXof) {
      changeSummary.push(
        `Montant total ajusté à ${safeTotalXof.toLocaleString('fr-FR')} FCFA`,
      )
    }
    if (guest.fullName !== cleanGuestName || guest.phone !== cleanPhone) {
      changeSummary.push(`Coordonnées client actualisées (${cleanGuestName} · ${cleanPhone})`)
    }

    const checkInChanged = booking.checkIn !== args.checkIn

    // 4) Mise à jour de la réservation (réinitialise le suivi No-Show si la date d'arrivée change)
    await ctx.db.patch(booking._id, {
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      nights,
      adults: safeAdults,
      children: safeChildren,
      source: args.source,
      estimatedArrivalTime: args.estimatedArrivalTime?.trim() || undefined,
      specialRequests: args.specialRequests?.trim() || undefined,
      internalNotes: args.internalNotes?.trim() || undefined,
      roomsSubtotalXof: safeTotalXof,
      totalXof: safeTotalXof,
      ...(checkInChanged
        ? {
            noShowReminderSentAt: undefined,
            noShowReminderError: undefined,
            lateArrivalConfirmedAt: undefined,
            lateArrivalNote: undefined,
            lateArrivalConfirmedBy: undefined,
          }
        : {}),
      updatedAt: now,
    })

    // 5) Notification email facultative au client
    let emailQueued = false
    if (args.notifyGuestByEmail && cleanEmail) {
      await ctx.scheduler.runAfter(
        0,
        internal.notifications.sendBookingUpdatedEmail,
        {
          hotelId: hotel._id,
          hotelName: hotel.name,
          hotelEmail: hotel.email,
          hotelWhatsapp: hotel.whatsappPhone,
          bookingId: booking._id,
          bookingCode: booking.bookingCode,
          guestName: cleanGuestName,
          guestPhone: cleanPhone,
          guestEmail: cleanEmail,
          roomTypeName: targetRoomType?.nameFr ?? 'Hébergement Hôtel Lwili',
          roomNumber: targetRoom.roomNumber,
          checkIn: args.checkIn,
          checkOut: args.checkOut,
          nights,
          adults: safeAdults,
          children: safeChildren,
          estimatedArrivalTime: args.estimatedArrivalTime?.trim() || undefined,
          totalXof: safeTotalXof,
          amountPaidXof: booking.amountPaidXof,
          changeSummary,
          portalBaseUrl: args.portalBaseUrl,
        },
      )
      emailQueued = true
    }

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'admin_update_booking',
      before: {
        roomNumber: previousRoom?.roomNumber,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        adults: booking.adults,
        children: booking.children,
        totalXof: booking.totalXof,
      },
      after: {
        bookingCode: booking.bookingCode,
        guestName: cleanGuestName,
        roomNumber: targetRoom.roomNumber,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        adults: safeAdults,
        children: safeChildren,
        totalXof: safeTotalXof,
        changeSummary,
      },
    })

    return { ok: true, emailQueued, changeSummary }
  },
})
