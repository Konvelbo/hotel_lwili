import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireHotelRole } from './lib/auth'
import { recordAuditLog } from './lib/audit'

/** Liste l'historique des paiements d'un hôtel. */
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
        return {
          ...p,
          bookingCode: booking?.bookingCode ?? '—',
          guestName: guest?.fullName ?? 'Client',
        }
      }),
    )
  },
})

/**
 * Enregistre un paiement manuel reçu au guichet (espèces, Orange Money, Moov Money,
 * virement, carte) et met à jour atomiquement `amountPaidXof` sur la réservation.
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

    const amount = Math.round(args.amountXof)
    if (amount <= 0) {
      throw new Error('Le montant encaissé doit être strictement positif.')
    }

    const now = Date.now()
    const receiptNumber = `REC-${booking.bookingCode}-${String(now).slice(-4)}`

    const paymentId = await ctx.db.insert('payments', {
      hotelId: args.hotelId,
      bookingId: booking._id,
      amountXof: amount,
      method: args.method,
      status: 'paid',
      provider: 'manual',
      receiptNumber,
      recordedByUserId: user._id,
      paidAt: now,
      metadataJson: args.note ? JSON.stringify({ note: args.note }) : undefined,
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

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'payment',
      entityId: paymentId,
      action: 'record_manual_payment',
      after: {
        bookingCode: booking.bookingCode,
        amountXof: amount,
        method: args.method,
        receiptNumber,
      },
    })

    return { paymentId, receiptNumber, amountPaidXof: nextAmountPaid }
  },
})
