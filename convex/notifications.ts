import { v } from 'convex/values'
import { internalAction, internalMutation } from './_generated/server'
import { internal } from './_generated/api'
import { formatXof } from './lib/booking/pricing'

declare const process: { env: Record<string, string | undefined> }

/**
 * Enregistre le statut d'envoi d'une notification dans la table `notifications`.
 */
export const logNotification = internalMutation({
  args: {
    hotelId: v.id('hotels'),
    bookingId: v.optional(v.id('bookings')),
    channel: v.union(v.literal('email'), v.literal('whatsapp'), v.literal('sms')),
    recipient: v.string(),
    eventKey: v.string(),
    status: v.union(v.literal('queued'), v.literal('sent'), v.literal('failed')),
    errorText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now()
    await ctx.db.insert('notifications', {
      hotelId: args.hotelId,
      bookingId: args.bookingId,
      channel: args.channel,
      recipient: args.recipient,
      eventKey: args.eventKey,
      status: args.status,
      errorText: args.errorText,
      sentAt: args.status === 'sent' ? now : undefined,
      createdAt: now,
    })
  },
})

async function sendViaResend(params: {
  apiKey: string
  from: string
  to: string
  subject: string
  html: string
}): Promise<{ ok: boolean; error?: string }> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
    }),
  })

  if (!response.ok) {
    const body = await response.text().catch(() => 'Erreur inconnue Resend')
    return { ok: false, error: `HTTP ${response.status}: ${body}` }
  }
  return { ok: true }
}

/**
 * Envoie les emails transactionnels (confirmation client + alerte immédiate gérant)
 * via Resend. Si `RESEND_API_KEY` n'est pas encore configuré, journalise proprement
 * sans bloquer la réservation.
 */
