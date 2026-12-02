import { ConvexError, v } from 'convex/values'
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from './_generated/server'
import { internal } from './_generated/api'
import { requireHotelRole } from './lib/auth'
import { recordAuditLog } from './lib/audit'
import { loadBurkinaFiscalProfile } from './lib/invoice/fiscalConfig'

/** Liste l'historique des paiements d'un hôtel avec liens PDF signés et statuts d'envoi. */
export const listHotelPayments = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    await requireHotelRole(ctx, hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const payments = await ctx.db
      .query('payments')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
      .order('desc')
      .collect()

    return await Promise.all(
      payments.map(async (p) => {
        const booking = await ctx.db.get(p.bookingId)
        const guest = booking ? await ctx.db.get(booking.guestId) : null
        const invoicePdfUrl = p.invoiceStorageId
          ? await ctx.storage.getUrl(p.invoiceStorageId)
          : null
        return {
          ...p,
          bookingCode: booking?.bookingCode ?? '—',
          guestName: guest?.fullName ?? 'Client',
          guestEmail: guest?.email ?? '',
          guestPhone: guest?.phone ?? '',
          invoicePdfUrl,
        }
      }),
    )
  },
})

/**
 * Enregistre un paiement au guichet (espèces, Orange Money, Moov Money, virement, carte),
 * attribue un numéro de facture normalisée séquentiel ininterrompu (Art. 564 CGI Burkina Faso),
 * génère le PDF A4 stocké dans Convex Storage et l'envoie par mail UNIQUEMENT si `sendInvoiceEmail === true`.
 */
export const recordManualPayment = mutation({
  args: {
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    amountXof: v.number(),
    method: v.union(
      v.literal('cash'),
      v.literal('orange_money'),
      v.literal('moov_money'),
      v.literal('bank_transfer'),
      v.literal('card'),
    ),
    note: v.optional(v.string()),
    sendInvoiceEmail: v.optional(v.boolean()),
    overrideRecipientEmail: v.optional(v.string()),
    stickerNumber: v.optional(v.string()),
    customerCompany: v.optional(v.string()),
    customerIfu: v.optional(v.string()),
    customerRccm: v.optional(v.string()),
    customerAddress: v.optional(v.string()),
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

    if (!hotel) {
      throw new ConvexError('Établissement introuvable.')
    }
    if (!booking || booking.hotelId !== args.hotelId) {
      throw new ConvexError('Réservation introuvable pour cet établissement.')
    }

    const amount = Math.round(args.amountXof)
    if (amount <= 0) {
      throw new ConvexError('Le montant encaissé doit être strictement positif.')
    }

    const now = Date.now()
    const fiscal = loadBurkinaFiscalProfile({
      name: hotel.name,
      address: hotel.address,
      city: hotel.city,
      country: hotel.country,
    })

    // Numéro de facture d'une série chronologique ininterrompue (Art. 564 CGI)
    const nextSeq = (hotel.invoiceSequence ?? 0) + 1
    const year = new Date(now).getUTCFullYear()
    const invoiceNumber = `${fiscal.invoicePrefix}-${year}-${String(nextSeq).padStart(5, '0')}`
    const receiptNumber = `REC-${booking.bookingCode}-${String(nextSeq).padStart(3, '0')}`

    await ctx.db.patch(hotel._id, {
      invoiceSequence: nextSeq,
      updatedAt: now,
    })

    const shouldSendEmail = Boolean(args.sendInvoiceEmail)
    const paymentId = await ctx.db.insert('payments', {
      hotelId: args.hotelId,
      bookingId: booking._id,
      amountXof: amount,
      method: args.method,
      status: 'paid',
      provider: 'manual',
      receiptNumber,
      invoiceNumber,
      invoiceStickerNumber: args.stickerNumber?.trim() || undefined,
      invoiceCustomerCompany: args.customerCompany?.trim() || undefined,
      invoiceCustomerIfu: args.customerIfu?.trim() || undefined,
      invoiceCustomerRccm: args.customerRccm?.trim() || undefined,
      invoiceCustomerAddress: args.customerAddress?.trim() || undefined,
      invoiceEmailStatus: shouldSendEmail ? 'queued' : 'not_sent',
      recordedByUserId: user._id,
      paidAt: now,
      metadataJson: args.note?.trim()
        ? JSON.stringify({ note: args.note.trim() })
        : undefined,
      createdAt: now,
    })

    const nextAmountPaid = booking.amountPaidXof + amount
    const nextStatus =
      booking.status === 'pending' ? 'confirmed' : booking.status

    await ctx.db.patch(booking._id, {
      amountPaidXof: nextAmountPaid,
      status: nextStatus,
      updatedAt: now,
    })

    // Génère le PDF A4 Normalisé DGI dans Convex Storage (+ envoi email Resend si demandé)
    await ctx.scheduler.runAfter(
      0,
      internal.invoices.generateAndOptionallyEmailInvoice,
      {
        paymentId,
        sendEmail: shouldSendEmail,
        overrideRecipientEmail: args.overrideRecipientEmail?.trim() || undefined,
      },
    )

    const guest = await ctx.db.get(booking.guestId)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'payment',
      entityId: paymentId,
      action: 'record_manual_payment',
      after: {
        bookingCode: booking.bookingCode,
        guestName: guest?.fullName,
        amountXof: amount,
        method: args.method,
        receiptNumber,
        invoiceNumber,
        sendInvoiceEmail: shouldSendEmail,
      },
    })

    return {
      paymentId,
      receiptNumber,
      invoiceNumber,
      amountPaidXof: nextAmountPaid,
      emailQueued: shouldSendEmail,
    }
  },
})

