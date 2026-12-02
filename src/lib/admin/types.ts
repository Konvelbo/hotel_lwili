import type { BookingStatus } from '@/lib/booking/status-machine'

export type BookingSource =
  | 'website'
  | 'phone'
  | 'walk_in'
  | 'whatsapp'
  | 'booking_com'

export type HousekeepingStatus = 'dirty' | 'clean' | 'inspected'
export type RoomOperationalStatus =
  | 'active'
  | 'occupied'
  | 'maintenance'
  | 'out_of_service'

export interface AdminRoomPhoto {
  id?: string
  storageId?: string
  url: string
  altFr: string
  isCover: boolean
}

export interface AdminRoomTypeSummary {
  id: string
  slug: string
  nameFr: string
  category?: string
  descriptionFr?: string
  rulesFr?: string
  bedConfigFr?: string
  areaSqm?: number
  maxAdults?: number
  maxChildren?: number
  maxOccupancy?: number
  basePriceXof?: number
  weekendPriceXof?: number
  breakfastIncluded?: boolean
  amenityCodes?: string[]
  isPublished: boolean
  coverImageUrl?: string
  photos?: AdminRoomPhoto[]
}

export interface RoomPhotoPayload {
  storageId?: string
  url?: string
  altFr: string
  isCover: boolean
}

export interface CreateRoomWithDetailsInput {
  nameFr: string
  category: string
  descriptionFr: string
  rulesFr?: string
  bedConfigFr?: string
  areaSqm?: number
  maxAdults: number
  maxChildren: number
  maxOccupancy: number
  weekdayPriceXof: number
  weekendPriceXof: number
  breakfastIncluded: boolean
  amenityCodes: string[]
  isPublished: boolean
  floor?: string
  roomNumber?: string
  initialRooms?: Array<{
    roomNumber: string
    floor: string
    notes?: string
  }>
  photos: RoomPhotoPayload[]
}

export interface UpdateRoomTypeDetailsInput {
  roomTypeId: string
  roomTypeSlug: string
  roomId?: string
  floor?: string
  roomNumber?: string
  nameFr: string
  category: string
  descriptionFr: string
  rulesFr?: string
  bedConfigFr?: string
  areaSqm?: number
  maxAdults: number
  maxChildren: number
  maxOccupancy: number
  weekdayPriceXof: number
  weekendPriceXof: number
  breakfastIncluded: boolean
  amenityCodes: string[]
  isPublished: boolean
  photos?: RoomPhotoPayload[]
}

export interface CreatePhysicalRoomInput {
  roomTypeSlug: string
  roomNumber: string
  floor: string
  notes?: string
}
export type ManualPaymentMethod =
  | 'cash'
  | 'orange_money'
  | 'moov_money'
  | 'bank_transfer'
  | 'card'

export interface AdminPhysicalRoom {
  id: string
  roomTypeSlug: string
  roomTypeName: string
  roomNumber: string
  floor: string
  status: RoomOperationalStatus
  housekeepingStatus: HousekeepingStatus
  basePriceXof: number
  weekendPriceXof: number
}

export interface AdminBookingItem {
  id: string
  bookingCode: string
  status: BookingStatus
  source: BookingSource
  roomId: string
  roomNumber: string
  roomTypeSlug: string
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
  amountPaidXof: number
  estimatedArrivalTime?: string
  specialRequests?: string
  internalNotes: string
  noShowReminderSentAt?: number
  noShowReminderError?: string
  lateArrivalConfirmedAt?: number
  lateArrivalNote?: string
  lateArrivalConfirmedBy?: 'guest' | 'staff'
  noShowMarkedAt?: number
  noShowAutoProcessed?: boolean
  createdAt: number
}

export interface UpdateAdminBookingInput {
  bookingId: string
  roomId: string
  checkIn: string
  checkOut: string
  adults: number
  children: number
  guestFullName: string
  guestPhone: string
  guestEmail?: string
  estimatedArrivalTime?: string
  specialRequests?: string
  internalNotes?: string
  source: BookingSource
  totalXof: number
  notifyGuestByEmail?: boolean
}

export interface AdminBlockItem {
  id: string
  roomId: string
  roomNumber: string
  startDate: string
  endDate: string
  reason: string
  createdAt: number
}

export type InvoiceEmailStatus = 'not_sent' | 'queued' | 'sent' | 'failed'

export interface RecordManualPaymentInput {
  bookingId: string
  amountXof: number
  method: ManualPaymentMethod
  note?: string
  sendInvoiceEmail?: boolean
  overrideRecipientEmail?: string
  stickerNumber?: string
  customerCompany?: string
  customerIfu?: string
  customerRccm?: string
  customerAddress?: string
}

export interface AdminPaymentRecord {
  id: string
  receiptNumber: string
  invoiceNumber?: string
  bookingCode: string
  guestName: string
  guestEmail?: string
  guestPhone?: string
  amountXof: number
  method: ManualPaymentMethod
  note?: string
  paidAt: number
  invoicePdfUrl?: string
  invoiceStickerNumber?: string
  invoiceCustomerCompany?: string
  invoiceCustomerIfu?: string
  invoiceCustomerRccm?: string
  invoiceCustomerAddress?: string
  invoiceEmailStatus?: InvoiceEmailStatus
  invoiceEmailSentAt?: number
  invoiceEmailSentTo?: string
  invoiceEmailError?: string
}

export interface AdminSeasonItem {
  id: string
  name: string
  startDate: string
  endDate: string
  weekdayDeltaPct: number
  minNights: number
}

export interface AdminAuditEntry {
  id: string
  actor: string
  action: string
  target: string
  createdAt: number
}

export interface AdminGuestSummary {
  guestName: string
  guestPhone: string
  guestEmail: string
  staysCount: number
  totalSpentXof: number
  lastCheckIn: string
}

export const BOOKING_SOURCE_LABELS_FR: Record<BookingSource, string> = {
  website: 'Site direct',
  phone: 'Téléphone',
  walk_in: 'Sur place',
  whatsapp: 'WhatsApp',
  booking_com: 'Booking.com',
}

export const PAYMENT_METHOD_LABELS_FR: Record<ManualPaymentMethod, string> = {
  cash: 'Espèces (guichet)',
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  bank_transfer: 'Virement bancaire',
  card: 'Carte bancaire',
}

export const HOUSEKEEPING_LABELS_FR: Record<HousekeepingStatus, string> = {
  dirty: 'À nettoyer',
  clean: 'Propre',
  inspected: 'Inspectée',
}

export const ROOM_STATUS_LABELS_FR: Record<RoomOperationalStatus, string> = {
  active: 'Libre',
  occupied: 'Prise / Occupée',
  maintenance: 'Maintenance',
  out_of_service: 'Hors service',
}
