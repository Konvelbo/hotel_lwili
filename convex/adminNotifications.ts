import { v } from 'convex/values'
import { query } from './_generated/server'
import { requireHotelRole } from './lib/auth'
import {
  formatAuditLogNotification,
  type FormattedAdminNotification,
} from './lib/adminNotificationFormatter'

/**
 * Flux temps réel des événements importants enregistrés pour un établissement
 * (nouvelles réservations, annulations, arrivées tardives, messages visiteurs,
 * paiements, statuts, blocages, chambres, équipe et sécurité).
 *
 * Strictement protégé par rôle actif sur CET hôtel. Les événements sensibles de
 * direction/sécurité (`managerOnly`) ne sont jamais renvoyés aux réceptionnistes.
 */
export const listRecentEvents = query({
  args: {
    hotelId: v.id('hotels'),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { role } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const isManagerOrSuper = role === 'manager' || role === 'super_admin'
    const safeLimit = Math.min(Math.max(Math.round(args.limit ?? 25), 5), 40)

    const rawLogs = await ctx.db
      .query('auditLogs')
      .withIndex('by_hotel', (q) => q.eq('hotelId', args.hotelId))
      .order('desc')
      .take(safeLimit * 2)

    const actorIds = Array.from(
      new Set(
        rawLogs
          .map((log) => log.actorUserId)
          .filter((id): id is NonNullable<typeof id> => Boolean(id)),
      ),
    )

    const actorDocs = await Promise.all(actorIds.map((id) => ctx.db.get(id)))
    const actorNameById = new Map<string, string>()
    for (const doc of actorDocs) {
      if (doc) {
        actorNameById.set(doc._id, doc.fullName)
      }
    }

    const events: FormattedAdminNotification[] = []

    for (const log of rawLogs) {
      const actorName = log.actorUserId
        ? actorNameById.get(log.actorUserId)
        : undefined
      const formatted = formatAuditLogNotification({
        id: log._id,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        beforeJson: log.beforeJson,
        afterJson: log.afterJson,
        actorName,
        createdAt: log.createdAt,
      })

      if (!formatted) continue
      if (formatted.managerOnly && !isManagerOrSuper) continue

      events.push(formatted)
      if (events.length >= safeLimit) break
    }

    return { events }
  },
})