/**
 * Déclenche manuellement l'envoi (ou le renvoi) par email de la Facture PDF Normalisée
 * d'un paiement déjà enregistré.
 */
export const sendPaymentInvoiceByEmail = mutation({
  args: {
    hotelId: v.id('hotels'),
    paymentId: v.id('payments'),
    recipientEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const payment = await ctx.db.get(args.paymentId)
    if (!payment || payment.hotelId !== args.hotelId) {
      throw new ConvexError('Paiement introuvable pour cet établissement.')
    }

    const overrideEmail = args.recipientEmail?.trim() || undefined
    if (overrideEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(overrideEmail)) {
      throw new ConvexError('Adresse email destinataire invalide.')
    }

    await ctx.db.patch(payment._id, {
      invoiceEmailStatus: 'queued',
      invoiceEmailError: undefined,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.invoices.generateAndOptionallyEmailInvoice,
      {
        paymentId: payment._id,
        sendEmail: true,
        overrideRecipientEmail: overrideEmail,
      },
    )

    const booking = await ctx.db.get(payment.bookingId)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'payment',
      entityId: payment._id,
      action: 'send_payment_invoice_email',
      after: {
        bookingCode: booking?.bookingCode,
        invoiceNumber: payment.invoiceNumber ?? payment.receiptNumber,
        overrideEmail,
      },
    })

    return { ok: true }
  },
})

/**
 * Met à jour le numéro de Sticker DGI (ou les mentions client pro IFU/RCCM) sur une facture
 * et régénère automatiquement le fichier PDF stocké dans Convex.
 */
export const updatePaymentInvoiceMetadata = mutation({
  args: {
    hotelId: v.id('hotels'),
    paymentId: v.id('payments'),
    stickerNumber: v.optional(v.string()),
    customerCompany: v.optional(v.string()),
    customerIfu: v.optional(v.string()),
    customerRccm: v.optional(v.string()),
    customerAddress: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const payment = await ctx.db.get(args.paymentId)
    if (!payment || payment.hotelId !== args.hotelId) {
      throw new ConvexError('Paiement introuvable pour cet établissement.')
    }

    await ctx.db.patch(payment._id, {
      invoiceStickerNumber: args.stickerNumber?.trim() || undefined,
      invoiceCustomerCompany: args.customerCompany?.trim() || undefined,
      invoiceCustomerIfu: args.customerIfu?.trim() || undefined,
      invoiceCustomerRccm: args.customerRccm?.trim() || undefined,
      invoiceCustomerAddress: args.customerAddress?.trim() || undefined,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.invoices.generateAndOptionallyEmailInvoice,
      {
        paymentId: payment._id,
        sendEmail: false,
      },
    )

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'payment',
      entityId: payment._id,
      action: 'update_invoice_dgi_metadata',
      after: {
        invoiceNumber: payment.invoiceNumber,
        stickerNumber: args.stickerNumber?.trim() || undefined,
      },
    })

    return { ok: true }
  },
})

