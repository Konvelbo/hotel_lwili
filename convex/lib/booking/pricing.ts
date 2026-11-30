/**
 * Moteur pur de calcul tarifaire hôtelier en Francs CFA (XOF — entiers sans décimales).
 *
 * Gère :
 * - Tarifs de base, tarifs saisonniers par priorité, tarifs week-end (ven/sam)
 * - Vérification du séjour minimum
 * - Réductions long séjour
 * - Codes promo (pourcentage ou montant fixe XOF)
 * - Options supplémentaires (`per_stay`, `per_night`, `per_person_per_night`)
 * - Taxe de séjour et calcul d'acompte configurable
 */

import { enumerateNights, isWeekendNight } from './dates'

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
  seasons?: SeasonRule[]
  rates?: RateRule[]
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
  roomsSubtotalBeforeLongStayXof: number
  longStayDiscountPctApplied: number
  longStayDiscountXof: number
  roomsSubtotalXof: number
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

/**
 * Résout la saison la plus prioritaire couvrant une nuit donnée (`startDate <= night <= endDate`).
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
  const defaultRate = rates.find((r) => !r.seasonId)

  let minNightsRequired = defaultRate?.minNights ?? 1
  let bestLongStayDiscountPct = 0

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

    const rawPrice = activeRate
      ? weekend
        ? activeRate.weekendPriceXof
        : activeRate.weekdayPriceXof
      : input.basePriceXof

    return {
      date: nightDate,
      isWeekend: weekend,
      seasonName: season?.name,
      priceXof: ensureIntegerXof(rawPrice, `nuit ${nightDate}`),
    }
  })

  const roomsSubtotalBeforeLongStayXof = nightlyBreakdown.reduce(
    (sum, item) => sum + item.priceXof,
    0,
  )

  const longStayDiscountXof =
    bestLongStayDiscountPct > 0
      ? Math.round(
          (roomsSubtotalBeforeLongStayXof * bestLongStayDiscountPct) / 100,
        )
      : 0

  const roomsSubtotalXof = Math.max(
    0,
    roomsSubtotalBeforeLongStayXof - longStayDiscountXof,
  )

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

  // Application éventuelle d'un code promo
  let promoApplied = false
  let promoReasonRejected: string | undefined
  let promoDiscountXof = 0

  if (input.promoCode) {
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
  }

  const taxPerNight = ensureIntegerXof(
    input.touristTaxPerNightXof ?? 0,
    'taxe de séjour',
  )
  const taxesXof = taxPerNight * nights

  const discountXof = longStayDiscountXof + promoDiscountXof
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

  return {
    currency: 'XOF',
    nights,
    nightlyBreakdown,
    minNightsRequired,
    meetsMinStay: nights >= minNightsRequired,
    roomsSubtotalBeforeLongStayXof,
    longStayDiscountPctApplied: bestLongStayDiscountPct,
    longStayDiscountXof,
    roomsSubtotalXof,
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
