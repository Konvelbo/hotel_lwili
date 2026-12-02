/**
 * Configuration centralisée des CTA (Calls to Action) de toute la vitrine publique
 * Résidence Hôtel Lwili.
 *
 * - Source unique des libellés, destinations, messages WhatsApp et visibilité.
 * - Pilotable en temps réel depuis Admin → Paramètres (stocké dans `hotels.ctaConfigJson`).
 * - Parcours optimisé par défaut :
 *   • « Réserver » → `/reservation` (tunnel direct sans commission)
 *   • « Découvrir » → `/chambres` (catalogue visuel & disponibilités par dates)
 *   • Contacts WhatsApp branchés en direct sur `hotel.whatsappPhone`.
 */

import { buildWhatsAppUrl } from '@/lib/whatsapp'

export interface VitrineCtaSlot {
  enabled: boolean
  label: string
  href: string
}

export interface VitrineWhatsAppCtaSlot {
  enabled: boolean
  label: string
  message: string
}

export interface VitrineFooterCtaSlot {
  enabled: boolean
  label: string
  href: string
  secondaryEnabled: boolean
  secondaryLabel: string
  secondaryHref: string
}

export interface VitrineCtaConfig {
  // 1. Navigation globale & WhatsApp flottant
  navbarDesktop: VitrineCtaSlot
  navbarMobile: VitrineCtaSlot
  floatingWhatsApp: VitrineWhatsAppCtaSlot

  // 2. Page d'accueil (/)
  homeHeroCard: VitrineCtaSlot
  homeAvailabilityLink: VitrineCtaSlot
  homeArchitecture: VitrineCtaSlot
  homeImmersion: VitrineCtaSlot
  homeHeritagePrimary: VitrineCtaSlot
  homeHeritageSecondary: VitrineCtaSlot
  homeGalleryRooms: VitrineCtaSlot
  homeReviews: VitrineCtaSlot
  homeExperience: VitrineCtaSlot

  // 3. Pages secondaires & pied de page
  chambresHeader: VitrineCtaSlot
  calendrierHeader: VitrineCtaSlot
  calendrierGroupWhatsApp: VitrineWhatsAppCtaSlot
  servicesHeader: VitrineCtaSlot
  footerBanner: VitrineFooterCtaSlot
}

export type VitrineCtaSlotKey = keyof VitrineCtaConfig

export type VitrineCtaPresetKey = 'optimized' | 'catalog' | 'whatsapp'

export const VITRINE_CTA_DESTINATION_OPTIONS = [
  { value: '/reservation', label: 'Tunnel de réservation (/reservation)' },
  { value: '/chambres', label: 'Catalogue chambres (/chambres)' },
  { value: '/services', label: 'Services & FAQ (/services)' },
  { value: '/ma-reservation', label: 'Suivi de réservation (/ma-reservation)' },
  {
    value: '#collection-chambres',
    label: 'Ancre liste des chambres (#collection-chambres)',
  },
  { value: 'whatsapp', label: 'WhatsApp direct (numéro de l’hôtel)' },
] as const

