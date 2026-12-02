import { describe, expect, it } from 'vitest'
import {
  DEFAULT_VITRINE_CTA_CONFIG,
  buildVitrineCtaPreset,
  normalizeVitrineCtaConfig,
  resolveCtaHref,
  sanitizeCtaHref,
  serializeVitrineCtaConfig,
} from '@/lib/cta-config'

describe('Configuration CTA vitrine Lwili', () => {
  it('applique par défaut le parcours optimisé (/reservation, /chambres)', () => {
    const config = normalizeVitrineCtaConfig(undefined)
    expect(config.navbarDesktop.href).toBe('/reservation')
    expect(config.navbarMobile.href).toBe('/reservation')
    expect(config.homeHeroCard.href).toBe('/reservation')
    expect(config.homeAvailabilityLink.href).toBe('/reservation')
    expect(config.homeArchitecture.href).toBe('/chambres')
    expect(config.homeImmersion.href).toBe('/reservation')
    expect(config.homeHeritagePrimary.href).toBe('/reservation')
    expect(config.homeHeritageSecondary.href).toBe('/chambres')
    expect(config.homeGalleryRooms.href).toBe('/chambres')
    expect(config.homeReviews.href).toBe('/reservation')
    expect(config.homeExperience.href).toBe('/reservation')
    expect(config.chambresHeader.href).toBe('#collection-chambres')
    expect(config.calendrierHeader.enabled).toBe(false)
    expect(config.servicesHeader.href).toBe('/reservation')
    expect(config.footerBanner.href).toBe('/reservation')
    expect(config.footerBanner.secondaryHref).toBe('/chambres')
  })

  it('redirige les anciens CTA /calendrier vers leur destination de repli', () => {
    const legacy = JSON.stringify({
      homeAvailabilityLink: {
        enabled: true,
        label: 'Ouvrir le calendrier mensuel',
        href: '/calendrier',
      },
      homeImmersion: {
        enabled: true,
        label: 'Voir les disponibilités',
        href: '/calendrier?chambre=suite-1',
      },
    })
    const normalized = normalizeVitrineCtaConfig(legacy)
    expect(normalized.homeAvailabilityLink.href).toBe('/reservation')
    expect(normalized.homeAvailabilityLink.label).toBe('Réserver en direct')
    expect(normalized.homeImmersion.href).toBe('/reservation')
    expect(normalized.homeImmersion.label).toBe('Voir les disponibilités')
  })

  it('fusionne proprement un JSON partiel ou malformé sans casser les autres emplacements', () => {
    const partial = JSON.stringify({
      navbarDesktop: { enabled: true, label: 'Réserver vite', href: '/chambres' },
      floatingWhatsApp: { enabled: false, label: 'WA', message: 'Test' },
    })
    const merged = normalizeVitrineCtaConfig(partial)
    expect(merged.navbarDesktop.label).toBe('Réserver vite')
    expect(merged.navbarDesktop.href).toBe('/chambres')
    expect(merged.floatingWhatsApp.enabled).toBe(false)
    expect(merged.homeHeroCard).toEqual(DEFAULT_VITRINE_CTA_CONFIG.homeHeroCard)
    expect(merged.footerBanner).toEqual(DEFAULT_VITRINE_CTA_CONFIG.footerBanner)

    const fallback = normalizeVitrineCtaConfig('{not valid json')
    expect(fallback).toEqual(DEFAULT_VITRINE_CTA_CONFIG)
  })

  it('bloque les URLs dangereuses (javascript:, data:, //evil) et accepte routes, ancres, whatsapp et https', () => {
    expect(sanitizeCtaHref('javascript:alert(1)', '/reservation')).toBe(
      '/reservation',
    )
    expect(sanitizeCtaHref('data:text/html,hi', '/reservation')).toBe(
      '/reservation',
    )
    expect(sanitizeCtaHref('//evil.example/x', '/reservation')).toBe(
      '/reservation',
    )
    expect(sanitizeCtaHref('/calendrier', '/reservation')).toBe('/reservation')
    expect(sanitizeCtaHref('/chambres', '/reservation')).toBe('/chambres')
    expect(sanitizeCtaHref('#collection-chambres', '/reservation')).toBe(
      '#collection-chambres',
    )
    expect(sanitizeCtaHref('whatsapp', '/reservation')).toBe('whatsapp')
    expect(sanitizeCtaHref('https://hotellwili.bf/promo', '/reservation')).toBe(
      'https://hotellwili.bf/promo',
    )
    expect(sanitizeCtaHref('tel:+22670112233', '/reservation')).toBe(
      'tel:+22670112233',
    )
  })

  it('résout le raccourci whatsapp avec le numéro live de l’hôtel', () => {
    const resolved = resolveCtaHref(
      'whatsapp',
      '+226 70 12 34 56',
      'Bonjour Lwili !',
    )
    expect(resolved.isExternal).toBe(true)
    expect(resolved.isInternalRoute).toBe(false)
    expect(resolved.href).toBe(
      'https://wa.me/22670123456?text=Bonjour%20Lwili%20!',
    )

    const internal = resolveCtaHref('/reservation', '+22670123456')
    expect(internal.isInternalRoute).toBe(true)
    expect(internal.isExternal).toBe(false)

    const anchor = resolveCtaHref('#collection-chambres', '+22670123456')
    expect(anchor.isInternalRoute).toBe(false)
    expect(anchor.isExternal).toBe(false)
  })

  it('génère et sérialise fidèlement les 3 modèles stratégiques', () => {
    const catalog = buildVitrineCtaPreset('catalog')
    expect(catalog.navbarDesktop.href).toBe('/chambres')
    expect(catalog.footerBanner.href).toBe('/chambres')

    const wa = buildVitrineCtaPreset('whatsapp')
    expect(wa.navbarDesktop.href).toBe('whatsapp')
    expect(wa.homeHeroCard.href).toBe('whatsapp')
    expect(wa.footerBanner.secondaryHref).toBe('/reservation')

    const roundTrip = normalizeVitrineCtaConfig(serializeVitrineCtaConfig(wa))
    expect(roundTrip).toEqual(wa)
  })
})
