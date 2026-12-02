import { v } from 'convex/values'
import { internal } from './_generated/api'
import { internalMutation, mutation } from './_generated/server'
import { allocateRoomNights, findAvailableRoomsForStay, releaseBookingRoomNights } from './lib/occupancy'
import { enforceRateLimit } from './lib/rateLimit'
import { recordAuditLog } from './lib/audit'
import { calculateStayPricing } from './lib/booking/pricing'
import { generateBookingCode, generateFallbackBookingCode } from './lib/booking/bookingCode'
import { countNights, getTodayInOuagadougou } from './lib/booking/dates'
import {
  evaluateBookingNoShowState,
  generateNoShowActionToken,
} from './lib/booking/noShowPolicy'

declare const process: { env?: Record<string, string | undefined> }

/**
 * Tunnel de réservation public SANS COMPTE.
 * Exécuté en transaction ACID sérialisable : vérifie la dispo, calcule le prix
 * serveur, fige le snapshot tarifaire, verrouille `roomNights` et programme
 * l'expiration automatique du verrou (10-15 min) si paiement en ligne.
 */
export const createPublicBooking = mutation({
  args: {
    hotelSlug: v.string(),
    roomTypeSlug: v.string(),
    checkIn: v.string(),
    checkOut: v.string(),
    adults: v.number(),
    children: v.number(),
    guestFullName: v.string(),
    guestPhone: v.string(),
    guestEmail: v.optional(v.string()),
    estimatedArrivalTime: v.optional(v.string()),
    specialRequests: v.optional(v.string()),
    paymentChoice: v.union(
      v.literal('pay_on_arrival'),
      v.literal('online_deposit'),
      v.literal('online_full'),
    ),
    extraCodes: v.optional(v.array(v.object({ code: v.string(), quantity: v.number() }))),
    promoCode: v.optional(v.string()),
    honeypot: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Protection anti-spam discrète (honeypot + rate limit par téléphone)
    if (args.honeypot && args.honeypot.trim().length > 0) {
      throw new Error('Requête rejetée par la protection anti-spam.')
    }

    const cleanPhone = args.guestPhone.replace(/\s+/g, '')
    const cleanFullName = args.guestFullName.trim().slice(0, 120)
    const cleanEmail = args.guestEmail?.trim().toLowerCase().slice(0, 160) || undefined
    const cleanSpecialRequests = args.specialRequests?.trim().slice(0, 1000) || undefined
    const cleanArrivalTime = args.estimatedArrivalTime?.trim().slice(0, 40) || undefined

    if (cleanFullName.length < 2) {
      throw new Error('Veuillez indiquer votre nom complet (au moins 2 caractères).')
    }
    if (cleanPhone.replace(/\D/g, '').length < 8) {
      throw new Error('Veuillez saisir un numéro de téléphone valide (au moins 8 chiffres).')
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Adresse email invalide.')
    }

    await enforceRateLimit(ctx, {
      key: `booking_create:${cleanPhone}`,
      maxRequests: 6,
      windowMs: 15 * 60 * 1000,
    })

    const nights = countNights(args.checkIn, args.checkOut)
    const todayIso = getTodayInOuagadougou()
    if (args.checkIn < todayIso) {
      throw new Error("La date d'arrivée ne peut pas être dans le passé.")
    }

    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', args.hotelSlug))
      .unique()
    if (!hotel || !hotel.isActive) {
      throw new Error('Établissement introuvable.')
    }

    if (args.paymentChoice === 'pay_on_arrival' && !hotel.allowPayOnArrival) {
      throw new Error("Le paiement à l'arrivée n'est pas activé pour cet établissement.")
    }

    const roomType = await ctx.db
      .query('roomTypes')
      .withIndex('by_hotel_slug', (q) =>
        q.eq('hotelId', hotel._id).eq('slug', args.roomTypeSlug),
      )
      .unique()
    if (!roomType || !roomType.isPublished) {
      throw new Error("Ce type d'hébergement n'est pas disponible.")
    }

    if (
      args.adults < 1 ||
      args.adults > roomType.maxAdults ||
      args.children > roomType.maxChildren ||
      args.adults + args.children > roomType.maxOccupancy
    ) {
      throw new Error(
        `Capacité maximale dépassée pour ${roomType.nameFr} (${roomType.maxOccupancy} pers. max).`,
      )
    }

    // 1) Trouver une chambre physique libre sur tout [checkIn, checkOut)
    const freeRooms = await findAvailableRoomsForStay(ctx, {
      hotelId: hotel._id,
      roomTypeId: roomType._id,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
    })
    if (freeRooms.length === 0) {
      throw new Error(
        'Plus aucune chambre de cette catégorie n’est libre pour ces dates. Merci de choisir d’autres dates.',
      )
    }
    const chosenRoom = freeRooms[0]

    // 2) Calcul tarifaire serveur complet en entiers XOF
    const [seasons, rates, catalogExtras, hotelPricingEvents] = await Promise.all([
      ctx.db
        .query('seasons')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('rates')
        .withIndex('by_hotel_room_type', (q) =>
          q.eq('hotelId', hotel._id).eq('roomTypeId', roomType._id),
        )
        .collect(),
      ctx.db
        .query('extrasCatalog')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
      ctx.db
        .query('pricingEvents')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect(),
    ])

    const selectedExtras = (args.extraCodes ?? [])
      .map((sel) => {
        const found = catalogExtras.find((e) => e.code === sel.code && e.isActive)
        if (!found || sel.quantity <= 0) return null
        const normalizedQty =
          found.code === 'airport_shuttle'
            ? 1
            : Math.max(1, Math.min(4, Math.round(sel.quantity)))
        return {
          code: found.code,
          label: found.labelFr,
          pricingMode: found.pricingMode,
          priceXof: found.priceXof,
          quantity: normalizedQty,
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)

    let promoRule = null
    let legacyPromoDoc = null
    if (args.promoCode && args.promoCode.trim()) {
      const normalizedCode = args.promoCode.trim().toUpperCase()
      const promoDoc = await ctx.db
        .query('promoCodes')
        .withIndex('by_hotel_code', (q) =>
          q.eq('hotelId', hotel._id).eq('code', normalizedCode),
        )
        .unique()
      if (
        promoDoc &&
        promoDoc.isActive &&
        (promoDoc.maxUses === undefined || promoDoc.currentUses < promoDoc.maxUses)
      ) {
        legacyPromoDoc = promoDoc
        promoRule = {
          code: promoDoc.code,
          discountType: promoDoc.discountType,
          discountValue: promoDoc.discountValue,
          validFrom: promoDoc.validFrom,
          validUntil: promoDoc.validUntil,
          minNights: promoDoc.minNights,
          isActive: promoDoc.isActive,
        }
      }
    }

    const quote = calculateStayPricing({
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      adults: args.adults,
      children: args.children,
      basePriceXof: roomType.basePriceXof,
      roomTypeSlug: roomType.slug,
      seasons: seasons.map((s) => ({
        id: s._id,
        name: s.name,
        startDate: s.startDate,
        endDate: s.endDate,
        priority: s.priority,
      })),
      rates: rates.map((r) => ({
        seasonId: r.seasonId,
        weekdayPriceXof: r.weekdayPriceXof,
        weekendPriceXof: r.weekendPriceXof,
        minNights: r.minNights,
        longStayMinNights: r.longStayMinNights,
        longStayDiscountPct: r.longStayDiscountPct,
      })),
      pricingEvents: hotelPricingEvents.map((ev) => ({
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
      })),
      enteredPromoCode: args.promoCode,
      extras: selectedExtras,
      promoCode: promoRule,
      touristTaxPerNightXof: hotel.touristTaxPerNightXof,
      depositPercent: hotel.depositPercent,
      todayIso,
    })

    if (!quote.meetsMinStay) {
      throw new Error(
        `Un séjour minimum de ${quote.minNightsRequired} nuits est requis sur cette période.`,
      )
    }

    const now = Date.now()

    // 3) Upsert fiche client automatique par téléphone
    let guest = await ctx.db
      .query('guests')
      .withIndex('by_hotel_phone', (q) =>
        q.eq('hotelId', hotel._id).eq('phone', cleanPhone),
      )
      .first()

    if (!guest) {
      const guestId = await ctx.db.insert('guests', {
        hotelId: hotel._id,
        fullName: cleanFullName,
        phone: cleanPhone,
        email: cleanEmail,
        createdAt: now,
        updatedAt: now,
      })
      guest = (await ctx.db.get(guestId))!
    } else if (!guest.email && cleanEmail) {
      // Ne jamais écraser le nom ni l'email existant d'un client connu depuis un formulaire public non authentifié
      await ctx.db.patch(guest._id, {
        email: cleanEmail,
        updatedAt: now,
      })
    }

    // 4) Génération d'un code de réservation unique (ex: LWL-4821)
    let bookingCode = generateBookingCode(hotel.bookingCodePrefix)
    const existingCode = await ctx.db
      .query('bookings')
      .withIndex('by_hotel_code', (q) =>
        q.eq('hotelId', hotel._id).eq('bookingCode', bookingCode),
      )
      .unique()
    if (existingCode) {
      bookingCode = generateFallbackBookingCode(hotel.bookingCodePrefix)
    }

    const onlinePaymentEnabled =
      typeof process !== 'undefined' &&
      (process as unknown as { env?: Record<string, string | undefined> }).env
        ?.ONLINE_PAYMENT_ENABLED === 'true'
    const requiresOnlinePayment =
      onlinePaymentEnabled && args.paymentChoice !== 'pay_on_arrival'
    const holdExpiresAt = requiresOnlinePayment
      ? now + hotel.holdDurationMinutes * 60 * 1000
      : undefined

    const bookingId = await ctx.db.insert('bookings', {
      hotelId: hotel._id,
      guestId: guest._id,
      bookingCode,
      status: 'pending',
      source: 'website',
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      nights,
      adults: args.adults,
      children: args.children,
      estimatedArrivalTime: cleanArrivalTime,
      specialRequests: cleanSpecialRequests,
      currency: hotel.currency,
      roomsSubtotalXof: quote.roomsSubtotalXof,
      extrasSubtotalXof: quote.extrasSubtotalXof,
      discountXof: quote.discountXof,
      taxesXof: quote.taxesXof,
      totalXof: quote.totalXof,
      depositRequiredXof:
        args.paymentChoice === 'online_full'
          ? quote.totalXof
          : args.paymentChoice === 'online_deposit'
            ? quote.depositRequiredXof
            : 0,
      amountPaidXof: 0,
      promoCodeSnapshot:
        quote.appliedEventCode ??
        quote.appliedEventLabel ??
        (quote.promoApplied ? promoRule?.code : undefined),
      pricingSnapshotJson: JSON.stringify(quote),
      cancellationPolicySnapshotJson: JSON.stringify({
        freeCancelHours: hotel.freeCancelHours,
        lateCancelPenaltyPct: hotel.lateCancelPenaltyPct,
        checkInTime: hotel.checkInTime,
      }),
      noShowActionToken: generateNoShowActionToken(),
      holdExpiresAt,
      createdAt: now,
      updatedAt: now,
    })

    const bookingRoomId = await ctx.db.insert('bookingRooms', {
      hotelId: hotel._id,
      bookingId,
      roomTypeId: roomType._id,
      roomId: chosenRoom._id,
      nightlyRatesJson: JSON.stringify(quote.nightlyBreakdown),
      subtotalXof: quote.roomsSubtotalXof,
    })

    for (const extra of quote.extrasBreakdown) {
      await ctx.db.insert('bookingExtras', {
        hotelId: hotel._id,
        bookingId,
        extraCode: extra.code,
        labelSnapshot: extra.label,
        quantity: extra.quantity,
        unitPriceXof: extra.unitPriceXof,
        totalXof: extra.totalXof,
      })
    }

    // 5) Verrouillage atomique nuit par nuit (ACID anti-double réservation)
    await allocateRoomNights(ctx, {
      hotelId: hotel._id,
      roomId: chosenRoom._id,
      checkIn: args.checkIn,
      checkOut: args.checkOut,
      kind: 'booking',
      bookingId,
      bookingRoomId,
    })

    // 5b) Incrément atomique des compteurs d'utilisation d'événement / code promo
    if (quote.appliedEventId) {
      const appliedEventDoc = hotelPricingEvents.find(
        (ev) => ev._id === quote.appliedEventId,
      )
      if (appliedEventDoc) {
        await ctx.db.patch(appliedEventDoc._id, {
          currentUses: appliedEventDoc.currentUses + 1,
          totalDiscountGrantedXof:
            appliedEventDoc.totalDiscountGrantedXof + quote.eventDiscountXof,
          updatedAt: now,
        })
      }
    } else if (quote.promoApplied && quote.promoDiscountXof > 0 && legacyPromoDoc) {
      await ctx.db.patch(legacyPromoDoc._id, {
        currentUses: legacyPromoDoc.currentUses + 1,
      })
    }

    // 6) Expiration automatique du verrou temporaire si paiement en ligne non reçu
    if (requiresOnlinePayment && holdExpiresAt) {
      await ctx.scheduler.runAfter(
        hotel.holdDurationMinutes * 60 * 1000,
        internal.bookings.expireHoldIfUnpaid,
        { bookingId },
      )
    }

    // 7) Envoi asynchrone des emails transactionnels (client + alerte gérant) via Resend
    const paymentChoiceLabel =
      args.paymentChoice === 'pay_on_arrival'
        ? "Paiement à l'arrivée"
        : args.paymentChoice === 'online_deposit'
          ? `Acompte en ligne (${hotel.depositPercent} %)`
          : 'Paiement intégral en ligne'

    await ctx.scheduler.runAfter(
      0,
      internal.notifications.sendBookingConfirmationEmails,
      {
        hotelId: hotel._id,
        hotelName: hotel.name,
        hotelEmail: hotel.email,
        hotelWhatsapp: hotel.whatsappPhone,
        bookingId,
        bookingCode,
        guestName: cleanFullName,
        guestPhone: cleanPhone,
        guestEmail: cleanEmail,
        roomTypeName: roomType.nameFr,
        roomNumber: chosenRoom.roomNumber,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        nights,
        totalXof: quote.totalXof,
        paymentChoiceLabel,
      },
    )

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      entityType: 'booking',
      entityId: bookingId,
      action: 'public_create',
      after: {
        bookingCode,
        guestName: cleanFullName,
        roomTypeName: roomType.nameFr,
        roomNumber: chosenRoom.roomNumber,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        nights,
        totalXof: quote.totalXof,
      },
    })

    return {
      bookingId,
      bookingCode,
      roomNumber: chosenRoom.roomNumber,
      roomTypeName: roomType.nameFr,
      totalXof: quote.totalXof,
      depositRequiredXof:
        args.paymentChoice === 'online_full'
          ? quote.totalXof
          : args.paymentChoice === 'online_deposit'
            ? quote.depositRequiredXof
            : 0,
      holdExpiresAt,
    }
  },
})

