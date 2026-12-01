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

/**
 * Met à jour le statut d'envoi email du lien portail hebdomadaire sur l'établissement.
 */
export const recordPortalEmailStatus = internalMutation({
  args: {
    hotelId: v.id('hotels'),
    recipient: v.string(),
    status: v.union(v.literal('queued'), v.literal('sent'), v.literal('failed')),
    errorText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.hotelId, {
      adminPortalEmailSentTo: args.recipient,
      adminPortalEmailStatus: args.status,
      adminPortalEmailSentAt: args.status === 'sent' ? Date.now() : undefined,
      adminPortalEmailError: args.errorText,
      updatedAt: Date.now(),
    })
  },
})

function formatFrDateTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'Africa/Ouagadougou',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toISOString().slice(0, 16).replace('T', ' ')
  }
}

/**
 * Envoie le lien secret du portail admin (`/$portalSlug/admin`, renouvelé tous les 7 jours)
 * UNIQUEMENT par email au propriétaire / chef de l'établissement via Resend.
 */
export const sendWeeklyAdminPortalLinkEmail = internalAction({
  args: {
    hotelId: v.id('hotels'),
    hotelName: v.string(),
    portalSlug: v.string(),
    recipientEmail: v.string(),
    expiresAt: v.number(),
    reason: v.string(), // 'initial_setup' | 'weekly_cron' | 'manual_rotation' | 'owner_resend'
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || `${args.hotelName} <onboarding@resend.dev>`
    const siteBase = (process.env.PUBLIC_SITE_URL || '').replace(/\/+$/, '')
    const portalPath = `/${args.portalSlug}/admin`
    const portalDisplayUrl = siteBase ? `${siteBase}${portalPath}` : portalPath
    const expiryLabel = formatFrDateTime(args.expiresAt)

    const reasonLabel =
      args.reason === 'weekly_cron'
        ? 'Renouvellement automatique tous les 7 jours'
        : args.reason === 'manual_rotation'
          ? 'Nouvelle adresse générée manuellement par la direction'
          : args.reason === 'owner_resend'
            ? 'Rappel du lien actif demandé par la direction'
            : 'Activation de votre adresse privée renouvelée tous les 7 jours'

    if (!apiKey) {
      const err = 'RESEND_API_KEY non configuré sur Convex.'
      await ctx.runMutation(internal.notifications.recordPortalEmailStatus, {
        hotelId: args.hotelId,
        recipient: args.recipientEmail,
        status: 'queued',
        errorText: err,
      })
      await ctx.runMutation(internal.notifications.logNotification, {
        hotelId: args.hotelId,
        channel: 'email',
        recipient: args.recipientEmail,
        eventKey: 'admin_weekly_portal_url',
        status: 'queued',
        errorText: err,
      })
      return
    }

    const whatsappReadyText = `Bonjour l’équipe ${args.hotelName}, voici le lien d’accès admin valide jusqu’au ${expiryLabel} : ${portalDisplayUrl} (l’ancien lien n’est plus actif).`

    const res = await sendViaResend({
      apiKey,
      from: fromAddress,
      to: args.recipientEmail,
      subject: `[Accès 7j] Nouveau lien portail admin — ${args.hotelName}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #d6d3d1; background: #ffffff;">
          <div style="background: #141210; color: #ffffff; padding: 24px 28px; border-bottom: 2px solid #b45309;">
            <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px;">${args.hotelName} · Portail Privé</p>
            <h1 style="font-family: Georgia, serif; font-size: 22px; font-weight: normal; margin: 0;">Votre lien d’accès admin (valide 7 jours)</h1>
          </div>

          <div style="padding: 28px;">
            <p style="font-size: 13px; color: #57534e; margin: 0 0 18px; line-height: 1.6;">
              <strong>Motif :</strong> ${reasonLabel}.<br />
              Ce lien est envoyé <strong>exclusivement à la direction</strong>. L’adresse précédente renvoie désormais une page 404 « Page introuvable ». Transférez ce lien aux employés autorisés (ex. sur WhatsApp).
            </p>

            <div style="background: #faf8f5; border: 1px solid #181513; padding: 20px; text-align: center; margin: 20px 0;">
              <p style="font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #b45309; margin: 0 0 8px;">Code d’URL actif</p>
              <p style="font-family: 'Courier New', monospace; font-size: 22px; font-weight: 700; letter-spacing: 1px; color: #181513; margin: 0;">${portalDisplayUrl}</p>
              <p style="font-size: 12px; color: #57534e; margin: 10px 0 0;">Valide jusqu’au <strong>${expiryLabel}</strong> (heure de Ouagadougou)</p>
            </div>

            ${
              siteBase
                ? `<p style="text-align: center; margin: 18px 0;"><a href="${portalDisplayUrl}" style="display: inline-block; background: #b45309; color: #ffffff; text-decoration: none; padding: 12px 24px; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase;">Ouvrir le portail admin</a></p>`
                : ''
            }

            <div style="background: #faf8f5; border: 1px solid #e7e5e4; padding: 14px 16px; margin: 20px 0;">
              <p style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #57534e; margin: 0 0 6px;">Message prêt à transférer à votre équipe (WhatsApp)</p>
              <p style="font-size: 13px; color: #181513; margin: 0; line-height: 1.5;">${whatsappReadyText}</p>
            </div>

            <p style="font-size: 12px; color: #57534e; margin: 20px 0 0; line-height: 1.5;">
              Les comptes déjà actifs (propriétaire et employés) accèdent directement à l’admin via ce lien. Un employé bloqué dans l’onglet <strong>Équipe</strong> reste bloqué même avec ce lien.
            </p>
          </div>
        </div>
      `,
    })

    await ctx.runMutation(internal.notifications.recordPortalEmailStatus, {
      hotelId: args.hotelId,
      recipient: args.recipientEmail,
      status: res.ok ? 'sent' : 'failed',
      errorText: res.error,
    })

    await ctx.runMutation(internal.notifications.logNotification, {
      hotelId: args.hotelId,
      channel: 'email',
      recipient: args.recipientEmail,
      eventKey: 'admin_weekly_portal_url',
      status: res.ok ? 'sent' : 'failed',
      errorText: res.error,
    })
  },
})
