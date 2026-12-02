import { v } from 'convex/values'
import { internalAction } from './_generated/server'
import { internal } from './_generated/api'
import { loadBurkinaFiscalProfile } from './lib/invoice/fiscalConfig'
import { buildDgiInvoicePdf } from './lib/invoice/buildDgiInvoicePdf'
import { formatXof } from './lib/booking/pricing'

declare const process: { env: Record<string, string | undefined> }

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

const PAYMENT_METHOD_FR: Record<string, string> = {
  cash: 'Espèces (guichet)',
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  bank_transfer: 'Virement bancaire',
  card: 'Carte bancaire',
  pay_on_arrival: 'Paiement à l’arrivée',
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

async function sendInvoiceEmailViaResend(params: {
  apiKey: string
  from: string
  to: string
  hotelName: string
  hotelPhone: string
  invoiceNumber: string
  bookingCode: string
  guestName: string
  roomTypeName: string
  checkIn: string
  checkOut: string
  paymentAmountXof: number
  totalTtcXof: number
  balanceRemainingXof: number
  paymentMethodLabel: string
  pdfBytes: Uint8Array
}): Promise<{ ok: boolean; error?: string }> {
  const filename = `Facture-${params.invoiceNumber}-${params.bookingCode}.pdf`
  const pdfBase64 = uint8ArrayToBase64(params.pdfBytes)
  const safeHotelName = escapeHtml(params.hotelName)
  const safeHotelPhone = escapeHtml(params.hotelPhone)
  const safeInvoiceNumber = escapeHtml(params.invoiceNumber)
  const safeBookingCode = escapeHtml(params.bookingCode)
  const safeGuestName = escapeHtml(params.guestName)
  const safeRoomTypeName = escapeHtml(params.roomTypeName)
  const safeCheckIn = escapeHtml(params.checkIn)
  const safeCheckOut = escapeHtml(params.checkOut)
  const safePaymentMethod = escapeHtml(params.paymentMethodLabel)

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: `[${params.invoiceNumber}] Votre facture normalisée — ${params.hotelName}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #181513; max-width: 600px; margin: 0 auto; border: 1px solid #d6d3d1; background: #ffffff;">
          <div style="background: #141210; color: #ffffff; padding: 24px 28px; border-bottom: 2px solid #b45309;">
            <p style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #fcd34d; margin: 0 0 6px;">${safeHotelName} · Ouagadougou</p>
            <h1 style="font-family: Georgia, serif; font-size: 22px; font-weight: normal; margin: 0;">Facture normalisée N° ${safeInvoiceNumber}</h1>
          </div>

          <div style="padding: 28px;">
            <p style="font-size: 14px; color: #181513; margin: 0 0 14px;">Bonjour <strong>${safeGuestName}</strong>,</p>
            <p style="font-size: 13px; color: #57534e; line-height: 1.6; margin: 0 0 18px;">
              Nous vous confirmons la bonne réception de votre règlement pour votre séjour à <strong>${safeHotelName}</strong>. Vous trouverez en pièce jointe votre <strong>facture normalisée au format PDF (norme DGI Burkina Faso)</strong>.
            </p>

            <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin: 16px 0; border-top: 1px solid #e7e5e4;">
              <tr><td style="padding: 8px 0; color: #57534e; border-bottom: 1px solid #e7e5e4;">Dossier réservation</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e7e5e4;"><strong>${safeBookingCode}</strong></td></tr>
              <tr><td style="padding: 8px 0; color: #57534e; border-bottom: 1px solid #e7e5e4;">Hébergement</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e7e5e4;">${safeRoomTypeName} (${safeCheckIn} → ${safeCheckOut})</td></tr>
              <tr><td style="padding: 8px 0; color: #57534e; border-bottom: 1px solid #e7e5e4;">Moyen de règlement</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e7e5e4;">${safePaymentMethod}</td></tr>
              <tr><td style="padding: 8px 0; color: #57534e; border-bottom: 1px solid #e7e5e4;">Montant encaissé</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e7e5e4;"><strong style="color: #047857;">${formatXof(params.paymentAmountXof)}</strong></td></tr>
              <tr><td style="padding: 8px 0; color: #57534e; border-bottom: 1px solid #e7e5e4;">Total TTC du séjour</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #e7e5e4;"><strong>${formatXof(params.totalTtcXof)}</strong></td></tr>
              <tr><td style="padding: 8px 0; color: #57534e;">Solde restant</td><td style="padding: 8px 0; text-align: right;"><strong style="color: ${params.balanceRemainingXof === 0 ? '#047857' : '#b45309'};">${formatXof(params.balanceRemainingXof)}</strong></td></tr>
            </table>

            <p style="font-size: 12px; color: #57534e; margin: 18px 0 0; line-height: 1.5;">
              Pour toute question, notre réception reste joignable 24h/24 au <strong>${safeHotelPhone}</strong>.
            </p>
          </div>
        </div>
      `,
      attachments: [
        {
          filename,
          content: pdfBase64,
        },
      ],
    }),
  })

  if (!response.ok) {
    const body = await response.text().catch(() => 'Erreur inconnue Resend')
    return { ok: false, error: `HTTP ${response.status}: ${body}` }
  }
  return { ok: true }
}

/**
 * Génère la Facture Normalisée PDF (norme DGI Burkina Faso) avec `pdf-lib`,
 * l'enregistre dans Convex Storage et l'envoie en pièce jointe PDF via Resend si `sendEmail === true`.
 */
