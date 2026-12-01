import { v } from 'convex/values'
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from './_generated/server'
import { internal } from './_generated/api'
import type { Doc } from './_generated/dataModel'
import {
  requireHotelRole,
  resolveHotelByAdminPortalSlug,
} from './lib/auth'
import { recordAuditLog } from './lib/audit'
import { enforceRateLimit } from './lib/rateLimit'
import { generateAdminPortalSlug } from './lib/booking/bookingCode'

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

function isRealEmail(email?: string | null): email is string {
  if (!email) return false
  const cleaned = email.trim().toLowerCase()
  return (
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) &&
    !cleaned.endsWith('@clerk.local')
  )
}

/** Résout l'adresse email du propriétaire/chef de l'hôtel destinataire du lien renouvelé tous les 7 jours. */
async function resolveOwnerSecurityEmail(
  ctx: QueryCtx | MutationCtx,
  hotel: Doc<'hotels'>,
): Promise<string> {
  if (isRealEmail(hotel.ownerSecurityEmail)) {
    return hotel.ownerSecurityEmail.trim()
  }

  const memberships = await ctx.db
    .query('memberships')
    .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
    .collect()

  const activeManagers = memberships
    .filter(
      (m) => m.isActive && (m.role === 'manager' || m.role === 'super_admin'),
    )
    .sort((a, b) => a.createdAt - b.createdAt)

  for (const m of activeManagers) {
    const u = await ctx.db.get(m.userId)
    if (isRealEmail(u?.email)) {
      return u.email.trim()
    }
  }

  return hotel.email.trim()
}

/**
 * Porte d'accès temps réel du portail `/$portalSlug/admin`.
 * - Si l'URL est fausse ou expirée (remplacée après 7 jours) → `invalid_portal` (affiche la 404 neutre).
 * - Si l'utilisateur a la BONNE URL et un compte actif (Propriétaire OU Employé) → `authorized` directement !
 * - Si c'est le tout premier compte créé sur l'hôtel → `needs_bootstrap` (devient Propriétaire automatiquement).
 * - Si c'est un nouvel employé arrivant via la bonne URL active → `needs_profile` (Nom + Téléphone uniquement).
 * - Si l'employé a été bloqué dans `Équipe` → `revoked` (coupure immédiate sur tous ses appareils).
 */
export const getAdminAccessState = query({
  args: { portalSlug: v.string() },
  handler: async (ctx, { portalSlug }) => {
    const hotel = await resolveHotelByAdminPortalSlug(ctx, portalSlug)
    if (!hotel) {
      return { status: 'invalid_portal' as const }
    }

    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return {
        status: 'unauthenticated' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
      }
    }

    const user = await ctx.db
      .query('users')
      .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
      .unique()

    const allHotelMemberships = await ctx.db
      .query('memberships')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
      .collect()

    // Tout premier compte sur l'hôtel → initialisation automatique en tant que Propriétaire
    if (allHotelMemberships.length === 0) {
      return {
        status: 'needs_bootstrap' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
      }
    }

    if (user?.isSuperAdmin) {
      return {
        status: 'authorized' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        role: 'super_admin' as const,
        userId: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone ?? '',
        needsEmailSync: !isRealEmail(user.email),
      }
    }

    const membership = user
      ? await ctx.db
          .query('memberships')
          .withIndex('by_hotel_user', (q) =>
            q.eq('hotelId', hotel._id).eq('userId', user._id),
          )
          .unique()
      : null

    // Nouvel employé qui vient de créer son compte sur la BONNE URL de la semaine
    if (!user || !membership) {
      return {
        status: 'needs_profile' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        prefillName: user?.fullName || identity.name || '',
        prefillEmail: isRealEmail(user?.email)
          ? user.email
          : isRealEmail(identity.email)
            ? identity.email
            : '',
        prefillPhone: user?.phone || '',
      }
    }

    // Compte bloqué par le propriétaire → coupure instantanée temps réel
    if (!membership.isActive) {
      return {
        status: 'revoked' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        memberName: user.fullName,
        revokedAt: membership.revokedAt,
      }
    }

    // Accès DIRECT pour le propriétaire ET les employés actifs qui possèdent la bonne URL !
    return {
      status: 'authorized' as const,
      hotelId: hotel._id,
      hotelName: hotel.name,
      role: membership.role,
      userId: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone ?? '',
      needsEmailSync: !isRealEmail(user.email),
    }
  },
})

