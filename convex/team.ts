import { ConvexError, v } from 'convex/values'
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
  resolveAdminPortalWithGrace,
  resolveHotelByAdminPortalSlug,
} from './lib/auth'
import { recordAuditLog } from './lib/audit'
import { enforceRateLimit } from './lib/rateLimit'
import {
  formatStaffAccessCodeHint,
  generateAdminPortalSlug,
  generateStaffAccessCode,
  hashStaffAccessCode,
  normalizeStaffAccessCode,
} from './lib/booking/bookingCode'

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000
const ONE_HOUR_MS = 60 * 60 * 1000

function isRealEmail(email?: string | null): email is string {
  if (!email) return false
  const cleaned = email.trim().toLowerCase()
  return (
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) &&
    !cleaned.endsWith('@clerk.local')
  )
}

/** Résout l'adresse email du propriétaire/chef de l'hôtel. */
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
 * Résout l'ensemble des destinataires actifs devant recevoir automatiquement l'adresse
 * privée du portail admin : direction (`ownerSecurityEmail`) + tous les membres ACTIFS.
 * Les membres bloqués (`isActive === false`) sont strictement exclus.
 */
export async function resolveActivePortalRecipients(
  ctx: QueryCtx | MutationCtx,
  hotel: Doc<'hotels'>,
): Promise<{ ownerEmail: string; recipients: string[] }> {
  const ownerEmail = await resolveOwnerSecurityEmail(ctx, hotel)
  const memberships = await ctx.db
    .query('memberships')
    .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
    .collect()

  const activeMembers = memberships.filter((m) => m.isActive)
  const users = await Promise.all(
    activeMembers.map((m) => ctx.db.get(m.userId)),
  )

  const seen = new Set<string>()
  const recipients: string[] = []
  const addEmail = (candidate?: string | null) => {
    if (!isRealEmail(candidate)) return
    const trimmed = candidate.trim()
    const key = trimmed.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    recipients.push(trimmed)
  }

  addEmail(ownerEmail)
  for (const u of users) {
    addEmail(u?.email)
  }

  return { ownerEmail, recipients }
}

function getMembershipStatus(
  m: Doc<'memberships'>,
): 'pending' | 'active' | 'blocked' {
  if (m.approvalStatus) return m.approvalStatus
  return m.isActive ? 'active' : 'blocked'
}

/**
 * Porte d'accès temps réel du portail `/$portalSlug/admin`.
 * - URL inconnue ou ancienne URL au-delà du délai de grâce d'1 heure → `invalid_portal` (404 neutre).
 * - Propriétaire & employés déjà activés → `authorized` directement (zéro code à ressaisir).
 * - Tout premier compte sur l'hôtel → `needs_bootstrap` (Propriétaire automatique).
 * - Nouveau membre qui vient de créer son compte Clerk → `needs_pending_registration` (auto-enregistré en `pending` avec Nom + Tél + Email).
 * - Membre en attente (`pending`) → `pending_approval` (visible dans `Équipe → En attente`, attend le code personnel du gérant puis valide son code).
 * - Employé bloqué par le propriétaire → `revoked` (coupure temps réel multi-appareils).
 */
