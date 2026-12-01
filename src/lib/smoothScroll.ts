import type Lenis from 'lenis'

export type SmoothScrollListener = (scrollY: number, velocity: number) => void

const listeners = new Set<SmoothScrollListener>()
let activeLenis: Lenis | null = null
let lastKnownScroll = 0
let lastKnownVelocity = 0

export function registerLenisInstance(instance: Lenis | null) {
  activeLenis = instance
  if (typeof window !== 'undefined') {
    const win = window as unknown as { __lenis?: Lenis }
    if (instance) {
      win.__lenis = instance
    } else {
      delete win.__lenis
    }
  }
}

export function getLenisInstance(): Lenis | null {
  return activeLenis
}

export function emitSmoothScroll(scrollY: number, velocity = 0) {
  lastKnownScroll = scrollY
  lastKnownVelocity = velocity
  for (const listener of listeners) {
    listener(scrollY, velocity)
  }
}

export function getCurrentScrollY(): number {
  if (activeLenis) return activeLenis.scroll
  if (typeof window !== 'undefined') {
    return window.scrollY || document.documentElement.scrollTop || 0
  }
  return lastKnownScroll
}

export function getLastScrollVelocity(): number {
  return lastKnownVelocity
}

/**
 * S'abonne aux mises à jour de défilement synchronisées sur la même frame que Lenis + GSAP.
 * Inclut un repli automatique sur l'événement natif `scroll` (pages admin ou mobile natif).
 */
export function subscribeSmoothScroll(
  listener: SmoothScrollListener,
): () => void {
  listeners.add(listener)

  let pendingRaf: number | null = null
  const onNativeScroll = () => {
    // Quand Lenis est actif, il émet déjà synchronisé sur la frame GSAP
    if (activeLenis) return
    if (pendingRaf !== null) return
    pendingRaf = requestAnimationFrame(() => {
      pendingRaf = null
      const y = window.scrollY || document.documentElement.scrollTop || 0
      lastKnownScroll = y
      listener(y, 0)
    })
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', onNativeScroll, { passive: true })
  }

  return () => {
    listeners.delete(listener)
    if (pendingRaf !== null) {
      cancelAnimationFrame(pendingRaf)
      pendingRaf = null
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', onNativeScroll)
    }
  }
}
