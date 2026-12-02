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

export function buildBookingModificationWhatsAppMessage(params: {
  bookingCode: string
  guestName: string
  roomName: string
  currentCheckIn: string
  currentCheckOut: string
  currentAdults: number
  currentChildren: number
  currentArrivalTime?: string
  requestedCheckIn?: string
  requestedCheckOut?: string
  requestedAdults?: number
  requestedChildren?: number
  requestedArrivalTime?: string
  details?: string
}): string {
  const changes: string[] = []

  const nextCheckIn = params.requestedCheckIn?.trim() || params.currentCheckIn
  const nextCheckOut = params.requestedCheckOut?.trim() || params.currentCheckOut

  if (nextCheckIn !== params.currentCheckIn) {
    const label =
      nextCheckIn < params.currentCheckIn
        ? ' (arrivée anticipée)'
        : ' (arrivée reportée)'
    changes.push(
      `• Date d'arrivée : ${params.currentCheckIn} → ${nextCheckIn}${label}`,
    )
  }

  if (nextCheckOut !== params.currentCheckOut) {
    changes.push(
      `• Date de départ : ${params.currentCheckOut} → ${nextCheckOut}`,
    )
  }

  const nextAdults = params.requestedAdults ?? params.currentAdults
  const nextChildren = params.requestedChildren ?? params.currentChildren
  if (
    nextAdults !== params.currentAdults ||
    nextChildren !== params.currentChildren
  ) {
    changes.push(
      `• Voyageurs : ${params.currentAdults} ad.${params.currentChildren > 0 ? ` + ${params.currentChildren} enf.` : ''} → ${nextAdults} ad.${nextChildren > 0 ? ` + ${nextChildren} enf.` : ''}`,
    )
  }

  const cleanArrival = params.requestedArrivalTime?.trim() ?? ''
  const currentArrival = params.currentArrivalTime?.trim() ?? ''
  if (cleanArrival && cleanArrival !== currentArrival) {
    changes.push(`• Heure d'arrivée souhaitée : ${cleanArrival}`)
  }

  const cleanDetails = params.details?.trim() ?? ''
  if (cleanDetails) {
    changes.push(`• Précisions : ${cleanDetails}`)
  }

  const lines = [
    `Bonjour Résidence Hôtel Lwili,`,
    `Je souhaite demander une modification sur ma réservation :`,
    ``,
    `• Dossier : ${params.bookingCode} (${params.guestName})`,
    `• Séjour actuel : ${params.roomName} · du ${params.currentCheckIn} au ${params.currentCheckOut}`,
    ``,
    changes.length > 0
      ? `Modifications demandées :\n${changes.join('\n')}`
      : `Je souhaite ajuster certains détails de ma réservation (merci de me recontacter).`,
    ``,
    `Merci de me confirmer la disponibilité et la mise à jour du dossier.`,
  ]

  return lines.join('\n')
}
