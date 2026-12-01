import { useEffect, useRef } from 'react'
import { useRouterState } from '@tanstack/react-router'
import Lenis from 'lenis'
import gsap from 'gsap'
import {
  emitSmoothScroll,
  registerLenisInstance,
} from '@/lib/smoothScroll'

/**
 * Moteur global de défilement ultra-fluide pour toutes les pages publiques :
 * - Utilise Lenis moderne synchronisé directement sur `gsap.ticker` (1 seule boucle rAF unifiée
 *   pour Lenis + Navbar + Hero + ZoomParallax + Avis 3D + Galerie + Footer → zéro dérive de frame).
 * - Désactivé automatiquement sur l'espace d'administration (`/admin`).
 * - Respecte le rideau d'ouverture (`[data-curtain-container="true"]`) et les conteneurs
 *   défilables internes (`data-lenis-prevent`).
 */
export function SmoothScrollManager() {
  const { pathname, hash } = useRouterState({
    select: (s) => ({
      pathname: s.location.pathname,
      hash: s.location.hash,
    }),
  })
  const isAdminRoute = pathname.includes('/admin')
  const lenisRef = useRef<Lenis | null>(null)
  const prevPathRef = useRef(pathname)

  useEffect(() => {
    if (typeof window === 'undefined' || isAdminRoute) {
      return
    }

    // Recommandation officielle Lenis + GSAP : lagSmoothing(0) évite tout décalage d'horloge / micro-saccade au scroll
    gsap.ticker.lagSmoothing(0)

    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.35,
      syncTouch: false, // Conserve l'inertie matérielle 120Hz native sur mobile tactile
      autoRaf: false, // Piloté directement par gsap.ticker
      prevent: (node) => Boolean(node.closest('[data-lenis-prevent]')),
    })

    lenisRef.current = lenis
    registerLenisInstance(lenis)

    // Si le rideau d'ouverture est présent à l'arrivée sur `/`, verrouille Lenis immédiatement
    const hasCurtain = Boolean(
      document.querySelector('[data-curtain-container="true"]'),
    )
    if (hasCurtain) {
      lenis.scrollTo(0, { immediate: true })
      lenis.stop()
    }

    const onLenisScroll = ({
      scroll,
      velocity,
    }: {
      scroll: number
      velocity: number
    }) => {
      emitSmoothScroll(scroll, velocity)
    }
    lenis.on('scroll', onLenisScroll)

    const updateLenis = (time: number) => {
      if (document.hidden) return
      lenis.raf(time * 1000)
    }

    gsap.ticker.add(updateLenis)

    const handleVisibility = () => {
      if (!document.hidden) {
        lenis.resize()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      gsap.ticker.remove(updateLenis)
      lenis.off('scroll', onLenisScroll)
      lenis.destroy()
      if (lenisRef.current === lenis) {
        lenisRef.current = null
      }
      registerLenisInstance(null)
    }
  }, [isAdminRoute])

  // Synchronise Lenis lors des changements de page SPA + défilement fluide vers les ancres (#section)
  useEffect(() => {
    const lenis = lenisRef.current
    if (!lenis) return

    const pathChanged = prevPathRef.current !== pathname
    prevPathRef.current = pathname

    const cleanHash = (hash || window.location.hash || '').replace(/^#/, '')
    const hasCurtain = Boolean(
      document.querySelector('[data-curtain-container="true"]'),
    )

    if (hasCurtain) {
      lenis.stop()
      return
    }

    lenis.start()

    if (cleanHash) {
      let raf2 = 0
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          lenis.resize()
          const target = document.getElementById(cleanHash)
          if (target) {
            lenis.scrollTo(target, { offset: -72, duration: 0.75 })
          }
        })
      })
      return () => {
        cancelAnimationFrame(raf1)
        cancelAnimationFrame(raf2)
      }
    }

    if (pathChanged) {
      lenis.scrollTo(0, { immediate: true, force: true })
      window.scrollTo(0, 0)
      emitSmoothScroll(0, 0)
      const rafId = requestAnimationFrame(() => {
        lenis.resize()
      })
      return () => cancelAnimationFrame(rafId)
    }
  }, [pathname, hash])

  return null
}