export const sendBookingConfirmationEmails = internalAction({
  args: {
    hotelId: v.id('hotels'),
    hotelName: v.string(),
    hotelEmail: v.string(),
    hotelWhatsapp: v.string(),
    bookingId: v.id('bookings'),
    bookingCode: v.string(),
    guestName: v.string(),
    guestPhone: v.string(),
    guestEmail: v.optional(v.string()),
    roomTypeName: v.string(),
    roomNumber: v.string(),
    checkIn: v.string(),
    checkOut: v.string(),
    nights: v.number(),
    totalXof: v.number(),
    paymentChoiceLabel: v.string(),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || `${args.hotelName} <onboarding@resend.dev>`
    const managerRecipient = process.env.HOTEL_ALERT_EMAIL || args.hotelEmail

    const formattedTotal = formatXof(args.totalXof)
    const waDigits = args.hotelWhatsapp.replace(/[^\d]/g, '')
    const waClientLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(
      `Bonjour ${args.hotelName}, je viens de réserver sous le code ${args.bookingCode} (${args.checkIn} au ${args.checkOut}).`,
    )}`

    // 1) Email client (si email fourni)
    if (args.guestEmail) {
      if (!apiKey) {
        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          bookingId: args.bookingId,
          channel: 'email',
          recipient: args.guestEmail,
          eventKey: 'booking_confirmed',
          status: 'queued',
          errorText: 'RESEND_API_KEY non configuré (mode local).',
        })
      } else {
        const res = await sendViaResend({
          apiKey,
          from: fromAddress,
          to: args.guestEmail,
          subject: `[${args.bookingCode}] Confirmation de votre demande — ${args.hotelName}`,
          html: `
            <div style="font-family: sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #e7e5e4; padding: 24px;">
              <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #b45309; margin: 0 0 8px;">${args.hotelName} · Ouagadougou</p>
              <h1 style="font-family: Georgia, serif; font-size: 24px; font-weight: normal; margin: 0 0 16px;">Merci ${args.guestName}, votre réservation est enregistrée</h1>
              <p style="background: #faf8f5; border: 1px solid #d6d3d1; padding: 14px; font-size: 15px;">
                Code de réservation : <strong>${args.bookingCode}</strong>
              </p>
              <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin: 16px 0;">
                <tr><td style="padding: 6px 0; color: #57534e;">Hébergement</td><td style="text-align: right;"><strong>${args.roomTypeName}</strong> (${args.roomNumber})</td></tr>
                <tr><td style="padding: 6px 0; color: #57534e;">Arrivée / Départ</td><td style="text-align: right;">${args.checkIn} → ${args.checkOut} (${args.nights} nuit${args.nights > 1 ? 's' : ''})</td></tr>
                <tr><td style="padding: 6px 0; color: #57534e;">Règlement</td><td style="text-align: right;">${args.paymentChoiceLabel}</td></tr>
                <tr><td style="padding: 10px 0 0; border-top: 1px solid #e7e5e4;"><strong>Total</strong></td><td style="padding: 10px 0 0; border-top: 1px solid #e7e5e4; text-align: right;"><strong>${formattedTotal}</strong></td></tr>
              </table>
              <p style="font-size: 13px; color: #57534e;">Besoin de préciser votre heure d’arrivée ou réserver la navette aéroport ?</p>
              <a href="${waClientLink}" style="display: inline-block; background: #181513; color: #ffffff; text-decoration: none; padding: 12px 20px; font-size: 12px; letter-spacing: 1px; text-transform: uppercase;">Contacter la réception sur WhatsApp</a>
            </div>
          `,
        })

        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          bookingId: args.bookingId,
          channel: 'email',
          recipient: args.guestEmail,
          eventKey: 'booking_confirmed',
          status: res.ok ? 'sent' : 'failed',
          errorText: res.error,
        })
      }
    }

    // 2) Alerte immédiate au gérant / réception
    if (managerRecipient) {
      if (!apiKey) {
        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          bookingId: args.bookingId,
          channel: 'email',
          recipient: managerRecipient,
          eventKey: 'hotel_new_booking_alert',
          status: 'queued',
          errorText: 'RESEND_API_KEY non configuré (mode local).',
        })
      } else {
        const guestDigits = args.guestPhone.replace(/[^\d]/g, '')
        const waReplyClient = `https://wa.me/${guestDigits}?text=${encodeURIComponent(
          `Bonjour ${args.guestName}, la réception de ${args.hotelName} vous confirme votre réservation ${args.bookingCode} du ${args.checkIn} au ${args.checkOut}.`,
        )}`

        const res = await sendViaResend({
          apiKey,
          from: fromAddress,
          to: managerRecipient,
          subject: `Nouvelle réservation ${args.bookingCode} — ${args.guestName} (${formattedTotal})`,
          html: `
            <div style="font-family: sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #e7e5e4; padding: 24px;">
              <h2 style="margin: 0 0 12px;">Nouvelle réservation directe : ${args.bookingCode}</h2>
              <p><strong>Client :</strong> ${args.guestName} · ${args.guestPhone}${args.guestEmail ? ` · ${args.guestEmail}` : ''}</p>
              <p><strong>Chambre :</strong> ${args.roomTypeName} (${args.roomNumber})</p>
              <p><strong>Dates :</strong> ${args.checkIn} → ${args.checkOut} (${args.nights} nuit${args.nights > 1 ? 's' : ''})</p>
              <p><strong>Total :</strong> ${formattedTotal} (${args.paymentChoiceLabel})</p>
              <a href="${waReplyClient}" style="display: inline-block; background: #059669; color: #fff; text-decoration: none; padding: 10px 16px; font-size: 13px;">Confirmer au client sur WhatsApp</a>
            </div>
          `,
        })

        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          bookingId: args.bookingId,
          channel: 'email',
          recipient: managerRecipient,
          eventKey: 'hotel_new_booking_alert',
          status: res.ok ? 'sent' : 'failed',
          errorText: res.error,
        })
      }
    }
  },
})
