import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'

/**
 * Limitation de débit simple côté serveur Convex pour protéger les formulaires publics
 * sans compte (tunnel de réservation, lookup /ma-reservation) contre le spam.
 */
export async function enforceRateLimit(
  ctx: MutationCtx,
  params: {
    key: string
    maxRequests: number
    windowMs: number
  },
): Promise<void> {
  const now = Date.now()
  const existing = await ctx.db
    .query('rateLimits')
    .withIndex('by_key', (q) => q.eq('key', params.key))
    .unique()

  if (!existing) {
    await ctx.db.insert('rateLimits', {
      key: params.key,
      windowStart: now,
      count: 1,
    })
    return
  }

  if (now - existing.windowStart >= params.windowMs) {
    await ctx.db.patch(existing._id, {
      windowStart: now,
      count: 1,
    })
    return
  }

  if (existing.count >= params.maxRequests) {
    throw new ConvexError(
      'Trop de tentatives en peu de temps. Merci de patienter quelques minutes avant de réessayer.',
    )
  }

  await ctx.db.patch(existing._id, {
    count: existing.count + 1,
  })
}
