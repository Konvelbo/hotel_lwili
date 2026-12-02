import { useSyncExternalStore } from 'react'
import {
  addDaysIso,
  countNights,
  enumerateNights,
  getTodayInOuagadougou,
} from '@/lib/booking/dates'
import {
  assertValidStatusTransition,
  statusOccupiesRoom,
  type BookingStatus,
} from '@/lib/booking/status-machine'
import {
  generateAdminPortalSlug,
  generateBookingCode,
} from '@/lib/booking/booking-code'
import {
  LWILI_HOTEL_CONFIG,
  LWILI_PHYSICAL_ROOMS,
  LWILI_ROOM_TYPES,
} from '@/lib/booking/lwili-catalog'
import { readLocalDemoBookings } from '@/lib/booking/local-demo-store'
import type {
  AdminAuditEntry,
  AdminBlockItem,
  AdminBookingItem,
  AdminGuestSummary,
  AdminPaymentRecord,
  AdminPhysicalRoom,
  AdminRoomTypeSummary,
  AdminSeasonItem,
  BookingSource,
  CreatePhysicalRoomInput,
  CreateRoomWithDetailsInput,
  HousekeepingStatus,
  RecordManualPaymentInput,
  RoomOperationalStatus,
  UpdateAdminBookingInput,
  UpdateRoomTypeDetailsInput,
} from './types'

export interface AdminStoreSnapshot {
  hotelId?: string
  isConvexConnected?: boolean
  currentUserRole?: 'receptionist' | 'manager' | 'super_admin'
  currentUserName?: string
  currentUserEmail?: string
  ownerSecurityEmail?: string
  hotelName: string
  hotelPhone: string
  hotelWhatsapp: string
  hotelEmail: string
  freeCancelHours: number
  lateCancelPenaltyPct: number
  depositPercent: number
  touristTaxPerNightXof: number
  autoCancelNoShowEnabled?: boolean
  noShowGraceDays?: number
  noShowReminderHour?: number
  noShowCutoffHour?: number
  autoCancelPaidBookings?: boolean
  ctaConfigJson?: string
  adminPortalSlug: string
  roomTypes?: AdminRoomTypeSummary[]
  rooms: AdminPhysicalRoom[]
  bookings: AdminBookingItem[]
  blocks: AdminBlockItem[]
  payments: AdminPaymentRecord[]
  seasons: AdminSeasonItem[]
  auditLogs: AdminAuditEntry[]
}

export interface ConvexAdminHandlers {
  createManualBooking: (input: {
    roomId: string
    checkIn: string
    checkOut: string
    guestName: string
    guestPhone: string
    guestEmail?: string
    adults: number
    children: number
    totalXof: number
    source: BookingSource
    status: 'pending' | 'confirmed'
    internalNotes?: string
  }) => Promise<void>
  transitionBookingStatus: (
    bookingId: string,
    nextStatus: BookingStatus,
  ) => Promise<void>
  updateBookingDetails: (
    input: UpdateAdminBookingInput,
  ) => Promise<{ emailQueued: boolean; changeSummary: string[] }>
  confirmLateArrivalByStaff: (
    bookingId: string,
    note?: string,
  ) => Promise<void>
  sendManualNoShowReminder: (bookingId: string) => Promise<{ sentTo: string }>
  createBlock: (input: {
    roomId: string
    startDate: string
    endDate: string
    reason: string
  }) => Promise<void>
  deleteBlock: (blockId: string) => Promise<void>
  recordManualPayment: (input: RecordManualPaymentInput) => Promise<{
    paymentId?: string
    receiptNumber: string
    invoiceNumber?: string
    amountXof: number
    emailQueued?: boolean
  }>
  sendPaymentInvoiceByEmail: (input: {
    paymentId: string
    recipientEmail?: string
  }) => Promise<void>
  updatePaymentInvoiceMetadata: (input: {
    paymentId: string
    stickerNumber?: string
    customerCompany?: string
    customerIfu?: string
    customerRccm?: string
    customerAddress?: string
  }) => Promise<void>
  updateHousekeeping: (
    roomId: string,
    housekeepingStatus: HousekeepingStatus,
  ) => Promise<void>
  updateRoomStatus: (
    roomId: string,
    status: RoomOperationalStatus,
  ) => Promise<void>
  setCategoryOccupancy: (
    roomTypeSlug: string,
    occupied: boolean,
  ) => Promise<void>
  setCategoryPublished: (
    roomTypeSlug: string,
    isPublished: boolean,
  ) => Promise<void>
  updateCategoryPrice: (
    roomTypeSlug: string,
    weekdayXof: number,
    weekendXof: number,
  ) => Promise<void>
  uploadRoomPhoto: (file: File) => Promise<{ storageId: string }>
  createRoomWithDetails: (
    input: CreateRoomWithDetailsInput,
  ) => Promise<{ slug: string }>
  updateRoomTypeDetails: (input: UpdateRoomTypeDetailsInput) => Promise<void>
  createPhysicalRoom: (input: CreatePhysicalRoomInput) => Promise<void>
  addSeason: (season: Omit<AdminSeasonItem, 'id'>) => Promise<void>
  deleteSeason: (seasonId: string) => Promise<void>
  updateHotelSettings: (
    patch: Partial<
      Pick<
        AdminStoreSnapshot,
        | 'hotelName'
        | 'hotelPhone'
        | 'hotelWhatsapp'
        | 'hotelEmail'
        | 'freeCancelHours'
        | 'lateCancelPenaltyPct'
        | 'depositPercent'
        | 'touristTaxPerNightXof'
        | 'autoCancelNoShowEnabled'
        | 'noShowGraceDays'
        | 'noShowReminderHour'
        | 'noShowCutoffHour'
        | 'autoCancelPaidBookings'
        | 'ctaConfigJson'
      >
    >,
  ) => Promise<void>
  rotateAdminPortalSlug: () => Promise<string>
}

