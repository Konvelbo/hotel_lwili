import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx, QueryCtx } from '../_generated/server'

export type AppRole = 'receptionist' | 'manager' | 'super_admin'

type AuthCtx = QueryCtx | MutationCtx

/**
 * Vérifie l'identité Clerk côté serveur et retourne l'utilisateur applicatif.
 * Ne fait jamais confiance au client.
 */
export async function requireAuthenticatedUser(
  ctx: AuthCtx,
): Promise<Doc<'users'>> {
  const identity = await ctx.auth.getUserIdentity()
  if (!identity) {
    throw new Error('Authentification requise. Veuillez vous connecter.')
  }

  const user = await ctx.db
    .query('users')
    .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
    .unique()

  if (!user) {
    throw new Error(
      'Votre compte n’est associé à aucun hôtel. Contactez le gérant ou le support.',
    )
  }

  return user
}

/**
 * Vérifie que l'utilisateur connecté possède l'un des rôles requis pour CET hôtel précis
 * (isolation SaaS multi-hôtels stricte sur `hotelId`).
 */
export async function requireHotelRole(
  ctx: AuthCtx,
  hotelId: Id<'hotels'>,
  allowedRoles: readonly AppRole[],
): Promise<{ user: Doc<'users'>; role: AppRole }> {
  const user = await requireAuthenticatedUser(ctx)

  if (user.isSuperAdmin) {
    return { user, role: 'super_admin' }
  }

  const membership = await ctx.db
    .query('memberships')
    .withIndex('by_hotel_user', (q) =>
      q.eq('hotelId', hotelId).eq('userId', user._id),
    )
    .unique()

  if (!membership || !membership.isActive) {
    throw new Error('Accès refusé à cet établissement.')
  }

  if (!allowedRoles.includes(membership.role)) {
    throw new Error(
      'Droits insuffisants pour effectuer cette action sur cet établissement.',
    )
  }

  return { user, role: membership.role }
}

/**
 * Résout un hôtel à partir de son préfixe secret admin (Variante B : `/$portalSlug/admin`).
 * Retourne `null` si le préfixe est inconnu ou inactif (permettant d'afficher une 404 propre).
 */
export async function resolveHotelByAdminPortalSlug(
  ctx: AuthCtx,
  portalSlug: string,
): Promise<Doc<'hotels'> | null> {
  const normalized = portalSlug.trim().toLowerCase()
  if (!normalized || normalized === 'admin') return null

  const hotel = await ctx.db
    .query('hotels')
    .withIndex('by_admin_portal_slug', (q) =>
      q.eq('adminPortalSlug', normalized),
    )
    .unique()

  if (!hotel || !hotel.isActive) return null
  return hotel
}
