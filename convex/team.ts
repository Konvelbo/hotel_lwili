import { v } from 'convex/values'
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from './_generated/server'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import {
  getActiveWeeklyCode,
  requireHotelRole,
  resolveHotelByAdminPortalSlug,
} from './lib/auth'
import { recordAuditLog } from './lib/audit'
import { enforceRateLimit } from './lib/rateLimit'
import {
  formatStaffAccessCodeHint,
  generateStaffAccessCode,
  hashStaffAccessCode,
  maskEmailAddress,
  normalizeStaffAccessCode,
} from './lib/booking/bookingCode'

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000

/** Résout l'adresse email du propriétaire/chef de l'hôtel destinataire des codes 7 jours. */
async function resolveOwnerSecurityEmail(
  ctx: QueryCtx | MutationCtx,
  hotel: Doc<'hotels'>,
): Promise<string> {
  if (hotel.ownerSecurityEmail && hotel.ownerSecurityEmail.includes('@')) {
    return hotel.ownerSecurityEmail.trim()
  }

  const memberships = await ctx.db
    .query('memberships')
    .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
    .collect()

  const activeManagers = memberships
    .filter((m) => m.isActive && (m.role === 'manager' || m.role === 'super_admin'))
    .sort((a, b) => a.createdAt - b.createdAt)

  for (const m of activeManagers) {
    const u = await ctx.db.get(m.userId)
    if (u?.email && u.email.includes('@') && !u.email.endsWith('@clerk.local')) {
      return u.email.trim()
    }
  }

  return hotel.email.trim()
}

/** Crée un nouveau code hebdomadaire (7 jours), expire les précédents et programme l'envoi email au propriétaire. */
async function createAndDispatchWeeklyCode(
  ctx: MutationCtx,
  params: {
    hotel: Doc<'hotels'>
    createdByUserId?: Id<'users'>
    recipientEmail: string
    reason: 'initial_setup' | 'weekly_cron' | 'manual_rotation' | 'owner_resend'
    revokePreviousStatus: 'expired' | 'revoked'
  },
): Promise<{
  codeId: Id<'staffAccessCodes'>
  plainCode: string
  codeHint: string
  expiresAt: number
}> {
  const now = Date.now()
  const existingActive = await ctx.db
    .query('staffAccessCodes')
    .withIndex('by_hotel_kind_status', (q) =>
      q
        .eq('hotelId', params.hotel._id)
        .eq('kind', 'weekly_global')
        .eq('status', 'active'),
    )
    .collect()

  for (const oldCode of existingActive) {
    await ctx.db.patch(oldCode._id, {
      status: params.revokePreviousStatus,
      revokedAt: params.revokePreviousStatus === 'revoked' ? now : undefined,
      revokedByUserId:
        params.revokePreviousStatus === 'revoked'
          ? params.createdByUserId
          : undefined,
    })
  }

  const plainCode = generateStaffAccessCode(params.hotel.bookingCodePrefix || 'LWL')
  const codeHash = await hashStaffAccessCode(plainCode)
  const codeHint = formatStaffAccessCodeHint(plainCode)
  const expiresAt = now + SEVEN_DAYS_MS

  const dateTag = new Date(now).toISOString().slice(0, 10)
  const codeId = await ctx.db.insert('staffAccessCodes', {
    hotelId: params.hotel._id,
    kind: 'weekly_global',
    codeHash,
    codeHint,
    label: `Code hebdomadaire (${dateTag})`,
    roleGranted: 'receptionist',
    status: 'active',
    expiresAt,
    createdByUserId: params.createdByUserId,
    emailSentTo: params.recipientEmail,
    emailStatus: 'queued',
    createdAt: now,
  })

  await ctx.scheduler.runAfter(0, internal.notifications.sendWeeklyAdminCodeEmail, {
    hotelId: params.hotel._id,
    hotelName: params.hotel.name,
    portalSlug: params.hotel.adminPortalSlug,
    codeId,
    plainCode,
    recipientEmail: params.recipientEmail,
    expiresAt,
    reason: params.reason,
  })

  return { codeId, plainCode, codeHint, expiresAt }
}