export const DEFAULT_VITRINE_CTA_CONFIG: VitrineCtaConfig = {
  // Navigation & global
  navbarDesktop: {
    enabled: true,
    label: 'Réserver',
    href: '/reservation',
  },
  navbarMobile: {
    enabled: true,
    label: 'Réserver en direct',
    href: '/reservation',
  },
  floatingWhatsApp: {
    enabled: true,
    label: 'WhatsApp',
    message:
      'Bonjour Résidence Hôtel Lwili, je souhaite obtenir un renseignement ou réserver une chambre à Ouagadougou.',
  },

  // Page d'accueil (/)
  homeHeroCard: {
    enabled: true,
    label: 'Réserver votre séjour',
    href: '/reservation',
  },
  homeAvailabilityLink: {
    enabled: true,
    label: 'Réserver en direct',
    href: '/reservation',
  },
  homeArchitecture: {
    enabled: true,
    label: 'Explorer les chambres & pavillons',
    href: '/chambres',
  },
  homeImmersion: {
    enabled: true,
    label: 'Voir les disponibilités',
    href: '/reservation',
  },
  homeHeritagePrimary: {
    enabled: true,
    label: 'Réserver un séjour',
    href: '/reservation',
  },
  homeHeritageSecondary: {
    enabled: true,
    label: 'Découvrir nos chambres',
    href: '/chambres',
  },
  homeGalleryRooms: {
    enabled: true,
    label: 'Voir toutes les chambres',
    href: '/chambres',
  },
  homeReviews: {
    enabled: true,
    label: 'Réserver au meilleur tarif direct',
    href: '/reservation',
  },
  homeExperience: {
    enabled: true,
    label: 'Réserver votre séjour',
    href: '/reservation',
  },

  // Pages secondaires & pied de page
  chambresHeader: {
    enabled: true,
    label: 'Choisir une chambre',
    href: '#collection-chambres',
  },
  calendrierHeader: {
    enabled: false,
    label: 'Réserver un séjour',
    href: '/reservation',
  },
  calendrierGroupWhatsApp: {
    enabled: false,
    label: 'WhatsApp Réception',
    message:
      'Bonjour Résidence Hôtel Lwili, je souhaite vérifier une disponibilité ou organiser un séjour groupe.',
  },
  servicesHeader: {
    enabled: true,
    label: 'Réserver un séjour',
    href: '/reservation',
  },
  footerBanner: {
    enabled: true,
    label: 'Réserver un séjour',
    href: '/reservation',
    secondaryEnabled: true,
    secondaryLabel: 'Découvrir les chambres',
    secondaryHref: '/chambres',
  },
}

function isArchivedPublicCalendarHref(raw: unknown): boolean {
  if (typeof raw !== 'string') return false
  const normalized = raw.trim().toLowerCase()
  return (
    normalized === '/calendrier' ||
    normalized.startsWith('/calendrier?') ||
    normalized.startsWith('/calendrier#') ||
    normalized.startsWith('/calendrier/')
  )
}

/**
 * Valide et nettoie une destination CTA :
 * autorise uniquement les routes internes `/...` (hors `/calendrier` archivé),
 * ancres `#...`, le raccourci `whatsapp`, ainsi que `https://`, `http://`, `tel:` et `mailto:`.
 */
export function sanitizeCtaHref(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 500) return fallback
  if (isArchivedPublicCalendarHref(trimmed)) return fallback
  if (trimmed === 'whatsapp') return 'whatsapp'
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed
  if (trimmed.startsWith('#') && trimmed.length > 1) return trimmed
  if (
    /^https?:\/\//i.test(trimmed) ||
    /^mailto:/i.test(trimmed) ||
    /^tel:/i.test(trimmed)
  ) {
    return trimmed
  }
  return fallback
}

function sanitizeCtaText(
  raw: unknown,
  fallback: string,
  maxLength = 90,
): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim().replace(/\s+/g, ' ')
  if (!trimmed) return fallback
  return trimmed.slice(0, maxLength)
}

function sanitizeCtaMessage(
  raw: unknown,
  fallback: string,
  maxLength = 320,
): string {
  if (typeof raw !== 'string') return fallback
  const trimmed = raw.trim()
  if (!trimmed) return fallback
  return trimmed.slice(0, maxLength)
}

function normalizeSlot(
  raw: unknown,
  fallback: VitrineCtaSlot,
): VitrineCtaSlot {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const rec = raw as Record<string, unknown>
  const wasArchivedCalendar = isArchivedPublicCalendarHref(rec.href)
  const sanitizedLabel = sanitizeCtaText(rec.label, fallback.label, 80)
  return {
    enabled: typeof rec.enabled === 'boolean' ? rec.enabled : fallback.enabled,
    label:
      wasArchivedCalendar && /calendrier/i.test(sanitizedLabel)
        ? fallback.label
        : sanitizedLabel,
    href: sanitizeCtaHref(rec.href, fallback.href),
  }
}

function normalizeWhatsAppSlot(
  raw: unknown,
  fallback: VitrineWhatsAppCtaSlot,
): VitrineWhatsAppCtaSlot {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const rec = raw as Record<string, unknown>
  return {
    enabled: typeof rec.enabled === 'boolean' ? rec.enabled : fallback.enabled,
    label: sanitizeCtaText(rec.label, fallback.label, 60),
    message: sanitizeCtaMessage(rec.message, fallback.message, 320),
  }
}