let convexHandlers: ConvexAdminHandlers | null = null

export function registerConvexAdminHandlers(
  handlers: ConvexAdminHandlers | null,
) {
  convexHandlers = handlers
}

export function syncAdminStoreFromConvex(next: AdminStoreSnapshot) {
  state = {
    ...next,
    isConvexConnected: true,
  }
  if (typeof window !== 'undefined' && next.adminPortalSlug) {
    window.localStorage.setItem(ADMIN_SLUG_STORAGE_KEY, next.adminPortalSlug)
  }
  emit()
}

const ADMIN_SLUG_STORAGE_KEY = 'lwili_active_admin_slug_v1'

export function getActiveAdminPortalSlug(): string {
  const envSlug = (
    (import.meta as any).env?.VITE_ADMIN_PORTAL_SLUG as string | undefined
  )?.trim()
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(ADMIN_SLUG_STORAGE_KEY)
    if (saved && saved.trim().length >= 4) return saved.trim()
  }
  return envSlug || 'lwili-ops94'
}

function buildInitialSnapshot(): AdminStoreSnapshot {
  const today = getTodayInOuagadougou()

  const rooms: AdminPhysicalRoom[] = LWILI_PHYSICAL_ROOMS.map((pr, idx) => {
    const rt = LWILI_ROOM_TYPES.find((t) => t.slug === pr.roomTypeId)!
    const floors = [
      'Jardin',
      'Jardin',
      'Jardin',
      'Aile Nord',
      'Terrasse',
      'Patio',
      'Patio',
      'Piscine',
      'RDC',
      'RDC',
    ]
    return {
      id: pr.id,
      roomTypeSlug: rt.slug,
      roomTypeName: rt.nameFr,
      roomNumber: pr.roomNumber,
      floor: floors[idx] ?? 'RDC',
      status: pr.status,
      housekeepingStatus: idx === 0 ? 'dirty' : idx % 3 === 0 ? 'inspected' : 'clean',
      basePriceXof: rt.basePriceXof,
      weekendPriceXof: rt.weekendPriceXof,
    }
  })

  const seededBookings: AdminBookingItem[] = [
    {
      id: 'bk-1',
      bookingCode: 'LWL-4812',
      status: 'checked_in',
      source: 'website',
      roomId: 'room-b01',
      roomNumber: 'B01',
      roomTypeSlug: 'bungalow-chaume',
      roomTypeName: 'Bungalow Rond Toit de Chaume',
      checkIn: addDaysIso(today, -1),
      checkOut: addDaysIso(today, 2),
      nights: 3,
      adults: 2,
      children: 0,
      guestName: 'M. & Mme Ouédraogo',
      guestPhone: '+226 70 12 34 56',
      guestEmail: 'ouedraogo@example.bf',
      totalXof: 144000,
      amountPaidXof: 50000,
      internalNotes: 'Arrivés hier soir, acompte Orange Money encaissé.',
      createdAt: Date.now() - 86_400_000 * 2,
    },
    {
      id: 'bk-2',
      bookingCode: 'LWL-4819',
      status: 'confirmed',
      source: 'whatsapp',
      roomId: 'room-s01',
      roomNumber: 'S01',
      roomTypeSlug: 'suite-prestige',
      roomTypeName: 'Suite Prestige Traditionnelle',
      checkIn: addDaysIso(today, 0),
      checkOut: addDaysIso(today, 3),
      nights: 3,
      adults: 2,
      children: 0,
      guestName: 'Délégation FESPACO',
      guestPhone: '+226 76 88 99 10',
      guestEmail: 'delegation@fespaco.bf',
      totalXof: 175000,
      amountPaidXof: 175000,
      internalNotes: 'Navette aéroport prévue à 15h30.',
      createdAt: Date.now() - 86_400_000,
    },
    {
      id: 'bk-3',
      bookingCode: 'LWL-4824',
      status: 'pending',
      source: 'website',
      roomId: 'room-c01',
      roomNumber: 'C01',
      roomTypeSlug: 'chambre-danfani',
      roomTypeName: 'Chambre Charme Faso Dan Fani',
      checkIn: addDaysIso(today, 2),
      checkOut: addDaysIso(today, 5),
      nights: 3,
      adults: 1,
      children: 0,
      guestName: 'Amadou Diallo',
      guestPhone: '+226 71 20 30 40',
      guestEmail: 'a.diallo@example.com',
      totalXof: 120000,
      amountPaidXof: 0,
      internalNotes: 'Paiement à l’arrivée demandé — à confirmer sur WhatsApp.',
      createdAt: Date.now() - 3_600_000 * 3,
    },
    {
      id: 'bk-4',
      bookingCode: 'BKG-9021',
      status: 'confirmed',
      source: 'booking_com',
      roomId: 'room-t01',
      roomNumber: 'T01',
      roomTypeSlug: 'chambre-twin',
      roomTypeName: 'Chambre Double Twin Confort',
      checkIn: addDaysIso(today, 4),
      checkOut: addDaysIso(today, 7),
      nights: 3,
      adults: 2,
      children: 0,
      guestName: 'Claire & Marc Laurent',
      guestPhone: '+33 6 12 45 78 90',
      guestEmail: 'c.laurent@example.fr',
      totalXof: 111000,
      amountPaidXof: 0,
      internalNotes: 'Importé Booking.com · 2 lits séparés demandés.',
      createdAt: Date.now() - 3_600_000 * 12,
    },
  ]

  // Fusionne automatiquement les réservations effectuées sur /reservation pendant la session
  const webDemoBookings: AdminBookingItem[] = readLocalDemoBookings().map(
    (b) => ({
      id: `web-${b.bookingCode}`,
      bookingCode: b.bookingCode,
      status: b.status,
      source: 'website',
      roomId: b.roomId,
      roomNumber: b.roomNumber,
      roomTypeSlug: b.roomTypeSlug,
      roomTypeName: b.roomTypeName,
      checkIn: b.checkIn,
      checkOut: b.checkOut,
      nights: b.nights,
      adults: b.adults,
      children: b.children,
      guestName: b.guestName,
      guestPhone: b.guestPhone,
      guestEmail: b.guestEmail,
      totalXof: b.totalXof,
      amountPaidXof: b.amountPaidXof,
      internalNotes: b.specialRequests || 'Réservation directe site vitrine.',
      createdAt: b.createdAt,
    }),
  )

  const blocks: AdminBlockItem[] = [
    {
      id: 'blk-1',
      roomId: 'room-b03',
      roomNumber: 'B03',
      startDate: addDaysIso(today, 5),
      endDate: addDaysIso(today, 7),
      reason: 'Entretien toiture chaume',
      createdAt: Date.now() - 86_400_000,
    },
  ]

  const payments: AdminPaymentRecord[] = [
    {
      id: 'pay-1',
      receiptNumber: 'REC-LWL-4812-01',
      bookingCode: 'LWL-4812',
      guestName: 'M. & Mme Ouédraogo',
      amountXof: 50000,
      method: 'orange_money',
      note: 'Acompte réception',
      paidAt: Date.now() - 86_400_000,
    },
    {
      id: 'pay-2',
      receiptNumber: 'REC-LWL-4819-02',
      bookingCode: 'LWL-4819',
      guestName: 'Délégation FESPACO',
      amountXof: 175000,
      method: 'bank_transfer',
      note: 'Règlement intégral séjour',
      paidAt: Date.now() - 3_600_000 * 6,
    },
  ]

  const seasons: AdminSeasonItem[] = [
    {
      id: 'sea-1',
      name: 'FESPACO — Haute Saison Culturelle',
      startDate: '2027-02-20',
      endDate: '2027-03-05',
      weekdayDeltaPct: 25,
      minNights: 3,
    },
    {
      id: 'sea-2',
      name: 'SIAO — Salon International de l’Artisanat',
      startDate: '2026-10-25',
      endDate: '2026-11-05',
      weekdayDeltaPct: 20,
      minNights: 2,
    },
  ]

  const auditLogs: AdminAuditEntry[] = [
    {
      id: 'aud-1',
      actor: 'Réception Lwili',
      action: 'Check-in validé',
      target: 'LWL-4812 (B01)',
      createdAt: Date.now() - 3_600_000 * 14,
    },
    {
      id: 'aud-2',
      actor: 'Gérant',
      action: 'Blocage maintenance créé',
      target: 'B03 (Entretien toiture chaume)',
      createdAt: Date.now() - 3_600_000 * 5,
    },
  ]

  return {
    hotelName: LWILI_HOTEL_CONFIG.name,
    hotelPhone: LWILI_HOTEL_CONFIG.phone,
    hotelWhatsapp: LWILI_HOTEL_CONFIG.whatsappPhone,
    hotelEmail: LWILI_HOTEL_CONFIG.email,
    freeCancelHours: LWILI_HOTEL_CONFIG.freeCancelHours,
    lateCancelPenaltyPct: LWILI_HOTEL_CONFIG.lateCancelPenaltyPct,
    depositPercent: LWILI_HOTEL_CONFIG.depositPercent,
    touristTaxPerNightXof: LWILI_HOTEL_CONFIG.touristTaxPerNightXof,
    autoCancelNoShowEnabled: true,
    noShowGraceDays: 1,
    noShowReminderHour: 9,
    noShowCutoffHour: 22,
    autoCancelPaidBookings: false,
    adminPortalSlug: getActiveAdminPortalSlug(),
    roomTypes: LWILI_ROOM_TYPES.map((rt) => ({
      id: rt.slug,
      slug: rt.slug,
      nameFr: rt.nameFr,
      category:
        rt.slug === 'chambre-danfani' || rt.slug === 'chambre-twin'
          ? 'patrimoine'
          : 'signature',
      descriptionFr: rt.subtitle,
      bedConfigFr: rt.bedConfig,
      areaSqm: rt.areaSqm,
      maxAdults: rt.maxAdults,
      maxChildren: rt.maxChildren,
      maxOccupancy: rt.maxOccupancy,
      basePriceXof: rt.basePriceXof,
      weekendPriceXof: rt.weekendPriceXof,
      breakfastIncluded: rt.breakfastIncluded,
      amenityCodes: rt.amenities,
      coverImageUrl: rt.image,
      photos: [{ url: rt.image, altFr: rt.nameFr, isCover: true }],
      isPublished: true,
    })),
    rooms,
    bookings: [...webDemoBookings, ...seededBookings],
    blocks,
    payments,
    seasons,
    auditLogs,
  }
}

