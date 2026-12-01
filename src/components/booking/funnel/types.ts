export type FunnelStep = 1 | 2 | 3

export type PaymentChoice =
  | 'pay_on_arrival'
  | 'online_deposit'
  | 'online_full'

export interface BookingFunnelState {
  checkIn: string
  checkOut: string
  adults: number
  children: number
  roomTypeSlug: string
  selectedExtras: Record<string, number>
  promoCode: string
  guestName: string
  guestPhone: string
  guestEmail: string
  estimatedArrivalTime: string
  specialRequests: string
  paymentChoice: PaymentChoice
  honeypot: string
}

export interface ConfirmedBookingResult {
  bookingCode: string
  roomNumber: string
  roomTypeName: string
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  guestName: string
  guestPhone: string
  guestEmail: string
  totalXof: number
  depositRequiredXof: number
  paymentChoice: PaymentChoice
  holdExpiresAt?: number
  isDemoMode: boolean
}

export const PAYMENT_CHOICE_LABELS: Record<PaymentChoice, string> = {
  pay_on_arrival: "Paiement à l'arrivée",
  online_deposit: 'Acompte en ligne (30 %) — Mobile Money / Carte',
  online_full: 'Paiement intégral en ligne — Mobile Money / Carte',
}