/**
 * Libère automatiquement la chambre après 10-15 min si une réservation avec paiement
 * en ligne est restée en attente sans règlement.
 */
export const expireHoldIfUnpaid = internalMutation({
  args: { bookingId: v.id('bookings') },
  handler: async (ctx, { bookingId }) => {
    const booking = await ctx.db.get(bookingId)
    if (!booking) return
    if (booking.status !== 'pending') return
    if (!booking.holdExpiresAt || booking.amountPaidXof > 0) return

    await ctx.db.patch(booking._id, {
      status: 'expired',
      updatedAt: Date.now(),
    })

    await releaseBookingRoomNights(ctx, booking._id)

    await recordAuditLog(ctx, {
      hotelId: booking.hotelId,
      entityType: 'booking',
      entityId: booking._id,
      action: 'auto_expire_hold',
      before: { status: 'pending' },
      after: { status: 'expired', bookingCode: booking.bookingCode },
    })
  },
})

/**
 * Cron horaire : détecte les clients non présentés après leur date d'arrivée (J+1).
 * 1. Dès l'heure de relance (ex. 09h00 Ouagadougou à J+1) : envoie l'email de relance
 *    avec liens 1-clic (Confirmer arrivée tardive / Annuler / WhatsApp).
 * 2. À l'heure limite de fin de grâce (ex. 22h00 Ouagadougou à J+1) : sans confirmation
 *    d'arrivée tardive et hors réservation prépayée protégée, passe automatiquement en
 *    `no_show`, libère toutes les nuits restantes et notifie client + gérant.
 */
