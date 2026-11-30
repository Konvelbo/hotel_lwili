/**
 * État léger en mémoire (cycle de vie SPA) pour le rideau d'ouverture de la page d'accueil.
 *
 * - Premier chargement ou réactualisation (F5) sur `/` :
 *   `introCompletedInApp` vaut `false` → le rideau d'ouverture s'affiche.
 * - Après ouverture du rideau, ou après visite d'une autre page (`/chambres`, `/reservation`)
 *   puis retour vers `/` :
 *   `introCompletedInApp` vaut `true` → on arrive directement sur la page d'accueil ouverte.
 */
let introCompletedInApp = false

export function markIntroCompleted(): void {
  introCompletedInApp = true
}

export function isIntroCompleted(): boolean {
  if (typeof window === 'undefined') return false
  if (window.location.search.includes('opened=1')) return true
  return introCompletedInApp
}
