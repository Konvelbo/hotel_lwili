import { ConvexError, v } from 'convex/values'
import { action, internalAction, internalMutation } from './_generated/server'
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
  replyTo?: string
  subject: string
  html: string
}): Promise<{ ok: boolean; error?: string }> {
  const payload: Record<string, unknown> = {
    from: params.from,
    to: [params.to],
    subject: params.subject,
    html: params.html,
  }
  if (params.replyTo) {
    payload.reply_to = params.replyTo
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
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
    const siteBase = resolveSafeBaseUrl() || 'http://localhost:3001'
    const manageBookingUrl = `${siteBase}/ma-reservation?code=${encodeURIComponent(
      args.bookingCode,
    )}&contact=${encodeURIComponent(args.guestEmail || args.guestPhone)}`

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
              <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #b45309; margin: 0 0 8px;">${escapeHtml(args.hotelName)} · Ouagadougou</p>
              <h1 style="font-family: Georgia, serif; font-size: 24px; font-weight: normal; margin: 0 0 16px;">Merci ${escapeHtml(args.guestName)}, votre réservation est enregistrée</h1>
              <p style="background: #faf8f5; border: 1px solid #d6d3d1; padding: 14px; font-size: 15px;">
                Code de réservation : <strong>${escapeHtml(args.bookingCode)}</strong>
              </p>
              <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin: 16px 0;">
                <tr><td style="padding: 6px 0; color: #57534e;">Hébergement</td><td style="text-align: right;"><strong>${escapeHtml(args.roomTypeName)}</strong> (${escapeHtml(args.roomNumber)})</td></tr>
                <tr><td style="padding: 6px 0; color: #57534e;">Arrivée / Départ</td><td style="text-align: right;">${args.checkIn} → ${args.checkOut} (${args.nights} nuit${args.nights > 1 ? 's' : ''})</td></tr>
                <tr><td style="padding: 6px 0; color: #57534e;">Règlement</td><td style="text-align: right;">${escapeHtml(args.paymentChoiceLabel)}</td></tr>
                <tr><td style="padding: 10px 0 0; border-top: 1px solid #e7e5e4;"><strong>Total</strong></td><td style="padding: 10px 0 0; border-top: 1px solid #e7e5e4; text-align: right;"><strong>${formattedTotal}</strong></td></tr>
              </table>
              <p style="font-size: 13px; color: #57534e; margin-bottom: 16px;">Besoin de suivre votre dossier, signaler un retard ou annuler votre réservation ?</p>
              <div style="margin-bottom: 12px;">
                <a href="${manageBookingUrl}" style="display: inline-block; background: #b45309; color: #ffffff; text-decoration: none; padding: 12px 20px; font-size: 12px; letter-spacing: 1px; text-transform: uppercase; margin-right: 8px; margin-bottom: 8px;">Gérer ou annuler ma réservation</a>
                <a href="${waClientLink}" style="display: inline-block; background: #181513; color: #ffffff; text-decoration: none; padding: 12px 20px; font-size: 12px; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px;">Contacter la réception sur WhatsApp</a>
              </div>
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

function parseValidHttpOrigin(raw?: string): { origin: string; isLocal: boolean } | null {
  const value = raw?.trim() || ''
  if (!value) return null
  try {
    const parsed = new URL(value)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null
    }
    const host = parsed.hostname.toLowerCase()
    const isLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local')
    return { origin: parsed.origin, isLocal }
  } catch {
    return null
  }
}

function resolveSafeBaseUrl(portalBaseUrl?: string): string {
  const fromClient = parseValidHttpOrigin(portalBaseUrl)
  const fromEnv = parseValidHttpOrigin(process.env.PUBLIC_SITE_URL)

  // Priorité à l'origine publique du navigateur (ex. domaine personnalisé),
  // sinon `PUBLIC_SITE_URL` sur Convex (indispensable pour le cron 7 jours
  // et pour éviter d'envoyer `http://localhost:...` par email).
  if (fromClient && !fromClient.isLocal) {
    return fromClient.origin
  }
  if (fromEnv) {
    return fromEnv.origin
  }
  if (fromClient) {
    return fromClient.origin
  }
  return ''
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Met à jour le statut d'envoi email sur un code personnel d'invitation employé.
 */
export const recordEmployeeInviteEmailStatus = internalMutation({
  args: {
    codeId: v.id('staffAccessCodes'),
    recipient: v.string(),
    status: v.union(v.literal('queued'), v.literal('sent'), v.literal('failed')),
    errorText: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.codeId, {
      emailSentTo: args.recipient,
      emailStatus: args.status,
      emailSentAt: args.status === 'sent' ? Date.now() : undefined,
      emailError: args.errorText,
    })
  },
})

/**
 * Envoie par email (Resend) un code personnel d'activation employé + lien portail actif
 * avec les 5 étapes complètes d'activation.
 */
export const sendEmployeeInviteCodeEmail = internalAction({
  args: {
    hotelId: v.id('hotels'),
    codeId: v.id('staffAccessCodes'),
    hotelName: v.string(),
    employeeLabel: v.string(),
    roleGranted: v.union(v.literal('receptionist'), v.literal('manager')),
    plainCode: v.string(),
    portalSlug: v.string(),
    portalBaseUrl: v.optional(v.string()),
    recipientEmail: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || `${args.hotelName} <onboarding@resend.dev>`
    const siteBase = resolveSafeBaseUrl(args.portalBaseUrl)
    const portalPath = `/${args.portalSlug}/admin`
    const portalDisplayUrl = siteBase ? `${siteBase}${portalPath}` : portalPath
    const expiryLabel = formatFrDateTime(args.expiresAt)
    const roleLabel =
      args.roleGranted === 'manager'
        ? 'Gérant / Propriétaire'
        : 'Réceptionniste'

    if (!apiKey) {
      const err = 'RESEND_API_KEY non configuré sur Convex.'
      await ctx.runMutation(
        internal.notifications.recordEmployeeInviteEmailStatus,
        {
          codeId: args.codeId,
          recipient: args.recipientEmail,
          status: 'queued',
          errorText: err,
        },
      )
      await ctx.runMutation(internal.notifications.logNotification, {
        hotelId: args.hotelId,
        channel: 'email',
        recipient: args.recipientEmail,
        eventKey: 'staff_invite_code_email',
        status: 'queued',
        errorText: err,
      })
      return
    }

    const safeHotel = escapeHtml(args.hotelName)
    const safeLabel = escapeHtml(args.employeeLabel)
    const safeCode = escapeHtml(args.plainCode)
    const safeSlug = escapeHtml(args.portalSlug)
    const safeUrl = escapeHtml(portalDisplayUrl)

    const res = await sendViaResend({
      apiKey,
      from: fromAddress,
      to: args.recipientEmail,
      subject: `[Accès Équipe] Votre code personnel — ${args.hotelName}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #d6d3d1; background: #ffffff;">
          <div style="background: #141210; color: #ffffff; padding: 24px 28px; border-bottom: 2px solid #b45309;">
            <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px;">${safeHotel} · Invitation Équipe</p>
            <h1 style="font-family: Georgia, serif; font-size: 22px; font-weight: normal; margin: 0;">Votre code personnel d’accès</h1>
          </div>

          <div style="padding: 28px;">
            <p style="font-size: 14px; color: #181513; margin: 0 0 14px; line-height: 1.6;">
              Bonjour <strong>${safeLabel}</strong>,
            </p>
            <p style="font-size: 13px; color: #57534e; margin: 0 0 18px; line-height: 1.6;">
              La direction de <strong>${safeHotel}</strong> vous a attribué un accès <strong>${roleLabel}</strong> (code à usage unique, valide jusqu’au <strong>${expiryLabel}</strong>).
            </p>

            <div style="background: #faf8f5; border: 2px solid #b45309; padding: 20px; text-align: center; margin: 20px 0;">
              <p style="font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #b45309; margin: 0 0 8px;">Votre code personnel (usage unique)</p>
              <p style="font-family: 'Courier New', monospace; font-size: 26px; font-weight: 700; letter-spacing: 3px; color: #181513; margin: 0;">${safeCode}</p>
              <p style="font-size: 12px; color: #57534e; margin: 10px 0 0;">Expire le <strong>${expiryLabel}</strong> (heure de Ouagadougou)</p>
            </div>

            <div style="background: #faf8f5; border: 1px solid #181513; padding: 16px 18px; margin: 20px 0;">
              <p style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.2px; color: #b45309; margin: 0 0 8px; font-weight: 700;">URL complète à copier dans la barre de navigation</p>
              <div style="background: #ffffff; border: 1px solid #d6d3d1; padding: 11px 13px; font-family: 'Courier New', monospace; font-size: 13px; font-weight: 700; color: #181513; word-break: break-all; user-select: all; -webkit-user-select: all;">${safeUrl}</div>
              <p style="font-size: 12px; color: #57534e; margin: 10px 0 0;">Portal slug seul : <strong style="font-family: 'Courier New', monospace; color: #181513; background: #ffffff; border: 1px solid #d6d3d1; padding: 2px 6px; user-select: all;">${safeSlug}</strong></p>
            </div>

            <div style="background: #faf8f5; border: 1px solid #e7e5e4; padding: 16px 18px; margin: 20px 0;">
              <p style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.2px; color: #57534e; margin: 0 0 10px; font-weight: 600;">Comment activer votre accès</p>
              <ol style="margin: 0; padding-left: 18px; font-size: 13px; color: #181513; line-height: 1.8;">
                <li>Copiez l’URL complète ci-dessus et collez-la dans votre barre de navigation (ou cliquez sur le bouton ci-dessous)</li>
                <li>Connectez-vous à votre compte avec votre email et votre mot de passe</li>
                <li>Saisissez votre code personnel <strong>${safeCode}</strong> puis validez pour accéder directement à l’espace admin</li>
              </ol>
              <p style="font-size: 12px; color: #57534e; margin: 10px 0 0; line-height: 1.5;">
                (Si vous n’avez pas encore créé votre compte, cliquez d’abord sur « Créer un compte » avec votre nom au complet, votre numéro de téléphone, votre email et votre mot de passe.)
              </p>
            </div>

            ${
              siteBase
                ? `<p style="text-align: center; margin: 22px 0;"><a href="${safeUrl}" style="display: inline-block; background: #b45309; color: #ffffff; text-decoration: none; padding: 13px 26px; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; font-weight: 600;">Ouvrir le portail admin</a></p>`
                : ''
            }

            <p style="font-size: 12px; color: #57534e; margin: 18px 0 0; line-height: 1.5;">
              Ce code est strictement nominatif et ne peut être utilisé qu’une seule fois. Ne le partagez pas.
            </p>
          </div>
        </div>
      `,
    })

    await ctx.runMutation(
      internal.notifications.recordEmployeeInviteEmailStatus,
      {
        codeId: args.codeId,
        recipient: args.recipientEmail,
        status: res.ok ? 'sent' : 'failed',
        errorText: res.error,
      },
    )

    await ctx.runMutation(internal.notifications.logNotification, {
      hotelId: args.hotelId,
      channel: 'email',
      recipient: args.recipientEmail,
      eventKey: 'staff_invite_code_email',
      status: res.ok ? 'sent' : 'failed',
      errorText: res.error,
    })
  },
})

/**
 * Envoie le lien secret du portail admin (`/$portalSlug/admin`, renouvelé tous les 7 jours)
 * automatiquement par email à la direction ET à tous les membres actifs de l'équipe via Resend.
 * Les membres bloqués ou supprimés ne sont jamais inclus dans `recipientEmails`.
 */
export const sendWeeklyAdminPortalLinkEmail = internalAction({
  args: {
    hotelId: v.id('hotels'),
    hotelName: v.string(),
    portalSlug: v.string(),
    portalBaseUrl: v.optional(v.string()),
    recipientEmail: v.string(),
    recipientEmails: v.optional(v.array(v.string())),
    expiresAt: v.number(),
    reason: v.string(), // 'initial_setup' | 'weekly_cron' | 'manual_rotation' | 'owner_resend'
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || `${args.hotelName} <onboarding@resend.dev>`
    const siteBase = resolveSafeBaseUrl(args.portalBaseUrl)
    const portalPath = `/${args.portalSlug}/admin`
    const portalDisplayUrl = siteBase ? `${siteBase}${portalPath}` : portalPath
    const expiryLabel = formatFrDateTime(args.expiresAt)

    // Déduplique les destinataires actifs (direction + membres actifs)
    const seen = new Set<string>()
    const recipients: string[] = []
    for (const candidate of [args.recipientEmail, ...(args.recipientEmails ?? [])]) {
      const cleaned = candidate.trim()
      const key = cleaned.toLowerCase()
      if (!cleaned || !cleaned.includes('@') || seen.has(key)) continue
      seen.add(key)
      recipients.push(cleaned)
    }

    const summaryTarget =
      recipients.length > 1
        ? `${recipients.length} membres actifs (direction + équipe)`
        : recipients[0] || args.recipientEmail

    const reasonLabel =
      args.reason === 'weekly_cron'
        ? 'Renouvellement automatique tous les 7 jours'
        : args.reason === 'manual_rotation'
          ? 'Nouvelle adresse générée par la direction'
          : args.reason === 'owner_resend'
            ? 'Rappel du lien actif envoyé à toute l’équipe active'
            : 'Activation de votre adresse privée renouvelée tous les 7 jours'

    if (!apiKey) {
      const err = 'RESEND_API_KEY non configuré sur Convex.'
      await ctx.runMutation(internal.notifications.recordPortalEmailStatus, {
        hotelId: args.hotelId,
        recipient: summaryTarget,
        status: 'queued',
        errorText: err,
      })
      for (const to of recipients) {
        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          channel: 'email',
          recipient: to,
          eventKey: 'admin_weekly_portal_url',
          status: 'queued',
          errorText: err,
        })
      }
      return
    }

    const safeHotel = escapeHtml(args.hotelName)
    const safeSlug = escapeHtml(args.portalSlug)
    const safePath = escapeHtml(portalPath)
    const safeUrl = escapeHtml(portalDisplayUrl)
    const whatsappReadyText = `Bonjour l’équipe ${args.hotelName}, voici le lien d’accès admin valide jusqu’au ${expiryLabel} : ${portalDisplayUrl} (portal slug : ${args.portalSlug} · l’ancien lien bascule en 404 après 1 heure).`

    let sentCount = 0
    const failedErrors: string[] = []

    for (let i = 0; i < recipients.length; i += 1) {
      const to = recipients[i]
      // Espace légèrement les envois multiples pour respecter le débit Resend
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, 450))
      }

      const res = await sendViaResend({
        apiKey,
        from: fromAddress,
        to,
        subject: `[Accès 7j] Lien portail admin — ${args.hotelName}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #d6d3d1; background: #ffffff;">
            <div style="background: #141210; color: #ffffff; padding: 24px 28px; border-bottom: 2px solid #b45309;">
              <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px;">${safeHotel} · Portail Privé</p>
              <h1 style="font-family: Georgia, serif; font-size: 22px; font-weight: normal; margin: 0;">Adresse privée active du portail admin (7 jours)</h1>
            </div>

            <div style="padding: 28px;">
              <p style="font-size: 13px; color: #57534e; margin: 0 0 18px; line-height: 1.6;">
                <strong>Motif :</strong> ${reasonLabel}.<br />
                Ce lien est envoyé automatiquement à <strong>la direction et à tous les membres actifs de l’équipe</strong>. L’ancienne adresse reste accessible pendant <strong>1 heure de transition</strong> avant de basculer en 404 « Page introuvable ».
              </p>

              <div style="background: #faf8f5; border: 1px solid #181513; padding: 20px; margin: 20px 0;">
                <p style="font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #b45309; margin: 0 0 8px; font-weight: 700;">URL complète à copier dans votre barre de navigation</p>
                <div style="background: #ffffff; border: 1px solid #d6d3d1; padding: 13px 14px; font-family: 'Courier New', monospace; font-size: 14px; font-weight: 700; color: #181513; word-break: break-all; user-select: all; -webkit-user-select: all;">${safeUrl}</div>
                <p style="font-size: 12px; color: #57534e; margin: 8px 0 0; line-height: 1.5;">
                  Sélectionnez l’adresse ci-dessus pour la copier facilement et la coller dans la barre d’adresse de votre navigateur (mobile ou ordinateur).
                </p>

                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top: 16px; border-top: 1px solid #e7e5e4; padding-top: 14px;">
                  <tr>
                    <td style="width: 50%; vertical-align: top; padding-right: 10px;">
                      <p style="font-size: 11px; letter-spacing: 1.2px; text-transform: uppercase; color: #57534e; margin: 0 0 6px; font-weight: 600;">Portal slug (clé seule)</p>
                      <div style="background: #ffffff; border: 1px solid #d6d3d1; padding: 8px 10px; font-family: 'Courier New', monospace; font-size: 14px; font-weight: 700; color: #b45309; word-break: break-all; user-select: all; -webkit-user-select: all;">${safeSlug}</div>
                    </td>
                    <td style="width: 50%; vertical-align: top; padding-left: 10px;">
                      <p style="font-size: 11px; letter-spacing: 1.2px; text-transform: uppercase; color: #57534e; margin: 0 0 6px; font-weight: 600;">Chemin court</p>
                      <div style="background: #ffffff; border: 1px solid #d6d3d1; padding: 8px 10px; font-family: 'Courier New', monospace; font-size: 13px; color: #181513; word-break: break-all; user-select: all; -webkit-user-select: all;">${safePath}</div>
                    </td>
                  </tr>
                </table>

                <p style="font-size: 12px; color: #57534e; margin: 14px 0 0;">Valide jusqu’au <strong>${expiryLabel}</strong> (heure de Ouagadougou)</p>
              </div>

              ${
                siteBase
                  ? `<p style="text-align: center; margin: 18px 0;"><a href="${safeUrl}" style="display: inline-block; background: #b45309; color: #ffffff; text-decoration: none; padding: 13px 26px; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; font-weight: 600;">Ouvrir le portail admin</a></p>`
                  : ''
              }

              <div style="background: #faf8f5; border: 1px solid #e7e5e4; padding: 14px 16px; margin: 20px 0;">
                <p style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #57534e; margin: 0 0 6px;">Rappel rapide (WhatsApp)</p>
                <p style="font-size: 13px; color: #181513; margin: 0; line-height: 1.5;">${escapeHtml(whatsappReadyText)}</p>
              </div>

              <p style="font-size: 12px; color: #57534e; margin: 20px 0 0; line-height: 1.5;">
                Les comptes déjà actifs accèdent directement au portail via cette adresse. Les comptes bloqués ou supprimés par la direction ne reçoivent pas ce lien et restent bloqués.
              </p>
            </div>
          </div>
        `,
      })

      if (res.ok) {
        sentCount += 1
      } else {
        failedErrors.push(`${to}: ${res.error || 'échec Resend'}`)
      }

      await ctx.runMutation(internal.notifications.logNotification, {
        hotelId: args.hotelId,
        channel: 'email',
        recipient: to,
        eventKey: 'admin_weekly_portal_url',
        status: res.ok ? 'sent' : 'failed',
        errorText: res.error,
      })
    }

    const finalStatus = sentCount > 0 ? 'sent' : 'failed'
    const finalSummary =
      sentCount > 1
        ? `${sentCount}/${recipients.length} membres actifs`
        : summaryTarget

    await ctx.runMutation(internal.notifications.recordPortalEmailStatus, {
      hotelId: args.hotelId,
      recipient: finalSummary,
      status: finalStatus,
      errorText:
        failedErrors.length > 0 ? failedErrors.join(' | ').slice(0, 240) : undefined,
    })
  },
})

