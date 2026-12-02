/**
 * Moteur pur de calcul tarifaire hôtelier en Francs CFA (XOF — entiers sans décimales).
 *
 * Gère :
 * - Tarifs de base, tarifs saisonniers par priorité, tarifs week-end (ven/sam)
 * - Événements tarifaires & promotions (`pricingEvents`) :
 *     • Réductions (-% ou -FCFA) et majorations (+%) nuit par nuit (prorata exact)
 *     • Déclenchement automatique sur les dates OU via code promo (plafonné ou illimité)
 *     • Ciblage toutes chambres ou catégories sélectionnées + séjour minimum
 *     • Règle stricte anti-cumul (jamais deux remises empilées) + plafond sécurité 70 %
 * - Vérification du séjour minimum
 * - Réductions long séjour
 * - Codes promo historiques (pourcentage ou montant fixe XOF)
 * - Options supplémentaires (`per_stay`, `per_night`, `per_person_per_night`)
 * - Taxe de séjour et calcul d'acompte configurable
 */

import { enumerateNights, isWeekendNight } from './dates'

export const MAX_EVENT_DISCOUNT_PERCENT = 70
export const MAX_EVENT_SURCHARGE_PERCENT = 150
export const MIN_NIGHTLY_PRICE_XOF = 1000

export type PricingEventAdjustmentKind =
  | 'discount_percent'
  | 'discount_fixed_xof'
  | 'surcharge_percent'

export type PricingEventTriggerMode = 'automatic' | 'promo_code'

export type PricingEventLifecycleStatus =
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'ended'

export interface PricingEventRule {
  id: string
  name: string
  description?: string
  startDate: string // YYYY-MM-DD inclusif
  endDate: string // YYYY-MM-DD inclusif
  adjustmentKind: PricingEventAdjustmentKind
  adjustmentValue: number
  triggerMode: PricingEventTriggerMode
  promoCode?: string
  appliesToAllRooms: boolean
  roomTypeSlugs: string[]
  minNights: number
  priority: number
  showOnVitrine: boolean
  isActive: boolean
  maxUses?: number
  currentUses?: number
}

export interface SeasonRule {
  id: string
  name: string
  startDate: string // YYYY-MM-DD inclusif
  endDate: string // YYYY-MM-DD inclusif
  priority: number
}

export interface RateRule {
  seasonId?: string
  weekdayPriceXof: number
  weekendPriceXof: number
  minNights: number
  longStayMinNights?: number
  longStayDiscountPct?: number
}

export type ExtraPricingMode =
  | 'per_stay'
  | 'per_night'
  | 'per_person_per_night'

export interface ExtraSelection {
  code: string
  label: string
  pricingMode: ExtraPricingMode
  priceXof: number
  quantity: number
}

export interface PromoCodeRule {
  code: string
  discountType: 'percent' | 'fixed_xof'
  discountValue: number
  validFrom?: string
  validUntil?: string
  minNights: number
  isActive: boolean
}

export interface PricingCalculationInput {
  checkIn: string
  checkOut: string
  adults: number
  children: number
  basePriceXof: number
  roomTypeSlug?: string
  seasons?: SeasonRule[]
  rates?: RateRule[]
  pricingEvents?: PricingEventRule[]
  enteredPromoCode?: string
  extras?: ExtraSelection[]
  promoCode?: PromoCodeRule | null
  touristTaxPerNightXof?: number
  depositPercent?: number
  todayIso?: string
}

export interface NightlyPriceItem {
  date: string
  isWeekend: boolean
  seasonName?: string
  basePriceXof?: number
  eventName?: string
  eventDeltaXof?: number
  priceXof: number
}

export interface ExtraBreakdownItem {
  code: string
  label: string
  quantity: number
  unitPriceXof: number
  totalXof: number
}

export interface PricingQuote {
  currency: 'XOF'
  nights: number
  nightlyBreakdown: NightlyPriceItem[]
  minNightsRequired: number
  meetsMinStay: boolean
  roomsBaseSubtotalXof: number
  roomsSubtotalBeforeLongStayXof: number
  longStayDiscountPctApplied: number
  longStayDiscountXof: number
  roomsSubtotalXof: number
  eventDiscountXof: number
  eventSurchargeXof: number
  appliedEventId?: string
  appliedEventName?: string
  appliedEventLabel?: string
  appliedEventCode?: string
  appliedEventKind?: PricingEventAdjustmentKind
  extrasBreakdown: ExtraBreakdownItem[]
  extrasSubtotalXof: number
  promoApplied: boolean
  promoReasonRejected?: string
  promoDiscountXof: number
  discountXof: number
  taxesXof: number
  totalXof: number
  depositPercent: number
  depositRequiredXof: number
  balanceDueXof: number
}

