import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

/**
 * Page 404 standard renvoyée dès qu'un préfixe `/$portalSlug/admin` est inconnu
 * ou révoqué — ne donne aucun indice sur l'existence d'un espace d'administration.
 */
export function AdminPortalNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf8f5] px-6 text-center font-sans text-[#181513]">
      <span className="text-xs font-medium uppercase tracking-[0.2em] text-stone-400">
        Erreur 404
      </span>
      <h1 className="mt-3 font-serif text-4xl font-normal text-[#181513] sm:text-5xl">
        Page introuvable
      </h1>
      <p className="mt-3 max-w-md text-sm text-stone-600">
        La page demandée n’existe pas ou a été déplacée.
      </p>
      <div className="mt-8">
        <Button asChild variant="default">
          <Link to="/">Retour à l’accueil</Link>
        </Button>
      </div>
    </div>
  )
}
