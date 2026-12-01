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
      'Votre compte n’est associé à aucun hôtel. Accédez via le lien actif transmis par la direction.',
    )
  }

  return user
}

/**
 * Vérifie que l'utilisateur connecté possède l'un des rôles requis pour CET hôtel précis
 * (isolation SaaS multi-hôtels stricte sur `hotelId`) et que son accès est actif (`isActive`).
 * Le blocage de la porte d'entrée repose sur la rotation 7 jours de `/$portalSlug/admin` (404 sinon)
 * + ce contrôle temps réel côté serveur (coupure immédiate si un employé est bloqué).
 */
export async function requireHotelRole(
  ctx: AuthCtx,
  hotelId: Id<'hotels'>,
  allowedRoles: readonly AppRole[],
): Promise<{
  user: Doc<'users'>
  role: AppRole
  membership?: Doc<'memberships'>
}> {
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

  return { user, role: membership.role, membership }
}

/**
 * Résout un hôtel à partir de son préfixe secret actif `/$portalSlug/admin`.
 * Retourne `null` si le préfixe est inconnu, expiré ou remplacé → déclenche une 404 neutre.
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