/**
 * Porte d'accès temps réel de l'administration (`/$portalSlug/admin`).
 * Détermine instantanément si l'utilisateur :
 * - peut initialiser le tout premier compte propriétaire (`needs_bootstrap`),
 * - est un nouvel employé devant activer son compte avec un code + nom + téléphone (`needs_activation`),
 * - est un membre actif devant saisir le code hebdomadaire des 7 jours (`needs_weekly_code`),
 * - a été bloqué par la direction (`revoked` — coupure immédiate sur tous ses appareils),
 * - est autorisé (`authorized`).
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

    // Tout premier accès sur l'hôtel : aucun membre enregistré → initialisation du propriétaire
    if (allHotelMemberships.length === 0) {
      return {
        status: 'needs_bootstrap' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        prefillName: identity.name ?? '',
        prefillEmail: identity.email ?? '',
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
        needsInitialWeeklySetup: false,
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

    // Compte Clerk authentifié, mais pas encore membre de l'hôtel → écran Activation (Code + Nom + Téléphone)
    if (!user || !membership) {
      return {
        status: 'needs_activation' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        prefillName: user?.fullName || identity.name || '',
        prefillEmail: user?.email || identity.email || '',
        prefillPhone: user?.phone || '',
      }
    }

    // Accès bloqué / révoqué par le propriétaire → coupure instantanée temps réel
    if (!membership.isActive) {
      return {
        status: 'revoked' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        memberName: user.fullName,
        revokedAt: membership.revokedAt,
      }
    }

    const activeWeekly = await getActiveWeeklyCode(ctx, hotel._id)

    // Migration douce : un propriétaire déjà existant avant la mise en place des codes 7j
    // est autorisé et le bridge déclenche l'initialisation silencieuse du premier code hebdomadaire.
    if (!activeWeekly) {
      const canBootstrapWeekly = membership.role === 'manager'
      if (canBootstrapWeekly) {
        return {
          status: 'authorized' as const,
          hotelId: hotel._id,
          hotelName: hotel.name,
          role: membership.role,
          userId: user._id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone ?? '',
          needsInitialWeeklySetup: true,
        }
      }

      const ownerEmail = await resolveOwnerSecurityEmail(ctx, hotel)
      return {
        status: 'needs_weekly_code' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        role: membership.role,
        isManager: false,
        memberName: user.fullName,
        activeCodeHint: null,
        activeCodeExpiresAt: null,
        maskedOwnerEmail: maskEmailAddress(ownerEmail),
      }
    }

    // Double sécurité hebdomadaire (7 jours) : s'applique au propriétaire ET à toute l'équipe
    if (membership.verifiedCycleId !== activeWeekly._id) {
      const ownerEmail = await resolveOwnerSecurityEmail(ctx, hotel)
      return {
        status: 'needs_weekly_code' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        role: membership.role,
        isManager: membership.role === 'manager',
        memberName: user.fullName,
        activeCodeHint: activeWeekly.codeHint,
        activeCodeExpiresAt: activeWeekly.expiresAt,
        maskedOwnerEmail: maskEmailAddress(ownerEmail),
      }
    }

    return {
      status: 'authorized' as const,
      hotelId: hotel._id,
      hotelName: hotel.name,
      role: membership.role,
      userId: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone ?? '',
      needsInitialWeeklySetup: false,
    }
  },
})

/**
 * Initialise automatiquement le tout premier compte Propriétaire (`manager`) lorsque l'hôtel
 * n'a encore aucun membre, OU génère le tout premier code hebdomadaire si un propriétaire
 * existait déjà avant l'activation du système de codes 7 jours.
 */