export const processOverdueCheckIns = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const hotels = await ctx.db.query('hotels').collect()
    let remindersQueued = 0
    let autoMarkedNoShow = 0

    for (const hotel of hotels) {
      if (!hotel.isActive) continue

      const [pendingBookings, confirmedBookings] = await Promise.all([
        ctx.db
          .query('bookings')
          .withIndex('by_hotel_status', (q) =>
            q.eq('hotelId', hotel._id).eq('status', 'pending'),
          )
          .collect(),
        ctx.db
          .query('bookings')
          .withIndex('by_hotel_status', (q) =>
            q.eq('hotelId', hotel._id).eq('status', 'confirmed'),
          )
          .collect(),
      ])

      const candidates = [...pendingBookings, ...confirmedBookings]

      for (const booking of candidates) {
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

        if (!evalState.shouldAutoMarkNoShow && !evalState.shouldSendReminder) {
          continue
        }

        const [guest, bookingRooms] = await Promise.all([
          ctx.db.get(booking.guestId),
          ctx.db
            .query('bookingRooms')
            .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
            .collect(),
        ])
        const firstRoomLink = bookingRooms[0]
        const [room, roomType] = firstRoomLink
          ? await Promise.all([
              ctx.db.get(firstRoomLink.roomId),
              ctx.db.get(firstRoomLink.roomTypeId),
            ])
          : [null, null]

        if (evalState.shouldAutoMarkNoShow) {
          await ctx.db.patch(booking._id, {
            status: 'no_show',
            noShowMarkedAt: now,
            noShowAutoProcessed: true,
            cancellationReason:
              'Non-présentation : aucune nouvelle à l’issue du délai de grâce (J+1).',
            updatedAt: now,
          })

          await releaseBookingRoomNights(ctx, booking._id)

          await ctx.scheduler.runAfter(
            0,
            internal.notifications.sendNoShowAutoCancelledEmails,
            {
              hotelId: hotel._id,
              hotelName: hotel.name,
              hotelEmail: hotel.email,
              hotelWhatsapp: hotel.whatsappPhone,
              bookingId: booking._id,
              bookingCode: booking.bookingCode,
              guestName: guest?.fullName ?? 'Voyageur',
              guestPhone: guest?.phone ?? '',
              guestEmail: guest?.email,
              roomTypeName: roomType?.nameFr ?? 'Hébergement Hôtel Lwili',
              roomNumber: room?.roomNumber ?? '—',
              checkIn: booking.checkIn,
              checkOut: booking.checkOut,
              totalXof: booking.totalXof,
            },
          )

          await recordAuditLog(ctx, {
            hotelId: hotel._id,
            entityType: 'booking',
            entityId: booking._id,
            action: 'auto_no_show_release',
            before: { status: booking.status },
            after: {
              status: 'no_show',
              bookingCode: booking.bookingCode,
              guestName: guest?.fullName ?? 'Voyageur',
              roomNumber: room?.roomNumber,
              deadlineDateIso: evalState.deadlineDateIso,
              deadlineHour: evalState.deadlineHour,
            },
          })

          autoMarkedNoShow += 1
          continue
        }

        if (evalState.shouldSendReminder) {
          const actionToken =
            booking.noShowActionToken || generateNoShowActionToken()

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
              guestName: guest?.fullName ?? 'Voyageur',
              guestPhone: guest?.phone ?? '',
              guestEmail: guest?.email,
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
            },
          )

          await recordAuditLog(ctx, {
            hotelId: hotel._id,
            entityType: 'booking',
            entityId: booking._id,
            action: 'no_show_reminder_sent',
            after: {
              bookingCode: booking.bookingCode,
              guestName: guest?.fullName ?? 'Voyageur',
              guestEmail: guest?.email ?? null,
              deadlineDateIso: evalState.deadlineDateIso,
              deadlineHour: evalState.deadlineHour,
              isProtectedByPayment: evalState.isProtectedByPayment,
            },
          })

          remindersQueued += 1
        }
      }
    }

    return { remindersQueued, autoMarkedNoShow }
  },
})
