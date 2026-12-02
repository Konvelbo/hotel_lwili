import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

/**
 * Vérifie toutes les heures si l'adresse secrète `/$portalSlug/admin` d'un hôtel
 * a dépassé 7 jours. Le cas échéant, génère une nouvelle URL (l'ancienne renvoie 404)
 * et l'envoie uniquement par email au propriétaire via Resend.
 */
crons.interval(
  'rotate expired 7-day admin portal urls',
  { hours: 1 },
  internal.team.rotateExpiredAdminPortals,
)

/**
 * Vérifie toutes les heures (fuseau Africa/Ouagadougou UTC+0) les arrivées manquées :
 * - envoie la relance email au client pendant le jour de grâce (J+1),
 * - clôture en `no_show` et libère les nuits restantes en fin de délai sans réponse.
 */
crons.interval(
  'process overdue check-ins and no-shows',
  { hours: 1 },
  internal.bookings.processOverdueCheckIns,
)

export default crons