/**
 * Initialise automatiquement le tout premier compte Propriétaire (`manager`) lorsque l'hôtel
 * n'a encore aucun membre enregistré, en enregistrant son vrai email Clerk.
 */
export const bootstrapFirstOwner = mutation({
  args: {
    portalSlug: v.string(),
    ownerEmail: v.optional(v.string()),
    ownerFullName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error('Authentification requise.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, args.portalSlug)
    if (!hotel) {
      throw new Error('Portail établissement invalide.')
    }

    const existingMemberships = await ctx.db
      .query('memberships')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
      .collect()

    if (existingMemberships.length > 0) {
      throw new Error('Un propriétaire est déjà configuré pour cet établissement.')
    }

    const now = Date.now()
    const resolvedEmail = isRealEmail(identity.email)
      ? identity.email.trim()
      : isRealEmail(args.ownerEmail)
        ? args.ownerEmail.trim()
        : hotel.email.trim()

    const resolvedName = (
      identity.name ||
      args.ownerFullName ||
      resolvedEmail.split('@')[0] ||
      'Propriétaire Hôtel Lwili'
    ).trim()

    let user = await ctx.db
      .query('users')
      .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
      .unique()

    if (!user) {
      const userId = await ctx.db.insert('users', {
        clerkUserId: identity.subject,
        email: resolvedEmail,
        fullName: resolvedName,
        isSuperAdmin: false,
        createdAt: now,
        updatedAt: now,
      })
      user = (await ctx.db.get(userId))!
    } else {
      await ctx.db.patch(user._id, {
        email: resolvedEmail,
        fullName: resolvedName,
        updatedAt: now,
      })
    }

    const expiresAt = hotel.adminPortalExpiresAt ?? now + SEVEN_DAYS_MS
    await ctx.db.patch(hotel._id, {
      ownerSecurityEmail: resolvedEmail,
      adminPortalExpiresAt: expiresAt,
      updatedAt: now,
    })

    await ctx.db.insert('memberships', {
      hotelId: hotel._id,
      userId: user._id,
      role: 'manager',
      isActive: true,
      lastAccessCodeHint: hotel.adminPortalSlug,
      lastCodeVerifiedAt: now,
      createdAt: now,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.notifications.sendWeeklyAdminPortalLinkEmail,
      {
        hotelId: hotel._id,
        hotelName: hotel.name,
        portalSlug: hotel.adminPortalSlug,
        recipientEmail: resolvedEmail,
        expiresAt,
        reason: 'initial_setup',
      },
    )

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'membership',
      entityId: user._id,
      action: 'bootstrap_first_owner',
      after: { email: resolvedEmail, role: 'manager' },
    })

    return { ok: true, role: 'manager' as const, ownerEmail: resolvedEmail }
  },
})

/**
 * Enregistre le profil (Nom + Téléphone + Email Clerk) d'un nouvel employé
 * qui vient de créer son compte sur la BONNE URL active de la semaine (`/$portalSlug/admin`).
 */