export const bootstrapFirstOwner = mutation({
  args: { portalSlug: v.string() },
  handler: async (ctx, { portalSlug }) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error('Authentification requise.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, portalSlug)
    if (!hotel) {
      throw new Error('Portail établissement invalide.')
    }

    const now = Date.now()
    let user = await ctx.db
      .query('users')
      .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
      .unique()

    const existingMemberships = await ctx.db
      .query('memberships')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
      .collect()

    // Cas A : 0 membre dans l'hôtel → le premier arrivant devient Propriétaire (`manager`)
    if (existingMemberships.length === 0) {
      const ownerEmail = (identity.email ?? hotel.email).trim()
      if (!user) {
        const userId = await ctx.db.insert('users', {
          clerkUserId: identity.subject,
          email: ownerEmail,
          fullName: (identity.name || ownerEmail.split('@')[0] || 'Propriétaire Hôtel Lwili').trim(),
          isSuperAdmin: false,
          createdAt: now,
          updatedAt: now,
        })
        user = (await ctx.db.get(userId))!
      }

      if (!hotel.ownerSecurityEmail && ownerEmail.includes('@')) {
        await ctx.db.patch(hotel._id, {
          ownerSecurityEmail: ownerEmail,
          updatedAt: now,
        })
      }

      const recipientEmail = hotel.ownerSecurityEmail || ownerEmail
      const weekly = await createAndDispatchWeeklyCode(ctx, {
        hotel,
        createdByUserId: user._id,
        recipientEmail,
        reason: 'initial_setup',
        revokePreviousStatus: 'expired',
      })

      await ctx.db.insert('memberships', {
        hotelId: hotel._id,
        userId: user._id,
        role: 'manager',
        isActive: true,
        lastAccessCodeId: weekly.codeId,
        lastAccessCodeHint: weekly.codeHint,
        lastCodeVerifiedAt: now,
        verifiedCycleId: weekly.codeId,
        createdAt: now,
      })

      await recordAuditLog(ctx, {
        hotelId: hotel._id,
        actorUserId: user._id,
        entityType: 'membership',
        entityId: user._id,
        action: 'bootstrap_first_owner',
        after: {
          email: user.email,
          role: 'manager',
          initialCodeHint: weekly.codeHint,
        },
      })

      return {
        ok: true,
        bootstrapped: true,
        role: 'manager' as const,
        initialCodeHint: weekly.codeHint,
        recipientEmail,
      }
    }

    // Cas B : le propriétaire existait déjà mais aucun code hebdomadaire actif n'avait encore été créé
    if (!user) {
      throw new Error('Code d’accès requis pour activer votre compte employé.')
    }

    const membership = await ctx.db
      .query('memberships')
      .withIndex('by_hotel_user', (q) =>
        q.eq('hotelId', hotel._id).eq('userId', user._id),
      )
      .unique()

    if (!membership || !membership.isActive || membership.role !== 'manager') {
      throw new Error('Initialisation réservée au propriétaire de l’établissement.')
    }

    const activeWeekly = await getActiveWeeklyCode(ctx, hotel._id)
    if (!activeWeekly) {
      const recipientEmail = await resolveOwnerSecurityEmail(ctx, hotel)
      if (!hotel.ownerSecurityEmail && recipientEmail.includes('@')) {
        await ctx.db.patch(hotel._id, {
          ownerSecurityEmail: recipientEmail,
          updatedAt: now,
        })
      }

      const weekly = await createAndDispatchWeeklyCode(ctx, {
        hotel,
        createdByUserId: user._id,
        recipientEmail,
        reason: 'initial_setup',
        revokePreviousStatus: 'expired',
      })

      await ctx.db.patch(membership._id, {
        lastAccessCodeId: weekly.codeId,
        lastAccessCodeHint: weekly.codeHint,
        lastCodeVerifiedAt: now,
        verifiedCycleId: weekly.codeId,
      })

      return {
        ok: true,
        bootstrapped: false,
        role: 'manager' as const,
        initialCodeHint: weekly.codeHint,
        recipientEmail,
      }
    }

    return {
      ok: true,
      bootstrapped: false,
      role: membership.role,
      initialCodeHint: activeWeekly.codeHint,
      recipientEmail: await resolveOwnerSecurityEmail(ctx, hotel),
    }
  },
})

/**
 * Vérifie un code de sécurité saisi par un nouvel employé (activation + profil Nom/Téléphone)
 * ou par un membre déjà actif (double sécurité hebdomadaire des 7 jours — Chef + Équipe).
 * Protégé contre le brute-force (5 tentatives / 15 min) et bloque strictement tout compte révoqué.
 */