/**
 * Envoie un message email éphémère (global à toute l'équipe active OU ciblé vers un/des membres
 * actifs sélectionnés) depuis l'espace Équipe (réservé au Gérant / Propriétaire).
 * L'objet et le corps du message ne sont JAMAIS stockés en base de données.
 */
export const sendTeamBroadcastEmail = action({
  args: {
    hotelId: v.id('hotels'),
    mode: v.union(v.literal('all'), v.literal('selected')),
    targetUserIds: v.optional(v.array(v.id('users'))),
    includeSenderCopy: v.optional(v.boolean()),
    subject: v.string(),
    message: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    sentCount: number
    totalCount: number
    sentTo: string[]
    failed: Array<{ email: string; error: string }>
  }> => {
    const cleanSubject = args.subject.trim()
    const cleanMessage = args.message.trim()

    if (cleanSubject.length < 2) {
      throw new ConvexError('Veuillez saisir un objet pour votre message.')
    }
    if (cleanSubject.length > 180) {
      throw new ConvexError('L’objet ne doit pas dépasser 180 caractères.')
    }
    if (cleanMessage.length < 2) {
      throw new ConvexError('Veuillez rédiger le contenu de votre message.')
    }
    if (cleanMessage.length > 6000) {
      throw new ConvexError(
        'Le message est trop long (6 000 caractères maximum).',
      )
    }

    const authz = await ctx.runMutation(internal.team.authorizeTeamBroadcast, {
      hotelId: args.hotelId,
      mode: args.mode,
      targetUserIds: args.targetUserIds,
      includeSenderCopy: args.includeSenderCopy,
    })

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      throw new ConvexError(
        'L’envoi d’email (RESEND_API_KEY) n’est pas configuré sur le serveur.',
      )
    }

    const fromAddress =
      process.env.RESEND_FROM_EMAIL ||
      `${authz.hotelName} <onboarding@resend.dev>`
    const safeHotel = escapeHtml(authz.hotelName)
    const safeSender = escapeHtml(authz.senderName)
    const safeSubject = escapeHtml(cleanSubject)
    const safeBodyHtml = escapeHtml(cleanMessage).replace(/\r?\n/g, '<br />')
    const scopeBadge =
      args.mode === 'all' ? 'Annonce équipe' : 'Message de la direction'

    const sentTo: string[] = []
    const failed: Array<{ email: string; error: string }> = []

    for (let i = 0; i < authz.recipients.length; i += 1) {
      const target = authz.recipients[i]
      if (i > 0) {
        await new Promise((resolve) => setTimeout(resolve, 450))
      }

      const safeRecipientName = escapeHtml(target.fullName)
      const res = await sendViaResend({
        apiKey,
        from: fromAddress,
        to: target.email,
        replyTo: authz.senderEmail,
        subject: `[${authz.hotelName}] ${cleanSubject}`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181513; max-width: 620px; margin: 0 auto; border: 1px solid #d6d3d1; background: #ffffff;">
            <div style="background: #141210; color: #ffffff; padding: 22px 28px; border-bottom: 2px solid #b45309;">
              <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px;">${safeHotel} · ${scopeBadge}</p>
              <h1 style="font-family: Georgia, serif; font-size: 21px; font-weight: normal; margin: 0;">${safeSubject}</h1>
            </div>

            <div style="padding: 26px 28px;">
              <p style="font-size: 14px; color: #181513; margin: 0 0 16px;">
                Bonjour <strong>${safeRecipientName}</strong>,
              </p>

              <div style="background: #faf8f5; border: 1px solid #e7e5e4; padding: 18px 20px; font-size: 14px; color: #181513; line-height: 1.7;">
                ${safeBodyHtml}
              </div>

              <p style="font-size: 12px; color: #57534e; margin: 22px 0 0; line-height: 1.5; border-top: 1px solid #e7e5e4; padding-top: 14px;">
                Envoyé par <strong>${safeSender}</strong> (${safeHotel}).<br />
                Vous pouvez répondre directement à cet email pour contacter la direction.
              </p>
            </div>
          </div>
        `,
      })

      if (res.ok) {
        sentTo.push(target.email)
      } else {
        failed.push({
          email: target.email,
          error: res.error || 'Échec d’envoi Resend',
        })
      }
    }

    if (sentTo.length === 0) {
      throw new ConvexError(
        `Impossible d’envoyer l’email (${failed[0]?.error || 'erreur Resend'}).`,
      )
    }

    return {
      sentCount: sentTo.length,
      totalCount: authz.recipients.length,
      sentTo,
      failed,
    }
  },
})

/** Enregistre un éventuel échec d'envoi de relance No-Show sur la réservation. */
export const recordNoShowReminderError = internalMutation({
  args: {
    bookingId: v.id('bookings'),
    errorText: v.optional(v.string()),
  },
  handler: async (ctx, { bookingId, errorText }) => {
    await ctx.db.patch(bookingId, {
      noShowReminderError: errorText,
      updatedAt: Date.now(),
    })
  },
})

/**
 * Envoie l'email de relance pendant la journée de grâce (J+1) au client non arrivé,
 * avec boutons d'action en 1 clic (Confirmer arrivée tardive / Annuler / WhatsApp).
 * Alerte également la direction si le client n'a pas d'email ou si un acompte a été payé.
 */
export const sendNoShowGraceReminderEmail = internalAction({
  args: {
    hotelId: v.id('hotels'),
    hotelName: v.string(),
    hotelEmail: v.string(),
    hotelWhatsapp: v.string(),
    bookingId: v.id('bookings'),
    bookingCode: v.string(),
    actionToken: v.string(),
    guestName: v.string(),
    guestPhone: v.string(),
    guestEmail: v.optional(v.string()),
    roomTypeName: v.string(),
    roomNumber: v.string(),
    checkIn: v.string(),
    checkOut: v.string(),
    nights: v.number(),
    totalXof: v.number(),
    amountPaidXof: v.number(),
    deadlineDateIso: v.string(),
    deadlineHour: v.number(),
    isProtectedByPayment: v.boolean(),
    portalBaseUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || `${args.hotelName} <onboarding@resend.dev>`
    const managerRecipient = process.env.HOTEL_ALERT_EMAIL || args.hotelEmail
    const siteBase = resolveSafeBaseUrl(args.portalBaseUrl) || 'http://localhost:3001'
    const deadlineHourStr = `${String(args.deadlineHour).padStart(2, '0')}h00`

    const confirmUrl = `${siteBase}/ma-reservation?token=${encodeURIComponent(
      args.actionToken,
    )}&intent=late_arrival`
    const cancelUrl = `${siteBase}/ma-reservation?token=${encodeURIComponent(
      args.actionToken,
    )}&intent=cancel`

    const waDigits = args.hotelWhatsapp.replace(/[^\d]/g, '')
    const waLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(
      `Bonjour ${args.hotelName}, concernant ma réservation ${args.bookingCode} prévue le ${args.checkIn} : je confirme mon arrivée tardive.`,
    )}`

    // 1) Relance au client s'il dispose d'une adresse email
    if (args.guestEmail) {
      if (!apiKey) {
        const err = 'RESEND_API_KEY non configuré (mode local).'
        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          bookingId: args.bookingId,
          channel: 'email',
          recipient: args.guestEmail,
          eventKey: 'no_show_grace_reminder',
          status: 'queued',
          errorText: err,
        })
        await ctx.runMutation(internal.notifications.recordNoShowReminderError, {
          bookingId: args.bookingId,
          errorText: err,
        })
      } else {
        const deadlineMessage = args.isProtectedByPayment
          ? `Merci de confirmer votre nouvelle heure d’arrivée ou de contacter notre réception dès que possible afin que nous maintenions votre chambre.`
          : `Sans nouvelles de votre part avant le <strong>${args.deadlineDateIso} à ${deadlineHourStr}</strong> (heure de Ouagadougou), votre réservation sera automatiquement clôturée en non-présentation et la chambre remise à disposition.`

        const res = await sendViaResend({
          apiKey,
          from: fromAddress,
          to: args.guestEmail,
          replyTo: args.hotelEmail,
          subject: `[${args.bookingCode}] Votre arrivée à ${args.hotelName} — confirmez avant ${deadlineHourStr}`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181513; max-width: 620px; margin: 0 auto; border: 1px solid #d6d3d1; background: #ffffff;">
              <div style="background: #141210; color: #ffffff; padding: 24px 28px; border-bottom: 2px solid #b45309;">
                <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px;">${escapeHtml(args.hotelName)} · Suivi d’arrivée</p>
                <h1 style="font-family: Georgia, serif; font-size: 22px; font-weight: normal; margin: 0;">Nous vous attendons toujours, ${escapeHtml(args.guestName)}</h1>
              </div>

              <div style="padding: 26px 28px;">
                <p style="font-size: 14px; line-height: 1.6; margin: 0 0 14px;">
                  Votre arrivée était prévue le <strong>${args.checkIn}</strong> pour un séjour jusqu’au <strong>${args.checkOut}</strong> (${args.nights} nuit${args.nights > 1 ? 's' : ''}) en <strong>${escapeHtml(args.roomTypeName)}</strong> (${escapeHtml(args.roomNumber)}).
                </p>

                <div style="background: #fffbeb; border: 1px solid #f59e0b; padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #78350f; margin-bottom: 20px;">
                  ${deadlineMessage}
                </div>

                <div style="margin: 22px 0;">
                  <a href="${confirmUrl}" style="display: inline-block; background: #b45309; color: #ffffff; text-decoration: none; padding: 13px 20px; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin-right: 10px; margin-bottom: 10px;">Je confirme mon arrivée tardive</a>
                  <a href="${cancelUrl}" style="display: inline-block; background: #ffffff; color: #9f1239; border: 1px solid #9f1239; text-decoration: none; padding: 12px 18px; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 10px;">Annuler ma réservation</a>
                </div>

                <p style="font-size: 13px; color: #57534e; margin: 18px 0 12px;">
                  Vous préférez nous prévenir rapidement par message ?
                </p>
                <a href="${waLink}" style="display: inline-block; background: #181513; color: #ffffff; text-decoration: none; padding: 11px 18px; font-size: 12px; letter-spacing: 1px; text-transform: uppercase;">Écrire à la réception sur WhatsApp</a>

                <p style="font-size: 12px; color: #57534e; border-top: 1px solid #e7e5e4; padding-top: 14px; margin-top: 22px;">
                  Dossier <strong>${escapeHtml(args.bookingCode)}</strong> · Total : ${formatXof(args.totalXof)} · Réglé : ${formatXof(args.amountPaidXof)}.
                </p>
              </div>
            </div>
          `,
        })

        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          bookingId: args.bookingId,
          channel: 'email',
          recipient: args.guestEmail,
          eventKey: 'no_show_grace_reminder',
          status: res.ok ? 'sent' : 'failed',
          errorText: res.error,
        })
        await ctx.runMutation(internal.notifications.recordNoShowReminderError, {
          bookingId: args.bookingId,
          errorText: res.ok ? undefined : res.error,
        })
      }
    }

    // 2) Alerte interne au gérant si pas d'email client ou réservation prépayée protégée
    if (managerRecipient && (!args.guestEmail || args.isProtectedByPayment) && apiKey) {
      const reasonTitle = !args.guestEmail
        ? 'Client sans adresse email — relance WhatsApp/Téléphone requise'
        : 'Réservation prépayée non présentée — validation manuelle requise'
      await sendViaResend({
        apiKey,
        from: fromAddress,
        to: managerRecipient,
        subject: `[Alerte Arrivée J+1] ${args.bookingCode} — ${args.guestName}`,
        html: `
          <div style="font-family: sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #d6d3d1; padding: 24px;">
            <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #b45309; margin: 0 0 8px;">${escapeHtml(args.hotelName)} · Alerte réception</p>
            <h2 style="font-family: Georgia, serif; font-size: 20px; font-weight: normal; margin: 0 0 12px;">${reasonTitle}</h2>
            <p style="font-size: 14px; line-height: 1.6;">
              Le client <strong>${escapeHtml(args.guestName)}</strong> (${escapeHtml(args.guestPhone)}) n’a pas encore été enregistré en check-in pour le dossier <strong>${escapeHtml(args.bookingCode)}</strong> (chambre ${escapeHtml(args.roomNumber)}, séjour ${args.checkIn} → ${args.checkOut}).
            </p>
            <p style="font-size: 13px; color: #57534e;">
              Montant payé : <strong>${formatXof(args.amountPaidXof)}</strong> / ${formatXof(args.totalXof)}.<br />
              Connectez-vous au portail d’administration pour confirmer son arrivée (Check-in), maintenir la chambre ou clôturer le dossier.
            </p>
          </div>
        `,
      })
    }
  },
})

/**
 * Envoie la confirmation de clôture automatique en non-présentation (No-Show)
 * au client (si email présent) et au gérant.
 */
export const sendNoShowAutoCancelledEmails = internalAction({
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
    totalXof: v.number(),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || `${args.hotelName} <onboarding@resend.dev>`
    const managerRecipient = process.env.HOTEL_ALERT_EMAIL || args.hotelEmail
    const waDigits = args.hotelWhatsapp.replace(/[^\d]/g, '')
    const waLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(
      `Bonjour ${args.hotelName}, ma réservation ${args.bookingCode} a été clôturée en non-présentation et je souhaite vérifier vos disponibilités.`,
    )}`

    if (args.guestEmail) {
      if (!apiKey) {
        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          bookingId: args.bookingId,
          channel: 'email',
          recipient: args.guestEmail,
          eventKey: 'no_show_auto_cancelled',
          status: 'queued',
          errorText: 'RESEND_API_KEY non configuré (mode local).',
        })
      } else {
        const res = await sendViaResend({
          apiKey,
          from: fromAddress,
          to: args.guestEmail,
          replyTo: args.hotelEmail,
          subject: `[${args.bookingCode}] Réservation clôturée (non-présentation) — ${args.hotelName}`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #d6d3d1; background: #ffffff;">
              <div style="background: #141210; color: #ffffff; padding: 22px 28px; border-bottom: 2px solid #9f1239;">
                <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px;">${escapeHtml(args.hotelName)} · Ouagadougou</p>
                <h1 style="font-family: Georgia, serif; font-size: 21px; font-weight: normal; margin: 0;">Votre réservation a été libérée</h1>
              </div>
              <div style="padding: 24px 28px;">
                <p style="font-size: 14px; line-height: 1.6; margin: 0 0 14px;">
                  Bonjour <strong>${escapeHtml(args.guestName)}</strong>,
                </p>
                <p style="font-size: 14px; line-height: 1.6; color: #44403c; margin: 0 0 18px;">
                  Sans nouvelles de votre part à l’issue du délai de grâce suivant votre date d’arrivée prévue le <strong>${args.checkIn}</strong>, votre dossier <strong>${escapeHtml(args.bookingCode)}</strong> (${escapeHtml(args.roomTypeName)}, séjour ${args.checkIn} → ${args.checkOut}) a été clôturé en <strong>non-présentation</strong> et la chambre a été remise en disponibilité.
                </p>
                <p style="font-size: 13px; color: #57534e; margin-bottom: 16px;">
                  Si vos plans ont changé ou si vous souhaitez reprogrammer votre séjour, notre réception reste joignable sur WhatsApp.
                </p>
                <a href="${waLink}" style="display: inline-block; background: #181513; color: #ffffff; text-decoration: none; padding: 11px 18px; font-size: 12px; letter-spacing: 1px; text-transform: uppercase;">Contacter la réception sur WhatsApp</a>
              </div>
            </div>
          `,
        })
        await ctx.runMutation(internal.notifications.logNotification, {
          hotelId: args.hotelId,
          bookingId: args.bookingId,
          channel: 'email',
          recipient: args.guestEmail,
          eventKey: 'no_show_auto_cancelled',
          status: res.ok ? 'sent' : 'failed',
          errorText: res.error,
        })
      }
    }

    if (managerRecipient && apiKey) {
      await sendViaResend({
        apiKey,
        from: fromAddress,
        to: managerRecipient,
        subject: `[No-Show auto] Chambre ${args.roomNumber} libérée (${args.bookingCode})`,
        html: `
          <div style="font-family: sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #d6d3d1; padding: 24px;">
            <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #9f1239; margin: 0 0 8px;">${escapeHtml(args.hotelName)} · Libération automatique</p>
            <h2 style="font-family: Georgia, serif; font-size: 20px; font-weight: normal; margin: 0 0 12px;">Chambre ${escapeHtml(args.roomNumber)} remise en vente</h2>
            <p style="font-size: 14px; line-height: 1.6;">
              Le dossier <strong>${escapeHtml(args.bookingCode)}</strong> de <strong>${escapeHtml(args.guestName)}</strong> (${escapeHtml(args.guestPhone)}, ${args.checkIn} → ${args.checkOut}, ${formatXof(args.totalXof)}) a été automatiquement marqué en <strong>Non-présentation</strong> en fin de délai de grâce. Les nuits restantes ont été libérées sur le planning.
            </p>
          </div>
        `,
      })
    }
  },
})

/**
 * Alerte la direction/réception dès qu'un client confirme son arrivée tardive
 * depuis son lien email ou la page « Ma réservation ».
 */
export const sendLateArrivalConfirmedAlert = internalAction({
  args: {
    hotelId: v.id('hotels'),
    hotelName: v.string(),
    hotelEmail: v.string(),
    bookingId: v.id('bookings'),
    bookingCode: v.string(),
    guestName: v.string(),
    guestPhone: v.string(),
    roomNumber: v.string(),
    checkIn: v.string(),
    checkOut: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || `${args.hotelName} <onboarding@resend.dev>`
    const managerRecipient = process.env.HOTEL_ALERT_EMAIL || args.hotelEmail
    if (!managerRecipient || !apiKey) return

    const res = await sendViaResend({
      apiKey,
      from: fromAddress,
      to: managerRecipient,
      subject: `[Arrivée tardive confirmée] ${args.bookingCode} — ${args.guestName}`,
      html: `
        <div style="font-family: sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #d6d3d1; padding: 24px;">
          <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #047857; margin: 0 0 8px;">${escapeHtml(args.hotelName)} · Confirmation client</p>
          <h2 style="font-family: Georgia, serif; font-size: 20px; font-weight: normal; margin: 0 0 12px;">Chambre ${escapeHtml(args.roomNumber)} maintenue (${escapeHtml(args.bookingCode)})</h2>
          <p style="font-size: 14px; line-height: 1.6;">
            <strong>${escapeHtml(args.guestName)}</strong> (${escapeHtml(args.guestPhone)}) vient de confirmer son arrivée tardive pour le séjour ${args.checkIn} → ${args.checkOut}. La libération automatique a été désactivée pour ce dossier.
          </p>
          ${args.note ? `<p style="background: #faf8f5; border-left: 3px solid #047857; padding: 10px 14px; font-size: 13px;">Message du client : ${escapeHtml(args.note)}</p>` : ''}
        </div>
      `,
    })

    await ctx.runMutation(internal.notifications.logNotification, {
      hotelId: args.hotelId,
      bookingId: args.bookingId,
      channel: 'email',
      recipient: managerRecipient,
      eventKey: 'late_arrival_confirmed',
      status: res.ok ? 'sent' : 'failed',
      errorText: res.error,
    })
  },
})

/**
 * Envoie un email de confirmation récapitulatif au client lorsque la réception / direction
 * modifie sa réservation (dates, chambre, nombre de personnes, tarif ou coordonnées).
 */
export const sendBookingUpdatedEmail = internalAction({
  args: {
    hotelId: v.id('hotels'),
    hotelName: v.string(),
    hotelEmail: v.string(),
    hotelWhatsapp: v.string(),
    bookingId: v.id('bookings'),
    bookingCode: v.string(),
    guestName: v.string(),
    guestPhone: v.string(),
    guestEmail: v.string(),
    roomTypeName: v.string(),
    roomNumber: v.string(),
    checkIn: v.string(),
    checkOut: v.string(),
    nights: v.number(),
    adults: v.number(),
    children: v.number(),
    estimatedArrivalTime: v.optional(v.string()),
    totalXof: v.number(),
    amountPaidXof: v.number(),
    changeSummary: v.array(v.string()),
    portalBaseUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL || `${args.hotelName} <onboarding@resend.dev>`
    const siteBase = resolveSafeBaseUrl(args.portalBaseUrl) || 'http://localhost:3001'
    const manageBookingUrl = `${siteBase}/ma-reservation?code=${encodeURIComponent(
      args.bookingCode,
    )}&contact=${encodeURIComponent(args.guestEmail || args.guestPhone)}`
    const waDigits = args.hotelWhatsapp.replace(/[^\d]/g, '')
    const waLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(
      `Bonjour ${args.hotelName}, merci pour la mise à jour de ma réservation ${args.bookingCode}.`,
    )}`

    if (!apiKey) {
      await ctx.runMutation(internal.notifications.logNotification, {
        hotelId: args.hotelId,
        bookingId: args.bookingId,
        channel: 'email',
        recipient: args.guestEmail,
        eventKey: 'booking_updated',
        status: 'queued',
        errorText: 'RESEND_API_KEY non configuré (mode local).',
      })
      return
    }

    const balanceRemaining = Math.max(0, args.totalXof - args.amountPaidXof)
    const changesHtml =
      args.changeSummary.length > 0
        ? `<div style="background: #faf8f5; border: 1px solid #d6d3d1; padding: 14px 16px; margin: 16px 0;">
            <p style="font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; color: #b45309; margin: 0 0 8px; font-weight: 600;">Modifications appliquées</p>
            <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #181513; line-height: 1.65;">
              ${args.changeSummary.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}
            </ul>
          </div>`
        : ''

    const res = await sendViaResend({
      apiKey,
      from: fromAddress,
      to: args.guestEmail,
      replyTo: args.hotelEmail,
      subject: `[${args.bookingCode}] Mise à jour de votre réservation — ${args.hotelName}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181513; max-width: 620px; margin: 0 auto; border: 1px solid #d6d3d1; background: #ffffff;">
          <div style="background: #141210; color: #ffffff; padding: 24px 28px; border-bottom: 2px solid #b45309;">
            <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px;">${escapeHtml(args.hotelName)} · Réservation mise à jour</p>
            <h1 style="font-family: Georgia, serif; font-size: 22px; font-weight: normal; margin: 0;">Votre dossier ${escapeHtml(args.bookingCode)} a été actualisé</h1>
          </div>

          <div style="padding: 26px 28px;">
            <p style="font-size: 14px; line-height: 1.6; margin: 0 0 12px;">
              Bonjour <strong>${escapeHtml(args.guestName)}</strong>, notre réception a bien mis à jour les détails de votre séjour.
            </p>

            ${changesHtml}

            <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin: 16px 0;">
              <tr><td style="padding: 6px 0; color: #57534e;">Hébergement</td><td style="text-align: right;"><strong>${escapeHtml(args.roomTypeName)}</strong> (${escapeHtml(args.roomNumber)})</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;">Arrivée / Départ</td><td style="text-align: right;"><strong>${args.checkIn} → ${args.checkOut}</strong> (${args.nights} nuit${args.nights > 1 ? 's' : ''})</td></tr>
              <tr><td style="padding: 6px 0; color: #57534e;">Voyageurs</td><td style="text-align: right;">${args.adults} adulte${args.adults > 1 ? 's' : ''}${args.children > 0 ? ` · ${args.children} enfant${args.children > 1 ? 's' : ''}` : ''}</td></tr>
              ${args.estimatedArrivalTime ? `<tr><td style="padding: 6px 0; color: #57534e;">Arrivée estimée</td><td style="text-align: right;">${escapeHtml(args.estimatedArrivalTime)}</td></tr>` : ''}
              <tr><td style="padding: 10px 0 4px; border-top: 1px solid #e7e5e4;"><strong>Nouveau total</strong></td><td style="padding: 10px 0 4px; border-top: 1px solid #e7e5e4; text-align: right;"><strong>${formatXof(args.totalXof)}</strong></td></tr>
              <tr><td style="padding: 4px 0; color: #57534e;">Déjà réglé</td><td style="text-align: right; color: #047857;">${formatXof(args.amountPaidXof)}</td></tr>
              <tr><td style="padding: 4px 0; color: #57534e;">Solde restant</td><td style="text-align: right; color: #b45309;"><strong>${formatXof(balanceRemaining)}</strong></td></tr>
            </table>

            <div style="margin-top: 20px;">
              <a href="${manageBookingUrl}" style="display: inline-block; background: #b45309; color: #ffffff; text-decoration: none; padding: 12px 20px; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin-right: 8px; margin-bottom: 8px;">Voir mon dossier en ligne</a>
              <a href="${waLink}" style="display: inline-block; background: #181513; color: #ffffff; text-decoration: none; padding: 12px 20px; font-size: 12px; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 8px;">Contacter la réception</a>
            </div>
          </div>
        </div>
      `,
    })

    await ctx.runMutation(internal.notifications.logNotification, {
      hotelId: args.hotelId,
      bookingId: args.bookingId,
      channel: 'email',
      recipient: args.guestEmail,
      eventKey: 'booking_updated',
      status: res.ok ? 'sent' : 'failed',
      errorText: res.error,
    })
  },
})
