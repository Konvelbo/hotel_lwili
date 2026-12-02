import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export const appRoleValidator = v.union(
  v.literal('receptionist'),
  v.literal('manager'),
  v.literal('super_admin'),
)

export const bookingStatusValidator = v.union(
  v.literal('pending'),
  v.literal('confirmed'),
  v.literal('checked_in'),
  v.literal('checked_out'),
  v.literal('cancelled'),
  v.literal('expired'),
  v.literal('no_show'),
)

export const bookingSourceValidator = v.union(
  v.literal('website'),
  v.literal('phone'),
  v.literal('walk_in'),
  v.literal('whatsapp'),
  v.literal('booking_com'),
  v.literal('airbnb'),
  v.literal('expedia'),
  v.literal('other'),
)

export default defineSchema({
  // 1. HÔTELS & ISOLATION SAAS MULTI-HÔTELS
  hotels: defineTable({
    slug: v.string(),
    name: v.string(),
    customDomain: v.optional(v.string()),
    subdomain: v.optional(v.string()),
    timezone: v.string(), // "Africa/Ouagadougou"
    currency: v.string(), // "XOF"
    defaultLocale: v.union(v.literal('fr'), v.literal('en')),
    supportedLocales: v.array(v.string()),
    logoUrl: v.optional(v.string()),
    logoStorageId: v.optional(v.id('_storage')),
    primaryColor: v.string(),
    secondaryColor: v.string(),
    address: v.string(),
    city: v.string(),
    country: v.string(),
    phone: v.string(),
    whatsappPhone: v.string(),
    email: v.string(),
    checkInTime: v.string(), // "14:00"
    checkOutTime: v.string(), // "12:00"
    touristTaxPerNightXof: v.number(), // entier XOF
    depositPercent: v.number(), // 0..100
    holdDurationMinutes: v.number(), // 10..15
    freeCancelHours: v.number(), // ex: 48
    lateCancelPenaltyPct: v.number(), // ex: 50
    allowPayOnArrival: v.boolean(),
    allowOverbooking: v.boolean(), // false par défaut
    bookingCodePrefix: v.string(), // ex: "LWL"
    // Gestion automatique des non-présentations (délai de grâce J+1 + relance email)
    autoCancelNoShowEnabled: v.optional(v.boolean()),
    noShowGraceDays: v.optional(v.number()), // défaut : 1 jour
    noShowReminderHour: v.optional(v.number()), // défaut : 9 (09h00 Ouagadougou)
    noShowCutoffHour: v.optional(v.number()), // défaut : 22 (22h00 Ouagadougou)
    autoCancelPaidBookings: v.optional(v.boolean()), // défaut : false (protège acomptes)
    // Variante B : route admin discrète /$portalSlug/admin (renouvelée automatiquement tous les 7 jours)
    adminPortalSlug: v.string(),
    adminPortalRotatedAt: v.number(),
    adminPortalExpiresAt: v.optional(v.number()),
    // Délai de grâce d'1 heure sur l'ancienne URL lors d'une rotation (avant 404 définitive)
    previousAdminPortalSlug: v.optional(v.string()),
    previousAdminPortalValidUntil: v.optional(v.number()),
    // Compteur séquentiel ininterrompu des factures normalisées DGI (Art. 564 CGI)
    invoiceSequence: v.optional(v.number()),
    // Email du propriétaire recevant exclusivement le lien admin renouvelé tous les 7 jours
    ownerSecurityEmail: v.optional(v.string()),
    adminPortalEmailSentTo: v.optional(v.string()),
    adminPortalEmailSentAt: v.optional(v.number()),
    adminPortalEmailStatus: v.optional(
      v.union(v.literal('queued'), v.literal('sent'), v.literal('failed')),
    ),
    adminPortalEmailError: v.optional(v.string()),
    // Configuration JSON des CTA de la vitrine publique (textes, destinations, visibilité)
    ctaConfigJson: v.optional(v.string()),
    subscriptionPlan: v.string(),
    subscriptionStatus: v.string(),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_slug', ['slug'])
    .index('by_admin_portal_slug', ['adminPortalSlug'])
    .index('by_previous_admin_portal_slug', ['previousAdminPortalSlug'])
    .index('by_custom_domain', ['customDomain'])
    .index('by_subdomain', ['subdomain']),

  // 2. UTILISATEURS & RÔLES PAR HÔTEL (liés à Clerk)
  users: defineTable({
    clerkUserId: v.string(),
    fullName: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    isSuperAdmin: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_clerk_user_id', ['clerkUserId'])
    .index('by_email', ['email']),

  memberships: defineTable({
    hotelId: v.id('hotels'),
    userId: v.id('users'),
    role: appRoleValidator,
    isActive: v.boolean(),
    // Statut explicite du membre : en attente de code personnel, actif ou bloqué
    approvalStatus: v.optional(
      v.union(v.literal('pending'), v.literal('active'), v.literal('blocked')),
    ),
    // Liaison avec le code d'accès utilisé et la double sécurité hebdomadaire (7 jours)
    lastAccessCodeId: v.optional(v.id('staffAccessCodes')),
    lastAccessCodeHint: v.optional(v.string()),
    lastCodeVerifiedAt: v.optional(v.number()),
    verifiedCycleId: v.optional(v.id('staffAccessCodes')),
    revokedAt: v.optional(v.number()),
    revokedByUserId: v.optional(v.id('users')),
    createdAt: v.number(),
  })
    .index('by_hotel', ['hotelId'])
    .index('by_user', ['userId'])
    .index('by_hotel_user', ['hotelId', 'userId']),

  // Codes de sécurité admin (code hebdomadaire global 7j + invitations individuelles)
  staffAccessCodes: defineTable({
    hotelId: v.id('hotels'),
    kind: v.union(v.literal('weekly_global'), v.literal('individual_invite')),
    codeHash: v.string(), // SHA-256 hex du code normalisé (jamais stocké en clair)
    codeHint: v.string(), // ex. "LWL-8K4P-••••" pour identification dans Équipe & Accès
    label: v.optional(v.string()),
    roleGranted: v.union(v.literal('receptionist'), v.literal('manager')),
    status: v.union(
      v.literal('active'),
      v.literal('used'),
      v.literal('expired'),
      v.literal('revoked'),
    ),
    expiresAt: v.number(),
    targetUserId: v.optional(v.id('users')),
    createdByUserId: v.optional(v.id('users')),
    usedByUserId: v.optional(v.id('users')),
    usedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
    revokedByUserId: v.optional(v.id('users')),
    emailSentTo: v.optional(v.string()),
    emailSentAt: v.optional(v.number()),
    emailStatus: v.optional(
      v.union(v.literal('queued'), v.literal('sent'), v.literal('failed')),
    ),
    emailError: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_hotel', ['hotelId', 'createdAt'])
    .index('by_hotel_kind_status', ['hotelId', 'kind', 'status'])
    .index('by_hotel_hash', ['hotelId', 'codeHash'])
    .index('by_hotel_target_user', ['hotelId', 'targetUserId']),

  // 3. CHAMBRES, ÉQUIPEMENTS & PHOTOS
  amenities: defineTable({
    hotelId: v.id('hotels'),
    code: v.string(),
    labelFr: v.string(),
    labelEn: v.string(),
    icon: v.optional(v.string()),
  }).index('by_hotel_code', ['hotelId', 'code']),

  roomTypes: defineTable({
    hotelId: v.id('hotels'),
    slug: v.string(),
    nameFr: v.string(),
    nameEn: v.string(),
    category: v.string(),
    descriptionFr: v.string(),
    descriptionEn: v.string(),
    rulesFr: v.optional(v.string()),
    rulesEn: v.optional(v.string()),
    maxAdults: v.number(),
    maxChildren: v.number(),
    maxOccupancy: v.number(),
    areaSqm: v.optional(v.number()),
    bedConfigFr: v.optional(v.string()),
    bedConfigEn: v.optional(v.string()),
    amenityCodes: v.array(v.string()),
    basePriceXof: v.number(),
    breakfastIncluded: v.boolean(),
    displayOrder: v.number(),
    isPublished: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_hotel', ['hotelId', 'displayOrder'])
    .index('by_hotel_slug', ['hotelId', 'slug']),

  roomPhotos: defineTable({
    hotelId: v.id('hotels'),
    roomTypeId: v.id('roomTypes'),
    url: v.optional(v.string()),
    storageId: v.optional(v.id('_storage')),
    altFr: v.string(),
    altEn: v.string(),
    sortOrder: v.number(),
    isCover: v.boolean(),
  }).index('by_room_type', ['roomTypeId', 'sortOrder']),

  rooms: defineTable({
    hotelId: v.id('hotels'),
    roomTypeId: v.id('roomTypes'),
    roomNumber: v.string(),
    floor: v.string(),
    status: v.union(
      v.literal('active'),
      v.literal('occupied'),
      v.literal('maintenance'),
      v.literal('out_of_service'),
    ),
    housekeepingStatus: v.union(
      v.literal('dirty'),
      v.literal('clean'),
      v.literal('inspected'),
    ),
    icalExportToken: v.string(),
    notes: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_hotel', ['hotelId', 'roomNumber'])
    .index('by_hotel_type', ['hotelId', 'roomTypeId'])
    .index('by_ical_token', ['icalExportToken']),

  // 4. TARIFS, SAISONS, PROMOS & EXTRAS
  seasons: defineTable({
    hotelId: v.id('hotels'),
    name: v.string(),
    startDate: v.string(),
    endDate: v.string(),
    priority: v.number(),
  }).index('by_hotel', ['hotelId']),

  rates: defineTable({
    hotelId: v.id('hotels'),
    roomTypeId: v.id('roomTypes'),
    seasonId: v.optional(v.id('seasons')),
    weekdayPriceXof: v.number(),
    weekendPriceXof: v.number(),
    minNights: v.number(),
    longStayMinNights: v.optional(v.number()),
    longStayDiscountPct: v.optional(v.number()),
  })
    .index('by_hotel_room_type', ['hotelId', 'roomTypeId'])
    .index('by_season', ['seasonId']),

  promoCodes: defineTable({
    hotelId: v.id('hotels'),
    code: v.string(),
    discountType: v.union(v.literal('percent'), v.literal('fixed_xof')),
    discountValue: v.number(),
    validFrom: v.optional(v.string()),
    validUntil: v.optional(v.string()),
    maxUses: v.optional(v.number()),
    currentUses: v.number(),
    minNights: v.number(),
    isActive: v.boolean(),
  }).index('by_hotel_code', ['hotelId', 'code']),

  extrasCatalog: defineTable({
    hotelId: v.id('hotels'),
    code: v.string(),
    labelFr: v.string(),
    labelEn: v.string(),
    pricingMode: v.union(
      v.literal('per_stay'),
      v.literal('per_night'),
      v.literal('per_person_per_night'),
    ),
    priceXof: v.number(),
    isActive: v.boolean(),
  }).index('by_hotel', ['hotelId']),

  // 5. CLIENTS & RÉSERVATIONS
  guests: defineTable({
    hotelId: v.id('hotels'),
    fullName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
    nationality: v.optional(v.string()),
    notes: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_hotel', ['hotelId'])
    .index('by_hotel_phone', ['hotelId', 'phone'])
    .index('by_hotel_email', ['hotelId', 'email']),

  bookings: defineTable({
    hotelId: v.id('hotels'),
    guestId: v.id('guests'),
    bookingCode: v.string(),
    status: bookingStatusValidator,
    source: bookingSourceValidator,
    checkIn: v.string(),
    checkOut: v.string(),
    nights: v.number(),
    adults: v.number(),
    children: v.number(),
    estimatedArrivalTime: v.optional(v.string()),
    specialRequests: v.optional(v.string()),
    internalNotes: v.optional(v.string()),
    currency: v.string(),
    roomsSubtotalXof: v.number(),
    extrasSubtotalXof: v.number(),
    discountXof: v.number(),
    taxesXof: v.number(),
    totalXof: v.number(),
    depositRequiredXof: v.number(),
    amountPaidXof: v.number(),
    promoCodeSnapshot: v.optional(v.string()),
    pricingSnapshotJson: v.string(),
    cancellationPolicySnapshotJson: v.string(),
    holdExpiresAt: v.optional(v.number()),
    cancelledAt: v.optional(v.number()),
    cancellationReason: v.optional(v.string()),
    // Suivi du délai de grâce en cas d'arrivée manquée (No-Show J+1)
    noShowActionToken: v.optional(v.string()),
    noShowReminderSentAt: v.optional(v.number()),
    noShowReminderError: v.optional(v.string()),
    lateArrivalConfirmedAt: v.optional(v.number()),
    lateArrivalNote: v.optional(v.string()),
    lateArrivalConfirmedBy: v.optional(
      v.union(v.literal('guest'), v.literal('staff')),
    ),
    noShowMarkedAt: v.optional(v.number()),
    noShowAutoProcessed: v.optional(v.boolean()),
    dateChangeRequest: v.optional(
      v.object({
        requestedCheckIn: v.string(),
        requestedCheckOut: v.string(),
        note: v.optional(v.string()),
        status: v.union(
          v.literal('pending'),
          v.literal('approved'),
          v.literal('rejected'),
        ),
        requestedAt: v.number(),
      }),
    ),
    createdByUserId: v.optional(v.id('users')),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_hotel_code', ['hotelId', 'bookingCode'])
    .index('by_hotel_status', ['hotelId', 'status'])
    .index('by_hotel_checkin', ['hotelId', 'checkIn'])
    .index('by_guest', ['guestId'])
    .index('by_pending_hold', ['status', 'holdExpiresAt'])
    .index('by_no_show_token', ['noShowActionToken']),

  bookingRooms: defineTable({
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    roomTypeId: v.id('roomTypes'),
    roomId: v.id('rooms'),
    nightlyRatesJson: v.string(),
    subtotalXof: v.number(),
  })
    .index('by_booking', ['bookingId'])
    .index('by_hotel_room', ['hotelId', 'roomId']),

  bookingExtras: defineTable({
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    extraCode: v.string(),
    labelSnapshot: v.string(),
    quantity: v.number(),
    unitPriceXof: v.number(),
    totalXof: v.number(),
  }).index('by_booking', ['bookingId']),

  // 6. BLOCAGES & VERROU ANTI-DOUBLE RÉSERVATION NUIT PAR NUIT (ACID)
  blocks: defineTable({
    hotelId: v.id('hotels'),
    roomId: v.id('rooms'),
    startDate: v.string(),
    endDate: v.string(),
    reason: v.string(),
    createdByUserId: v.optional(v.id('users')),
    createdAt: v.number(),
  })
    .index('by_hotel', ['hotelId'])
    .index('by_room', ['roomId']),

  roomNights: defineTable({
    hotelId: v.id('hotels'),
    roomId: v.id('rooms'),
    nightDate: v.string(),
    kind: v.union(
      v.literal('booking'),
      v.literal('manual_block'),
      v.literal('ical_block'),
    ),
    bookingId: v.optional(v.id('bookings')),
    bookingRoomId: v.optional(v.id('bookingRooms')),
    blockId: v.optional(v.id('blocks')),
    icalEventId: v.optional(v.id('icalEvents')),
    isActive: v.boolean(),
    createdAt: v.number(),
  })
    .index('by_room_night_active', ['roomId', 'nightDate', 'isActive'])
    .index('by_hotel_night_active', ['hotelId', 'nightDate', 'isActive'])
    .index('by_booking', ['bookingId'])
    .index('by_block', ['blockId'])
    .index('by_ical_event', ['icalEventId']),

  // 7. PAIEMENTS & REMBOURSEMENTS
  payments: defineTable({
    hotelId: v.id('hotels'),
    bookingId: v.id('bookings'),
    amountXof: v.number(),
    method: v.union(
      v.literal('pay_on_arrival'),
      v.literal('orange_money'),
      v.literal('moov_money'),
      v.literal('card'),
      v.literal('cash'),
      v.literal('bank_transfer'),
    ),
    status: v.union(
      v.literal('pending'),
      v.literal('paid'),
      v.literal('failed'),
      v.literal('refunded'),
      v.literal('partially_refunded'),
    ),
    provider: v.string(),
    providerTxId: v.optional(v.string()),
    receiptNumber: v.optional(v.string()),
    // Facture normalisée DGI Burkina Faso (série ininterrompue + PDF stocké + suivi envoi)
    invoiceNumber: v.optional(v.string()),
    invoiceStorageId: v.optional(v.id('_storage')),
    invoiceGeneratedAt: v.optional(v.number()),
    invoiceStickerNumber: v.optional(v.string()),
    invoiceCustomerCompany: v.optional(v.string()),
    invoiceCustomerIfu: v.optional(v.string()),
    invoiceCustomerRccm: v.optional(v.string()),
    invoiceCustomerAddress: v.optional(v.string()),
    invoiceEmailStatus: v.optional(
      v.union(
        v.literal('not_sent'),
        v.literal('queued'),
        v.literal('sent'),
        v.literal('failed'),
      ),
    ),
    invoiceEmailSentAt: v.optional(v.number()),
    invoiceEmailSentTo: v.optional(v.string()),
    invoiceEmailError: v.optional(v.string()),
    recordedByUserId: v.optional(v.id('users')),
    paidAt: v.optional(v.number()),
    metadataJson: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index('by_booking', ['bookingId'])
    .index('by_hotel', ['hotelId', 'createdAt'])
    .index('by_provider_tx', ['provider', 'providerTxId']),

  refunds: defineTable({
    hotelId: v.id('hotels'),
    paymentId: v.id('payments'),
    bookingId: v.id('bookings'),
    amountXof: v.number(),
    reason: v.optional(v.string()),
    status: v.union(
      v.literal('pending'),
      v.literal('completed'),
      v.literal('failed'),
    ),
    processedByUserId: v.optional(v.id('users')),
    processedAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index('by_booking', ['bookingId']),

  // 8. SYNCHRONISATION BOOKING.COM / CANAUX iCal (V2)
  channelConnections: defineTable({
    hotelId: v.id('hotels'),
    roomId: v.id('rooms'),
    channel: v.union(
      v.literal('booking_com'),
      v.literal('airbnb'),
      v.literal('expedia'),
    ),
    importIcalUrl: v.optional(v.string()),
    isEnabled: v.boolean(),
    lastSyncedAt: v.optional(v.number()),
    lastStatus: v.union(
      v.literal('never'),
      v.literal('success'),
      v.literal('conflict'),
      v.literal('error'),
    ),
    lastError: v.optional(v.string()),
  })
    .index('by_hotel', ['hotelId'])
    .index('by_room_channel', ['roomId', 'channel']),

  icalEvents: defineTable({
    hotelId: v.id('hotels'),
    channelConnectionId: v.id('channelConnections'),
    roomId: v.id('rooms'),
    externalUid: v.string(),
    summary: v.optional(v.string()),
    startDate: v.string(),
    endDate: v.string(),
    hasConflict: v.boolean(),
    updatedAt: v.number(),
  })
    .index('by_connection_uid', ['channelConnectionId', 'externalUid'])
    .index('by_hotel_conflict', ['hotelId', 'hasConflict']),

  syncLogs: defineTable({
    hotelId: v.id('hotels'),
    channelConnectionId: v.id('channelConnections'),
    status: v.union(
      v.literal('success'),
      v.literal('conflict'),
      v.literal('error'),
    ),
    eventsImported: v.number(),
    conflictsDetected: v.number(),
    errorMessage: v.optional(v.string()),
    ranAt: v.number(),
  }).index('by_connection', ['channelConnectionId', 'ranAt']),

  // 9. NOTIFICATIONS, MODÈLES, ANTI-SPAM & JOURNAL D'AUDIT
  messageTemplates: defineTable({
    hotelId: v.id('hotels'),
    eventKey: v.string(),
    channel: v.union(v.literal('email'), v.literal('whatsapp'), v.literal('sms')),
    locale: v.union(v.literal('fr'), v.literal('en')),
    subject: v.optional(v.string()),
    body: v.string(),
    isActive: v.boolean(),
    updatedAt: v.number(),
  }).index('by_hotel_key', ['hotelId', 'eventKey', 'channel', 'locale']),

  notifications: defineTable({
    hotelId: v.id('hotels'),
    bookingId: v.optional(v.id('bookings')),
    channel: v.union(v.literal('email'), v.literal('whatsapp'), v.literal('sms')),
    recipient: v.string(),
    eventKey: v.string(),
    status: v.union(v.literal('queued'), v.literal('sent'), v.literal('failed')),
    errorText: v.optional(v.string()),
    sentAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index('by_hotel', ['hotelId', 'createdAt']),

  auditLogs: defineTable({
    hotelId: v.id('hotels'),
    actorUserId: v.optional(v.id('users')),
    entityType: v.string(),
    entityId: v.string(),
    action: v.string(),
    beforeJson: v.optional(v.string()),
    afterJson: v.optional(v.string()),
    createdAt: v.number(),
  }).index('by_hotel', ['hotelId', 'createdAt']),

  rateLimits: defineTable({
    key: v.string(),
    windowStart: v.number(),
    count: v.number(),
  }).index('by_key', ['key']),

  // 10. MESSAGES DIRECTS DES VISITEURS (CHAT-BOX VITRINE → BOÎTE DE RÉCEPTION ADMIN)
  guestMessages: defineTable({
    hotelId: v.id('hotels'),
    fullName: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    subject: v.string(),
    message: v.string(),
    sourcePath: v.optional(v.string()),
    status: v.union(v.literal('unread'), v.literal('read')),
    readAt: v.optional(v.number()),
    readByUserId: v.optional(v.id('users')),
    createdAt: v.number(),
  })
    .index('by_hotel', ['hotelId', 'createdAt'])
    .index('by_hotel_status', ['hotelId', 'status', 'createdAt']),

  // 11. ÉVÉNEMENTS TARIFAIRES & PROMOTIONS (RÉDUCTIONS -% / -FCFA & MAJORATIONS +%)
  pricingEvents: defineTable({
    hotelId: v.id('hotels'),
    name: v.string(),
    description: v.optional(v.string()),
    startDate: v.string(), // YYYY-MM-DD inclusif
    endDate: v.string(), // YYYY-MM-DD inclusif
    adjustmentKind: v.union(
      v.literal('discount_percent'),
      v.literal('discount_fixed_xof'),
      v.literal('surcharge_percent'),
    ),
    adjustmentValue: v.number(),
    triggerMode: v.union(v.literal('automatic'), v.literal('promo_code')),
    promoCode: v.optional(v.string()),
    appliesToAllRooms: v.boolean(),
    roomTypeSlugs: v.array(v.string()),
    minNights: v.number(),
    priority: v.number(),
    showOnVitrine: v.boolean(),
    isActive: v.boolean(),
    maxUses: v.optional(v.number()),
    currentUses: v.number(),
    totalDiscountGrantedXof: v.number(),
    createdByUserId: v.optional(v.id('users')),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index('by_hotel', ['hotelId', 'startDate'])
    .index('by_hotel_code', ['hotelId', 'promoCode'])
    .index('by_hotel_active', ['hotelId', 'isActive']),
})
