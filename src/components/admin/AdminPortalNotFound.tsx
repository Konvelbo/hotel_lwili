import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Page 404 neutre renvoyée dès qu'une adresse `/$portalSlug/admin` est inconnue,
 * expirée (après rotation de 7 jours) ou révoquée — aucun indice sur l'existence d'un espace admin.
 */
export function AdminPortalNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#faf8f5] px-6 py-16 text-center font-sans text-[#181513]">
      <div className="w-full max-w-md border border-stone-200 bg-white px-8 py-12">
        <p className="font-serif text-5xl font-normal tracking-[-0.02em] text-[#b45309] tabular-nums">
          404
        </p>
        <div className="mx-auto my-5 h-px w-12 bg-stone-300" />
        <h1 className="font-serif text-3xl font-normal tracking-[-0.015em] text-[#181513] text-balance">
          Page introuvable
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#57534e]">
          La page demandée n’existe pas, a expiré ou a été déplacée.
        </p>
        <div className="mt-8">
          <Button asChild className="h-11 px-6" variant="default">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              <span>Retour à l’accueil</span>
            </Link>
          </Button>
        </div>
      </div>
    </main>
  )
}
