import { describe, expect, it } from 'vitest'
import {
  buildBookingModificationWhatsAppMessage,
  buildBookingWhatsAppMessage,
  buildWhatsAppUrl,
  normalizeWhatsAppDigits,
} from '../src/lib/whatsapp'
import {
  LWILI_EXTRAS,
  LWILI_PHYSICAL_ROOMS,
  LWILI_ROOM_TYPES,
  buildInitialDemoLocks,
  getRateRulesForRoomType,
} from '../src/lib/booking/lwili-catalog'
import { filterAvailableRooms } from '../convex/lib/booking/availability'
import { calculateStayPricing } from '../convex/lib/booking/pricing'

describe('WhatsApp & scénario complet du tunnel Hôtel Lwili', () => {
  it('normalise le numéro WhatsApp et génère un lien wa.me encodé avec le code résa', () => {
    expect(normalizeWhatsAppDigits('+226 70 12 34 56')).toBe('22670123456')
    const msg = buildBookingWhatsAppMessage({
      bookingCode: 'LWL-4821',
      roomName: 'Bungalow Rond Toit de Chaume (B02)',
      checkIn: '2026-12-10',
      checkOut: '2026-12-12',
      nights: 2,
      adults: 2,
      children: 0,
      guestName: 'Aminata Ouédraogo',
      totalXof: 100000,
      paymentLabel: "Paiement à l'arrivée",
    })
    const url = buildWhatsAppUrl(msg, '+226 70 00 00 00')
    expect(url.startsWith('https://wa.me/22670000000?text=')).toBe(true)
    expect(decodeURIComponent(url)).toContain('LWL-4821')
    expect(decodeURIComponent(url)).toContain('100 000 FCFA')
  })

  it('filtre correctement les chambres disponibles du catalogue Lwili et calcule le devis avec options', () => {
    // Aucune chambre pré-verrouillée factice en production
    expect(buildInitialDemoLocks('2026-11-25')).toEqual([])

    const locks = [
      { roomId: 'room-b01', nightDate: '2026-11-25', isActive: true },
      { roomId: 'room-b01', nightDate: '2026-11-26', isActive: true },
    ]
    // Sur 2026-11-25 → 2026-11-27, B01 est occupé, donc B02 et B03 doivent être libres
    const freeBungalows = filterAvailableRooms(
      LWILI_PHYSICAL_ROOMS,
      locks,
      '2026-11-25',
      '2026-11-27',
      'bungalow-chaume',
    )
    expect(freeBungalows.map((r) => r.roomNumber)).toEqual(['B02', 'B03'])

    const bungalowType = LWILI_ROOM_TYPES.find((r) => r.slug === 'bungalow-chaume')!
    const shuttle = LWILI_EXTRAS.find((e) => e.code === 'airport_shuttle')!

    const quote = calculateStayPricing({
      checkIn: '2026-11-25',
      checkOut: '2026-11-27',
      adults: 2,
      children: 0,
      basePriceXof: bungalowType.basePriceXof,
      rates: getRateRulesForRoomType(bungalowType),
      extras: [
        {
          code: shuttle.code,
          label: shuttle.labelFr,
          pricingMode: shuttle.pricingMode,
          priceXof: shuttle.priceXof,
          quantity: 1,
        },
      ],
      depositPercent: 30,
    })

    // 25 nov (mer) 48 000 + 26 nov (jeu) 48 000 + navette 10 000 = 106 000 FCFA
    expect(quote.nights).toBe(2)
    expect(quote.roomsSubtotalXof).toBe(96000)
    expect(quote.extrasSubtotalXof).toBe(10000)
    expect(quote.totalXof).toBe(106000)
    expect(quote.depositRequiredXof).toBe(31800)
  })

  it('génère un message WhatsApp structuré pour une demande de modification (arrivée anticipée, voyageurs, détails)', () => {
    const msg = buildBookingModificationWhatsAppMessage({
      bookingCode: 'LWL-9012',
      guestName: 'Issa Kaboré',
      roomName: 'Bungalow Chaume (B01)',
      currentCheckIn: '2026-09-02',
      currentCheckOut: '2026-09-05',
      currentAdults: 2,
      currentChildren: 0,
      requestedCheckIn: '2026-09-01',
      requestedCheckOut: '2026-09-06',
      requestedAdults: 3,
      requestedChildren: 1,
      requestedArrivalTime: '10h30',
      details: 'Je suis déjà arrivé à Ouagadougou.',
    })
    expect(msg).toContain('LWL-9012')
    expect(msg).toContain('2026-09-02 → 2026-09-01 (arrivée anticipée)')
    expect(msg).toContain('2026-09-05 → 2026-09-06')
    expect(msg).toContain('3 ad. + 1 enf.')
    expect(msg).toContain('10h30')
    expect(msg).toContain('Je suis déjà arrivé à Ouagadougou.')
  })
})
