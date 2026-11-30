import { useRouterState } from '@tanstack/react-router'
import { MessageCircle } from 'lucide-react'
import { buildWhatsAppUrl } from '@/lib/whatsapp'

/**
 * Bouton WhatsApp flottant discret en bas à gauche (0px strict `rounded-none`, cible ≥ 44×44px).
 * Masqué automatiquement sur toute route d'administration.
 */
export function FloatingWhatsAppButton() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  // Ne jamais afficher sur l'espace de gestion discret
  if (pathname.includes('/admin')) {
    return null
  }

  const href = buildWhatsAppUrl(
    'Bonjour Résidence Hôtel Lwili, je souhaite obtenir un renseignement ou réserver une chambre à Ouagadougou.',
  )

  return (
    <a
      aria-label="Contacter la réception Hôtel Lwili sur WhatsApp"
      className="group fixed left-5 bottom-5 z-40 inline-flex h-11 min-w-11 items-center justify-center gap-2.5 rounded-none border border-emerald-700 bg-emerald-700 px-3.5 sm:px-4 font-sans text-xs font-medium uppercase tracking-[0.12em] text-white shadow-xl transition-colors duration-200 hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      <MessageCircle className="h-4 w-4 shrink-0" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  )
}