export const completeNewStaffProfile = mutation({
  args: {
    portalSlug: v.string(),
    fullName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error('Veuillez d’abord vous connecter à votre compte.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, args.portalSlug)
    if (!hotel) {
      throw new Error('Lien portail expiré ou introuvable.')
    }

    await enforceRateLimit(ctx, {
      key: `staff_profile:${hotel._id}:${identity.subject}`,
      maxRequests: 10,
      windowMs: 15 * 60 * 1000,
    })

    const cleanName = args.fullName.trim()
    const cleanPhone = args.phone.trim()
    if (cleanName.length < 2) {
      throw new Error('Veuillez renseigner votre nom et prénom complets.')
    }
    if (cleanPhone.replace(/[^\d]/g, '').length < 8) {
      throw new Error('Veuillez renseigner un numéro de téléphone valide.')
    }

    const now = Date.now()
    let user = await ctx.db
      .query('users')
      .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
      .unique()

    const existingMembership = user
      ? await ctx.db
          .query('memberships')
          .withIndex('by_hotel_user', (q) =>
            q.eq('hotelId', hotel._id).eq('userId', user!._id),
          )
          .unique()
      : null

    if (existingMembership && !existingMembership.isActive) {
      throw new Error(
        'Votre accès à cet établissement a été bloqué par la direction.',
      )
    }

    const resolvedEmail = isRealEmail(identity.email)
      ? identity.email.trim()
      : isRealEmail(args.email)
        ? args.email.trim()
        : isRealEmail(user?.email)
          ? user.email.trim()
          : `${identity.subject}@clerk.local`

    if (!user) {
      const userId = await ctx.db.insert('users', {
        clerkUserId: identity.subject,
        fullName: cleanName,
        email: resolvedEmail,
        phone: cleanPhone,
        isSuperAdmin: false,
        createdAt: now,
        updatedAt: now,
      })
      user = (await ctx.db.get(userId))!
    } else {
      await ctx.db.patch(user._id, {
        fullName: cleanName,
        phone: cleanPhone,
        email: resolvedEmail,
        updatedAt: now,
      })
    }

    if (!existingMembership) {
      await ctx.db.insert('memberships', {
        hotelId: hotel._id,
        userId: user._id,
        role: 'receptionist',
        isActive: true,
        lastAccessCodeHint: hotel.adminPortalSlug,
        lastCodeVerifiedAt: now,
        createdAt: now,
      })

      await recordAuditLog(ctx, {
        hotelId: hotel._id,
        actorUserId: user._id,
        entityType: 'membership',
        entityId: user._id,
        action: 'activate_staff_via_portal_url',
        after: {
          fullName: cleanName,
          email: resolvedEmail,
          phone: cleanPhone,
          role: 'receptionist',
          portalSlug: hotel.adminPortalSlug,
        },
      })
    }

    return { ok: true, role: existingMembership?.role ?? ('receptionist' as const) }
  },
})

/**
 * Synchronise automatiquement l'email/nom Clerk réel si le profil Convex contenait un placeholder `@clerk.local`.
 */
export const syncCurrentUserProfile = mutation({
  args: {
    hotelId: v.id('hotels'),
    email: v.optional(v.string()),
    fullName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user, role } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const patch: Partial<Doc<'users'>> = {}
    if (!isRealEmail(user.email) && isRealEmail(args.email)) {
      patch.email = args.email.trim()
    }
    if (
      args.fullName &&
      args.fullName.trim().length >= 2 &&
      (user.fullName === 'Gérant Hôtel Lwili' || !user.fullName.trim())
    ) {
      patch.fullName = args.fullName.trim()
    }

    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(user._id, { ...patch, updatedAt: Date.now() })
    }

    if (role === 'manager' && isRealEmail(args.email)) {
      const hotel = await ctx.db.get(args.hotelId)
      if (hotel && !isRealEmail(hotel.ownerSecurityEmail)) {
        await ctx.db.patch(hotel._id, {
          ownerSecurityEmail: args.email.trim(),
          updatedAt: Date.now(),
        })
      }
    }

    return { ok: true }
  },
})

/**
 * Vue complète de l'onglet `Équipe` (réservée au Propriétaire / Gérant).
 */
