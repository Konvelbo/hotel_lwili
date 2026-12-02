import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  requireAuthenticatedUser,
  requireHotelRole,
  resolveAdminPortalWithGrace,
} from '../convex/lib/auth'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CONVEX_DIR = path.resolve(__dirname, '../convex')

interface MockUser {
  _id: string
  clerkUserId: string
  fullName: string
  email: string
  isSuperAdmin: boolean
}

interface MockMembership {
  _id: string
  hotelId: string
  userId: string
  role: 'receptionist' | 'manager' | 'super_admin'
  isActive: boolean
  approvalStatus?: 'pending' | 'active' | 'blocked'
}

interface MockHotel {
  _id: string
  slug: string
  isActive: boolean
  adminPortalSlug: string
  previousAdminPortalSlug?: string
  previousAdminPortalValidUntil?: number
}

/**
 * Construit un contexte Convex minimaliste fidèle pour tester en isolation
 * les gardes d'authentification et d'autorisation serveur (`convex/lib/auth.ts`).
 */
function createMockAuthCtx(params: {
  subject: string | null
  users?: MockUser[]
  memberships?: MockMembership[]
  hotels?: MockHotel[]
}) {
  const users = params.users ?? []
  const memberships = params.memberships ?? []
  const hotels = params.hotels ?? []

  return {
    auth: {
      getUserIdentity: async () =>
        params.subject ? { subject: params.subject } : null,
    },
    db: {
      query: (table: string) => ({
        withIndex: (_indexName: string, builder: (q: any) => any) => {
          const filters: Record<string, unknown> = {}
          const q = {
            eq(field: string, value: unknown) {
              filters[field] = value
              return q
            },
          }
          builder(q)

          return {
            unique: async () => {
              if (table === 'users') {
                return (
                  users.find((u) => u.clerkUserId === filters.clerkUserId) ??
                  null
                )
              }
              if (table === 'memberships') {
                return (
                  memberships.find(
                    (m) =>
                      m.hotelId === filters.hotelId &&
                      m.userId === filters.userId,
                  ) ?? null
                )
              }
              if (table === 'hotels') {
                if ('adminPortalSlug' in filters) {
                  return (
                    hotels.find(
                      (h) => h.adminPortalSlug === filters.adminPortalSlug,
                    ) ?? null
                  )
                }
                if ('previousAdminPortalSlug' in filters) {
                  return (
                    hotels.find(
                      (h) =>
                        h.previousAdminPortalSlug ===
                        filters.previousAdminPortalSlug,
                    ) ?? null
                  )
                }
              }
              return null
            },
          }
        },
      }),
    },
  } as any
}

