import type { Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'

export async function recordAuditLog(
  ctx: MutationCtx,
  entry: {
    hotelId: Id<'hotels'>
    actorUserId?: Id<'users'>
    entityType: string
    entityId: string
    action: string
    before?: unknown
    after?: unknown
  },
): Promise<void> {
  await ctx.db.insert('auditLogs', {
    hotelId: entry.hotelId,
    actorUserId: entry.actorUserId,
    entityType: entry.entityType,
    entityId: entry.entityId,
    action: entry.action,
    beforeJson:
      entry.before !== undefined ? JSON.stringify(entry.before) : undefined,
    afterJson:
      entry.after !== undefined ? JSON.stringify(entry.after) : undefined,
    createdAt: Date.now(),
  })
}
