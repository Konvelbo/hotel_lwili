import { describe, expect, it } from 'vitest'
import {
  calculateStayPricing,
  computePricingEventStatus,
  evaluateVitrineRoomOffer,
  type PricingEventRule,
} from '../convex/lib/booking/pricing'
import { formatAuditLogNotification } from '../convex/lib/adminNotificationFormatter'

function makeEvent(overrides: Partial<PricingEventRule>): PricingEventRule {
  return {
    id: 'ev_1',
    name: 'SIAO 2026',
    startDate: '2026-10-25',
    endDate: '2026-10-27',
    adjustmentKind: 'discount_percent',
    adjustmentValue: 15,
    triggerMode: 'automatic',
    appliesToAllRooms: true,
    roomTypeSlugs: [],
    minNights: 1,
    priority: 10,
    showOnVitrine: true,
    isActive: true,
    ...overrides,
  }
}

describe('Événements tarifaires & promotions (prorata, codes promo, anti-cumul)', () => {
  it('applique une réduction automatique au prorata exact nuit par nuit', () => {
    const siao = makeEvent({
      name: 'SIAO 2026',
      startDate: '2026-10-26',
      endDate: '2026-10-28', // 3 nuits couvertes sur 5 (25, 26, 27, 28, 29)
      adjustmentKind: 'discount_percent',
      adjustmentValue: 20,
    })

    const quote = calculateStayPricing({
      checkIn: '2026-10-25',
      checkOut: '2026-10-30', // 5 nuits à 50 000 FCFA
      adults: 2,
      children: 0,
      basePriceXof: 50000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [siao],
      touristTaxPerNightXof: 0,
    })

    expect(quote.nights).toBe(5)
    expect(quote.roomsBaseSubtotalXof).toBe(250000)
    // 3 nuits à -20 % (-10 000 * 3 = -30 000 FCFA) → 220 000 FCFA
    expect(quote.eventDiscountXof).toBe(30000)
    expect(quote.roomsSubtotalXof).toBe(220000)
    expect(quote.totalXof).toBe(220000)
    expect(quote.appliedEventName).toBe('SIAO 2026')
    expect(quote.appliedEventLabel).toBe('SIAO 2026 (−20 %)')
  })

  it('gère un événement déclenché par code promo (ex. campagne Xiaohongshu) et ses garde-fous', () => {
    const xhsEvent = makeEvent({
      id: 'ev_xhs',
      name: 'Offre Xiaohongshu',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      adjustmentKind: 'discount_percent',
      adjustmentValue: 15,
      triggerMode: 'promo_code',
      promoCode: 'XHS15',
      appliesToAllRooms: false,
      roomTypeSlugs: ['chambre-1', 'bungalow-1'],
      minNights: 2,
      maxUses: 10,
      currentUses: 2,
    })

    // Sans code : aucune remise
    const withoutCode = calculateStayPricing({
      checkIn: '2026-11-05',
      checkOut: '2026-11-07',
      adults: 2,
      children: 0,
      basePriceXof: 40000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [xhsEvent],
      touristTaxPerNightXof: 0,
    })
    expect(withoutCode.eventDiscountXof).toBe(0)
    expect(withoutCode.totalXof).toBe(80000)

    // Avec le bon code sur une chambre éligible et 2 nuits → -15 % (-12 000 FCFA)
    const withCode = calculateStayPricing({
      checkIn: '2026-11-05',
      checkOut: '2026-11-07',
      adults: 2,
      children: 0,
      basePriceXof: 40000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [xhsEvent],
      enteredPromoCode: 'xhs15',
      touristTaxPerNightXof: 0,
    })
    expect(withCode.promoApplied).toBe(true)
    expect(withCode.eventDiscountXof).toBe(12000)
    expect(withCode.totalXof).toBe(68000)
    expect(withCode.appliedEventCode).toBe('XHS15')

    // Rejet si mauvaise catégorie de chambre
    const wrongRoom = calculateStayPricing({
      checkIn: '2026-11-05',
      checkOut: '2026-11-07',
      adults: 2,
      children: 0,
      basePriceXof: 60000,
      roomTypeSlug: 'suite-1',
      pricingEvents: [xhsEvent],
      enteredPromoCode: 'XHS15',
      touristTaxPerNightXof: 0,
    })
    expect(wrongRoom.promoApplied).toBe(false)
    expect(wrongRoom.promoReasonRejected).toMatch(/catégorie de chambre/i)

    // Rejet si séjour trop court (1 nuit < min 2 nuits)
    const tooShort = calculateStayPricing({
      checkIn: '2026-11-05',
      checkOut: '2026-11-06',
      adults: 2,
      children: 0,
      basePriceXof: 40000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [xhsEvent],
      enteredPromoCode: 'XHS15',
      touristTaxPerNightXof: 0,
    })
    expect(tooShort.promoApplied).toBe(false)
    expect(tooShort.promoReasonRejected).toMatch(/minimum de 2 nuits/i)

    // Rejet si quota épuisé
    const exhausted = calculateStayPricing({
      checkIn: '2026-11-05',
      checkOut: '2026-11-07',
      adults: 2,
      children: 0,
      basePriceXof: 40000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [{ ...xhsEvent, currentUses: 10 }],
      enteredPromoCode: 'XHS15',
      touristTaxPerNightXof: 0,
    })
    expect(exhausted.promoApplied).toBe(false)
    expect(exhausted.promoReasonRejected).toMatch(/limite d’utilisations/i)
  })

  it('applique une majoration de pic de demande (+%) et vérifie le séjour minimum', () => {
    const fespaco = makeEvent({
      id: 'ev_fespaco',
      name: 'FESPACO',
      startDate: '2027-02-22',
      endDate: '2027-03-01',
      adjustmentKind: 'surcharge_percent',
      adjustmentValue: 25,
      minNights: 2,
    })

    const quote = calculateStayPricing({
      checkIn: '2027-02-23',
      checkOut: '2027-02-25',
      adults: 2,
      children: 0,
      basePriceXof: 40000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [fespaco],
      touristTaxPerNightXof: 0,
    })

    expect(quote.meetsMinStay).toBe(true)
    expect(quote.eventSurchargeXof).toBe(20000)
    expect(quote.totalXof).toBe(100000)
    expect(quote.appliedEventLabel).toBe('FESPACO (+25 %)')

    const oneNight = calculateStayPricing({
      checkIn: '2027-02-23',
      checkOut: '2027-02-24',
      adults: 2,
      children: 0,
      basePriceXof: 40000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [fespaco],
      touristTaxPerNightXof: 0,
    })
    expect(oneNight.meetsMinStay).toBe(false)
  })

  it('empêche tout cumul sauvage entre événements automatiques, codes promo et long séjour', () => {
    const evLow = makeEvent({
      id: 'ev_low',
      name: 'Offre A',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      adjustmentKind: 'discount_percent',
      adjustmentValue: 10,
      priority: 5,
    })
    const evHigh = makeEvent({
      id: 'ev_high',
      name: 'Offre B Prioritaire',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      adjustmentKind: 'discount_percent',
      adjustmentValue: 20,
      priority: 20,
    })
    const evPromo = makeEvent({
      id: 'ev_promo',
      name: 'Code VIP',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      adjustmentKind: 'discount_percent',
      adjustmentValue: 25,
      triggerMode: 'promo_code',
      promoCode: 'VIP25',
    })

    // Deux événements auto → priorité 20 gagne (-20 % seul, pas -30 %)
    const autoQuote = calculateStayPricing({
      checkIn: '2026-12-02',
      checkOut: '2026-12-04',
      adults: 2,
      children: 0,
      basePriceXof: 50000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [evLow, evHigh],
      touristTaxPerNightXof: 0,
    })
    expect(autoQuote.eventDiscountXof).toBe(20000)
    expect(autoQuote.totalXof).toBe(80000)

    // Auto (-20 %) + Code VIP (-25 %) → la meilleure remise unique (-25 %) s'applique sans cumul (-45 % interdit)
    const promoQuote = calculateStayPricing({
      checkIn: '2026-12-02',
      checkOut: '2026-12-04',
      adults: 2,
      children: 0,
      basePriceXof: 50000,
      roomTypeSlug: 'bungalow-1',
      pricingEvents: [evLow, evHigh, evPromo],
      enteredPromoCode: 'VIP25',
      touristTaxPerNightXof: 0,
    })
    expect(promoQuote.eventDiscountXof).toBe(25000)
    expect(promoQuote.totalXof).toBe(75000)
  })

  it('calcule correctement le statut du cycle de vie et le prix barré vitrine', () => {
    expect(
      computePricingEventStatus(
        { startDate: '2026-12-10', endDate: '2026-12-20', isActive: true },
        '2026-12-05',
      ),
    ).toBe('scheduled')
    expect(
      computePricingEventStatus(
        { startDate: '2026-12-01', endDate: '2026-12-20', isActive: true },
        '2026-12-05',
      ),
    ).toBe('active')
    expect(
      computePricingEventStatus(
        { startDate: '2026-12-01', endDate: '2026-12-20', isActive: false },
        '2026-12-05',
      ),
    ).toBe('paused')
    expect(
      computePricingEventStatus(
        { startDate: '2026-11-01', endDate: '2026-11-15', isActive: true },
        '2026-12-05',
      ),
    ).toBe('ended')
    expect(
      computePricingEventStatus(
        {
          startDate: '2026-12-01',
          endDate: '2026-12-20',
          isActive: true,
          maxUses: 5,
          currentUses: 5,
        },
        '2026-12-05',
      ),
    ).toBe('ended')

    const visibleEvent = makeEvent({
      name: 'Spécial SIAO',
      startDate: '2026-12-01',
      endDate: '2026-12-10',
      adjustmentKind: 'discount_percent',
      adjustmentValue: 15,
      showOnVitrine: true,
    })
    const offer = evaluateVitrineRoomOffer({
      basePriceXof: 48000,
      roomTypeSlug: 'bungalow-1',
      targetDateIso: '2026-12-05',
      events: [visibleEvent],
    })
    expect(offer.hasDiscount).toBe(true)
    expect(offer.originalPriceXof).toBe(48000)
    expect(offer.finalPriceXof).toBe(40800)

    // Si showOnVitrine: false → pas de prix barré public
    const hiddenOffer = evaluateVitrineRoomOffer({
      basePriceXof: 48000,
      roomTypeSlug: 'bungalow-1',
      targetDateIso: '2026-12-05',
      events: [{ ...visibleEvent, showOnVitrine: false }],
    })
    expect(hiddenOffer.hasDiscount).toBe(false)
    expect(hiddenOffer.finalPriceXof).toBe(48000)
  })

  it('formate proprement les notifications admin pour les événements tarifaires', () => {
    const created = formatAuditLogNotification({
      id: 'log_ev_1',
      action: 'create_pricing_event',
      entityType: 'pricing_event',
      entityId: 'ev_1',
      afterJson: JSON.stringify({
        name: 'SIAO 2026',
        badge: '−15 %',
        startDate: '2026-10-25',
        endDate: '2026-11-03',
      }),
      createdAt: 1_760_000_000_000,
    })
    expect(created?.title).toBe('Événement programmé')
    expect(created?.description).toContain('SIAO 2026')
    expect(created?.description).toContain('−15 %')
    expect(created?.routeKey).toBe('evenements')
    expect(created?.managerOnly).toBe(false)
  })
})