function normalizeFooterSlot(
  raw: unknown,
  fallback: VitrineFooterCtaSlot,
): VitrineFooterCtaSlot {
  if (!raw || typeof raw !== 'object') return { ...fallback }
  const rec = raw as Record<string, unknown>
  const primaryWasCalendar = isArchivedPublicCalendarHref(rec.href)
  const secondaryWasCalendar = isArchivedPublicCalendarHref(rec.secondaryHref)
  const primaryLabel = sanitizeCtaText(rec.label, fallback.label, 80)
  const secondaryLabel = sanitizeCtaText(
    rec.secondaryLabel,
    fallback.secondaryLabel,
    80,
  )
  return {
    enabled: typeof rec.enabled === 'boolean' ? rec.enabled : fallback.enabled,
    label:
      primaryWasCalendar && /calendrier/i.test(primaryLabel)
        ? fallback.label
        : primaryLabel,
    href: sanitizeCtaHref(rec.href, fallback.href),
    secondaryEnabled:
      typeof rec.secondaryEnabled === 'boolean'
        ? rec.secondaryEnabled
        : fallback.secondaryEnabled,
    secondaryLabel:
      secondaryWasCalendar && /calendrier/i.test(secondaryLabel)
        ? fallback.secondaryLabel
        : secondaryLabel,
    secondaryHref: sanitizeCtaHref(rec.secondaryHref, fallback.secondaryHref),
  }
}

/**
 * Fusionne un objet ou JSON brut avec les valeurs par défaut complètes.
 * Garantit que chaque emplacement CTA de la vitrine est toujours valide.
 */
export function normalizeVitrineCtaConfig(input: unknown): VitrineCtaConfig {
  let parsed: unknown = input
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return cloneDefaultVitrineCtaConfig()
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      return cloneDefaultVitrineCtaConfig()
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return cloneDefaultVitrineCtaConfig()
  }

  const rec = parsed as Record<string, unknown>
  const d = DEFAULT_VITRINE_CTA_CONFIG

  return {
    navbarDesktop: normalizeSlot(rec.navbarDesktop, d.navbarDesktop),
    navbarMobile: normalizeSlot(rec.navbarMobile, d.navbarMobile),
    floatingWhatsApp: normalizeWhatsAppSlot(
      rec.floatingWhatsApp,
      d.floatingWhatsApp,
    ),
    homeHeroCard: normalizeSlot(rec.homeHeroCard, d.homeHeroCard),
    homeAvailabilityLink: normalizeSlot(
      rec.homeAvailabilityLink,
      d.homeAvailabilityLink,
    ),
    homeArchitecture: normalizeSlot(rec.homeArchitecture, d.homeArchitecture),
    homeImmersion: normalizeSlot(rec.homeImmersion, d.homeImmersion),
    homeHeritagePrimary: normalizeSlot(
      rec.homeHeritagePrimary,
      d.homeHeritagePrimary,
    ),
    homeHeritageSecondary: normalizeSlot(
      rec.homeHeritageSecondary,
      d.homeHeritageSecondary,
    ),
    homeGalleryRooms: normalizeSlot(rec.homeGalleryRooms, d.homeGalleryRooms),
    homeReviews: normalizeSlot(rec.homeReviews, d.homeReviews),
    homeExperience: normalizeSlot(rec.homeExperience, d.homeExperience),
    chambresHeader: normalizeSlot(rec.chambresHeader, d.chambresHeader),
    calendrierHeader: normalizeSlot(rec.calendrierHeader, d.calendrierHeader),
    calendrierGroupWhatsApp: normalizeWhatsAppSlot(
      rec.calendrierGroupWhatsApp,
      d.calendrierGroupWhatsApp,
    ),
    servicesHeader: normalizeSlot(rec.servicesHeader, d.servicesHeader),
    footerBanner: normalizeFooterSlot(rec.footerBanner, d.footerBanner),
  }
}