export const getTeamOverview = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new Error('Établissement introuvable.')

    const [memberships, ownerSecurityEmail, auditLogs] = await Promise.all([
      ctx.db
        .query('memberships')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect(),
      resolveOwnerSecurityEmail(ctx, hotel),
      ctx.db
        .query('auditLogs')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .order('desc')
        .take(30),
    ])

    const userIds = Array.from(new Set(memberships.map((m) => m.userId)))
    const usersList = await Promise.all(userIds.map((id) => ctx.db.get(id)))
    const userMap = new Map(
      usersList
        .filter((u): u is NonNullable<typeof u> => u !== null)
        .map((u) => [u._id, u]),
    )

    const mappedMembers = memberships
      .map((m) => {
        const u = userMap.get(m.userId)
        return {
          membershipId: m._id,
          userId: m.userId,
          fullName: u?.fullName ?? 'Membre',
          email: u?.email ?? '—',
          phone: u?.phone ?? '',
          role: m.role,
          isActive: m.isActive,
          isCurrentUser: m.userId === user._id,
          joinedPortalSlug: m.lastAccessCodeHint ?? null,
          revokedAt: m.revokedAt ?? null,
          createdAt: m.createdAt,
        }
      })
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
        if (a.role !== b.role) return a.role === 'manager' ? -1 : 1
        return a.createdAt - b.createdAt
      })

    const securityEvents = auditLogs
      .filter((log) =>
        [
          'rotate_admin_portal_slug',
          'rotate_admin_portal_slug_cron',
          'resend_admin_portal_email',
          'activate_staff_via_portal_url',
          'block_staff_member',
          'reactivate_staff_member',
          'update_staff_role',
          'update_owner_security_email',
          'bootstrap_first_owner',
        ].includes(log.action),
      )
      .slice(0, 12)
      .map((log) => {
        const actor = log.actorUserId ? userMap.get(log.actorUserId) : undefined
        return {
          id: log._id,
          action: log.action,
          actor: actor?.fullName ?? 'Système (Cron 7j)',
          createdAt: log.createdAt,
        }
      })

    const expiresAt =
      hotel.adminPortalExpiresAt ?? hotel.adminPortalRotatedAt + SEVEN_DAYS_MS

    return {
      hotelId: hotel._id,
      hotelName: hotel.name,
      adminPortalSlug: hotel.adminPortalSlug,
      adminPortalRotatedAt: hotel.adminPortalRotatedAt,
      adminPortalExpiresAt: expiresAt,
      ownerSecurityEmail,
      adminPortalEmailSentTo: hotel.adminPortalEmailSentTo ?? ownerSecurityEmail,
      adminPortalEmailSentAt: hotel.adminPortalEmailSentAt ?? null,
      adminPortalEmailStatus: hotel.adminPortalEmailStatus ?? null,
      adminPortalEmailError: hotel.adminPortalEmailError ?? null,
      currentUserId: user._id,
      members: mappedMembers,
      securityEvents,
    }
  },
})

/**
 * Régénère immédiatement l'URL secrète `/$portalSlug/admin` (nouveau cycle de 7 jours),
 * rend l'ancienne adresse immédiatement en 404, et envoie le nouveau lien uniquement au propriétaire.
 */
export const rotateWeeklyPortalSlugNow = mutation({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new Error('Établissement introuvable.')

    const now = Date.now()
    const previousSlug = hotel.adminPortalSlug
    const nextSlug = generateAdminPortalSlug(hotel.slug)
    const expiresAt = now + SEVEN_DAYS_MS
    const recipientEmail = await resolveOwnerSecurityEmail(ctx, hotel)

    await ctx.db.patch(hotel._id, {
      adminPortalSlug: nextSlug,
      adminPortalRotatedAt: now,
      adminPortalExpiresAt: expiresAt,
      adminPortalEmailSentTo: recipientEmail,
      adminPortalEmailStatus: 'queued',
      adminPortalEmailError: undefined,
      updatedAt: now,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.notifications.sendWeeklyAdminPortalLinkEmail,
      {
        hotelId: hotel._id,
        hotelName: hotel.name,
        portalSlug: nextSlug,
        recipientEmail,
        expiresAt,
        reason: 'manual_rotation',
      },
    )

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'hotel',
      entityId: hotel._id,
      action: 'rotate_admin_portal_slug',
      before: { adminPortalSlug: previousSlug },
      after: { adminPortalSlug: nextSlug, recipientEmail },
    })

    return {
      newAdminPortalSlug: nextSlug,
      expiresAt,
      emailSentTo: recipientEmail,
    }
  },
})