let state: AdminStoreSnapshot = buildInitialSnapshot()
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function appendAudit(actor: string, action: string, target: string) {
  state = {
    ...state,
    auditLogs: [
      {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actor,
        action,
        target,
        createdAt: Date.now(),
      },
      ...state.auditLogs,
    ].slice(0, 60),
  }
}

/** Vérifie l'absence de conflit nuit par nuit sur `[checkIn, checkOut)` (réservations + blocages). */
export function assertRoomFreeInAdmin(
  roomId: string,
  checkIn: string,
  checkOut: string,
  ignoreBookingId?: string,
): void {
  const requested = new Set(enumerateNights(checkIn, checkOut))

  for (const b of state.bookings) {
    if (b.id === ignoreBookingId) continue
    if (b.roomId !== roomId || !statusOccupiesRoom(b.status)) continue
    for (const night of enumerateNights(b.checkIn, b.checkOut)) {
      if (requested.has(night)) {
        throw new Error(
          `Conflit détecté : la chambre ${b.roomNumber} est déjà réservée (${b.bookingCode}) la nuit du ${night}.`,
        )
      }
    }
  }

  for (const blk of state.blocks) {
    if (blk.roomId !== roomId) continue
    for (const night of enumerateNights(blk.startDate, blk.endDate)) {
      if (requested.has(night)) {
        throw new Error(
          `Conflit détecté : la chambre ${blk.roomNumber} est bloquée (${blk.reason}) la nuit du ${night}.`,
        )
      }
    }
  }
}