/**
 * Confirmation d'un paiement en ligne (ex. webhook LigdiCash) :
 * passe le paiement en `paid`, attribue le n° de facture normalisée ininterrompu,
 * génère la Facture PDF et l'envoie AUTOMATIQUEMENT par email au client.
 */
export const confirmOnlinePaymentAndEmitInvoice = internalMutation({
  args: {
    bookingId: v.id('bookings'),
    amountXof: v.number(),
    method: v.union(
      v.literal('orange_money'),
      v.literal('moov_money'),
      v.literal('card'),
    ),
    provider: v.string(),
    providerTxId: v.string(),
  },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get(args.bookingId)
    if (!booking) throw new ConvexError('Réservation introuvable.')

    const hotel = await ctx.db.get(booking.hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const now = Date.now()
    const fiscal = loadBurkinaFiscalProfile({
      name: hotel.name,
      address: hotel.address,
      city: hotel.city,
      country: hotel.country,
    })

    const nextSeq = (hotel.invoiceSequence ?? 0) + 1
    const year = new Date(now).getUTCFullYear()
    const invoiceNumber = `${fiscal.invoicePrefix}-${year}-${String(nextSeq).padStart(5, '0')}`
    const receiptNumber = `REC-${booking.bookingCode}-${String(nextSeq).padStart(3, '0')}`

    await ctx.db.patch(hotel._id, {
      invoiceSequence: nextSeq,
      updatedAt: now,
    })

    const amount = Math.round(args.amountXof)
    const paymentId = await ctx.db.insert('payments', {
      hotelId: hotel._id,
      bookingId: booking._id,
      amountXof: amount,
      method: args.method,
      status: 'paid',
      provider: args.provider,
      providerTxId: args.providerTxId,
      receiptNumber,
      invoiceNumber,
      invoiceEmailStatus: 'queued',
      paidAt: now,
      createdAt: now,
    })

    const nextAmountPaid = booking.amountPaidXof + amount
    await ctx.db.patch(booking._id, {
      amountPaidXof: nextAmountPaid,
      status: booking.status === 'pending' ? 'confirmed' : booking.status,
      holdExpiresAt: undefined,
      updatedAt: now,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.invoices.generateAndOptionallyEmailInvoice,
      {
        paymentId,
        sendEmail: true,
      },
    )

    const guest = await ctx.db.get(booking.guestId)
    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      entityType: 'payment',
      entityId: paymentId,
      action: 'confirm_online_payment',
      after: {
        bookingCode: booking.bookingCode,
        guestName: guest?.fullName,
        amountXof: amount,
        method: args.method,
        provider: args.provider,
        invoiceNumber,
      },
    })

    return { paymentId, invoiceNumber, receiptNumber }
  },
})