/**
 * Renvoie par email au propriétaire le lien actif actuel (sans changer l'URL).
 */
export const resendCurrentPortalLinkEmail = mutation({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    await enforceRateLimit(ctx, {
      key: `resend_portal_email:${hotelId}`,
      maxRequests: 4,
      windowMs: 60 * 60 * 1000,
    })

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new Error('Établissement introuvable.')

    const now = Date.now()
    const expiresAt =
      hotel.adminPortalExpiresAt ?? hotel.adminPortalRotatedAt + SEVEN_DAYS_MS
    const recipientEmail = await resolveOwnerSecurityEmail(ctx, hotel)

    await ctx.db.patch(hotel._id, {
      adminPortalEmailSentTo: recipientEmail,
      adminPortalEmailStatus: 'queued',
      adminPortalEmailError: undefined,
      updatedAt: now,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.notifications.sendWeeklyAdminPortalLinkEmail,
      {
        hotelId: hotel._id,
        hotelName: hotel.name,
        portalSlug: hotel.adminPortalSlug,
        recipientEmail,
        expiresAt,
        reason: 'owner_resend',
      },
    )

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'hotel',
      entityId: hotel._id,
      action: 'resend_admin_portal_email',
      after: { recipientEmail },
    })

    return { ok: true, emailSentTo: recipientEmail }
  },
})

/** Bloque ou réactive l'accès d'un employé en 1 clic (coupure instantanée sur tous ses appareils). */
export const setMemberActiveStatus = mutation({
  args: {
    hotelId: v.id('hotels'),
    membershipId: v.id('memberships'),
    isActive: v.boolean(),
  },
  handler: async (ctx, { hotelId, membershipId, isActive }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const target = await ctx.db.get(membershipId)
    if (!target || target.hotelId !== hotelId) {
      throw new Error('Membre introuvable pour cet établissement.')
    }

    if (target.userId === user._id && !isActive) {
      throw new Error('Vous ne pouvez pas bloquer votre propre compte propriétaire.')
    }

    if (!isActive && target.role === 'manager') {
      const hotelMembers = await ctx.db
        .query('memberships')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect()
      const otherActiveManagers = hotelMembers.filter(
        (m) => m._id !== target._id && m.isActive && m.role === 'manager',
      )
      if (otherActiveManagers.length === 0) {
        throw new Error(
          'Impossible de bloquer le dernier propriétaire/gérant actif de l’hôtel.',
        )
      }
    }

    const now = Date.now()
    await ctx.db.patch(target._id, {
      isActive,
      revokedAt: isActive ? undefined : now,
      revokedByUserId: isActive ? undefined : user._id,
    })

    const targetUser = await ctx.db.get(target.userId)
    await recordAuditLog(ctx, {
      hotelId,
      actorUserId: user._id,
      entityType: 'membership',
      entityId: target._id,
      action: isActive ? 'reactivate_staff_member' : 'block_staff_member',
      after: {
        memberName: targetUser?.fullName,
        memberEmail: targetUser?.email,
        isActive,
      },
    })

    return { ok: true }
  },
})