describe('Sécurité RBAC & isolation multi-hôtels (convex/lib/auth.ts)', () => {
  const HOTEL_A = 'hotel_a' as any
  const HOTEL_B = 'hotel_b' as any

  const baseUsers: MockUser[] = [
    {
      _id: 'u_manager',
      clerkUserId: 'clerk_manager',
      fullName: 'Direction Lwili',
      email: 'direction@hotellwili.bf',
      isSuperAdmin: false,
    },
    {
      _id: 'u_receptionist',
      clerkUserId: 'clerk_receptionist',
      fullName: 'Réception Lwili',
      email: 'reception@hotellwili.bf',
      isSuperAdmin: false,
    },
    {
      _id: 'u_pending',
      clerkUserId: 'clerk_pending',
      fullName: 'Nouveau Candidat',
      email: 'pending@example.com',
      isSuperAdmin: false,
    },
    {
      _id: 'u_blocked',
      clerkUserId: 'clerk_blocked',
      fullName: 'Ancien Employé Bloqué',
      email: 'blocked@example.com',
      isSuperAdmin: false,
    },
    {
      _id: 'u_other_hotel',
      clerkUserId: 'clerk_other_hotel',
      fullName: 'Gérant Autre Hôtel',
      email: 'other@hotel-b.bf',
      isSuperAdmin: false,
    },
  ]

  const baseMemberships: MockMembership[] = [
    {
      _id: 'm_manager',
      hotelId: HOTEL_A,
      userId: 'u_manager',
      role: 'manager',
      isActive: true,
      approvalStatus: 'active',
    },
    {
      _id: 'm_receptionist',
      hotelId: HOTEL_A,
      userId: 'u_receptionist',
      role: 'receptionist',
      isActive: true,
      approvalStatus: 'active',
    },
    {
      _id: 'm_pending',
      hotelId: HOTEL_A,
      userId: 'u_pending',
      role: 'receptionist',
      // Même si isActive était erronément à true, approvalStatus 'pending' doit bloquer !
      isActive: true,
      approvalStatus: 'pending',
    },
    {
      _id: 'm_blocked',
      hotelId: HOTEL_A,
      userId: 'u_blocked',
      role: 'manager',
      isActive: false,
      approvalStatus: 'blocked',
    },
    {
      _id: 'm_other_hotel',
      hotelId: HOTEL_B,
      userId: 'u_other_hotel',
      role: 'manager',
      isActive: true,
      approvalStatus: 'active',
    },
  ]

  it('rejette un intrus non authentifié (anonyme)', async () => {
    const ctx = createMockAuthCtx({
      subject: null,
      users: baseUsers,
      memberships: baseMemberships,
    })

    await expect(requireAuthenticatedUser(ctx)).rejects.toThrow(
      /Authentification requise/i,
    )
    await expect(
      requireHotelRole(ctx, HOTEL_A, ['receptionist', 'manager', 'super_admin']),
    ).rejects.toThrow(/Authentification requise/i)
  })

  it('rejette un compte Clerk externe non enregistré dans l’équipe', async () => {
    const ctx = createMockAuthCtx({
      subject: 'clerk_random_intruder',
      users: baseUsers,
      memberships: baseMemberships,
    })

    await expect(
      requireHotelRole(ctx, HOTEL_A, ['receptionist', 'manager', 'super_admin']),
    ).rejects.toThrow(/aucun hôtel/i)
  })

  it('rejette un membre en attente de validation (`pending`)', async () => {
    const ctx = createMockAuthCtx({
      subject: 'clerk_pending',
      users: baseUsers,
      memberships: baseMemberships,
    })

    await expect(
      requireHotelRole(ctx, HOTEL_A, ['receptionist', 'manager', 'super_admin']),
    ).rejects.toThrow(/Accès refusé/i)
  })

  it('rejette immédiatement un ex-employé bloqué (`blocked` / `isActive: false`)', async () => {
    const ctx = createMockAuthCtx({
      subject: 'clerk_blocked',
      users: baseUsers,
      memberships: baseMemberships,
    })

    await expect(
      requireHotelRole(ctx, HOTEL_A, ['receptionist', 'manager', 'super_admin']),
    ).rejects.toThrow(/Accès refusé/i)
  })

  it('bloque toute élévation de privilèges (réceptionniste sur une action réservée au gérant)', async () => {
    const ctx = createMockAuthCtx({
      subject: 'clerk_receptionist',
      users: baseUsers,
      memberships: baseMemberships,
    })

    // Autorisé pour les tâches réception
    const allowed = await requireHotelRole(ctx, HOTEL_A, [
      'receptionist',
      'manager',
      'super_admin',
    ])
    expect(allowed.role).toBe('receptionist')

    // Refusé pour suppression de saison, gestion équipe, paramètres ou suppression membre
    await expect(
      requireHotelRole(ctx, HOTEL_A, ['manager', 'super_admin']),
    ).rejects.toThrow(/Droits insuffisants/i)
  })

  it('bloque toute tentative cross-tenant (gérant de l’hôtel B ciblant l’hôtel A)', async () => {
    const ctx = createMockAuthCtx({
      subject: 'clerk_other_hotel',
      users: baseUsers,
      memberships: baseMemberships,
    })

    await expect(
      requireHotelRole(ctx, HOTEL_A, ['receptionist', 'manager', 'super_admin']),
    ).rejects.toThrow(/Accès refusé/i)
  })

  it('refuse /admin, les slugs inconnus et les anciens slugs après la fenêtre de grâce d’1h', async () => {
    const now = Date.now()
    const ctx = createMockAuthCtx({
      subject: null,
      hotels: [
        {
          _id: HOTEL_A,
          slug: 'lwili',
          isActive: true,
          adminPortalSlug: 'lwili-active99',
          previousAdminPortalSlug: 'lwili-expired1',
          previousAdminPortalValidUntil: now - 10_000,
        },
        {
          _id: HOTEL_B,
          slug: 'lwili-grace',
          isActive: true,
          adminPortalSlug: 'lwili-new88888',
          previousAdminPortalSlug: 'lwili-grace777',
          previousAdminPortalValidUntil: now + 30 * 60 * 1000,
        },
      ],
    })

    expect(await resolveAdminPortalWithGrace(ctx, 'admin')).toBeNull()
    expect(await resolveAdminPortalWithGrace(ctx, '')).toBeNull()
    expect(await resolveAdminPortalWithGrace(ctx, 'lwili-intrusion')).toBeNull()
    expect(await resolveAdminPortalWithGrace(ctx, 'lwili-expired1')).toBeNull()

    const graceRes = await resolveAdminPortalWithGrace(ctx, 'lwili-grace777')
    expect(graceRes?.isGracePeriodSlug).toBe(true)

    const activeRes = await resolveAdminPortalWithGrace(ctx, 'lwili-active99')
    expect(activeRes?.isGracePeriodSlug).toBe(false)
    expect(activeRes?.hotel._id).toBe(HOTEL_A)
  })
})