function ensureIntegerXof(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Montant XOF invalide pour ${label} : ${value}`)
  }
  return Math.round(value)
}

/** Formate un badge court et lisible pour un événement (ex. "−15 %", "−10 000 FCFA", "+20 %"). */
export function formatPricingEventBadge(
  kind: PricingEventAdjustmentKind,
  value: number,
): string {
  const safeVal = Math.max(0, Math.round(value))
  if (kind === 'discount_percent') {
    return `−${Math.min(MAX_EVENT_DISCOUNT_PERCENT, safeVal)} %`
  }
  if (kind === 'discount_fixed_xof') {
    return `−${formatXof(safeVal)}`
  }
  return `+${Math.min(MAX_EVENT_SURCHARGE_PERCENT, safeVal)} %`
}

/** Détermine le statut automatique d'un événement à la date du jour (UTC+0 Ouagadougou). */
export function computePricingEventStatus(
  event: Pick<PricingEventRule, 'startDate' | 'endDate' | 'isActive' | 'maxUses' | 'currentUses'>,
  todayIso: string,
): PricingEventLifecycleStatus {
  if (event.endDate < todayIso) return 'ended'
  if (
    event.maxUses !== undefined &&
    event.currentUses !== undefined &&
    event.currentUses >= event.maxUses
  ) {
    return 'ended'
  }
  if (!event.isActive) return 'paused'
  if (event.startDate > todayIso) return 'scheduled'
  return 'active'
}

/** Applique un ajustement d'événement sur un tarif unitaire de nuit (avec plancher 1 000 FCFA). */
export function applyEventAdjustmentToNight(
  baseNightPriceXof: number,
  kind: PricingEventAdjustmentKind,
  value: number,
): number {
  const safeBase = ensureIntegerXof(baseNightPriceXof, 'tarif nuit')
  if (kind === 'surcharge_percent') {
    const pct = Math.min(MAX_EVENT_SURCHARGE_PERCENT, Math.max(0, value))
    return Math.round(safeBase * (1 + pct / 100))
  }
  if (kind === 'discount_percent') {
    const pct = Math.min(MAX_EVENT_DISCOUNT_PERCENT, Math.max(0, value))
    const discounted = Math.round(safeBase * (1 - pct / 100))
    return Math.max(Math.min(safeBase, MIN_NIGHTLY_PRICE_XOF), discounted)
  }
  const fixedOff = Math.max(0, Math.round(value))
  const discounted = safeBase - fixedOff
  return Math.max(Math.min(safeBase, MIN_NIGHTLY_PRICE_XOF), discounted)
}

function eventTargetsRoom(
  event: PricingEventRule,
  roomTypeSlug?: string,
): boolean {
  if (event.appliesToAllRooms) return true
  if (!roomTypeSlug) return false
  return event.roomTypeSlugs.includes(roomTypeSlug)
}

function eventHasRemainingQuota(event: PricingEventRule): boolean {
  if (event.maxUses === undefined) return true
  return (event.currentUses ?? 0) < event.maxUses
}

function selectWinningAutomaticEventForNight(
  nightDate: string,
  nightsCount: number,
  roomTypeSlug: string | undefined,
  events: PricingEventRule[],
): PricingEventRule | undefined {
  const matching = events.filter(
    (ev) =>
      ev.isActive &&
      ev.triggerMode === 'automatic' &&
      ev.startDate <= nightDate &&
      nightDate <= ev.endDate &&
      nightsCount >= Math.max(1, ev.minNights) &&
      eventHasRemainingQuota(ev) &&
      eventTargetsRoom(ev, roomTypeSlug),
  )
  if (matching.length === 0) return undefined

  return matching.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority
    // À priorité égale : les réductions passent avant les majorations, puis valeur plus forte
    const aIsDiscount = a.adjustmentKind !== 'surcharge_percent' ? 1 : 0
    const bIsDiscount = b.adjustmentKind !== 'surcharge_percent' ? 1 : 0
    if (bIsDiscount !== aIsDiscount) return bIsDiscount - aIsDiscount
    return b.adjustmentValue - a.adjustmentValue
  })[0]
}

export interface VitrineRoomOfferResult {
  originalPriceXof: number
  finalPriceXof: number
  hasDiscount: boolean
  hasSurcharge: boolean
  eventId?: string
  eventName?: string
  badgeLabel?: string
}

/**
 * Calcule l'offre automatique visible sur la vitrine (`/chambres`) pour une chambre
 * sur une date cible (date d'arrivée recherchée ou date du jour).
 */
export function evaluateVitrineRoomOffer(params: {
  basePriceXof: number
  roomTypeSlug?: string
  targetDateIso: string
  nights?: number
  events: PricingEventRule[]
}): VitrineRoomOfferResult {
  const safeBase = ensureIntegerXof(params.basePriceXof, 'tarif vitrine')
  const visibleAutoEvents = params.events.filter(
    (ev) => ev.showOnVitrine && ev.triggerMode === 'automatic',
  )
  const winner = selectWinningAutomaticEventForNight(
    params.targetDateIso,
    params.nights ?? 1,
    params.roomTypeSlug,
    visibleAutoEvents,
  )

  if (!winner) {
    return {
      originalPriceXof: safeBase,
      finalPriceXof: safeBase,
      hasDiscount: false,
      hasSurcharge: false,
    }
  }

  const finalPriceXof = applyEventAdjustmentToNight(
    safeBase,
    winner.adjustmentKind,
    winner.adjustmentValue,
  )

  return {
    originalPriceXof: safeBase,
    finalPriceXof,
    hasDiscount: finalPriceXof < safeBase,
    hasSurcharge: finalPriceXof > safeBase,
    eventId: winner.id,
    eventName: winner.name,
    badgeLabel: `${winner.name} (${formatPricingEventBadge(winner.adjustmentKind, winner.adjustmentValue)})`,
  }
}

/**
 * Résout la saison historique la plus prioritaire couvrant une nuit donnée (`startDate <= night <= endDate`).
 */
function findMatchingSeason(
  nightDate: string,
  seasons: SeasonRule[],
): SeasonRule | undefined {
  const matching = seasons.filter(
    (s) => s.startDate <= nightDate && nightDate <= s.endDate,
  )
  if (matching.length === 0) return undefined
  return matching.sort((a, b) => b.priority - a.priority)[0]
}

export function calculateStayPricing(
  input: PricingCalculationInput,
): PricingQuote {
  const nightsList = enumerateNights(input.checkIn, input.checkOut)
  const nights = nightsList.length
  const totalGuests = Math.max(1, input.adults + input.children)

  const seasons = input.seasons ?? []
  const rates = input.rates ?? []
  const pricingEvents = input.pricingEvents ?? []
  const defaultRate = rates.find((r) => !r.seasonId)

  let minNightsRequired = defaultRate?.minNights ?? 1
  let bestLongStayDiscountPct = 0

  // 1) Vérifie un éventuel code promo saisi correspondant à un `pricingEvent` en mode `promo_code`
  const normalizedEnteredCode = input.enteredPromoCode?.trim().toUpperCase() || ''
  let matchedPromoEvent: PricingEventRule | null = null
  let promoEventReasonRejected: string | undefined

  if (normalizedEnteredCode) {
    const candidate = pricingEvents.find(
      (ev) =>
        ev.triggerMode === 'promo_code' &&
        ev.promoCode?.trim().toUpperCase() === normalizedEnteredCode,
    )
    if (candidate) {
      const coversAtLeastOneNight = nightsList.some(
        (nightDate) =>
          candidate.startDate <= nightDate && nightDate <= candidate.endDate,
      )

      if (!candidate.isActive) {
        promoEventReasonRejected = 'Ce code événement n’est plus actif.'
      } else if (!eventHasRemainingQuota(candidate)) {
        promoEventReasonRejected =
          'Ce code événement a atteint sa limite d’utilisations.'
      } else if (!eventTargetsRoom(candidate, input.roomTypeSlug)) {
        promoEventReasonRejected =
          'Ce code événement ne s’applique pas à cette catégorie de chambre.'
      } else if (nights < Math.max(1, candidate.minNights)) {
        promoEventReasonRejected = `Ce code requiert un séjour minimum de ${candidate.minNights} nuits.`
      } else if (!coversAtLeastOneNight) {
        promoEventReasonRejected = `Ce code s’applique aux nuits du ${candidate.startDate} au ${candidate.endDate}.`
      } else {
        matchedPromoEvent = candidate
      }
    }
  }

  // 2) Calcul nuit par nuit (tarif de base + événements automatiques + code promo événement sans cumul)
  let primaryAppliedEvent: PricingEventRule | undefined
  let primaryAppliedImpact = 0
  let totalEventDiscountXof = 0
  let totalEventSurchargeXof = 0
  let promoEventActuallySaved = false

  // Vérifie si un événement automatique de majoration impose un séjour minimum sur les dates couvertes
  for (const nightDate of nightsList) {
    const covering = pricingEvents.filter(
      (ev) =>
        ev.isActive &&
        ev.triggerMode === 'automatic' &&
        ev.startDate <= nightDate &&
        nightDate <= ev.endDate &&
        ev.adjustmentKind === 'surcharge_percent' &&
        eventTargetsRoom(ev, input.roomTypeSlug),
    )
    for (const ev of covering) {
      if (ev.minNights > minNightsRequired) {
        minNightsRequired = ev.minNights
      }
    }
  }

  const nightlyBreakdown: NightlyPriceItem[] = nightsList.map((nightDate) => {
    const weekend = isWeekendNight(nightDate)
    const season = findMatchingSeason(nightDate, seasons)
    const seasonRate = season
      ? rates.find((r) => r.seasonId === season.id)
      : undefined

    const activeRate = seasonRate ?? defaultRate

    if (activeRate) {
      if (activeRate.minNights > minNightsRequired) {
        minNightsRequired = activeRate.minNights
      }
      if (
        activeRate.longStayMinNights &&
        activeRate.longStayDiscountPct &&
        nights >= activeRate.longStayMinNights &&
        activeRate.longStayDiscountPct > bestLongStayDiscountPct
      ) {
        bestLongStayDiscountPct = activeRate.longStayDiscountPct
      }
    }

    const baseNightPrice = ensureIntegerXof(
      activeRate
        ? weekend
          ? activeRate.weekendPriceXof
          : activeRate.weekdayPriceXof
        : input.basePriceXof,
      `nuit ${nightDate}`,
    )

    const autoEvent = selectWinningAutomaticEventForNight(
      nightDate,
      nights,
      input.roomTypeSlug,
      pricingEvents,
    )

    const promoAppliesThisNight =
      matchedPromoEvent !== null &&
      matchedPromoEvent.startDate <= nightDate &&
      nightDate <= matchedPromoEvent.endDate

    // Règle anti-cumul stricte par nuit :
    // - Si seul un événement auto couvre la nuit → on l'applique.
    // - Si seul le code promo événement couvre la nuit → on l'applique.
    // - Si les deux couvrent la nuit → on choisit l'unique offre la plus avantageuse pour le client (prix le plus bas).
    let chosenEvent: PricingEventRule | undefined = autoEvent
    let finalNightPrice = baseNightPrice

    if (autoEvent && promoAppliesThisNight && matchedPromoEvent) {
      const autoPrice = applyEventAdjustmentToNight(
        baseNightPrice,
        autoEvent.adjustmentKind,
        autoEvent.adjustmentValue,
      )
      const promoPrice = applyEventAdjustmentToNight(
        baseNightPrice,
        matchedPromoEvent.adjustmentKind,
        matchedPromoEvent.adjustmentValue,
      )
      if (promoPrice <= autoPrice) {
        chosenEvent = matchedPromoEvent
        finalNightPrice = promoPrice
        if (promoPrice < baseNightPrice) promoEventActuallySaved = true
      } else {
        chosenEvent = autoEvent
        finalNightPrice = autoPrice
      }
    } else if (promoAppliesThisNight && matchedPromoEvent) {
      chosenEvent = matchedPromoEvent
      finalNightPrice = applyEventAdjustmentToNight(
        baseNightPrice,
        matchedPromoEvent.adjustmentKind,
        matchedPromoEvent.adjustmentValue,
      )
      if (finalNightPrice < baseNightPrice) promoEventActuallySaved = true
    } else if (autoEvent) {
      chosenEvent = autoEvent
      finalNightPrice = applyEventAdjustmentToNight(
        baseNightPrice,
        autoEvent.adjustmentKind,
        autoEvent.adjustmentValue,
      )
    }

    const delta = finalNightPrice - baseNightPrice
    if (delta < 0) {
      totalEventDiscountXof += -delta
    } else if (delta > 0) {
      totalEventSurchargeXof += delta
    }

    if (chosenEvent && delta !== 0) {
      const absImpact = Math.abs(delta)
      if (!primaryAppliedEvent || absImpact >= primaryAppliedImpact) {
        primaryAppliedEvent = chosenEvent
        primaryAppliedImpact = absImpact
      }
    }

    return {
      date: nightDate,
      isWeekend: weekend,
      seasonName: chosenEvent?.name ?? season?.name,
      basePriceXof: baseNightPrice,
      eventName: chosenEvent && delta !== 0 ? chosenEvent.name : undefined,
      eventDeltaXof: delta !== 0 ? delta : undefined,
      priceXof: finalNightPrice,
    }
  })

  const roomsBaseSubtotalXof = nightlyBreakdown.reduce(
    (sum, item) => sum + (item.basePriceXof ?? item.priceXof),
    0,
  )

  const roomsSubtotalBeforeLongStayXof = nightlyBreakdown.reduce(
    (sum, item) => sum + item.priceXof,
    0,
  )

  // Anti-cumul long séjour vs réduction d'événement :
  // Si une réduction d'événement est déjà appliquée, on n'applique le long séjour que s'il est
  // strictement plus avantageux (auquel cas il remplace la réduction d'événement).
  let longStayDiscountPctApplied = bestLongStayDiscountPct
  let longStayDiscountXof =
    bestLongStayDiscountPct > 0
      ? Math.round((roomsBaseSubtotalXof * bestLongStayDiscountPct) / 100)
      : 0

  let roomsSubtotalXof = roomsSubtotalBeforeLongStayXof
  let effectiveEventDiscountXof = totalEventDiscountXof

  if (longStayDiscountXof > 0 && effectiveEventDiscountXof > 0) {
    if (effectiveEventDiscountXof >= longStayDiscountXof) {
      // L'événement gagne → pas de cumul long séjour
      longStayDiscountXof = 0
      longStayDiscountPctApplied = 0
      roomsSubtotalXof = roomsSubtotalBeforeLongStayXof
    } else {
      // Le long séjour gagne → annule la réduction événement
      effectiveEventDiscountXof = 0
      primaryAppliedEvent = undefined
      roomsSubtotalXof = Math.max(
        0,
        roomsBaseSubtotalXof + totalEventSurchargeXof - longStayDiscountXof,
      )
    }
  } else if (longStayDiscountXof > 0) {
    longStayDiscountXof = Math.round(
      (roomsSubtotalBeforeLongStayXof * bestLongStayDiscountPct) / 100,
    )
    roomsSubtotalXof = Math.max(
      0,
      roomsSubtotalBeforeLongStayXof - longStayDiscountXof,
    )
  }

  // Calcul des options supplémentaires
  const extrasBreakdown: ExtraBreakdownItem[] = (input.extras ?? [])
    .filter((extra) => extra.quantity > 0)
    .map((extra) => {
      const unit = ensureIntegerXof(extra.priceXof, `option ${extra.code}`)
      let total = 0
      if (extra.pricingMode === 'per_stay') {
        total = unit * extra.quantity
      } else if (extra.pricingMode === 'per_night') {
        total = unit * extra.quantity * nights
      } else {
        total = unit * extra.quantity * nights * totalGuests
      }
      return {
        code: extra.code,
        label: extra.label,
        quantity: extra.quantity,
        unitPriceXof: unit,
        totalXof: ensureIntegerXof(total, `total option ${extra.code}`),
      }
    })

  const extrasSubtotalXof = extrasBreakdown.reduce(
    (sum, item) => sum + item.totalXof,
    0,
  )

  // Application éventuelle d'un code promo historique (`promoCodes`) si non résolu via `pricingEvents`
  let promoApplied = promoEventActuallySaved
  let promoReasonRejected: string | undefined = promoEventReasonRejected
  let promoDiscountXof = 0

  if (!matchedPromoEvent && !promoEventReasonRejected && input.promoCode) {
    const promo = input.promoCode
    const checkDate = input.todayIso ?? input.checkIn

    if (!promo.isActive) {
      promoReasonRejected = 'Ce code promotionnel n’est plus actif.'
    } else if (promo.validFrom && checkDate < promo.validFrom) {
      promoReasonRejected = 'Ce code promotionnel n’est pas encore valide.'
    } else if (promo.validUntil && checkDate > promo.validUntil) {
      promoReasonRejected = 'Ce code promotionnel est expiré.'
    } else if (nights < promo.minNights) {
      promoReasonRejected = `Ce code requiert un séjour minimum de ${promo.minNights} nuits.`
    } else if (effectiveEventDiscountXof > 0) {
      promoReasonRejected =
        'Une réduction d’événement automatique est déjà appliquée sur ces dates (non cumulable).'
    } else {
      promoApplied = true
      if (promo.discountType === 'percent') {
        promoDiscountXof = Math.round(
          (roomsSubtotalXof * promo.discountValue) / 100,
        )
      } else {
        promoDiscountXof = ensureIntegerXof(promo.discountValue, 'code promo')
      }
      // La réduction promo ne peut dépasser le sous-total hébergement + options
      promoDiscountXof = Math.min(
        promoDiscountXof,
        roomsSubtotalXof + extrasSubtotalXof,
      )
    }
  } else if (
    normalizedEnteredCode &&
    !matchedPromoEvent &&
    !promoEventReasonRejected &&
    !input.promoCode &&
    pricingEvents.length > 0
  ) {
    promoReasonRejected = 'Code promotionnel introuvable ou expiré.'
  }

  const taxPerNight = ensureIntegerXof(
    input.touristTaxPerNightXof ?? 0,
    'taxe de séjour',
  )
  const taxesXof = taxPerNight * nights

  const discountXof =
    longStayDiscountXof + effectiveEventDiscountXof + promoDiscountXof
  const totalXof = Math.max(
    0,
    roomsSubtotalXof + extrasSubtotalXof - promoDiscountXof + taxesXof,
  )

  const depositPercent = Math.min(
    100,
    Math.max(0, Math.round(input.depositPercent ?? 30)),
  )
  const depositRequiredXof =
    depositPercent > 0 ? Math.round((totalXof * depositPercent) / 100) : 0
  const balanceDueXof = Math.max(0, totalXof - depositRequiredXof)

  const appliedEventLabel = primaryAppliedEvent
    ? `${primaryAppliedEvent.name} (${formatPricingEventBadge(
        primaryAppliedEvent.adjustmentKind,
        primaryAppliedEvent.adjustmentValue,
      )})`
    : undefined

  return {
    currency: 'XOF',
    nights,
    nightlyBreakdown,
    minNightsRequired,
    meetsMinStay: nights >= minNightsRequired,
    roomsBaseSubtotalXof,
    roomsSubtotalBeforeLongStayXof,
    longStayDiscountPctApplied,
    longStayDiscountXof,
    roomsSubtotalXof,
    eventDiscountXof: effectiveEventDiscountXof,
    eventSurchargeXof: totalEventSurchargeXof,
    appliedEventId: primaryAppliedEvent?.id,
    appliedEventName: primaryAppliedEvent?.name,
    appliedEventLabel,
    appliedEventCode:
      primaryAppliedEvent?.triggerMode === 'promo_code'
        ? primaryAppliedEvent.promoCode
        : undefined,
    appliedEventKind: primaryAppliedEvent?.adjustmentKind,
    extrasBreakdown,
    extrasSubtotalXof,
    promoApplied,
    promoReasonRejected,
    promoDiscountXof,
    discountXof,
    taxesXof,
    totalXof,
    depositPercent,
    depositRequiredXof,
    balanceDueXof,
  }
}

/** Formate un montant entier XOF proprement (ex: "48 000 FCFA"). */
export function formatXof(amountXof: number): string {
  const rounded = Math.round(amountXof)
  const formatted = rounded
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${formatted} FCFA`
}
