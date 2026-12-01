import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

/**
 * Vérifie toutes les heures si le code de sécurité hebdomadaire (7 jours) d'un hôtel
 * a expiré. Le cas échéant, génère un nouveau code et l'envoie uniquement par email
 * au propriétaire / chef d'entreprise via Resend.
 */
crons.interval(
  'rotate expired weekly admin security codes',
  { hours: 1 },
  internal.team.rotateExpiredWeeklyCodes,
)

export default crons
