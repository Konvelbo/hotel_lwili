import { useMemo } from 'react'
import { useQuery } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { LWILI_HOTEL_CONFIG } from '@/lib/booking/lwili-catalog'
import {
  DEFAULT_VITRINE_CTA_CONFIG,
  normalizeVitrineCtaConfig,
  type VitrineCtaConfig,
} from '@/lib/cta-config'

export interface PublicVitrineHotelInfo {
  name: string
  address: string
  phone: string
  whatsappPhone: string
  email: string
  checkInTime: string
  checkOutTime: string
  freeCancelHours: number
  lateCancelPenaltyPct: number
  depositPercent: number
}

export interface PublicVitrineConfig {
  hotel: PublicVitrineHotelInfo
  cta: VitrineCtaConfig
  isLive: boolean
}

const DEFAULT_HOTEL_INFO: PublicVitrineHotelInfo = {
  name: LWILI_HOTEL_CONFIG.name,
  address: LWILI_HOTEL_CONFIG.address,
  phone: LWILI_HOTEL_CONFIG.phone,
  whatsappPhone: LWILI_HOTEL_CONFIG.whatsappPhone,
  email: LWILI_HOTEL_CONFIG.email,
  checkInTime: LWILI_HOTEL_CONFIG.checkInTime,
  checkOutTime: LWILI_HOTEL_CONFIG.checkOutTime,
  freeCancelHours: LWILI_HOTEL_CONFIG.freeCancelHours,
  lateCancelPenaltyPct: LWILI_HOTEL_CONFIG.lateCancelPenaltyPct,
  depositPercent: LWILI_HOTEL_CONFIG.depositPercent,
}

/**
 * Hook public temps réel branché sur `publicCatalog:getHotelBySlug`.
 * Expose en direct les coordonnées de l'hôtel + toute la configuration CTA de la vitrine,
 * avec repli instantané SSR/offline sur `LWILI_HOTEL_CONFIG` et `DEFAULT_VITRINE_CTA_CONFIG`.
 */
export function usePublicVitrineConfig(): PublicVitrineConfig {
  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
  const hasLiveConvex =
    convexUrl.startsWith('https://') &&
    !convexUrl.includes('placeholder') &&
    !convexUrl.includes('lwili.convex.cloud')

  const liveHotel = useQuery(
    api.publicCatalog.getHotelBySlug,
    hasLiveConvex ? { slug: LWILI_HOTEL_CONFIG.slug } : 'skip',
  )

  return useMemo(() => {
    if (!liveHotel) {
      return {
        hotel: DEFAULT_HOTEL_INFO,
        cta: DEFAULT_VITRINE_CTA_CONFIG,
        isLive: false,
      }
    }

    return {
      hotel: {
        name: liveHotel.name || DEFAULT_HOTEL_INFO.name,
        address: liveHotel.address || DEFAULT_HOTEL_INFO.address,
        phone: liveHotel.phone || DEFAULT_HOTEL_INFO.phone,
        whatsappPhone: liveHotel.whatsappPhone || DEFAULT_HOTEL_INFO.whatsappPhone,
        email: liveHotel.email || DEFAULT_HOTEL_INFO.email,
        checkInTime: liveHotel.checkInTime || DEFAULT_HOTEL_INFO.checkInTime,
        checkOutTime: liveHotel.checkOutTime || DEFAULT_HOTEL_INFO.checkOutTime,
        freeCancelHours:
          typeof liveHotel.freeCancelHours === 'number'
            ? liveHotel.freeCancelHours
            : DEFAULT_HOTEL_INFO.freeCancelHours,
        lateCancelPenaltyPct:
          typeof liveHotel.lateCancelPenaltyPct === 'number'
            ? liveHotel.lateCancelPenaltyPct
            : DEFAULT_HOTEL_INFO.lateCancelPenaltyPct,
        depositPercent:
          typeof liveHotel.depositPercent === 'number'
            ? liveHotel.depositPercent
            : DEFAULT_HOTEL_INFO.depositPercent,
      },
      cta: normalizeVitrineCtaConfig(liveHotel.ctaConfigJson),
      isLive: true,
    }
  }, [liveHotel])
}
