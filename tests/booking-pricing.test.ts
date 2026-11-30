import { describe, expect, it } from 'vitest'
import { calculateStayPricing, formatXof } from '../convex/lib/booking/pricing'

describe('Calcul tarifaire hôtelier en XOF (entiers sans décimales)', () => {
  it('calcule un séjour standard avec tarifs semaine, week-end, extras, taxes et acompte', () => {
    // 2026-12-10 (jeu), 2026-12-11 (ven = WE), 2026-12-12 (sam = WE) -> 3 nuits
    const quote = calculateStayPricing({
      checkIn: '2026-12-10',
      checkOut: '2026-12-13',
      adults: 2,
      children: 0,
      basePriceXof: 48000,
      rates: [
        {
          weekdayPriceXof: 48000,
          weekendPriceXof: 52000,
          minNights: 1,
        },
      ],
      extras: [
        {
          code: 'airport_shuttle',
          label: 'Navette aéroport',
          pricingMode: 'per_stay',
          priceXof: 10000,
          quantity: 1,
        },
      ],
      touristTaxPerNightXof: 1000,
      depositPercent: 30,
    })

    expect(quote.currency).toBe('XOF')
    expect(quote.nights).toBe(3)
    expect(quote.roomsSubtotalXof).toBe(48000 + 52000 + 52000) // 152 000
    expect(quote.extrasSubtotalXof).toBe(10000)
    expect(quote.taxesXof).toBe(3000)
    expect(quote.totalXof).toBe(165000)
    expect(quote.depositRequiredXof).toBe(49500)
    expect(quote.balanceDueXof).toBe(115500)
    expect(Number.isInteger(quote.totalXof)).toBe(true)
  })

  it('applique la saison la plus prioritaire et vérifie le séjour minimum', () => {
    const quote = calculateStayPricing({
      checkIn: '2027-02-22',
      checkOut: '2027-02-24', // 2 nuits
      adults: 2,
      children: 0,
      basePriceXof: 55000,
      seasons: [
        {
          id: 'fespaco',
          name: 'FESPACO',
          startDate: '2027-02-20',
          endDate: '2027-03-01',
          priority: 20,
        },
      ],
      rates: [
        {
          weekdayPriceXof: 55000,
          weekendPriceXof: 60000,
          minNights: 1,
        },
        {
          seasonId: 'fespaco',
          weekdayPriceXof: 75000,
          weekendPriceXof: 80000,
          minNights: 3,
        },
      ],
    })

    expect(quote.nightlyBreakdown.every((n) => n.seasonName === 'FESPACO')).toBe(
      true,
    )
    expect(quote.roomsSubtotalXof).toBe(150000)
    expect(quote.minNightsRequired).toBe(3)
    expect(quote.meetsMinStay).toBe(false)
  })

  it('applique les réductions long séjour et codes promo valides sans jamais descendre sous 0', () => {
    const quote = calculateStayPricing({
      checkIn: '2026-12-01',
      checkOut: '2026-12-08', // 7 nuits
      adults: 1,
      children: 0,
      basePriceXof: 40000,
      rates: [
        {
          weekdayPriceXof: 40000,
          weekendPriceXof: 40000,
          minNights: 1,
          longStayMinNights: 7,
          longStayDiscountPct: 10,
        },
      ],
      promoCode: {
        code: 'LWILI5000',
        discountType: 'fixed_xof',
        discountValue: 5000,
        minNights: 3,
        isActive: true,
      },
      todayIso: '2026-11-25',
    })

    // 7 * 40 000 = 280 000 -> -10% (28 000) = 252 000 -> -5 000 promo = 247 000
    expect(quote.longStayDiscountXof).toBe(28000)
    expect(quote.promoApplied).toBe(true)
    expect(quote.promoDiscountXof).toBe(5000)
    expect(quote.totalXof).toBe(247000)
  })

  it('formate proprement les montants en FCFA', () => {
    expect(formatXof(48000)).toBe('48 000 FCFA')
    expect(formatXof(1250000)).toBe('1 250 000 FCFA')
  })
})
