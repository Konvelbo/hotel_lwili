/**
 * Stockage local de démonstration (sessionStorage) utilisé uniquement quand aucun
 * déploiement Convex distant n'est connecté, afin que le tunnel `/reservation`,
 * la recherche de disponibilité et la page `/ma-reservation` fonctionnent ensemble
 * de bout en bout pendant les tests locaux.
 */

import type { ActiveNightLockLike } from './availability'
import type { BookingStatus } from './status-machine'
import { enumerateNights } from './dates'
import { buildInitialDemoLocks } from './lwili-catalog'

export interface LocalDemoBooking {
  bookingCode: string
  status: BookingStatus
  roomTypeSlug: string
  roomTypeName: string
  roomId: string
  roomNumber: string
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  guestName: string
  guestPhone: string
  guestEmail: string
  estimatedArrivalTime: string
  specialRequests: string
  paymentChoice: 'pay_on_arrival' | 'online_deposit' | 'online_full'
  extrasSummary: Array<{ label: string; totalXof: number }>
  totalXof: number
  depositRequiredXof: number
  amountPaidXof: number
  holdExpiresAt?: number
  createdAt: number
}

const STORAGE_KEY = 'lwili_demo_bookings_v1'

export function readLocalDemoBookings(): LocalDemoBooking[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    return JSON.parse(raw) as LocalDemoBooking[]
  } catch {
    return []
  }
}

export function saveLocalDemoBooking(booking: LocalDemoBooking): void {
  if (typeof window === 'undefined') return
  const current = readLocalDemoBookings()
  window.sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([booking, ...current]),
  )
}

export function cancelLocalDemoBooking(bookingCode: string): LocalDemoBooking | null {
  if (typeof window === 'undefined') return null
  const current = readLocalDemoBookings()
  let updatedItem: LocalDemoBooking | null = null
  const next = current.map((b) => {
    if (b.bookingCode.toUpperCase() === bookingCode.trim().toUpperCase()) {
      updatedItem = { ...b, status: 'cancelled' }
      return updatedItem
    }
    return b
  })
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  return updatedItem
}

export function getAllEffectiveDemoLocks(): ActiveNightLockLike[] {
  const base = buildInitialDemoLocks()
  const userBookings = readLocalDemoBookings()

  for (const b of userBookings) {
    if (b.status === 'pending' || b.status === 'confirmed' || b.status === 'checked_in') {
      for (const nightDate of enumerateNights(b.checkIn, b.checkOut)) {
        base.push({ roomId: b.roomId, nightDate, isActive: true })
      }
    }
  }
  return base
}

export function findLocalDemoBooking(
  bookingCode: string,
  contact: string,
): LocalDemoBooking | null {
  const compactCode = bookingCode.trim().toUpperCase().replace(/\s+/g, '')
  const cleanCode =
    compactCode.startsWith('LWL') && !compactCode.startsWith('LWL-') && compactCode.length > 3
      ? `LWL-${compactCode.slice(3)}`
      : compactCode
  const cleanEmail = contact.trim().toLowerCase()
  const inputDigits = contact.replace(/\D/g, '').replace(/^00/, '')
  if (!cleanCode || (cleanEmail.length < 4 && inputDigits.length < 6)) return null

  return (
    readLocalDemoBookings().find((b) => {
      if (b.bookingCode.toUpperCase() !== cleanCode) return false
      const email = b.guestEmail.trim().toLowerCase()
      if (email && email === cleanEmail) return true
      if (contact.includes('@')) return false
      const phoneDigits = b.guestPhone.replace(/\D/g, '').replace(/^00/, '')
      const minDigits = Math.min(8, phoneDigits.length)
      return (
        inputDigits.length >= Math.max(6, minDigits) &&
        phoneDigits.length >= 6 &&
        (phoneDigits === inputDigits ||
          phoneDigits.endsWith(inputDigits) ||
          inputDigits.endsWith(phoneDigits))
      )
    }) ?? null
  )
}