export const adminStoreActions = {
  async createManualBooking(input: {
    roomId: string
    checkIn: string
    checkOut: string
    guestName: string
    guestPhone: string
    guestEmail?: string
    adults: number
    children: number
    totalXof: number
    source: BookingSource
    status: 'pending' | 'confirmed'
    internalNotes?: string
  }): Promise<AdminBookingItem | void> {
    if (convexHandlers) {
      await convexHandlers.createManualBooking(input)
      return
    }
    const room = state.rooms.find((r) => r.id === input.roomId)
    if (!room) throw new Error('Chambre introuvable.')
    const nights = countNights(input.checkIn, input.checkOut)
    assertRoomFreeInAdmin(room.id, input.checkIn, input.checkOut)

    const item: AdminBookingItem = {
      id: `bk-${Date.now()}`,
      bookingCode: generateBookingCode('LWL'),
      status: input.status,
      source: input.source,
      roomId: room.id,
      roomNumber: room.roomNumber,
      roomTypeSlug: room.roomTypeSlug,
      roomTypeName: room.roomTypeName,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      nights,
      adults: input.adults,
      children: input.children,
      guestName: input.guestName.trim(),
      guestPhone: input.guestPhone.trim(),
      guestEmail: input.guestEmail?.trim() || '',
      totalXof: Math.max(0, Math.round(input.totalXof)),
      amountPaidXof: 0,
      internalNotes: input.internalNotes?.trim() || '',
      createdAt: Date.now(),
    }

    state = { ...state, bookings: [item, ...state.bookings] }
    appendAudit(
      'Réception',
      'Réservation manuelle créée',
      `${item.bookingCode} · ${item.roomNumber} (${item.guestName})`,
    )
    emit()
    return item
  },

  async transitionBookingStatus(bookingId: string, nextStatus: BookingStatus) {
    if (convexHandlers) {
      await convexHandlers.transitionBookingStatus(bookingId, nextStatus)
      return
    }
    const target = state.bookings.find((b) => b.id === bookingId)
    if (!target) throw new Error('Réservation introuvable.')
    assertValidStatusTransition(target.status, nextStatus)

    state = {
      ...state,
      bookings: state.bookings.map((b) =>
        b.id === bookingId ? { ...b, status: nextStatus } : b,
      ),
    }
    appendAudit(
      'Réception',
      `Statut changé → ${nextStatus}`,
      `${target.bookingCode} (${target.roomNumber})`,
    )
    emit()
  },

  updateBookingNotes(bookingId: string, internalNotes: string) {
    state = {
      ...state,
      bookings: state.bookings.map((b) =>
        b.id === bookingId ? { ...b, internalNotes } : b,
      ),
    }
    emit()
  },

  async createBlock(input: {
    roomId: string
    startDate: string
    endDate: string
    reason: string
  }): Promise<AdminBlockItem | void> {
    if (convexHandlers) {
      await convexHandlers.createBlock(input)
      return
    }
    const room = state.rooms.find((r) => r.id === input.roomId)
    if (!room) throw new Error('Chambre introuvable.')
    countNights(input.startDate, input.endDate)
    assertRoomFreeInAdmin(room.id, input.startDate, input.endDate)

    const block: AdminBlockItem = {
      id: `blk-${Date.now()}`,
      roomId: room.id,
      roomNumber: room.roomNumber,
      startDate: input.startDate,
      endDate: input.endDate,
      reason: input.reason.trim() || 'Maintenance',
      createdAt: Date.now(),
    }

    state = { ...state, blocks: [block, ...state.blocks] }
    appendAudit(
      'Gérant',
      'Dates bloquées',
      `${room.roomNumber} (${block.startDate} → ${block.endDate})`,
    )
    emit()
    return block
  },

  async deleteBlock(blockId: string) {
    if (convexHandlers) {
      await convexHandlers.deleteBlock(blockId)
      return
    }
    const target = state.blocks.find((b) => b.id === blockId)
    if (!target) return
    state = {
      ...state,
      blocks: state.blocks.filter((b) => b.id !== blockId),
    }
    appendAudit('Gérant', 'Blocage supprimé', `${target.roomNumber}`)
    emit()
  },

  async recordManualPayment(
    input: RecordManualPaymentInput,
  ): Promise<AdminPaymentRecord> {
    const booking = state.bookings.find((b) => b.id === input.bookingId)
    if (!booking) throw new Error('Réservation introuvable.')

    if (convexHandlers) {
      const res = await convexHandlers.recordManualPayment(input)
      return {
        id: res.paymentId ?? `pay-${Date.now()}`,
        receiptNumber: res.receiptNumber,
        invoiceNumber: res.invoiceNumber ?? res.receiptNumber,
        bookingCode: booking.bookingCode,
        guestName: booking.guestName,
        guestEmail: booking.guestEmail,
        guestPhone: booking.guestPhone,
        amountXof: res.amountXof,
        method: input.method,
        note: input.note?.trim(),
        paidAt: Date.now(),
        invoiceStickerNumber: input.stickerNumber?.trim() || undefined,
        invoiceEmailStatus: res.emailQueued ? 'queued' : 'not_sent',
      }
    }

    const amount = Math.round(input.amountXof)
    if (amount <= 0) throw new Error('Montant invalide.')

    const record: AdminPaymentRecord = {
      id: `pay-${Date.now()}`,
      receiptNumber: `REC-${booking.bookingCode}-${String(Date.now()).slice(-3)}`,
      invoiceNumber: `FAC-${new Date().getFullYear()}-${String(state.payments.length + 1).padStart(5, '0')}`,
      bookingCode: booking.bookingCode,
      guestName: booking.guestName,
      guestEmail: booking.guestEmail,
      guestPhone: booking.guestPhone,
      amountXof: amount,
      method: input.method,
      note: input.note?.trim(),
      paidAt: Date.now(),
      invoiceEmailStatus: input.sendInvoiceEmail ? 'sent' : 'not_sent',
    }

    state = {
      ...state,
      payments: [record, ...state.payments],
      bookings: state.bookings.map((b) =>
        b.id === booking.id
          ? {
              ...b,
              amountPaidXof: b.amountPaidXof + amount,
              status: b.status === 'pending' ? 'confirmed' : b.status,
            }
          : b,
      ),
    }
    appendAudit(
      'Réception',
      'Paiement guichet encaissé',
      `${record.receiptNumber} (${amount} FCFA)`,
    )
    emit()
    return record
  },

  async sendPaymentInvoiceByEmail(input: {
    paymentId: string
    recipientEmail?: string
  }) {
    if (convexHandlers) {
      await convexHandlers.sendPaymentInvoiceByEmail(input)
      return
    }
    state = {
      ...state,
      payments: state.payments.map((p) =>
        p.id === input.paymentId
          ? {
              ...p,
              invoiceEmailStatus: 'sent',
              invoiceEmailSentAt: Date.now(),
              invoiceEmailSentTo: input.recipientEmail || p.guestEmail,
            }
          : p,
      ),
    }
    emit()
  },

  async updatePaymentInvoiceMetadata(input: {
    paymentId: string
    stickerNumber?: string
    customerCompany?: string
    customerIfu?: string
    customerRccm?: string
    customerAddress?: string
  }) {
    if (convexHandlers) {
      await convexHandlers.updatePaymentInvoiceMetadata(input)
      return
    }
    state = {
      ...state,
      payments: state.payments.map((p) =>
        p.id === input.paymentId
          ? {
              ...p,
              invoiceStickerNumber: input.stickerNumber,
              invoiceCustomerCompany: input.customerCompany,
              invoiceCustomerIfu: input.customerIfu,
              invoiceCustomerRccm: input.customerRccm,
              invoiceCustomerAddress: input.customerAddress,
            }
          : p,
      ),
    }
    emit()
  },

  async updateHousekeeping(roomId: string, housekeepingStatus: HousekeepingStatus) {
    if (convexHandlers) {
      await convexHandlers.updateHousekeeping(roomId, housekeepingStatus)
      return
    }
    const room = state.rooms.find((r) => r.id === roomId)
    state = {
      ...state,
      rooms: state.rooms.map((r) =>
        r.id === roomId ? { ...r, housekeepingStatus } : r,
      ),
    }
    if (room) {
      appendAudit('Gouvernance', `Ménage → ${housekeepingStatus}`, room.roomNumber)
    }
    emit()
  },

  async updateRoomStatus(roomId: string, status: RoomOperationalStatus) {
    if (convexHandlers) {
      await convexHandlers.updateRoomStatus(roomId, status)
      return
    }
    const room = state.rooms.find((r) => r.id === roomId)
    state = {
      ...state,
      rooms: state.rooms.map((r) => (r.id === roomId ? { ...r, status } : r)),
    }
    if (room) {
      appendAudit('Gérant', `Statut chambre → ${status}`, room.roomNumber)
    }
    emit()
  },

  async setCategoryOccupancy(roomTypeSlug: string, occupied: boolean) {
    if (convexHandlers) {
      await convexHandlers.setCategoryOccupancy(roomTypeSlug, occupied)
      return
    }
    const targetStatus: RoomOperationalStatus = occupied ? 'occupied' : 'active'
    state = {
      ...state,
      rooms: state.rooms.map((r) =>
        r.roomTypeSlug === roomTypeSlug &&
        r.status !== 'maintenance' &&
        r.status !== 'out_of_service'
          ? { ...r, status: targetStatus }
          : r,
      ),
    }
    appendAudit(
      'Réception',
      occupied ? 'Catégorie marquée prise' : 'Catégorie libérée',
      roomTypeSlug,
    )
    emit()
  },

  async setCategoryPublished(roomTypeSlug: string, isPublished: boolean) {
    if (convexHandlers) {
      await convexHandlers.setCategoryPublished(roomTypeSlug, isPublished)
      return
    }
    state = {
      ...state,
      roomTypes: (state.roomTypes ?? []).map((rt) =>
        rt.slug === roomTypeSlug ? { ...rt, isPublished } : rt,
      ),
    }
    appendAudit(
      'Gérant',
      isPublished ? 'Catégorie affichée sur le site' : 'Catégorie retirée du site',
      roomTypeSlug,
    )
    emit()
  },

  async updateCategoryPrice(
    roomTypeSlug: string,
    weekdayXof: number,
    weekendXof: number,
  ) {
    if (convexHandlers) {
      await convexHandlers.updateCategoryPrice(
        roomTypeSlug,
        weekdayXof,
        weekendXof,
      )
      return
    }
    const safeWeek = Math.max(5000, Math.round(weekdayXof))
    const safeWeekend = Math.max(5000, Math.round(weekendXof))
    state = {
      ...state,
      rooms: state.rooms.map((r) =>
        r.roomTypeSlug === roomTypeSlug
          ? { ...r, basePriceXof: safeWeek, weekendPriceXof: safeWeekend }
          : r,
      ),
    }
    appendAudit(
      'Gérant',
      'Tarif mis à jour',
      `${roomTypeSlug} (${safeWeek} / ${safeWeekend} FCFA)`,
    )
    emit()
  },

  async uploadRoomPhoto(file: File): Promise<{ storageId?: string; url?: string }> {
    if (convexHandlers) {
      return await convexHandlers.uploadRoomPhoto(file)
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result || ''))
      reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'))
      reader.readAsDataURL(file)
    })
    return { url: dataUrl }
  },

  async createRoomWithDetails(
    input: CreateRoomWithDetailsInput,
  ): Promise<{ slug: string }> {
    if (convexHandlers) {
      return await convexHandlers.createRoomWithDetails(input)
    }
    const slug =
      input.nameFr
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `chambre-${Date.now().toString(36)}`
    const coverUrl =
      input.photos.find((p) => p.isCover)?.url ??
      input.photos[0]?.url ??
      '/images/hero_slide_01.webp'

    const newType: AdminRoomTypeSummary = {
      id: `rt-${Date.now()}`,
      slug,
      nameFr: input.nameFr.trim(),
      category: input.category,
      descriptionFr: input.descriptionFr.trim(),
      rulesFr: input.rulesFr?.trim(),
      bedConfigFr: input.bedConfigFr?.trim(),
      areaSqm: input.areaSqm,
      maxAdults: input.maxAdults,
      maxChildren: input.maxChildren,
      maxOccupancy: input.maxOccupancy,
      basePriceXof: input.weekdayPriceXof,
      weekendPriceXof: input.weekendPriceXof,
      breakfastIncluded: input.breakfastIncluded,
      amenityCodes: input.amenityCodes,
      isPublished: input.isPublished,
      coverImageUrl: coverUrl,
      photos: input.photos
        .filter((p) => Boolean(p.url))
        .map((p) => ({
          url: p.url!,
          altFr: p.altFr,
          isCover: p.isCover,
        })),
    }

    const unitsInput =
      input.initialRooms && input.initialRooms.length > 0
        ? input.initialRooms
        : [
            {
              roomNumber:
                input.roomNumber?.trim().toUpperCase() ||
                `CH${String(state.rooms.length + 1).padStart(2, '0')}`,
              floor: input.floor?.trim() || 'Jardin',
            },
          ]

    const addedUnits: AdminPhysicalRoom[] = unitsInput.map((u, idx) => ({
      id: `room-${Date.now()}-${idx}`,
      roomTypeSlug: slug,
      roomTypeName: newType.nameFr,
      roomNumber: u.roomNumber.trim().toUpperCase(),
      floor: u.floor.trim() || 'Jardin',
      status: 'active',
      housekeepingStatus: 'clean',
      basePriceXof: input.weekdayPriceXof,
      weekendPriceXof: input.weekendPriceXof,
    }))

    state = {
      ...state,
      roomTypes: [...(state.roomTypes ?? []), newType],
      rooms: [...state.rooms, ...addedUnits],
    }
    appendAudit('Gérant', 'Nouvelle chambre ajoutée', newType.nameFr)
    emit()
    return { slug }
  },

  async updateRoomTypeDetails(input: UpdateRoomTypeDetailsInput) {
    if (convexHandlers) {
      await convexHandlers.updateRoomTypeDetails(input)
      return
    }
    state = {
      ...state,
      roomTypes: (state.roomTypes ?? []).map((rt) =>
        rt.slug === input.roomTypeSlug
          ? {
              ...rt,
              nameFr: input.nameFr.trim(),
              category: input.category,
              descriptionFr: input.descriptionFr.trim(),
              rulesFr: input.rulesFr?.trim(),
              bedConfigFr: input.bedConfigFr?.trim(),
              areaSqm: input.areaSqm,
              maxAdults: input.maxAdults,
              maxChildren: input.maxChildren,
              maxOccupancy: input.maxOccupancy,
              basePriceXof: input.weekdayPriceXof,
              weekendPriceXof: input.weekendPriceXof,
              breakfastIncluded: input.breakfastIncluded,
              amenityCodes: input.amenityCodes,
              isPublished: input.isPublished,
              ...(input.photos
                ? {
                    photos: input.photos.map((p, idx) => ({
                      id: `photo-${idx}`,
                      storageId: p.storageId,
                      url: p.url || '',
                      altFr: p.altFr,
                      isCover: p.isCover,
                    })),
                    coverImageUrl:
                      input.photos.find((p) => p.isCover)?.url ??
                      input.photos[0]?.url,
                  }
                : {}),
            }
          : rt,
      ),
      rooms: state.rooms.map((r) =>
        r.roomTypeSlug === input.roomTypeSlug ||
        (input.roomId && r.id === input.roomId)
          ? {
              ...r,
              roomTypeName: input.nameFr.trim(),
              floor: input.floor?.trim() || r.floor,
              roomNumber: input.roomNumber?.trim().toUpperCase() || r.roomNumber,
              basePriceXof: input.weekdayPriceXof,
              weekendPriceXof: input.weekendPriceXof,
            }
          : r,
      ),
    }
    appendAudit('Gérant', 'Fiche chambre modifiée', input.nameFr.trim())
    emit()
  },

  async createPhysicalRoom(input: CreatePhysicalRoomInput) {
    if (convexHandlers) {
      await convexHandlers.createPhysicalRoom(input)
      return
    }
    const rt = (state.roomTypes ?? []).find((t) => t.slug === input.roomTypeSlug)
    const unit: AdminPhysicalRoom = {
      id: `room-${Date.now()}`,
      roomTypeSlug: input.roomTypeSlug,
      roomTypeName: rt?.nameFr ?? input.roomTypeSlug,
      roomNumber: input.roomNumber.trim().toUpperCase(),
      floor: input.floor.trim() || 'RDC',
      status: 'active',
      housekeepingStatus: 'clean',
      basePriceXof: rt?.basePriceXof ?? 40000,
      weekendPriceXof: rt?.weekendPriceXof ?? 44000,
    }
    state = { ...state, rooms: [...state.rooms, unit] }
    appendAudit('Gérant', 'Unité ajoutée', unit.roomNumber)
    emit()
  },

  async addSeason(season: Omit<AdminSeasonItem, 'id'>) {
    if (convexHandlers) {
      await convexHandlers.addSeason(season)
      return
    }
    const item: AdminSeasonItem = { ...season, id: `sea-${Date.now()}` }
    state = { ...state, seasons: [item, ...state.seasons] }
    appendAudit('Gérant', 'Saison ajoutée', item.name)
    emit()
  },

  async deleteSeason(seasonId: string) {
    if (convexHandlers) {
      await convexHandlers.deleteSeason(seasonId)
      return
    }
    const target = state.seasons.find((s) => s.id === seasonId)
    state = {
      ...state,
      seasons: state.seasons.filter((s) => s.id !== seasonId),
    }
    if (target) appendAudit('Gérant', 'Saison supprimée', target.name)
    emit()
  },

  async updateHotelSettings(
    patch: Partial<
      Pick<
        AdminStoreSnapshot,
        | 'hotelName'
        | 'hotelPhone'
        | 'hotelWhatsapp'
        | 'hotelEmail'
        | 'freeCancelHours'
        | 'lateCancelPenaltyPct'
        | 'depositPercent'
        | 'touristTaxPerNightXof'
        | 'autoCancelNoShowEnabled'
        | 'noShowGraceDays'
        | 'noShowReminderHour'
        | 'noShowCutoffHour'
        | 'autoCancelPaidBookings'
        | 'ctaConfigJson'
      >
    >,
  ) {
    if (convexHandlers) {
      await convexHandlers.updateHotelSettings(patch)
      return
    }
    state = { ...state, ...patch }
    appendAudit('Gérant', 'Paramètres hôtel mis à jour', state.hotelName)
    emit()
  },

  async updateBookingDetails(
    input: UpdateAdminBookingInput,
  ): Promise<{ emailQueued: boolean; changeSummary: string[] }> {
    if (convexHandlers) {
      return await convexHandlers.updateBookingDetails(input)
    }
    const existing = state.bookings.find((b) => b.id === input.bookingId)
    if (!existing) throw new Error('Réservation introuvable.')
    const targetRoom = state.rooms.find((r) => r.id === input.roomId)
    if (!targetRoom) throw new Error('Chambre introuvable.')

    const nights = countNights(input.checkIn, input.checkOut)
    const datesOrRoomChanged =
      existing.checkIn !== input.checkIn ||
      existing.checkOut !== input.checkOut ||
      existing.roomId !== input.roomId

    if (datesOrRoomChanged && statusOccupiesRoom(existing.status)) {
      const requestedNights = new Set(
        enumerateNights(input.checkIn, input.checkOut),
      )
      for (const other of state.bookings) {
        if (other.id === existing.id) continue
        if (other.roomId !== targetRoom.id || !statusOccupiesRoom(other.status)) {
          continue
        }
        for (const night of enumerateNights(other.checkIn, other.checkOut)) {
          if (requestedNights.has(night)) {
            throw new Error(
              `La chambre ${targetRoom.roomNumber} est déjà occupée pour la nuit du ${night}.`,
            )
          }
        }
      }
      for (const blk of state.blocks) {
        if (blk.roomId !== targetRoom.id) continue
        for (const night of enumerateNights(blk.startDate, blk.endDate)) {
          if (requestedNights.has(night)) {
            throw new Error(
              `La chambre ${targetRoom.roomNumber} est bloquée pour la nuit du ${night}.`,
            )
          }
        }
      }
    }

    state = {
      ...state,
      bookings: state.bookings.map((b) =>
        b.id === existing.id
          ? {
              ...b,
              roomId: targetRoom.id,
              roomNumber: targetRoom.roomNumber,
              roomTypeSlug: targetRoom.roomTypeSlug,
              roomTypeName: targetRoom.roomTypeName,
              checkIn: input.checkIn,
              checkOut: input.checkOut,
              nights,
              adults: Math.max(1, Math.round(input.adults)),
              children: Math.max(0, Math.round(input.children)),
              guestName: input.guestFullName.trim(),
              guestPhone: input.guestPhone.trim(),
              guestEmail: input.guestEmail?.trim() ?? '',
              estimatedArrivalTime: input.estimatedArrivalTime?.trim() ?? '',
              specialRequests: input.specialRequests?.trim() ?? '',
              internalNotes: input.internalNotes?.trim() ?? '',
              source: input.source,
              totalXof: Math.max(0, Math.round(input.totalXof)),
            }
          : b,
      ),
    }
    appendAudit('Réception', 'Réservation modifiée', existing.bookingCode)
    emit()
    return { emailQueued: false, changeSummary: [] }
  },

  async confirmLateArrivalByStaff(bookingId: string, note?: string) {
    if (convexHandlers) {
      await convexHandlers.confirmLateArrivalByStaff(bookingId, note)
      return
    }
    const target = state.bookings.find((b) => b.id === bookingId)
    if (!target) return
    const cleanNote = note?.trim() || 'Confirmée par la réception'
    state = {
      ...state,
      bookings: state.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              lateArrivalConfirmedAt: Date.now(),
              lateArrivalNote: cleanNote,
              lateArrivalConfirmedBy: 'staff',
            }
          : b,
      ),
    }
    appendAudit('Réception', 'Arrivée tardive maintenue', target.bookingCode)
    emit()
  },

  async sendManualNoShowReminder(bookingId: string): Promise<{ sentTo: string }> {
    if (convexHandlers) {
      return await convexHandlers.sendManualNoShowReminder(bookingId)
    }
    const target = state.bookings.find((b) => b.id === bookingId)
    if (!target?.guestEmail) {
      throw new Error('Ce client n’a pas d’adresse email enregistrée.')
    }
    state = {
      ...state,
      bookings: state.bookings.map((b) =>
        b.id === bookingId ? { ...b, noShowReminderSentAt: Date.now() } : b,
      ),
    }
    appendAudit('Réception', 'Relance email J+1 envoyée', target.bookingCode)
    emit()
    return { sentTo: target.guestEmail }
  },

  /** Variante B : régénère instantanément le préfixe secret `/$portalSlug/admin`. */
  async rotateAdminPortalSlug(): Promise<string> {
    if (convexHandlers) {
      const nextSlug = await convexHandlers.rotateAdminPortalSlug()
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(ADMIN_SLUG_STORAGE_KEY, nextSlug)
      }
      return nextSlug
    }
    const nextSlug = generateAdminPortalSlug('lwili')
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(ADMIN_SLUG_STORAGE_KEY, nextSlug)
    }
    state = { ...state, adminPortalSlug: nextSlug }
    appendAudit('Gérant', 'URL secrète admin régénérée', `/${nextSlug}/admin`)
    emit()
    return nextSlug
  },
}

