import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { enforceRateLimit } from './lib/rateLimit'
import { releaseBookingRoomNights } from './lib/occupancy'
import { recordAuditLog } from './lib/audit'
import {
  assertValidStatusTransition,
  calculateCancellationOutcome,
} from './lib/booking/statusMachine'

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

function normalizePhoneDigits(value: string): string {
  return value.replace(/\D/g, '').replace(/^00/, '')
}

function normalizeBookingCode(value: string, prefix: string): string {
  const compact = value.trim().toUpperCase().replace(/\s+/g, '')
  const cleanPrefix = prefix.trim().toUpperCase()
  if (compact.startsWith(`${cleanPrefix}-`)) return compact
  if (compact.startsWith(cleanPrefix) && compact.length > cleanPrefix.length) {
    return `${cleanPrefix}-${compact.slice(cleanPrefix.length).replace(/^-+/, '')}`
  }
  return compact
}

function matchesGuestContact(
  inputRaw: string,
  storedPhone: string,
  storedEmail?: string,
): boolean {
  const inputEmail = normalizeEmail(inputRaw)
  const guestEmail = storedEmail ? normalizeEmail(storedEmail) : ''
  if (guestEmail !== '' && guestEmail === inputEmail) {
    return true
  }

  if (inputRaw.includes('@')) return false

  const inputDigits = normalizePhoneDigits(inputRaw)
  const guestDigits = normalizePhoneDigits(storedPhone)
  const minDigits = Math.min(8, guestDigits.length)

  if (inputDigits.length < Math.max(6, minDigits) || guestDigits.length < 6) {
    return false
  }

  return (
    guestDigits === inputDigits ||
    guestDigits.endsWith(inputDigits) ||
    inputDigits.endsWith(guestDigits)
  )
}

/**
 * Page publique « Ma réservation » : accès sécurisé sans compte avec
 * le code de réservation (ex: LWL-4821) + téléphone ou email du client.
 */
export const lookupGuestBooking = query({
  args: {
    hotelSlug: v.string(),
    bookingCode: v.string(),
    contact: v.string(),
  },
  handler: async (ctx, args) => {
    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', args.hotelSlug))
      .unique()

    if (!hotel || !hotel.isActive) return null

    const code = normalizeBookingCode(args.bookingCode, hotel.bookingCodePrefix)
    const booking = await ctx.db
      .query('bookings')
      .withIndex('by_hotel_code', (q) =>
        q.eq('hotelId', hotel._id).eq('bookingCode', code),
      )
      .unique()

    if (!booking) return null

    const guest = await ctx.db.get(booking.guestId)
    if (!guest) return null

    if (!matchesGuestContact(args.contact, guest.phone, guest.email)) {
      return null
    }

    const [bookingRooms, bookingExtras, bookingPayments] = await Promise.all([
      ctx.db
        .query('bookingRooms')
        .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
        .collect(),
      ctx.db
        .query('bookingExtras')
        .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
        .collect(),
      ctx.db
        .query('payments')
        .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
        .collect(),
    ])

    const invoices = (
      await Promise.all(
        bookingPayments
          .filter((p) => p.status === 'paid' && Boolean(p.invoiceStorageId))
          .sort((a, b) => (b.paidAt ?? b.createdAt) - (a.paidAt ?? a.createdAt))
          .map(async (p) => {
            const pdfUrl = p.invoiceStorageId
              ? await ctx.storage.getUrl(p.invoiceStorageId)
              : null
            if (!pdfUrl) return null
            return {
              paymentId: p._id,
              invoiceNumber: p.invoiceNumber ?? p.receiptNumber ?? 'FACTURE',
              amountXof: p.amountXof,
              paidAt: p.paidAt ?? p.createdAt,
              pdfUrl,
            }
          }),
      )
    ).filter((x): x is NonNullable<typeof x> => x !== null)

    const roomType = bookingRooms[0]
      ? await ctx.db.get(bookingRooms[0].roomTypeId)
      : null
    const room = bookingRooms[0] ? await ctx.db.get(bookingRooms[0].roomId) : null

    const cancelPolicy = (() => {
      try {
        return JSON.parse(booking.cancellationPolicySnapshotJson) as {
          freeCancelHours?: number
          lateCancelPenaltyPct?: number
          checkInTime?: string
        }
      } catch {
        return {}
      }
    })()

    const cancellationPreview = calculateCancellationOutcome({
      checkIn: booking.checkIn,
      checkInTime: cancelPolicy.checkInTime ?? hotel.checkInTime,
      totalXof: booking.totalXof,
      amountPaidXof: booking.amountPaidXof,
      freeCancelHours: cancelPolicy.freeCancelHours ?? hotel.freeCancelHours,
      lateCancelPenaltyPct:
        cancelPolicy.lateCancelPenaltyPct ?? hotel.lateCancelPenaltyPct,
    })

    return {
      bookingId: booking._id,
      bookingCode: booking.bookingCode,
      status: booking.status,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      nights: booking.nights,
      adults: booking.adults,
      children: booking.children,
      guestName: guest.fullName,
      guestPhone: guest.phone,
      guestEmail: guest.email,
      roomTypeName: roomType?.nameFr ?? 'Hébergement Hôtel Lwili',
      roomNumber: room?.roomNumber ?? '',
      extras: bookingExtras,
      totalXof: booking.totalXof,
      amountPaidXof: booking.amountPaidXof,
      balanceRemainingXof: Math.max(0, booking.totalXof - booking.amountPaidXof),
      cancellationPreview,
      dateChangeRequest: booking.dateChangeRequest,
      invoices,
    }
  },
})

/**
 * Annulation autonome depuis « Ma réservation » (avec calcul de pénalité figé + libération immédiate des nuits).
 */
export const cancelGuestBooking = mutation({
  args: {
    hotelSlug: v.string(),
    bookingCode: v.string(),
    contact: v.string(),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const code = args.bookingCode.trim().toUpperCase()
    await enforceRateLimit(ctx, {
      key: `guest_cancel:${code}`,
      maxRequests: 5,
      windowMs: 15 * 60 * 1000,
    })

    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', args.hotelSlug))
      .unique()
    if (!hotel) throw new Error('Établissement introuvable.')

    const normalizedCode = normalizeBookingCode(
      args.bookingCode,
      hotel.bookingCodePrefix,
    )
    const booking = await ctx.db
      .query('bookings')
      .withIndex('by_hotel_code', (q) =>
        q.eq('hotelId', hotel._id).eq('bookingCode', normalizedCode),
      )
      .unique()
    if (!booking) throw new Error('Réservation introuvable.')

    const guest = await ctx.db.get(booking.guestId)
    if (!guest) throw new Error('Client introuvable.')

    if (!matchesGuestContact(args.contact, guest.phone, guest.email)) {
      throw new Error('Coordonnées ne correspondant pas à cette réservation.')
    }

    assertValidStatusTransition(booking.status, 'cancelled')

    await ctx.db.patch(booking._id, {
      status: 'cancelled',
      cancelledAt: Date.now(),
      cancellationReason: args.reason?.trim() || 'Annulation demandée par le client',
      updatedAt: Date.now(),
    })

    await releaseBookingRoomNights(ctx, booking._id)

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'guest_self_cancel',
      before: { status: booking.status },
      after: { status: 'cancelled', reason: args.reason },
    })

    return { ok: true, status: 'cancelled' as const }
  },
})