export const verifyAdminAccessCode = mutation({
  args: {
    portalSlug: v.string(),
    code: v.string(),
    fullName: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error('Veuillez d’abord vous connecter à votre compte.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, args.portalSlug)
    if (!hotel) {
      throw new Error('Portail établissement invalide.')
    }

    // Limitation anti-brute-force (5 tentatives / 15 minutes par compte et hôtel)
    await enforceRateLimit(ctx, {
      key: `admin_code:${hotel._id}:${identity.subject}`,
      maxRequests: 5,
      windowMs: 15 * 60 * 1000,
    })

    const normalized = normalizeStaffAccessCode(args.code)
    if (normalized.length < 6) {
      throw new Error('Code invalide. Vérifiez le format (ex. LWL-8K4P-92XQ).')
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

    // Sécurité absolue : un ancien employé bloqué ne peut JAMAIS se réactiver même avec le code hebdo en cours
    if (existingMembership && !existingMembership.isActive) {
      throw new Error(
        'Votre accès à cet établissement a été bloqué par la direction. Contactez le propriétaire.',
      )
    }

    const codeHash = await hashStaffAccessCode(normalized)
    const matchingCodes = await ctx.db
      .query('staffAccessCodes')
      .withIndex('by_hotel_hash', (q) =>
        q.eq('hotelId', hotel._id).eq('codeHash', codeHash),
      )
      .collect()

    const matchedCode = matchingCodes.find((c) => c.status === 'active')
    if (!matchedCode) {
      throw new Error('Code incorrect, déjà utilisé ou annulé.')
    }

    if (matchedCode.expiresAt <= now) {
      await ctx.db.patch(matchedCode._id, { status: 'expired' })
      throw new Error(
        'Ce code a expiré. Demandez le nouveau code de la semaine à la direction.',
      )
    }

    const activeWeekly = await getActiveWeeklyCode(ctx, hotel._id)
    const verifiedCycleId =
      matchedCode.kind === 'weekly_global'
        ? matchedCode._id
        : activeWeekly?._id ?? matchedCode._id

    // Cas 1 : Nouvel employé qui active son compte pour la première fois
    if (!existingMembership) {
      const cleanName = (args.fullName ?? identity.name ?? '').trim()
      const cleanPhone = (args.phone ?? '').trim()

      if (cleanName.length < 2) {
        throw new Error('Veuillez renseigner votre nom et prénom complets.')
      }
      if (cleanPhone.replace(/[^\d]/g, '').length < 8) {
        throw new Error('Veuillez renseigner un numéro de téléphone valide.')
      }

      const email = (identity.email ?? `${identity.subject}@clerk.local`).trim()

      if (!user) {
        const userId = await ctx.db.insert('users', {
          clerkUserId: identity.subject,
          fullName: cleanName,
          email,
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
          email: identity.email?.trim() || user.email,
          updatedAt: now,
        })
      }

      // Code individuel = usage unique → immédiatement consommé et lié à cet employé
      if (matchedCode.kind === 'individual_invite') {
        await ctx.db.patch(matchedCode._id, {
          status: 'used',
          usedByUserId: user._id,
          usedAt: now,
        })
      }

      const grantedRole =
        matchedCode.kind === 'individual_invite'
          ? matchedCode.roleGranted
          : 'receptionist'

      await ctx.db.insert('memberships', {
        hotelId: hotel._id,
        userId: user._id,
        role: grantedRole,
        isActive: true,
        lastAccessCodeId: matchedCode._id,
        lastAccessCodeHint: matchedCode.codeHint,
        lastCodeVerifiedAt: now,
        verifiedCycleId,
        createdAt: now,
      })

      await recordAuditLog(ctx, {
        hotelId: hotel._id,
        actorUserId: user._id,
        entityType: 'membership',
        entityId: user._id,
        action: 'activate_staff_access',
        after: {
          fullName: cleanName,
          email,
          phone: cleanPhone,
          role: grantedRole,
          codeHint: matchedCode.codeHint,
          codeKind: matchedCode.kind,
        },
      })

      return {
        ok: true,
        activated: true,
        role: grantedRole,
      }
    }

    // Cas 2 : Membre déjà actif (Propriétaire ou Employé) → revalidation du cycle 7 jours
    if (matchedCode.kind === 'individual_invite') {
      await ctx.db.patch(matchedCode._id, {
        status: 'used',
        usedByUserId: user!._id,
        usedAt: now,
      })
    }

    const patchUser: Partial<Doc<'users'>> = {}
    if (args.fullName && args.fullName.trim().length >= 2) {
      patchUser.fullName = args.fullName.trim()
    }
    if (args.phone && args.phone.replace(/[^\d]/g, '').length >= 8) {
      patchUser.phone = args.phone.trim()
    }
    if (Object.keys(patchUser).length > 0) {
      await ctx.db.patch(user!._id, { ...patchUser, updatedAt: now })
    }

    await ctx.db.patch(existingMembership._id, {
      lastAccessCodeId: matchedCode._id,
      lastAccessCodeHint: matchedCode.codeHint,
      lastCodeVerifiedAt: now,
      verifiedCycleId,
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user!._id,
      entityType: 'membership',
      entityId: existingMembership._id,
      action: 'verify_weekly_admin_code',
      after: {
        codeHint: matchedCode.codeHint,
        role: existingMembership.role,
      },
    })

    return {
      ok: true,
      activated: false,
      role: existingMembership.role,
    }
  },
})

/**
 * Sécurité anti-auto-blocage pour le propriétaire : s'il est sur l'écran du code hebdomadaire
 * et n'a pas reçu / a perdu l'email, génère un nouveau code 7 jours et l'envoie UNIQUEMENT
 * à l'adresse email officielle du propriétaire (jamais retourné dans la réponse client).
 */
export const resendWeeklyCodeToOwnerFromLock = mutation({
  args: { portalSlug: v.string() },
  handler: async (ctx, { portalSlug }) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new Error('Authentification requise.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, portalSlug)
    if (!hotel) {
      throw new Error('Portail établissement invalide.')
    }

    const user = await ctx.db
      .query('users')
      .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
      .unique()

    if (!user) {
      throw new Error('Action réservée au propriétaire.')
    }

    const membership = await ctx.db
      .query('memberships')
      .withIndex('by_hotel_user', (q) =>
        q.eq('hotelId', hotel._id).eq('userId', user._id),
      )
      .unique()

    const isOwnerOrManager =
      user.isSuperAdmin ||
      (membership?.isActive &&
        (membership.role === 'manager' || membership.role === 'super_admin'))

    if (!isOwnerOrManager) {
      throw new Error(
        'Seul le propriétaire de l’hôtel peut demander l’envoi d’un nouveau code par email.',
      )
    }

    await enforceRateLimit(ctx, {
      key: `owner_resend_weekly:${hotel._id}`,
      maxRequests: 3,
      windowMs: 60 * 60 * 1000,
    })

    const recipientEmail = await resolveOwnerSecurityEmail(ctx, hotel)
    const weekly = await createAndDispatchWeeklyCode(ctx, {
      hotel,
      createdByUserId: user._id,
      recipientEmail,
      reason: 'owner_resend',
      revokePreviousStatus: 'revoked',
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'staff_access_code',
      entityId: weekly.codeId,
      action: 'owner_resend_weekly_code',
      after: {
        codeHint: weekly.codeHint,
        recipientEmail: maskEmailAddress(recipientEmail),
      },
    })

    return {
      ok: true,
      maskedEmail: maskEmailAddress(recipientEmail),
      codeHint: weekly.codeHint,
      expiresAt: weekly.expiresAt,
    }
  },
})

/**
 * Vue complète de l'onglet `Équipe & Accès` (réservée exclusivement au Propriétaire / Gérant).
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

    const [memberships, allCodes, activeWeekly, ownerSecurityEmail] =
      await Promise.all([
        ctx.db
          .query('memberships')
          .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
          .collect(),
        ctx.db
          .query('staffAccessCodes')
          .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
          .collect(),
        getActiveWeeklyCode(ctx, hotelId),
        resolveOwnerSecurityEmail(ctx, hotel),
      ])

    const userIds = Array.from(new Set(memberships.map((m) => m.userId)))
    const usersList = await Promise.all(userIds.map((id) => ctx.db.get(id)))
    const userMap = new Map(
      usersList
        .filter((u): u is NonNullable<typeof u> => u !== null)
        .map((u) => [u._id, u]),
    )

    const now = Date.now()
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
          lastAccessCodeHint: m.lastAccessCodeHint ?? null,
          lastCodeVerifiedAt: m.lastCodeVerifiedAt ?? null,
          isVerifiedForCurrentCycle:
            !activeWeekly || m.verifiedCycleId === activeWeekly._id,
          revokedAt: m.revokedAt ?? null,
          createdAt: m.createdAt,
        }
      })
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
        if (a.role !== b.role) return a.role === 'manager' ? -1 : 1
        return a.createdAt - b.createdAt
      })

    const pendingInvites = allCodes
      .filter(
        (c) =>
          c.kind === 'individual_invite' &&
          c.status === 'active' &&
          c.expiresAt > now,
      )
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((c) => ({
        id: c._id,
        codeHint: c.codeHint,
        label: c.label ?? 'Invitation individuelle',
        roleGranted: c.roleGranted,
        expiresAt: c.expiresAt,
        createdAt: c.createdAt,
      }))

    const recentWeeklyCodes = allCodes
      .filter((c) => c.kind === 'weekly_global')
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 6)
      .map((c) => ({
        id: c._id,
        codeHint: c.codeHint,
        status: c.status === 'active' && c.expiresAt <= now ? 'expired' : c.status,
        expiresAt: c.expiresAt,
        emailSentTo: c.emailSentTo ?? null,
        emailSentAt: c.emailSentAt ?? null,
        emailStatus: c.emailStatus ?? null,
        emailError: c.emailError ?? null,
        createdAt: c.createdAt,
      }))

    return {
      hotelId: hotel._id,
      hotelName: hotel.name,
      adminPortalSlug: hotel.adminPortalSlug,
      ownerSecurityEmail,
      currentUserId: user._id,
      activeWeeklyCode: activeWeekly
        ? {
            id: activeWeekly._id,
            codeHint: activeWeekly.codeHint,
            expiresAt: activeWeekly.expiresAt,
            createdAt: activeWeekly.createdAt,
            emailSentTo: activeWeekly.emailSentTo ?? ownerSecurityEmail,
            emailSentAt: activeWeekly.emailSentAt ?? null,
            emailStatus: activeWeekly.emailStatus ?? 'queued',
            emailError: activeWeekly.emailError ?? null,
          }
        : null,
      members: mappedMembers,
      pendingInvites,
      recentWeeklyCodes,
    }
  },
})

/**
 * Permet au propriétaire de renouveler immédiatement le code hebdomadaire (7 jours),
 * de l'envoyer par email au propriétaire et d'invalider l'ancien code pour le reste de l'équipe.
 * Retourne le code brut UNE SEULE FOIS afin qu'il puisse le copier/transférer sur WhatsApp.
 */
export const rotateWeeklyCodeNow = mutation({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    const { user, membership } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new Error('Établissement introuvable.')

    const recipientEmail = await resolveOwnerSecurityEmail(ctx, hotel)
    const weekly = await createAndDispatchWeeklyCode(ctx, {
      hotel,
      createdByUserId: user._id,
      recipientEmail,
      reason: 'manual_rotation',
      revokePreviousStatus: 'revoked',
    })

    // Maintient la session active du propriétaire qui vient de déclencher la rotation
    if (membership) {
      await ctx.db.patch(membership._id, {
        lastAccessCodeId: weekly.codeId,
        lastAccessCodeHint: weekly.codeHint,
        lastCodeVerifiedAt: Date.now(),
        verifiedCycleId: weekly.codeId,
      })
    }

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'staff_access_code',
      entityId: weekly.codeId,
      action: 'rotate_weekly_admin_code_manual',
      after: {
        codeHint: weekly.codeHint,
        recipientEmail,
      },
    })

    return {
      code: weekly.plainCode,
      codeHint: weekly.codeHint,
      expiresAt: weekly.expiresAt,
      emailSentTo: recipientEmail,
    }
  },
})

