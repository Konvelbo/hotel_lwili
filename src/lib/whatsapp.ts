/**
 * Helpers purs pour générer des liens WhatsApp `wa.me` pré-remplis
 * (contact réception, confirmation de réservation avec code `LWL-XXXX`, modification).
 */

import { formatXof } from '@/lib/booking/pricing'

export const LWILI_WHATSAPP_PHONE = '+22670000000'

export function normalizeWhatsAppDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '')
}

export function buildWhatsAppUrl(
  message: string,
  phone: string = LWILI_WHATSAPP_PHONE,
): string {
  const digits = normalizeWhatsAppDigits(phone)
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

export function buildBookingWhatsAppMessage(params: {
  bookingCode: string
  roomName: string
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  guestName: string
  totalXof: number
  paymentLabel: string
}): string {
  const lines = [
    `Bonjour Résidence Hôtel Lwili,`,
    `Je viens d'enregistrer une réservation directe :`,
    ``,
    `• Code : ${params.bookingCode}`,
    `• Hébergement : ${params.roomName}`,
    `• Séjour : du ${params.checkIn} au ${params.checkOut} (${params.nights} nuit${params.nights > 1 ? 's' : ''})`,
    `• Voyageurs : ${params.adults} adulte${params.adults > 1 ? 's' : ''}${params.children > 0 ? `, ${params.children} enfant${params.children > 1 ? 's' : ''}` : ''}`,
    `• Total : ${formatXof(params.totalXof)} (${params.paymentLabel})`,
    `• Nom : ${params.guestName}`,
    ``,
    `Merci de me confirmer la prise en charge !`,
  ]
  return lines.join('\n')
}