export function deriveGuestsFromBookings(
  bookings: readonly AdminBookingItem[],
): AdminGuestSummary[] {
  const byKey = new Map<string, AdminGuestSummary>()

  for (const b of bookings) {
    const key = b.guestPhone.replace(/\s+/g, '') || b.guestEmail.toLowerCase()
    const isValid = b.status !== 'cancelled' && b.status !== 'expired'
    const existing = byKey.get(key)

    if (!existing) {
      byKey.set(key, {
        guestName: b.guestName,
        guestPhone: b.guestPhone,
        guestEmail: b.guestEmail,
        staysCount: isValid ? 1 : 0,
        totalSpentXof: isValid ? b.totalXof : 0,
        lastCheckIn: b.checkIn,
      })
    } else {
      existing.staysCount += isValid ? 1 : 0
      existing.totalSpentXof += isValid ? b.totalXof : 0
      if (b.checkIn > existing.lastCheckIn) {
        existing.lastCheckIn = b.checkIn
      }
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => b.totalSpentXof - a.totalSpentXof,
  )
}

export function useAdminStore(): AdminStoreSnapshot {
  return useSyncExternalStore(
    (callback) => {
      listeners.add(callback)
      return () => listeners.delete(callback)
    },
    () => state,
    () => state,
  )
}
