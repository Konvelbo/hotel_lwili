import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { internal } from './_generated/api'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { enforceRateLimit } from './lib/rateLimit'
import { releaseBookingRoomNights } from './lib/occupancy'
import { recordAuditLog } from './lib/audit'
import {
  assertValidStatusTransition,
  calculateCancellationOutcome,
} from './lib/booking/statusMachine'
import { evaluateBookingNoShowState } from './lib/booking/noShowPolicy'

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

  if (inputDigits.length < Math.max(8, minDigits) || guestDigits.length < 8) {
    return false
  }

  return (
    guestDigits === inputDigits ||
    guestDigits.endsWith(inputDigits) ||
    inputDigits.endsWith(guestDigits)
  )
}

async function resolveVerifiedGuestBooking(
  ctx: QueryCtx | MutationCtx,
  args: {
    hotelSlug: string
    bookingCode?: string
    contact?: string
    token?: string
  },
) {
  const hotel = await ctx.db
    .query('hotels')
    .withIndex('by_slug', (q) => q.eq('slug', args.hotelSlug))
    .unique()

  if (!hotel || !hotel.isActive) return null

  const cleanToken = args.token?.trim()
  if (cleanToken) {
    if (cleanToken.length < 16) return null
    const bookingByToken = await ctx.db
      .query('bookings')
      .withIndex('by_no_show_token', (q) => q.eq('noShowActionToken', cleanToken))
      .first()
    if (!bookingByToken || bookingByToken.hotelId !== hotel._id) return null
    const guest = await ctx.db.get(bookingByToken.guestId)
    if (!guest) return null
    return { hotel, booking: bookingByToken, guest }
  }

  if (!args.bookingCode?.trim() || !args.contact?.trim()) return null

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

  return { hotel, booking, guest }
}

/**
 * Page publique « Ma réservation » : accès sécurisé sans compte avec
 * le code de réservation (ex: LWL-4821) + téléphone/email, OU via le jeton
 * sécurisé reçu dans l'email de relance d'arrivée (J+1).
 */
export const lookupGuestBooking = query({
  args: {
    hotelSlug: v.string(),
    bookingCode: v.optional(v.string()),
    contact: v.optional(v.string()),
    token: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const resolved = await resolveVerifiedGuestBooking(ctx, args)
    if (!resolved) return null

    const { hotel, booking, guest } = resolved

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

    const noShowGrace = evaluateBookingNoShowState(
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
      Date.now(),
    )

    return {
      bookingId: booking._id,
      bookingCode: booking.bookingCode,
      status: booking.status,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      nights: booking.nights,
      adults: booking.adults,
      children: booking.children,
      estimatedArrivalTime: booking.estimatedArrivalTime ?? '',
      specialRequests: booking.specialRequests ?? '',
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
      noShowGrace,
      lateArrivalConfirmedAt: booking.lateArrivalConfirmedAt,
      lateArrivalNote: booking.lateArrivalNote,
      noShowReminderSentAt: booking.noShowReminderSentAt,
      noShowMarkedAt: booking.noShowMarkedAt,
      dateChangeRequest: booking.dateChangeRequest,
      invoices,
    }
  },
})

/**
 * Annulation autonome depuis « Ma réservation » ou via le lien email (libération immédiate des nuits).
 */
export const cancelGuestBooking = mutation({
  args: {
    hotelSlug: v.string(),
    bookingCode: v.optional(v.string()),
    contact: v.optional(v.string()),
    token: v.optional(v.string()),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rateKey =
      args.token?.trim() || args.bookingCode?.trim().toUpperCase() || 'unknown'
    await enforceRateLimit(ctx, {
      key: `guest_cancel:${rateKey}`,
      maxRequests: 5,
      windowMs: 15 * 60 * 1000,
    })

    const resolved = await resolveVerifiedGuestBooking(ctx, args)
    if (!resolved) {
      throw new ConvexError(
        'Réservation introuvable ou coordonnées ne correspondant pas à ce dossier.',
      )
    }

    const { hotel, booking } = resolved

    try {
      assertValidStatusTransition(booking.status, 'cancelled')
    } catch (err) {
      throw new ConvexError(
        err instanceof Error
          ? err.message
          : 'Cette réservation ne peut plus être annulée.',
      )
    }

    await ctx.db.patch(booking._id, {
      status: 'cancelled',
      cancelledAt: Date.now(),
      cancellationReason:
        args.reason?.trim() || 'Annulation demandée par le client',
      updatedAt: Date.now(),
    })

    await releaseBookingRoomNights(ctx, booking._id)

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'guest_self_cancel',
      before: { status: booking.status },
      after: {
        status: 'cancelled',
        bookingCode: booking.bookingCode,
        guestName: resolved.guest.fullName,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        reason: args.reason,
      },
    })

    return { ok: true, status: 'cancelled' as const }
  },
})

/**
 * Confirmation d'arrivée tardive par le client (depuis le lien email J+1 ou « Ma réservation »).
 * Désactive immédiatement la clôture automatique en No-Show et alerte la réception.
 */
export const confirmGuestLateArrival = mutation({
  args: {
    hotelSlug: v.string(),
    bookingCode: v.optional(v.string()),
    contact: v.optional(v.string()),
    token: v.optional(v.string()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const rateKey =
      args.token?.trim() || args.bookingCode?.trim().toUpperCase() || 'unknown'
    await enforceRateLimit(ctx, {
      key: `guest_late_arrival:${rateKey}`,
      maxRequests: 8,
      windowMs: 15 * 60 * 1000,
    })

    const resolved = await resolveVerifiedGuestBooking(ctx, args)
    if (!resolved) {
      throw new ConvexError(
        'Réservation introuvable ou lien de confirmation expiré.',
      )
    }

    const { hotel, booking, guest } = resolved

    if (booking.status !== 'pending' && booking.status !== 'confirmed') {
      throw new ConvexError(
        'Ce dossier n’est plus en attente d’arrivée (déjà enregistré, annulé ou clôturé).',
      )
    }

    const now = Date.now()
    const cleanNote =
      args.note?.trim() || 'Arrivée tardive confirmée par le client'

    await ctx.db.patch(booking._id, {
      lateArrivalConfirmedAt: now,
      lateArrivalNote: cleanNote,
      lateArrivalConfirmedBy: 'guest',
      updatedAt: now,
    })

    const bookingRooms = await ctx.db
      .query('bookingRooms')
      .withIndex('by_booking', (q) => q.eq('bookingId', booking._id))
      .collect()
    const room = bookingRooms[0] ? await ctx.db.get(bookingRooms[0].roomId) : null

    await ctx.scheduler.runAfter(
      0,
      internal.notifications.sendLateArrivalConfirmedAlert,
      {
        hotelId: hotel._id,
        hotelName: hotel.name,
        hotelEmail: hotel.email,
        bookingId: booking._id,
        bookingCode: booking.bookingCode,
        guestName: guest.fullName,
        guestPhone: guest.phone,
        roomNumber: room?.roomNumber ?? '—',
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        note: cleanNote,
      },
    )

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      entityType: 'booking',
      entityId: booking._id,
      action: 'guest_confirm_late_arrival',
      after: {
        bookingCode: booking.bookingCode,
        guestName: guest.fullName,
        roomNumber: room?.roomNumber,
        lateArrivalNote: cleanNote,
      },
    })

    return { ok: true, lateArrivalConfirmedAt: now }
  },
})