/** Modifie le rôle d'un employé (`receptionist` ↔ `manager`). */
export const updateMemberRole = mutation({
  args: {
    hotelId: v.id('hotels'),
    membershipId: v.id('memberships'),
    role: v.union(v.literal('receptionist'), v.literal('manager')),
  },
  handler: async (ctx, { hotelId, membershipId, role }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const target = await ctx.db.get(membershipId)
    if (!target || target.hotelId !== hotelId) {
      throw new Error('Membre introuvable pour cet établissement.')
    }

    if (target.userId === user._id && role !== 'manager') {
      throw new Error(
        'Vous ne pouvez pas retirer vos propres droits de propriétaire.',
      )
    }

    if (target.role === 'manager' && role !== 'manager') {
      const hotelMembers = await ctx.db
        .query('memberships')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
        .collect()
      const otherActiveManagers = hotelMembers.filter(
        (m) => m._id !== target._id && m.isActive && m.role === 'manager',
      )
      if (otherActiveManagers.length === 0) {
        throw new Error(
          'Au moins un propriétaire/gérant actif doit rester configuré.',
        )
      }
    }

    await ctx.db.patch(target._id, { role })

    const targetUser = await ctx.db.get(target.userId)
    await recordAuditLog(ctx, {
      hotelId,
      actorUserId: user._id,
      entityType: 'membership',
      entityId: target._id,
      action: 'update_staff_role',
      before: { role: target.role },
      after: { role, memberName: targetUser?.fullName },
    })

    return { ok: true }
  },
})

/** Met à jour l'adresse email du propriétaire recevant automatiquement la nouvelle URL tous les 7 jours. */
export const updateOwnerSecurityEmail = mutation({
  args: {
    hotelId: v.id('hotels'),
    email: v.string(),
  },
  handler: async (ctx, { hotelId, email }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const cleaned = email.trim().toLowerCase()
    if (!isRealEmail(cleaned)) {
      throw new Error('Adresse email invalide.')
    }

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new Error('Établissement introuvable.')

    await ctx.db.patch(hotel._id, {
      ownerSecurityEmail: cleaned,
      updatedAt: Date.now(),
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'hotel',
      entityId: hotel._id,
      action: 'update_owner_security_email',
      after: { ownerSecurityEmail: cleaned },
    })

    return { ok: true, ownerSecurityEmail: cleaned }
  },
})

/**
 * Tâche planifiée Convex (exécutée toutes les heures via `crons.ts`) :
 * dès que l'URL secrète `/$portalSlug/admin` d'un hôtel arrive au bout de ses 7 jours,
 * génère automatiquement une nouvelle URL (l'ancienne renvoie 404) et l'envoie
 * UNIQUEMENT par email au propriétaire via Resend.
 */
export const rotateExpiredAdminPortals = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const hotels = await ctx.db.query('hotels').collect()
    let rotatedCount = 0

    for (const hotel of hotels) {
      if (!hotel.isActive) continue

      const memberships = await ctx.db
        .query('memberships')
        .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
        .collect()

      const hasActiveManager = memberships.some(
        (m) => m.isActive && (m.role === 'manager' || m.role === 'super_admin'),
      )
      if (!hasActiveManager) continue

      const expiresAt =
        hotel.adminPortalExpiresAt ?? hotel.adminPortalRotatedAt + SEVEN_DAYS_MS
      if (now < expiresAt) continue

      const previousSlug = hotel.adminPortalSlug
      const nextSlug = generateAdminPortalSlug(hotel.slug)
      const nextExpiresAt = now + SEVEN_DAYS_MS
      const recipientEmail = await resolveOwnerSecurityEmail(ctx, hotel)

      await ctx.db.patch(hotel._id, {
        adminPortalSlug: nextSlug,
        adminPortalRotatedAt: now,
        adminPortalExpiresAt: nextExpiresAt,
        adminPortalEmailSentTo: recipientEmail,
        adminPortalEmailStatus: 'queued',
        adminPortalEmailError: undefined,
        updatedAt: now,
      })

      await ctx.scheduler.runAfter(
        0,
        internal.notifications.sendWeeklyAdminPortalLinkEmail,
        {
          hotelId: hotel._id,
          hotelName: hotel.name,
          portalSlug: nextSlug,
          recipientEmail,
          expiresAt: nextExpiresAt,
          reason: 'weekly_cron',
        },
      )

      await recordAuditLog(ctx, {
        hotelId: hotel._id,
        entityType: 'hotel',
        entityId: hotel._id,
        action: 'rotate_admin_portal_slug_cron',
        before: { adminPortalSlug: previousSlug },
        after: { adminPortalSlug: nextSlug, recipientEmail },
      })

      rotatedCount += 1
    }

    return { rotatedCount }
  },
})