export function cloneDefaultVitrineCtaConfig(): VitrineCtaConfig {
  return normalizeVitrineCtaConfig({})
}

export function serializeVitrineCtaConfig(config: VitrineCtaConfig): string {
  return JSON.stringify(normalizeVitrineCtaConfig(config))
}

/**
 * Résout la destination finale d'un CTA (transforme `whatsapp` en URL `wa.me` avec le numéro live).
 */
export function resolveCtaHref(
  href: string,
  whatsappPhone: string,
  defaultWhatsAppMessage = DEFAULT_VITRINE_CTA_CONFIG.floatingWhatsApp.message,
): { href: string; isExternal: boolean; isInternalRoute: boolean } {
  const clean = sanitizeCtaHref(href, '/reservation')
  if (clean === 'whatsapp') {
    return {
      href: buildWhatsAppUrl(defaultWhatsAppMessage, whatsappPhone),
      isExternal: true,
      isInternalRoute: false,
    }
  }
  if (clean.startsWith('/')) {
    return { href: clean, isExternal: false, isInternalRoute: true }
  }
  if (clean.startsWith('#')) {
    return { href: clean, isExternal: false, isInternalRoute: false }
  }
  return {
    href: clean,
    isExternal: /^https?:\/\//i.test(clean),
    isInternalRoute: false,
  }
}

/**
 * Applique un preset stratégique en 1 clic dans Admin → Paramètres.
 */
export function buildVitrineCtaPreset(
  preset: VitrineCtaPresetKey,
): VitrineCtaConfig {
  const base = cloneDefaultVitrineCtaConfig()
  if (preset === 'optimized') {
    return base
  }
  if (preset === 'catalog') {
    return {
      ...base,
      navbarDesktop: { ...base.navbarDesktop, href: '/chambres' },
      navbarMobile: { ...base.navbarMobile, href: '/chambres' },
      homeHeroCard: { ...base.homeHeroCard, href: '/chambres' },
      homeHeritagePrimary: {
        ...base.homeHeritagePrimary,
        label: 'Découvrir nos chambres',
        href: '/chambres',
      },
      homeHeritageSecondary: {
        ...base.homeHeritageSecondary,
        label: 'Réserver en direct',
        href: '/reservation',
      },
      homeReviews: { ...base.homeReviews, href: '/chambres' },
      homeExperience: { ...base.homeExperience, href: '/chambres' },
      servicesHeader: { ...base.servicesHeader, href: '/chambres' },
      footerBanner: {
        ...base.footerBanner,
        href: '/chambres',
        secondaryLabel: 'Réserver en direct',
        secondaryHref: '/reservation',
      },
    }
  }
  // preset === 'whatsapp'
  return {
    ...base,
    navbarDesktop: {
      ...base.navbarDesktop,
      label: 'Réserver sur WhatsApp',
      href: 'whatsapp',
    },
    navbarMobile: {
      ...base.navbarMobile,
      label: 'Réserver via WhatsApp',
      href: 'whatsapp',
    },
    homeHeroCard: {
      ...base.homeHeroCard,
      label: 'Réserver sur WhatsApp',
      href: 'whatsapp',
    },
    homeHeritagePrimary: {
      ...base.homeHeritagePrimary,
      label: 'Réserver sur WhatsApp',
      href: 'whatsapp',
    },
    homeHeritageSecondary: {
      ...base.homeHeritageSecondary,
      label: 'Réserver en ligne',
      href: '/reservation',
    },
    homeReviews: {
      ...base.homeReviews,
      label: 'Écrire à la réception',
      href: 'whatsapp',
    },
    homeExperience: {
      ...base.homeExperience,
      label: 'Réserver sur WhatsApp',
      href: 'whatsapp',
    },
    servicesHeader: {
      ...base.servicesHeader,
      label: 'Contacter sur WhatsApp',
      href: 'whatsapp',
    },
    footerBanner: {
      ...base.footerBanner,
      label: 'Réserver sur WhatsApp',
      href: 'whatsapp',
      secondaryEnabled: true,
      secondaryLabel: 'Réserver en ligne',
      secondaryHref: '/reservation',
    },
  }
}