export const getAdminAccessState = query({
  args: { portalSlug: v.string() },
  handler: async (ctx, { portalSlug }) => {
    const resolved = await resolveAdminPortalWithGrace(ctx, portalSlug)
    if (!resolved) {
      return { status: 'invalid_portal' as const }
    }

    const { hotel, isGracePeriodSlug, graceEndsAt } = resolved

    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      return {
        status: 'unauthenticated' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        isGracePeriodSlug,
        graceEndsAt,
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

    // Tout premier compte sur l'hôtel → initialisation automatique Propriétaire
    if (allHotelMemberships.length === 0) {
      return {
        status: 'needs_bootstrap' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        isGracePeriodSlug,
        graceEndsAt,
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
        isGracePeriodSlug,
        graceEndsAt,
        activePortalSlug: hotel.adminPortalSlug,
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

    // Compte Clerk tout juste créé mais pas encore enregistré comme membre en attente dans Convex
    if (!user || !membership) {
      return {
        status: 'needs_pending_registration' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        prefillName: user?.fullName || identity.name || '',
        prefillEmail: isRealEmail(user?.email)
          ? user.email
          : isRealEmail(identity.email)
            ? identity.email
            : '',
        prefillPhone: user?.phone || '',
        isGracePeriodSlug,
        graceEndsAt,
      }
    }

    const memberStatus = getMembershipStatus(membership)

    // Membre inscrit en attente de validation par le code personnel remis par le gérant
    if (memberStatus === 'pending') {
      const now = Date.now()
      const targetedCodes = await ctx.db
        .query('staffAccessCodes')
        .withIndex('by_hotel_target_user', (q) =>
          q.eq('hotelId', hotel._id).eq('targetUserId', user._id),
        )
        .collect()
      const activeTargetedCode = targetedCodes.find(
        (c) =>
          c.kind === 'individual_invite' &&
          c.status === 'active' &&
          c.expiresAt > now,
      )
      return {
        status: 'pending_approval' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        memberName: user.fullName,
        memberEmail: user.email,
        memberPhone: user.phone ?? '',
        requestedAt: membership.createdAt,
        hasCodeIssued: Boolean(activeTargetedCode),
        codeIssuedHint: activeTargetedCode?.codeHint ?? null,
        isGracePeriodSlug,
        graceEndsAt,
      }
    }

    // Compte bloqué par le propriétaire → coupure instantanée temps réel
    if (memberStatus === 'blocked' || !membership.isActive) {
      return {
        status: 'revoked' as const,
        hotelId: hotel._id,
        hotelName: hotel.name,
        memberName: user.fullName,
        revokedAt: membership.revokedAt,
      }
    }

    // Accès DIRECT pour le propriétaire ET tout employé déjà validé !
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
      isGracePeriodSlug,
      graceEndsAt,
      activePortalSlug: hotel.adminPortalSlug,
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
      throw new ConvexError('Authentification requise.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, args.portalSlug)
    if (!hotel) {
      throw new ConvexError('Portail établissement invalide.')
    }

    const existingMemberships = await ctx.db
      .query('memberships')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotel._id))
      .collect()

    if (existingMemberships.length > 0) {
      throw new ConvexError(
        'Un propriétaire est déjà configuré pour cet établissement.',
      )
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
      approvalStatus: 'active',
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
 * Enregistre automatiquement un nouveau compte employé en statut « En attente » (`pending`)
 * dès sa création de compte Clerk (nom complet, téléphone, email).
 * Il apparaît immédiatement côté gérant dans `Équipe → Membres (En attente)` mais n'a AUCUN accès
 * à l'admin tant que le gérant ne lui a pas généré un code personnel et qu'il ne l'a pas validé.
 */
export const registerPendingStaffAccount = mutation({
  args: {
    portalSlug: v.string(),
    fullName: v.string(),
    phone: v.string(),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new ConvexError('Veuillez d’abord vous connecter à votre compte.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, args.portalSlug)
    if (!hotel) {
      throw new ConvexError('Lien portail expiré ou introuvable.')
    }

    await enforceRateLimit(ctx, {
      key: `register_pending_staff:${hotel._id}:${identity.subject}`,
      maxRequests: 10,
      windowMs: 15 * 60 * 1000,
    })

    const cleanName = args.fullName.trim()
    const cleanPhone = args.phone.trim()
    if (cleanName.length < 2) {
      throw new ConvexError(
        'Veuillez renseigner votre nom et prénom au complet.',
      )
    }
    if (cleanPhone.replace(/[^\d]/g, '').length < 8) {
      throw new ConvexError(
        'Veuillez renseigner un numéro de téléphone valide (au moins 8 chiffres).',
      )
    }

    const now = Date.now()
    let user = await ctx.db
      .query('users')
      .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
      .unique()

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

    const existingMembership = await ctx.db
      .query('memberships')
      .withIndex('by_hotel_user', (q) =>
        q.eq('hotelId', hotel._id).eq('userId', user._id),
      )
      .unique()

    if (existingMembership) {
      const st = getMembershipStatus(existingMembership)
      if (st === 'blocked') {
        throw new ConvexError(
          'Votre accès à cet établissement a été bloqué par la direction.',
        )
      }
      return { ok: true, status: st }
    }

    const membershipId = await ctx.db.insert('memberships', {
      hotelId: hotel._id,
      userId: user._id,
      role: 'receptionist',
      isActive: false,
      approvalStatus: 'pending',
      createdAt: now,
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'membership',
      entityId: membershipId,
      action: 'register_pending_staff_account',
      after: {
        fullName: cleanName,
        email: resolvedEmail,
        phone: cleanPhone,
        status: 'pending',
      },
    })

    return { ok: true, status: 'pending' as const }
  },
})

/**
 * Valide le code personnel à usage unique généré par le gérant pour activer le compte
 * (passe automatiquement le membre de « En attente » à « Actif »).
 * Protégé contre le brute-force (5 tentatives / 15 min) et vérifie la liaison nominative du code.
 */
export const redeemEmployeeInviteCode = mutation({
  args: {
    portalSlug: v.string(),
    code: v.string(),
    fullName: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity()
    if (!identity) {
      throw new ConvexError('Veuillez d’abord vous connecter à votre compte.')
    }

    const hotel = await resolveHotelByAdminPortalSlug(ctx, args.portalSlug)
    if (!hotel) {
      throw new ConvexError('Lien portail expiré ou introuvable.')
    }

    // Limitation anti-brute-force stricte (5 tentatives / 15 minutes)
    await enforceRateLimit(ctx, {
      key: `employee_invite_redeem:${hotel._id}:${identity.subject}`,
      maxRequests: 5,
      windowMs: 15 * 60 * 1000,
    })

    const normalized = normalizeStaffAccessCode(args.code)
    if (normalized.length < 6) {
      throw new ConvexError(
        'Format de code invalide. Saisissez le code remis par la direction (ex. LWL-8K4P-92XQ).',
      )
    }

    const now = Date.now()
    let user = await ctx.db
      .query('users')
      .withIndex('by_clerk_user_id', (q) => q.eq('clerkUserId', identity.subject))
      .unique()

    const cleanName = (args.fullName?.trim() || user?.fullName || identity.name || '').trim()
    const cleanPhone = (args.phone?.trim() || user?.phone || '').trim()
    if (cleanName.length < 2) {
      throw new ConvexError(
        'Veuillez renseigner votre nom et prénom au complet.',
      )
    }
    if (cleanPhone.replace(/[^\d]/g, '').length < 8) {
      throw new ConvexError(
        'Veuillez renseigner un numéro de téléphone valide (au moins 8 chiffres).',
      )
    }

    const existingMembership = user
      ? await ctx.db
          .query('memberships')
          .withIndex('by_hotel_user', (q) =>
            q.eq('hotelId', hotel._id).eq('userId', user!._id),
          )
          .unique()
      : null

    if (existingMembership) {
      const existingStatus = getMembershipStatus(existingMembership)
      if (existingStatus === 'blocked') {
        throw new ConvexError(
          'Votre accès à cet établissement a été bloqué par la direction.',
        )
      }
      if (existingStatus === 'active') {
        return { ok: true, role: existingMembership.role }
      }
    }

    const codeHash = await hashStaffAccessCode(normalized)
    const matchingCodes = await ctx.db
      .query('staffAccessCodes')
      .withIndex('by_hotel_hash', (q) =>
        q.eq('hotelId', hotel._id).eq('codeHash', codeHash),
      )
      .collect()

    const invite = matchingCodes.find(
      (c) => c.kind === 'individual_invite' && c.status === 'active',
    )

    if (!invite) {
      throw new ConvexError(
        'Code personnel refusé : inconnu, déjà utilisé ou annulé par la direction. Vérifiez chaque caractère saisi ou demandez un nouveau code au gérant.',
      )
    }

    if (invite.expiresAt <= now) {
      await ctx.db.patch(invite._id, { status: 'expired' })
      throw new ConvexError(
        'Ce code d’invitation a expiré. Demandez un nouveau code au propriétaire.',
      )
    }

    // Si le code a été généré pour un membre précis en attente, personne d'autre ne peut l'utiliser
    if (invite.targetUserId && (!user || invite.targetUserId !== user._id)) {
      throw new ConvexError(
        'Ce code personnel a été attribué à un autre membre de l’équipe.',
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

    // Marque le code comme utilisé et relié à cet employé précis (usage unique strict)
    await ctx.db.patch(invite._id, {
      status: 'used',
      usedByUserId: user._id,
      usedAt: now,
    })

    if (existingMembership) {
      await ctx.db.patch(existingMembership._id, {
        role: invite.roleGranted,
        isActive: true,
        approvalStatus: 'active',
        lastAccessCodeId: invite._id,
        lastAccessCodeHint: invite.codeHint,
        lastCodeVerifiedAt: now,
        revokedAt: undefined,
        revokedByUserId: undefined,
      })
    } else {
      await ctx.db.insert('memberships', {
        hotelId: hotel._id,
        userId: user._id,
        role: invite.roleGranted,
        isActive: true,
        approvalStatus: 'active',
        lastAccessCodeId: invite._id,
        lastAccessCodeHint: invite.codeHint,
        lastCodeVerifiedAt: now,
        createdAt: now,
      })
    }

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'membership',
      entityId: existingMembership?._id ?? user._id,
      action: 'activate_staff_via_invite_code',
      after: {
        fullName: cleanName,
        email: resolvedEmail,
        phone: cleanPhone,
        role: invite.roleGranted,
        codeHint: invite.codeHint,
        inviteLabel: invite.label,
      },
    })

    return { ok: true, role: invite.roleGranted }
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
 * Vue complète de l'onglet `Équipe` (réservée au Propriétaire / Gérant) :
 * - Adresse secrète active (cycle 7 jours) + éventuelle ancienne URL en délai de grâce d'1 heure,
 * - Codes nominatifs en attente d'activation,
 * - Membres de l'équipe avec le code personnel attribué relié à chaque employé,
 * - Journal de sécurité.
 */
export const getTeamOverview = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const now = Date.now()
    const [memberships, allCodes, activePortalRecipients, auditLogs] =
      await Promise.all([
        ctx.db
          .query('memberships')
          .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
          .collect(),
        ctx.db
          .query('staffAccessCodes')
          .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
          .collect(),
        resolveActivePortalRecipients(ctx, hotel),
        ctx.db
          .query('auditLogs')
          .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
          .order('desc')
          .take(35),
      ])
    const ownerSecurityEmail = activePortalRecipients.ownerEmail

    const codeById = new Map(allCodes.map((c) => [c._id, c]))

    const userIds = Array.from(new Set(memberships.map((m) => m.userId)))
    const usersList = await Promise.all(userIds.map((id) => ctx.db.get(id)))
    const userMap = new Map(
      usersList
        .filter((u): u is NonNullable<typeof u> => u !== null)
        .map((u) => [u._id, u]),
    )

    const activeCodeByTargetUserId = new Map<
      string,
      (typeof allCodes)[number]
    >()
    for (const c of allCodes) {
      if (
        c.kind === 'individual_invite' &&
        c.status === 'active' &&
        c.expiresAt > now &&
        c.targetUserId
      ) {
        const existing = activeCodeByTargetUserId.get(c.targetUserId)
        if (!existing || c.createdAt > existing.createdAt) {
          activeCodeByTargetUserId.set(c.targetUserId, c)
        }
      }
    }

    const mappedMembers = memberships
      .map((m) => {
        const u = userMap.get(m.userId)
        const linkedCode = m.lastAccessCodeId
          ? codeById.get(m.lastAccessCodeId)
          : undefined
        const status = getMembershipStatus(m)
        const pendingCode =
          status === 'pending'
            ? activeCodeByTargetUserId.get(m.userId) ?? null
            : null
        return {
          membershipId: m._id,
          userId: m.userId,
          fullName: u?.fullName ?? 'Membre',
          email: u?.email ?? '—',
          phone: u?.phone ?? '',
          role: m.role,
          status,
          isActive: status === 'active',
          isCurrentUser: m.userId === user._id,
          assignedCodeHint: linkedCode?.codeHint ?? m.lastAccessCodeHint ?? null,
          assignedCodeLabel: linkedCode?.label ?? null,
          assignedAt: linkedCode?.usedAt ?? m.lastCodeVerifiedAt ?? null,
          pendingCode: pendingCode
            ? {
                id: pendingCode._id,
                codeHint: pendingCode.codeHint,
                expiresAt: pendingCode.expiresAt,
                emailSentTo: pendingCode.emailSentTo ?? null,
                emailStatus: pendingCode.emailStatus ?? null,
                emailSentAt: pendingCode.emailSentAt ?? null,
              }
            : null,
          revokedAt: m.revokedAt ?? null,
          createdAt: m.createdAt,
        }
      })
      .sort((a, b) => {
        const rank = (s: 'pending' | 'active' | 'blocked') =>
          s === 'pending' ? 0 : s === 'active' ? 1 : 2
        if (rank(a.status) !== rank(b.status)) {
          return rank(a.status) - rank(b.status)
        }
        if (a.role !== b.role) return a.role === 'manager' ? -1 : 1
        return b.createdAt - a.createdAt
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
        label: c.label ?? 'Employé invité',
        roleGranted: c.roleGranted,
        expiresAt: c.expiresAt,
        createdAt: c.createdAt,
        targetUserId: c.targetUserId ?? null,
        emailSentTo: c.emailSentTo ?? null,
        emailStatus: c.emailStatus ?? null,
        emailSentAt: c.emailSentAt ?? null,
        emailError: c.emailError ?? null,
      }))

    const securityEvents = auditLogs
      .filter((log) =>
        [
          'rotate_admin_portal_slug',
          'rotate_admin_portal_slug_cron',
          'revoke_previous_admin_portal_now',
          'resend_admin_portal_email',
          'register_pending_staff_account',
          'create_employee_invite_code',
          'send_employee_invite_email',
          'revoke_employee_invite_code',
          'activate_staff_via_invite_code',
          'block_staff_member',
          'reactivate_staff_member',
          'delete_blocked_staff_member',
          'reject_pending_staff_member',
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

    const hasActiveGraceUrl =
      Boolean(hotel.previousAdminPortalSlug) &&
      Boolean(hotel.previousAdminPortalValidUntil) &&
      (hotel.previousAdminPortalValidUntil ?? 0) > now

    return {
      hotelId: hotel._id,
      hotelName: hotel.name,
      adminPortalSlug: hotel.adminPortalSlug,
      adminPortalRotatedAt: hotel.adminPortalRotatedAt,
      adminPortalExpiresAt: expiresAt,
      previousAdminPortalSlug: hasActiveGraceUrl
        ? hotel.previousAdminPortalSlug ?? null
        : null,
      previousAdminPortalValidUntil: hasActiveGraceUrl
        ? hotel.previousAdminPortalValidUntil ?? null
        : null,
      ownerSecurityEmail,
      activeEmailRecipients: activePortalRecipients.recipients,
      adminPortalEmailSentTo: hotel.adminPortalEmailSentTo ?? ownerSecurityEmail,
      adminPortalEmailSentAt: hotel.adminPortalEmailSentAt ?? null,
      adminPortalEmailStatus: hotel.adminPortalEmailStatus ?? null,
      adminPortalEmailError: hotel.adminPortalEmailError ?? null,
      currentUserId: user._id,
      members: mappedMembers,
      pendingInvites,
      securityEvents,
    }
  },
})

/**
 * Génère en 1 clic un code personnel nominatif (valide 7 jours, usage unique, lié strictement
 * à ce membre précis) pour un membre déjà inscrit en statut « En attente » dans `Membres de l'équipe`.
 * Révoque automatiquement tout ancien code non utilisé du même membre.
 */
export const createInviteCodeForPendingMember = mutation({
  args: {
    hotelId: v.id('hotels'),
    membershipId: v.id('memberships'),
    roleGranted: v.union(v.literal('receptionist'), v.literal('manager')),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const [hotel, target] = await Promise.all([
      ctx.db.get(args.hotelId),
      ctx.db.get(args.membershipId),
    ])
    if (!hotel) throw new ConvexError('Établissement introuvable.')
    if (!target || target.hotelId !== args.hotelId) {
      throw new ConvexError('Membre introuvable pour cet établissement.')
    }

    const memberStatus = getMembershipStatus(target)
    if (memberStatus !== 'pending') {
      throw new ConvexError(
        memberStatus === 'active'
          ? 'Ce membre est déjà actif dans l’équipe.'
          : 'Ce membre est bloqué. Réactivez-le ou supprimez-le d’abord.',
      )
    }

    const targetUser = await ctx.db.get(target.userId)
    if (!targetUser) {
      throw new ConvexError('Fiche utilisateur introuvable pour ce membre.')
    }

    const now = Date.now()

    // Révoque les éventuels anciens codes actifs de ce même membre
    const previousCodes = await ctx.db
      .query('staffAccessCodes')
      .withIndex('by_hotel_target_user', (q) =>
        q.eq('hotelId', hotel._id).eq('targetUserId', targetUser._id),
      )
      .collect()

    for (const prev of previousCodes) {
      if (prev.status === 'active') {
        await ctx.db.patch(prev._id, {
          status: 'revoked',
          revokedAt: now,
          revokedByUserId: user._id,
        })
      }
    }

    const plainCode = generateStaffAccessCode(hotel.bookingCodePrefix || 'LWL')
    const codeHash = await hashStaffAccessCode(plainCode)
    const codeHint = formatStaffAccessCodeHint(plainCode)
    const expiresAt = now + SEVEN_DAYS_MS
    const recipientEmail = isRealEmail(targetUser.email)
      ? targetUser.email.trim()
      : ''

    const codeId = await ctx.db.insert('staffAccessCodes', {
      hotelId: hotel._id,
      kind: 'individual_invite',
      codeHash,
      codeHint,
      label: targetUser.fullName,
      roleGranted: args.roleGranted,
      status: 'active',
      expiresAt,
      targetUserId: targetUser._id,
      createdByUserId: user._id,
      emailSentTo: recipientEmail || undefined,
      createdAt: now,
    })

    // Enregistre le rôle choisi (reste `pending` / `isActive: false` tant que le code n'est pas saisi)
    if (target.role !== args.roleGranted) {
      await ctx.db.patch(target._id, { role: args.roleGranted })
    }

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'staff_access_code',
      entityId: codeId,
      action: 'create_employee_invite_code',
      after: {
        label: targetUser.fullName,
        email: recipientEmail,
        roleGranted: args.roleGranted,
        codeHint,
      },
    })

    return {
      id: codeId,
      code: plainCode,
      codeHint,
      label: targetUser.fullName,
      recipientEmail,
      recipientPhone: targetUser.phone ?? '',
      roleGranted: args.roleGranted,
      expiresAt,
      portalSlug: hotel.adminPortalSlug,
    }
  },
})

/**
 * Génère un code personnel à usage unique (valide 7 jours) attribué à un employé précis.
 * Le propriétaire remet ce code + le lien actif à l'employé (WhatsApp, copie ou email).
 */
export const createEmployeeInviteCode = mutation({
  args: {
    hotelId: v.id('hotels'),
    label: v.string(),
    roleGranted: v.union(v.literal('receptionist'), v.literal('manager')),
    recipientEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(args.hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const cleanLabel = args.label.trim()
    if (cleanLabel.length < 2) {
      throw new ConvexError(
        'Indiquez le nom de l’employé (ex. Aminata Ouédraogo — Réception).',
      )
    }

    const cleanEmail = args.recipientEmail?.trim() || undefined
    if (cleanEmail && !isRealEmail(cleanEmail)) {
      throw new ConvexError(
        'Adresse email de l’employé invalide (ex. aminata@domaine.com).',
      )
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
      emailSentTo: cleanEmail,
      createdAt: now,
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'staff_access_code',
      entityId: codeId,
      action: 'create_employee_invite_code',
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
      portalSlug: hotel.adminPortalSlug,
      recipientEmail: cleanEmail ?? '',
    }
  },
})

/**
 * Envoie par email (Resend) un code personnel fraîchement généré ainsi que le lien
 * du portail et les 5 étapes d'activation directement à l'employé concerné.
 */
export const sendEmployeeInviteByEmail = mutation({
  args: {
    hotelId: v.id('hotels'),
    codeId: v.id('staffAccessCodes'),
    plainCode: v.string(),
    recipientEmail: v.string(),
    portalBaseUrl: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    await enforceRateLimit(ctx, {
      key: `send_employee_invite_email:${args.hotelId}`,
      maxRequests: 25,
      windowMs: 60 * 60 * 1000,
    })

    const cleanedEmail = args.recipientEmail.trim().toLowerCase()
    if (!isRealEmail(cleanedEmail)) {
      throw new ConvexError(
        'Adresse email destinataire invalide. Vérifiez le format (ex. employe@gmail.com).',
      )
    }

    const [hotel, invite] = await Promise.all([
      ctx.db.get(args.hotelId),
      ctx.db.get(args.codeId),
    ])
    if (!hotel) throw new ConvexError('Établissement introuvable.')
    if (
      !invite ||
      invite.hotelId !== args.hotelId ||
      invite.kind !== 'individual_invite'
    ) {
      throw new ConvexError('Code d’invitation introuvable pour cet établissement.')
    }
    if (invite.status !== 'active' || invite.expiresAt <= Date.now()) {
      throw new ConvexError(
        'Ce code n’est plus actif (utilisé, expiré ou annulé). Générez un nouveau code.',
      )
    }

    const normalized = normalizeStaffAccessCode(args.plainCode)
    const computedHash = await hashStaffAccessCode(normalized)
    if (computedHash !== invite.codeHash) {
      throw new ConvexError(
        'Impossible de vérifier ce code personnel. Générez un nouveau code si besoin.',
      )
    }

    await ctx.db.patch(invite._id, {
      emailSentTo: cleanedEmail,
      emailStatus: 'queued',
      emailError: undefined,
    })

    await ctx.scheduler.runAfter(
      0,
      internal.notifications.sendEmployeeInviteCodeEmail,
      {
        hotelId: hotel._id,
        codeId: invite._id,
        hotelName: hotel.name,
        employeeLabel: invite.label ?? 'Nouveau membre',
        roleGranted: invite.roleGranted,
        plainCode: args.plainCode.trim().toUpperCase(),
        portalSlug: hotel.adminPortalSlug,
        portalBaseUrl: args.portalBaseUrl,
        recipientEmail: cleanedEmail,
        expiresAt: invite.expiresAt,
      },
    )

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'staff_access_code',
      entityId: invite._id,
      action: 'send_employee_invite_email',
      after: {
        label: invite.label,
        codeHint: invite.codeHint,
        recipientEmail: cleanedEmail,
      },
    })

    return { ok: true, emailSentTo: cleanedEmail }
  },
})

/** Annule un code nominatif non encore utilisé. */
export const revokeEmployeeInviteCode = mutation({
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
      throw new ConvexError('Code introuvable pour cet établissement.')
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
      action: 'revoke_employee_invite_code',
      after: { codeHint: code.codeHint, label: code.label },
    })

    return { ok: true }
  },
})

/**
 * Régénère l'URL secrète `/$portalSlug/admin` (nouveau cycle de 7 jours),
 * maintient l'ancienne URL active pendant 1 heure de grâce avant 404 définitive,
 * et envoie automatiquement la nouvelle URL par email à la direction ET à tous les membres actifs.
 */
export const rotateWeeklyPortalSlugNow = mutation({
  args: {
    hotelId: v.id('hotels'),
    portalBaseUrl: v.optional(v.string()),
  },
  handler: async (ctx, { hotelId, portalBaseUrl }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const now = Date.now()
    const previousSlug = hotel.adminPortalSlug
    const nextSlug = generateAdminPortalSlug(hotel.slug)
    const expiresAt = now + SEVEN_DAYS_MS
    const previousValidUntil = now + ONE_HOUR_MS
    const { ownerEmail, recipients } = await resolveActivePortalRecipients(
      ctx,
      hotel,
    )
    const sentToLabel =
      recipients.length > 1
        ? `${recipients.length} membres actifs (direction + équipe)`
        : ownerEmail

    await ctx.db.patch(hotel._id, {
      adminPortalSlug: nextSlug,
      adminPortalRotatedAt: now,
      adminPortalExpiresAt: expiresAt,
      previousAdminPortalSlug: previousSlug,
      previousAdminPortalValidUntil: previousValidUntil,
      adminPortalEmailSentTo: sentToLabel,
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
        portalBaseUrl,
        recipientEmail: ownerEmail,
        recipientEmails: recipients,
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
      after: {
        adminPortalSlug: nextSlug,
        previousValidUntil,
        recipientCount: recipients.length,
        recipients,
      },
    })

    return {
      newAdminPortalSlug: nextSlug,
      expiresAt,
      previousValidUntil,
      emailSentTo: sentToLabel,
      recipientCount: recipients.length,
    }
  },
})

/** Coupe immédiatement l'ancienne URL en période de grâce (cas d'urgence, sans attendre la fin de l'heure). */
export const revokePreviousPortalNow = mutation({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const revokedSlug = hotel.previousAdminPortalSlug
    await ctx.db.patch(hotel._id, {
      previousAdminPortalSlug: undefined,
      previousAdminPortalValidUntil: undefined,
      updatedAt: Date.now(),
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      actorUserId: user._id,
      entityType: 'hotel',
      entityId: hotel._id,
      action: 'revoke_previous_admin_portal_now',
      after: { revokedSlug },
    })

    return { ok: true }
  },
})

/** Envoie par email à la direction ET à tous les membres actifs le lien actif actuel (sans changer l'URL). */
export const resendCurrentPortalLinkEmail = mutation({
  args: {
    hotelId: v.id('hotels'),
    portalBaseUrl: v.optional(v.string()),
  },
  handler: async (ctx, { hotelId, portalBaseUrl }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    await enforceRateLimit(ctx, {
      key: `resend_portal_email:${hotelId}`,
      maxRequests: 6,
      windowMs: 60 * 60 * 1000,
    })

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const now = Date.now()
    const expiresAt =
      hotel.adminPortalExpiresAt ?? hotel.adminPortalRotatedAt + SEVEN_DAYS_MS
    const { ownerEmail, recipients } = await resolveActivePortalRecipients(
      ctx,
      hotel,
    )
    const sentToLabel =
      recipients.length > 1
        ? `${recipients.length} membres actifs (direction + équipe)`
        : ownerEmail

    await ctx.db.patch(hotel._id, {
      adminPortalEmailSentTo: sentToLabel,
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
        portalBaseUrl,
        recipientEmail: ownerEmail,
        recipientEmails: recipients,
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
      after: { recipientCount: recipients.length, recipients },
    })

    return {
      ok: true,
      emailSentTo: sentToLabel,
      recipientCount: recipients.length,
    }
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
      throw new ConvexError('Membre introuvable pour cet établissement.')
    }

    if (target.userId === user._id && !isActive) {
      throw new ConvexError(
        'Vous ne pouvez pas bloquer votre propre compte propriétaire.',
      )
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
        throw new ConvexError(
          'Impossible de bloquer le dernier propriétaire/gérant actif de l’hôtel.',
        )
      }
    }

    const now = Date.now()
    await ctx.db.patch(target._id, {
      isActive,
      approvalStatus: isActive ? 'active' : 'blocked',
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

/**
 * Supprime définitivement un membre bloqué OU une demande en attente (« Refuser »).
 * Révoque également tout code d'activation encore actif destiné à ce membre.
 * Préserve la fiche `users` uniquement si elle est référencée par des paiements/réservations
 * comptables (intégrité DGI).
 */
export const removeBlockedTeamMember = mutation({
  args: {
    hotelId: v.id('hotels'),
    membershipId: v.id('memberships'),
  },
  handler: async (ctx, { hotelId, membershipId }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'manager',
      'super_admin',
    ])

    const target = await ctx.db.get(membershipId)
    if (!target || target.hotelId !== hotelId) {
      throw new ConvexError('Membre introuvable pour cet établissement.')
    }

    if (target.userId === user._id) {
      throw new ConvexError('Vous ne pouvez pas supprimer votre propre compte.')
    }

    if (target.role === 'super_admin') {
      throw new ConvexError('Impossible de supprimer un compte Super-Admin.')
    }

    const memberStatus = getMembershipStatus(target)
    if (memberStatus === 'active') {
      throw new ConvexError(
        'Vous devez d’abord bloquer ce membre avant de pouvoir le supprimer.',
      )
    }

    const targetUser = await ctx.db.get(target.userId)
    const now = Date.now()

    // Révoque les codes d'activation en attente ciblant cet utilisateur
    const targetedCodes = await ctx.db
      .query('staffAccessCodes')
      .withIndex('by_hotel_target_user', (q) =>
        q.eq('hotelId', hotelId).eq('targetUserId', target.userId),
      )
      .collect()
    for (const c of targetedCodes) {
      if (c.status === 'active') {
        await ctx.db.patch(c._id, {
          status: 'revoked',
          revokedAt: now,
          revokedByUserId: user._id,
        })
      }
    }

    await ctx.db.delete(target._id)

    // Supprime aussi la fiche `users` si elle n'est rattachée à aucun autre hôtel ni écriture comptable
    if (targetUser) {
      const [otherMemberships, hotelPayments, hotelBookings, hotelBlocks] =
        await Promise.all([
          ctx.db
            .query('memberships')
            .withIndex('by_user', (q) => q.eq('userId', targetUser._id))
            .collect(),
          ctx.db
            .query('payments')
            .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
            .collect(),
          ctx.db
            .query('bookings')
            .withIndex('by_hotel_checkin', (q) => q.eq('hotelId', hotelId))
            .collect(),
          ctx.db
            .query('blocks')
            .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
            .collect(),
        ])

      const hasHistoricalRecords =
        otherMemberships.length > 0 ||
        hotelPayments.some((p) => p.recordedByUserId === targetUser._id) ||
        hotelBookings.some((b) => b.createdByUserId === targetUser._id) ||
        hotelBlocks.some((bl) => bl.createdByUserId === targetUser._id)

      if (!hasHistoricalRecords) {
        await ctx.db.delete(targetUser._id)
      }
    }

    await recordAuditLog(ctx, {
      hotelId,
      actorUserId: user._id,
      entityType: 'membership',
      entityId: target._id,
      action:
        memberStatus === 'pending'
          ? 'reject_pending_staff_member'
          : 'delete_blocked_staff_member',
      after: {
        memberName: targetUser?.fullName ?? 'Membre',
        memberEmail: targetUser?.email ?? '—',
        role: target.role,
        previousStatus: memberStatus,
      },
    })

    return {
      ok: true,
      deletedName: targetUser?.fullName ?? 'Membre',
      wasPending: memberStatus === 'pending',
    }
  },
})

/**
 * Vérifie les droits Gérant / Propriétaire, applique le rate-limit anti-spam et résout
 * la liste exacte des destinataires actifs (global ou sélection individuelle) pour un
 * envoi d'email éphémère de direction. Ne stocke JAMAIS l'objet ni le message en base.
 */
export const authorizeTeamBroadcast = internalMutation({
  args: {
    hotelId: v.id('hotels'),
    mode: v.union(v.literal('all'), v.literal('selected')),
    targetUserIds: v.optional(v.array(v.id('users'))),
    includeSenderCopy: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'manager',
      'super_admin',
    ])

    await enforceRateLimit(ctx, {
      key: `team_broadcast_email:${args.hotelId}`,
      maxRequests: 20,
      windowMs: 60 * 60 * 1000,
    })

    const hotel = await ctx.db.get(args.hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_hotel', (q) => q.eq('hotelId', args.hotelId))
      .collect()

    const activeMemberships = memberships.filter(
      (m) => getMembershipStatus(m) === 'active',
    )
    const activeUsers = await Promise.all(
      activeMemberships.map((m) => ctx.db.get(m.userId)),
    )

    const senderEmail = isRealEmail(user.email)
      ? user.email.trim()
      : await resolveOwnerSecurityEmail(ctx, hotel)

    const allowedTargetIds =
      args.mode === 'selected'
        ? new Set((args.targetUserIds ?? []).map((id) => String(id)))
        : null

    if (args.mode === 'selected' && (!allowedTargetIds || allowedTargetIds.size === 0)) {
      throw new ConvexError(
        'Sélectionnez au moins un membre actif destinataire avant d’envoyer.',
      )
    }

    const seenEmails = new Set<string>()
    const recipients: Array<{ fullName: string; email: string }> = []

    const pushRecipient = (fullName: string, candidateEmail?: string | null) => {
      if (!isRealEmail(candidateEmail)) return
      const cleaned = candidateEmail.trim()
      const key = cleaned.toLowerCase()
      if (seenEmails.has(key)) return
      seenEmails.add(key)
      recipients.push({ fullName: fullName.trim() || 'Membre', email: cleaned })
    }

    for (const u of activeUsers) {
      if (!u) continue
      if (args.mode === 'selected') {
        if (!allowedTargetIds?.has(String(u._id))) continue
        pushRecipient(u.fullName, u.email)
      } else {
        if (u._id === user._id && !args.includeSenderCopy) continue
        pushRecipient(u.fullName, u.email)
      }
    }

    if (args.includeSenderCopy) {
      pushRecipient(user.fullName, senderEmail)
    }

    if (recipients.length === 0) {
      throw new ConvexError(
        args.mode === 'all'
          ? 'Aucun autre membre actif avec une adresse email valide. Cochez « Recevoir une copie » pour vous envoyer un test.'
          : 'Aucun des membres sélectionnés ne possède une adresse email valide.',
      )
    }

    return {
      hotelName: hotel.name,
      senderName: user.fullName || 'La direction',
      senderEmail,
      recipients,
    }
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
      throw new ConvexError('Membre introuvable pour cet établissement.')
    }

    if (target.userId === user._id && role !== 'manager') {
      throw new ConvexError(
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
        throw new ConvexError(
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

/** Met à jour l'adresse email de direction recevant automatiquement la nouvelle URL tous les 7 jours. */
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
      throw new ConvexError('Adresse email invalide.')
    }

    const hotel = await ctx.db.get(hotelId)
    if (!hotel) throw new ConvexError('Établissement introuvable.')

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
 * Tâche planifiée Convex (toutes les heures via `crons.ts`) :
 * - Lorsque l'URL secrète `/$portalSlug/admin` arrive au bout de 7 jours, génère une nouvelle URL,
 *   accorde 1 heure de grâce sur l'ancienne URL (avant 404 définitive) et envoie automatiquement
 *   le nouveau lien par email à la direction ET à tous les membres actifs.
 * - Nettoie aussi les champs `previousAdminPortalSlug` dont l'heure de grâce est échue.
 */
export const rotateExpiredAdminPortals = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const hotels = await ctx.db.query('hotels').collect()
    let rotatedCount = 0

    for (const hotel of hotels) {
      if (!hotel.isActive) continue

      // Nettoyage propre une fois l'heure de grâce écoulée
      if (
        hotel.previousAdminPortalSlug &&
        hotel.previousAdminPortalValidUntil &&
        now >= hotel.previousAdminPortalValidUntil
      ) {
        await ctx.db.patch(hotel._id, {
          previousAdminPortalSlug: undefined,
          previousAdminPortalValidUntil: undefined,
        })
      }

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
      const previousValidUntil = now + ONE_HOUR_MS
      const { ownerEmail, recipients } = await resolveActivePortalRecipients(
        ctx,
        hotel,
      )
      const sentToLabel =
        recipients.length > 1
          ? `${recipients.length} membres actifs (direction + équipe)`
          : ownerEmail

      await ctx.db.patch(hotel._id, {
        adminPortalSlug: nextSlug,
        adminPortalRotatedAt: now,
        adminPortalExpiresAt: nextExpiresAt,
        previousAdminPortalSlug: previousSlug,
        previousAdminPortalValidUntil: previousValidUntil,
        adminPortalEmailSentTo: sentToLabel,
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
          recipientEmail: ownerEmail,
          recipientEmails: recipients,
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
        after: {
          adminPortalSlug: nextSlug,
          previousValidUntil,
          recipientCount: recipients.length,
          recipients,
        },
      })

      rotatedCount += 1
    }

    return { rotatedCount }
  },
})