/**
 * Maintenance interne CLI : configure proprement l'email réel du propriétaire et purge
 * les données de test inutiles (anciens codes, réservations/clients/notifications de test, rateLimits)
 * tout en préservant l'établissement, les chambres, tarifs et le compte propriétaire.
 */
export const cleanupDevDatabaseAndConfigureOwner = internalMutation({
  args: {
    ownerEmail: v.string(),
    sendWelcomeLinkEmail: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const cleanEmail = args.ownerEmail.trim().toLowerCase()
    const now = Date.now()
    const expiresAt = now + SEVEN_DAYS_MS

    const hotels = await ctx.db.query('hotels').collect()
    const hotel = hotels[0]
    if (!hotel) {
      throw new Error('Aucun établissement trouvé dans Convex.')
    }

    // 1. Mettre à jour l'hôtel avec le vrai email propriétaire + fenêtre propre de 7 jours
    await ctx.db.patch(hotel._id, {
      email: cleanEmail,
      ownerSecurityEmail: cleanEmail,
      adminPortalRotatedAt: now,
      adminPortalExpiresAt: expiresAt,
      adminPortalEmailSentTo: cleanEmail,
      adminPortalEmailStatus: args.sendWelcomeLinkEmail ? 'queued' : undefined,
      adminPortalEmailError: undefined,
      updatedAt: now,
    })

    // 2. Corriger le compte propriétaire (@clerk.local → vrai email) et garder les membreships propres
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
      .collect()

    let updatedOwnerUsers = 0
    for (const m of memberships) {
      const u = await ctx.db.get(m.userId)
      if (u && (m.role === 'manager' || !isRealEmail(u.email))) {
        await ctx.db.patch(u._id, {
          email: cleanEmail,
          fullName:
            u.fullName === 'Gérant Hôtel Lwili'
              ? 'Propriétaire Hôtel Lwili'
              : u.fullName,
          updatedAt: now,
        })
        updatedOwnerUsers += 1
      }
      await ctx.db.patch(m._id, {
        isActive: true,
        lastAccessCodeId: undefined,
        lastAccessCodeHint: hotel.adminPortalSlug,
        lastCodeVerifiedAt: now,
        verifiedCycleId: undefined,
        revokedAt: undefined,
        revokedByUserId: undefined,
      })
    }

    // 3. Purger toutes les tables de données de test inutiles
    const deleted: Record<string, number> = {}
    const tablesToPurge = [
      'staffAccessCodes',
      'notifications',
      'rateLimits',
      'auditLogs',
      'payments',
      'refunds',
      'bookingExtras',
      'bookingRooms',
      'roomNights',
      'blocks',
      'bookings',
      'guests',
    ] as const

    for (const tableName of tablesToPurge) {
      const rows = await ctx.db.query(tableName).collect()
      for (const row of rows) {
        await ctx.db.delete(row._id)
      }
      deleted[tableName] = rows.length
    }

    // 4. Envoyer un email de confirmation propre avec l'URL active actuelle au propriétaire
    if (args.sendWelcomeLinkEmail) {
      await ctx.scheduler.runAfter(
        0,
        internal.notifications.sendWeeklyAdminPortalLinkEmail,
        {
          hotelId: hotel._id,
          hotelName: hotel.name,
          portalSlug: hotel.adminPortalSlug,
          recipientEmail: cleanEmail,
          expiresAt,
          reason: 'initial_setup',
        },
      )
    }

    return {
      ok: true,
      hotelName: hotel.name,
      activePortalSlug: hotel.adminPortalSlug,
      ownerEmail: cleanEmail,
      expiresAt,
      updatedOwnerUsers,
      deleted,
    }
  },
})