export const generateAndOptionallyEmailInvoice = internalAction({
  args: {
    paymentId: v.id('payments'),
    sendEmail: v.boolean(),
    overrideRecipientEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const payload = await ctx.runQuery(internal.payments.getPaymentInvoicePayload, {
      paymentId: args.paymentId,
    })
    if (!payload) {
      throw new Error('Paiement introuvable pour la génération de facture PDF.')
    }

    const fiscal = loadBurkinaFiscalProfile({
      name: payload.hotel.name,
      address: payload.hotel.address,
      city: payload.hotel.city,
      country: payload.hotel.country,
    })

    const paymentMethodLabel =
      PAYMENT_METHOD_FR[payload.payment.method] ?? payload.payment.method

    const pdfBytes = await buildDgiInvoicePdf({
      invoiceNumber: payload.payment.invoiceNumber,
      receiptNumber: payload.payment.receiptNumber,
      issuedAt: payload.payment.paidAt,
      bookingCode: payload.booking.bookingCode,
      checkIn: payload.booking.checkIn,
      checkOut: payload.booking.checkOut,
      nights: payload.booking.nights,
      adults: payload.booking.adults,
      children: payload.booking.children,
      roomTypeName: payload.room.roomTypeName,
      roomNumber: payload.room.roomNumber,
      hotelPhone: payload.hotel.phone,
      hotelEmail: payload.hotel.email,
      fiscal,
      customer: {
        fullName: payload.guest.fullName,
        phone: payload.guest.phone,
        email: payload.guest.email,
        companyName: payload.payment.customerCompany,
        ifu: payload.payment.customerIfu,
        rccm: payload.payment.customerRccm,
        address: payload.payment.customerAddress,
      },
      lines: payload.lines,
      discountXof: payload.booking.discountXof,
      touristTaxXof: payload.booking.taxesXof,
      bookingTotalTtcXof: payload.booking.totalXof,
      paymentAmountXof: payload.payment.amountXof,
      bookingTotalPaidXof: payload.booking.amountPaidXof,
      paymentMethodLabel,
      paymentNote: payload.payment.note,
      recordedByName: payload.recordedByName,
      stickerNumber: payload.payment.stickerNumber,
      copyLabel: payload.payment.stickerNumber ? 'DUPLICATA' : 'ORIGINAL',
    })

    const pdfArrayBuffer = new ArrayBuffer(pdfBytes.byteLength)
    new Uint8Array(pdfArrayBuffer).set(pdfBytes)
    const storageId = await ctx.storage.store(
      new Blob([pdfArrayBuffer], { type: 'application/pdf' }),
    )

    await ctx.runMutation(internal.payments.saveGeneratedInvoice, {
      paymentId: args.paymentId,
      storageId,
    })

    if (!args.sendEmail) {
      return { ok: true, storageId, emailed: false }
    }

    const recipient = (
      args.overrideRecipientEmail?.trim() ||
      payload.guest.email?.trim() ||
      ''
    ).toLowerCase()

    if (!recipient || !recipient.includes('@')) {
      const err = 'Aucune adresse email client renseignée sur cette réservation.'
      await ctx.runMutation(internal.payments.recordInvoiceEmailResult, {
        paymentId: args.paymentId,
        hotelId: payload.hotel.id,
        bookingId: payload.booking.id,
        recipient: 'non renseigné',
        status: 'failed',
        errorText: err,
      })
      return { ok: true, storageId, emailed: false, error: err }
    }

    const apiKey = process.env.RESEND_API_KEY
    const fromAddress =
      process.env.RESEND_FROM_EMAIL ||
      `${payload.hotel.name} <onboarding@resend.dev>`

    if (!apiKey) {
      const err = 'RESEND_API_KEY non configuré sur Convex.'
      await ctx.runMutation(internal.payments.recordInvoiceEmailResult, {
        paymentId: args.paymentId,
        hotelId: payload.hotel.id,
        bookingId: payload.booking.id,
        recipient,
        status: 'failed',
        errorText: err,
      })
      return { ok: true, storageId, emailed: false, error: err }
    }

    const balanceRemainingXof = Math.max(
      0,
      payload.booking.totalXof - payload.booking.amountPaidXof,
    )

    const res = await sendInvoiceEmailViaResend({
      apiKey,
      from: fromAddress,
      to: recipient,
      hotelName: payload.hotel.name,
      hotelPhone: payload.hotel.phone,
      invoiceNumber: payload.payment.invoiceNumber,
      bookingCode: payload.booking.bookingCode,
      guestName: payload.guest.fullName,
      roomTypeName: payload.room.roomTypeName,
      checkIn: payload.booking.checkIn,
      checkOut: payload.booking.checkOut,
      paymentAmountXof: payload.payment.amountXof,
      totalTtcXof: payload.booking.totalXof,
      balanceRemainingXof,
      paymentMethodLabel,
      pdfBytes,
    })

    await ctx.runMutation(internal.payments.recordInvoiceEmailResult, {
      paymentId: args.paymentId,
      hotelId: payload.hotel.id,
      bookingId: payload.booking.id,
      recipient,
      status: res.ok ? 'sent' : 'failed',
      errorText: res.error,
    })

    return { ok: res.ok, storageId, emailed: res.ok, error: res.error }
  },
})
