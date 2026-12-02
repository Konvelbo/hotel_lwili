import { ConvexError } from 'convex/values'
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
    throw new ConvexError('Authentification requise. Veuillez vous connecter.')
  }

  const user = await ctx.db
    .query('users')
    .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
    .unique()

  if (!user) {
    throw new ConvexError(
      'Votre compte n’est associé à aucun hôtel. Saisissez le code personnel remis par la direction.',
    )
  }

  return user
}

/**
 * Vérifie que l'utilisateur connecté possède l'un des rôles requis pour CET hôtel précis
 * (isolation SaaS multi-hôtels stricte sur `hotelId`) et que son accès est actif (`isActive`).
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

  if (
    !membership ||
    !membership.isActive ||
    membership.approvalStatus === 'pending' ||
    membership.approvalStatus === 'blocked'
  ) {
    throw new ConvexError('Accès refusé à cet établissement.')
  }

  if (!allowedRoles.includes(membership.role)) {
    throw new ConvexError(
      'Droits insuffisants pour effectuer cette action sur cet établissement.',
    )
  }

  return { user, role: membership.role, membership }
}

export interface ResolvedAdminPortal {
  hotel: Doc<'hotels'>
  isGracePeriodSlug: boolean
  graceEndsAt: number | null
}

/**
 * Résout un hôtel à partir de son préfixe secret actif `/$portalSlug/admin`,
 * OU de l'ancien préfixe pendant exactement 1 heure de grâce après une rotation
 * (`previousAdminPortalValidUntil > Date.now()`).
 * Passé ce délai d'1 heure (ou pour tout préfixe inconnu) → retourne `null` (404 neutre).
 */
export async function resolveAdminPortalWithGrace(
  ctx: AuthCtx,
  portalSlug: string,
): Promise<ResolvedAdminPortal | null> {
  const normalized = portalSlug.trim().toLowerCase()
  if (!normalized || normalized === 'admin') return null

  const activeHotel = await ctx.db
    .query('hotels')
    .withIndex('by_admin_portal_slug', (q) =>
      q.eq('adminPortalSlug', normalized),
    )
    .unique()

  if (activeHotel && activeHotel.isActive) {
    return {
      hotel: activeHotel,
      isGracePeriodSlug: false,
      graceEndsAt: null,
    }
  }

  const graceHotel = await ctx.db
    .query('hotels')
    .withIndex('by_previous_admin_portal_slug', (q) =>
      q.eq('previousAdminPortalSlug', normalized),
    )
    .unique()

  if (
    graceHotel &&
    graceHotel.isActive &&
    graceHotel.previousAdminPortalValidUntil &&
    Date.now() < graceHotel.previousAdminPortalValidUntil
  ) {
    return {
      hotel: graceHotel,
      isGracePeriodSlug: true,
      graceEndsAt: graceHotel.previousAdminPortalValidUntil,
    }
  }

  return null
}

/** Raccourci retournant uniquement le document `hotels` si l'URL est active ou dans sa fenêtre d'1 h. */
export async function resolveHotelByAdminPortalSlug(
  ctx: AuthCtx,
  portalSlug: string,
): Promise<Doc<'hotels'> | null> {
  const resolved = await resolveAdminPortalWithGrace(ctx, portalSlug)
  return resolved?.hotel ?? null
}