/** Charge toutes les données nécessaires à la génération du PDF DGI. */
export const getPaymentInvoicePayload = internalQuery({
  args: { paymentId: v.id('payments') },
  handler: async (ctx, { paymentId }) => {
    const payment = await ctx.db.get(paymentId)
    if (!payment) return null

    const [hotel, booking, recordedBy] = await Promise.all([
      ctx.db.get(payment.hotelId),
      ctx.db.get(payment.bookingId),
      payment.recordedByUserId ? ctx.db.get(payment.recordedByUserId) : null,
    ])
    if (!hotel || !booking) return null

    const [guest, bookingRooms, bookingExtras] = await Promise.all([
      ctx.db.get(booking.guestId),
      ctx.db
        .query('bookingRooms')
        .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
        .collect(),
      ctx.db
        .query('bookingExtras')
        .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
        .collect(),
    ])

    const br = bookingRooms[0]
    const [room, roomType] = br
      ? await Promise.all([ctx.db.get(br.roomId), ctx.db.get(br.roomTypeId)])
      : [null, null]

    let note = ''
    if (payment.metadataJson) {
      try {
        const parsed = JSON.parse(payment.metadataJson) as { note?: string }
        note = parsed.note ?? ''
      } catch {
        // ignore
      }
    }

    const lines: Array<{
      designation: string
      quantity: number
      unitPriceXof: number
      totalXof: number
    }> = [
      {
        designation: `Hebergement : ${roomType?.nameFr ?? 'Chambre'} (${room?.roomNumber ?? 'N/A'}) — du ${booking.checkIn} au ${booking.checkOut}`,
        quantity: booking.nights,
        unitPriceXof: Math.round(
          booking.roomsSubtotalXof / Math.max(1, booking.nights),
        ),
        totalXof: booking.roomsSubtotalXof,
      },
    ]

    for (const ex of bookingExtras) {
      lines.push({
        designation: ex.labelSnapshot,
        quantity: ex.quantity,
        unitPriceXof: ex.unitPriceXof,
        totalXof: ex.totalXof,
      })
    }

    return {
      hotel: {
        id: hotel._id,
        name: hotel.name,
        address: hotel.address,
        city: hotel.city,
        country: hotel.country,
        phone: hotel.phone,
        email: hotel.email,
      },
      booking: {
        id: booking._id,
        bookingCode: booking.bookingCode,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        nights: booking.nights,
        adults: booking.adults,
        children: booking.children,
        discountXof: booking.discountXof,
        taxesXof: booking.taxesXof,
        totalXof: booking.totalXof,
        amountPaidXof: booking.amountPaidXof,
      },
      room: {
        roomTypeName: roomType?.nameFr ?? 'Hébergement Hôtel Lwili',
        roomNumber: room?.roomNumber ?? '—',
      },
      guest: {
        fullName: guest?.fullName ?? 'Client',
        phone: guest?.phone ?? '',
        email: guest?.email,
      },
      payment: {
        id: payment._id,
        amountXof: payment.amountXof,
        method: payment.method,
        receiptNumber: payment.receiptNumber ?? `REC-${booking.bookingCode}`,
        invoiceNumber:
          payment.invoiceNumber ??
          payment.receiptNumber ??
          `FAC-${booking.bookingCode}`,
        paidAt: payment.paidAt ?? payment.createdAt,
        note,
        stickerNumber: payment.invoiceStickerNumber,
        customerCompany: payment.invoiceCustomerCompany,
        customerIfu: payment.invoiceCustomerIfu,
        customerRccm: payment.invoiceCustomerRccm,
        customerAddress: payment.invoiceCustomerAddress,
      },
      lines,
      recordedByName: recordedBy?.fullName ?? 'Réception / Paiement en ligne',
    }
  },
})

/** Enregistre le `storageId` du fichier PDF fraîchement généré. */
export const saveGeneratedInvoice = internalMutation({
  args: {
    paymentId: v.id('payments'),
    storageId: v.id('_storage'),
  },
  handler: async (ctx, { paymentId, storageId }) => {
    await ctx.db.patch(paymentId, {
      invoiceStorageId: storageId,
      invoiceGeneratedAt: Date.now(),
    })
  },
})

/** Met à jour le statut d'envoi email de la facture PDF et journalise dans `notifications`. */
export const recordInvoiceEmailResult = internalMutation({
  args: {
    paymentId: v.id('payments'),
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    recipient: v.string(),
    status: v.union(v.literal('sent'), v.literal('failed')),
    errorText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now()
    await ctx.db.patch(args.paymentId, {
      invoiceEmailStatus: args.status,
      invoiceEmailSentTo: args.recipient,
      invoiceEmailSentAt: args.status === 'sent' ? now : undefined,
      invoiceEmailError: args.errorText,
    })

    await ctx.db.insert('notifications', {
      hotelId: args.hotelId,
      bookingId: args.bookingId,
      channel: 'email',
      recipient: args.recipient,
      eventKey: 'payment_invoice_pdf',
      status: args.status,
      errorText: args.errorText,
      sentAt: args.status === 'sent' ? now : undefined,
      createdAt: now,
    })
  },
})
