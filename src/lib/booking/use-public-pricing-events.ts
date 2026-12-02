import { useQuery } from 'convex/react'
import { api } from '../../../convex/_generated/api'
import { LWILI_HOTEL_CONFIG } from './lwili-catalog'
import type { PricingEventRule } from './pricing'

function hasLiveConvexConnection(): boolean {
  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
  return (
    convexUrl.startsWith('https://') &&
    !convexUrl.includes('placeholder') &&
    !convexUrl.includes('lwili.convex.cloud')
  )
}

export interface PublicPricingEventItem extends PricingEventRule {
  status: 'scheduled' | 'active' | 'paused' | 'ended'
}

/**
 * Flux public temps réel des événements tarifaires actifs et à venir (`pricingEvents`).
 */
export function usePublicPricingEvents() {
  const hasLiveConvex = hasLiveConvexConnection()
  const raw = useQuery(
    api.events.listPublicPricingEvents,
    hasLiveConvex ? { hotelSlug: LWILI_HOTEL_CONFIG.slug } : 'skip',
  )

  const events: PublicPricingEventItem[] = (raw ?? []).map((ev) => ({
    id: ev.id,
    name: ev.name,
    description: ev.description,
    startDate: ev.startDate,
    endDate: ev.endDate,
    adjustmentKind: ev.adjustmentKind,
    adjustmentValue: ev.adjustmentValue,
    triggerMode: ev.triggerMode,
    promoCode: ev.promoCode,
    appliesToAllRooms: ev.appliesToAllRooms,
    roomTypeSlugs: ev.roomTypeSlugs,
    minNights: ev.minNights,
    priority: ev.priority,
    showOnVitrine: ev.showOnVitrine,
    isActive: ev.isActive,
    maxUses: ev.maxUses,
    currentUses: ev.currentUses,
    status: ev.status,
  }))

  const vitrineEvents = events.filter((e) => e.showOnVitrine)

  return {
    events,
    vitrineEvents,
    isLoaded: !hasLiveConvex || raw !== undefined,
  }
}

/**
 * Valide un code promo saisi par un client côté serveur Convex sans exposer les codes privés.
 */
export function usePublicPromoValidation(code: string) {
  const hasLiveConvex = hasLiveConvexConnection()
  const cleanCode = code.trim().toUpperCase().replace(/\s+/g, '')
  const shouldQuery = hasLiveConvex && cleanCode.length >= 3

  const result = useQuery(
    api.events.validatePublicPromoCode,
    shouldQuery
      ? { hotelSlug: LWILI_HOTEL_CONFIG.slug, code: cleanCode }
      : 'skip',
  )

  return {
    result: shouldQuery ? result : null,
    isValidating: shouldQuery && result === undefined,
  }
}