/**
 * Génère un code d'invitation nominatif à usage unique (valide 7 jours) pour un employé précis
 * ou pour nommer un second Gérant / Propriétaire.
 */
export const createIndividualInviteCode = mutation({
  args: {
    hotelId: v.id('hotels'),
    label: v.string(),
    roleGranted: v.union(v.literal('receptionist'), v.literal('manager')),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(args.hotelId)
    if (!hotel) throw new Error('Établissement introuvable.')

    const cleanLabel = args.label.trim()
    if (cleanLabel.length < 2) {
      throw new Error('Indiquez le nom ou le poste de l’employé (ex. Aminata — Réception).')
    }

    const now = Date.now()
    const plainCode = generateStaffAccessCode(hotel.bookingCodePrefix || 'LWL')
    const codeHash = await hashStaffAccessCode(plainCode)
    const codeHint = formatStaffAccessCodeHint(plainCode)
    const expiresAt = now + SEVEN_DAYS_MS

    const codeId = await ctx.db.insert('staffAccessCodes', {
      hotelId: hotel._id,
      kind: 'individual_invite',
      codeHash,
      codeHint,
      label: cleanLabel,
      roleGranted: args.roleGranted,
      status: 'active',
      expiresAt,
      createdByUserId: user._id,
      createdAt: now,
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'staff_access_code',
      entityId: codeId,
      action: 'create_individual_invite_code',
      after: {
        label: cleanLabel,
        roleGranted: args.roleGranted,
        codeHint,
      },
    })

    return {
      id: codeId,
      code: plainCode,
      codeHint,
      label: cleanLabel,
      roleGranted: args.roleGranted,
      expiresAt,
    }
  },
})