describe('Audit de surface de sécurité Convex (aucune faille de régression)', () => {
  function readConvexFile(relPath: string): string {
    return fs.readFileSync(path.join(CONVEX_DIR, relPath), 'utf8')
  }

  /**
   * Extrait chaque bloc `export const <name> = (query|mutation|action)({...})`
   * d'un fichier Convex afin de vérifier ses gardes de sécurité.
   */
  function extractPublicEndpoints(source: string): Array<{
    name: string
    kind: string
    body: string
  }> {
    const regex =
      /export const (\w+)\s*=\s*(query|mutation|action)\s*\(/g
    const matches: Array<{ name: string; kind: string; index: number }> = []
    let m: RegExpExecArray | null
    while ((m = regex.exec(source)) !== null) {
      matches.push({ name: m[1], kind: m[2], index: m.index })
    }
    return matches.map((cur, idx) => {
      const end =
        idx + 1 < matches.length ? matches[idx + 1].index : source.length
      return {
        name: cur.name,
        kind: cur.kind,
        body: source.slice(cur.index, end),
      }
    })
  }

  it('interdit toute mutation publique sur seed.ts et migration 1:1 (doivent être internalMutation)', () => {
    const seedSrc = readConvexFile('seed.ts')
    expect(extractPublicEndpoints(seedSrc)).toHaveLength(0)
    expect(seedSrc).toContain('internalMutation(')

    const roomsSrc = readConvexFile('rooms.ts')
    expect(roomsSrc).toMatch(
      /export const normalizeRoomsToOneToOne\s*=\s*internalMutation\(/,
    )
  })

  it('protège 100 % des endpoints d’administration, de suppression (`db.delete`) et de lecture privée', () => {
    // Liste blanche exhaustive des seuls endpoints publics volontairement accessibles sans rôle admin
    const ALLOWED_PUBLIC_ENDPOINTS = new Set([
      'publicCatalog.ts:getHotelBySlug',
      'publicCatalog.ts:searchAvailability',
      'publicCatalog.ts:getPublicRoomsStatus',
      'events.ts:listPublicPricingEvents',
      'events.ts:validatePublicPromoCode',
      'planning.ts:getPublicCalendarEvents',
      'bookings.ts:createPublicBooking',
      'guestPortal.ts:lookupGuestBooking',
      'guestPortal.ts:cancelGuestBooking',
      'guestPortal.ts:confirmGuestLateArrival',
      'settings.ts:resolveAdminPortal',
      // Flux d'onboarding/accès portail secret (vérifient Clerk + portalSlug + rate limit)
      'team.ts:getAdminAccessState',
      'team.ts:bootstrapFirstOwner',
      'team.ts:registerPendingStaffAccount',
      'team.ts:redeemEmployeeInviteCode',
      // Action d'envoi broadcast (délègue immédiatement à internal.team.authorizeTeamBroadcast qui appelle requireHotelRole)
      'notifications.ts:sendTeamBroadcastEmail',
      // Chat-box publique vitrine (honeypot + rate limit + aucune lecture ni suppression)
      'messages.ts:sendPublicGuestMessage',
    ])

    const convexFiles = fs
      .readdirSync(CONVEX_DIR)
      .filter((f) => f.endsWith('.ts') && !f.startsWith('_'))

    for (const file of convexFiles) {
      const src = readConvexFile(file)
      const endpoints = extractPublicEndpoints(src)

      for (const ep of endpoints) {
        const fqName = `${file}:${ep.name}`

        // Aucun endpoint public en liste blanche ne doit JAMAIS appeler db.delete()
        if (ALLOWED_PUBLIC_ENDPOINTS.has(fqName)) {
          expect(
            ep.body,
            `${fqName} est public et ne doit jamais appeler db.delete`,
          ).not.toMatch(/\.db\.delete\s*\(/)
          continue
        }

        // Tout autre endpoint public est un endpoint ADMIN → DOIT appeler requireHotelRole()
        expect(
          ep.body,
          `L'endpoint admin ${fqName} DOIT appeler requireHotelRole()`,
        ).toMatch(/requireHotelRole\s*\(/)

        // Toute mutation destructive (db.delete) DOIT vérifier l'appartenance multi-tenant (hotelId)
        if (ep.body.includes('.db.delete(')) {
          expect(
            ep.body,
            `La suppression dans ${fqName} DOIT vérifier hotelId avant db.delete()`,
          ).toMatch(/\.hotelId\s*!==/)
        }
      }
    }
  })

  it('ne révèle jamais adminPortalSlug ni de données privées via les endpoints publics', () => {
    const settingsSrc = readConvexFile('settings.ts')
    const resolvePortal = extractPublicEndpoints(settingsSrc).find(
      (e) => e.name === 'resolveAdminPortal',
    )
    expect(resolvePortal).toBeDefined()
    expect(resolvePortal!.body).not.toContain('activePortalSlug')
    expect(resolvePortal!.body).not.toContain('ownerSecurityEmail')
    // L'ancienne mutation dupliquée ensureFirstHotelManager ne doit plus exister
    expect(settingsSrc).not.toContain('ensureFirstHotelManager')

    const catalogSrc = readConvexFile('publicCatalog.ts')
    const getHotel = extractPublicEndpoints(catalogSrc).find(
      (e) => e.name === 'getHotelBySlug',
    )
    expect(getHotel).toBeDefined()
    expect(getHotel!.body).not.toContain('adminPortalSlug')
    expect(getHotel!.body).not.toContain('previousAdminPortalSlug')
    expect(getHotel!.body).not.toContain('ownerSecurityEmail')
    expect(getHotel!.body).not.toContain('invoiceSequence')

    // getPublicRoomsStatus doit filtrer les chambres non publiées côté serveur
    const roomsStatus = extractPublicEndpoints(catalogSrc).find(
      (e) => e.name === 'getPublicRoomsStatus',
    )
    expect(roomsStatus).toBeDefined()
    expect(roomsStatus!.body).toMatch(/\.filter\(\s*\(rt\)\s*=>\s*rt\.isPublished\s*\)/)

    // getPublicCalendarEvents ne doit jamais exposer de PII client
    const planningSrc = readConvexFile('planning.ts')
    const publicCal = extractPublicEndpoints(planningSrc).find(
      (e) => e.name === 'getPublicCalendarEvents',
    )
    expect(publicCal).toBeDefined()
    expect(publicCal!.body).not.toContain('guestName')
    expect(publicCal!.body).not.toContain('guestPhone')
    expect(publicCal!.body).not.toContain('guestEmail')
    expect(publicCal!.body).not.toContain('internalNotes')
    expect(publicCal!.body).not.toContain('bookingCode')
  })

  it('protège les emails de factures contre l’injection HTML', () => {
    const invoicesSrc = readConvexFile('invoices.ts')
    expect(invoicesSrc).toContain('function escapeHtml(')
    expect(invoicesSrc).toContain('safeGuestName')
    expect(invoicesSrc).toContain('safeHotelName')
  })
})