/** Annule un code d'invitation individuel non encore utilisé. */
export const revokeAccessCode = mutation({
  args: {
    hotelId: v.id('hotels'),
    codeId: v.id('staffAccessCodes'),
  },
  handler: async (ctx, { hotelId, codeId }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const code = await ctx.db.get(codeId)
    if (!code || code.hotelId !== hotelId) {
      throw new Error('Code introuvable pour cet établissement.')
    }

    await ctx.db.patch(code._id, {
      status: 'revoked',
      revokedAt: Date.now(),
      revokedByUserId: user._id,
    })

    await recordAuditLog(ctx, {
      hotelId,
      actorUserId: user._id,
      entityType: 'staff_access_code',
      entityId: code._id,
      action: 'revoke_access_code',
      after: { codeHint: code.codeHint, label: code.label },
    })

    return { ok: true }
  },
})

/**
 * Bloque ou réactive l'accès d'un employé en 1 clic.
 * En cas de blocage (`isActive: false`), sa session est coupée instantanément en temps réel
 * et il ne peut plus utiliser le code hebdomadaire.
 */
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
      verifiedCycleId: isActive ? target.verifiedCycleId : undefined,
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
      throw new Error('Vous ne pouvez pas retirer vos propres droits de propriétaire.')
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
        throw new Error('Au moins un propriétaire/gérant actif doit rester configuré.')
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

/** Met à jour l'adresse email du chef d'entreprise recevant le code automatique tous les 7 jours. */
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
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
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
 * dès qu'un code hebdomadaire arrive au bout de ses 7 jours, génère automatiquement
 * un nouveau code et l'envoie UNIQUEMENT par email au propriétaire de l'hôtel.
 */
export const rotateExpiredWeeklyCodes = internalMutation({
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

      const activeCodes = await ctx.db
        .query('staffAccessCodes')
        .withIndex('by_hotel_kind_status', (q) =>
          q
            .eq('hotelId', hotel._id)
            .eq('kind', 'weekly_global')
            .eq('status', 'active'),
        )
        .collect()

      const validCurrent = activeCodes.find((c) => c.expiresAt > now)
      if (validCurrent) continue

      const recipientEmail = await resolveOwnerSecurityEmail(ctx, hotel)
      const weekly = await createAndDispatchWeeklyCode(ctx, {
        hotel,
        recipientEmail,
        reason: 'weekly_cron',
        revokePreviousStatus: 'expired',
      })

      await recordAuditLog(ctx, {
        hotelId: hotel._id,
        entityType: 'staff_access_code',
        entityId: weekly.codeId,
        action: 'rotate_weekly_admin_code_cron',
        after: {
          codeHint: weekly.codeHint,
          recipientEmail: maskEmailAddress(recipientEmail),
        },
      })

      rotatedCount += 1
    }

    return { rotatedCount }
  },
})
