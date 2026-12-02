import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { requireHotelRole } from './lib/auth'
import { enforceRateLimit } from './lib/rateLimit'
import { recordAuditLog } from './lib/audit'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Envoi d'un message visiteur depuis la chat-box publique de la vitrine.
 * Protégé par honeypot anti-spam, limitation de débit serveur et validation stricte.
 * Ne divulgue aucune donnée privée et n'autorise aucune lecture/suppression.
 */
export const sendPublicGuestMessage = mutation({
  args: {
    hotelSlug: v.string(),
    fullName: v.string(),
    email: v.string(),
    phone: v.optional(v.string()),
    subject: v.string(),
    message: v.string(),
    sourcePath: v.optional(v.string()),
    honeypot: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (args.honeypot && args.honeypot.trim().length > 0) {
      throw new ConvexError('Requête rejetée par la protection anti-spam.')
    }

    const cleanName = args.fullName.trim().replace(/\s+/g, ' ')
    const cleanEmail = args.email.trim().toLowerCase()
    const cleanPhone = args.phone?.trim() || undefined
    const cleanSubject = args.subject.trim().replace(/\s+/g, ' ')
    const cleanMessage = args.message.trim()

    if (cleanName.length < 2 || cleanName.length > 120) {
      throw new ConvexError(
        'Veuillez indiquer votre nom complet (entre 2 et 120 caractères).',
      )
    }
    if (!EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 160) {
      throw new ConvexError('Veuillez saisir une adresse email valide.')
    }
    if (cleanPhone) {
      const digits = cleanPhone.replace(/\D/g, '')
      if (digits.length < 6 || cleanPhone.length > 40) {
        throw new ConvexError(
          'Numéro de téléphone invalide (laissez vide ou indiquez au moins 6 chiffres).',
        )
      }
    }
    if (cleanSubject.length < 2 || cleanSubject.length > 160) {
      throw new ConvexError(
        'Veuillez préciser l’objet de votre message (entre 2 et 160 caractères).',
      )
    }
    if (cleanMessage.length < 5 || cleanMessage.length > 3000) {
      throw new ConvexError(
        'Votre message doit contenir entre 5 et 3 000 caractères.',
      )
    }

    const hotel = await ctx.db
      .query('hotels')
      .withIndex('by_slug', (q) => q.eq('slug', args.hotelSlug))
      .unique()

    if (!hotel || !hotel.isActive) {
      throw new ConvexError('Établissement introuvable.')
    }

    await enforceRateLimit(ctx, {
      key: `guest_message:${hotel._id}:${cleanEmail}`,
      maxRequests: 6,
      windowMs: 15 * 60 * 1000,
    })

    const rawSource = args.sourcePath?.trim()
    const safeSourcePath =
      rawSource && rawSource.startsWith('/') && !rawSource.startsWith('//')
        ? rawSource.slice(0, 120)
        : undefined

    const now = Date.now()
    const messageId = await ctx.db.insert('guestMessages', {
      hotelId: hotel._id,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      subject: cleanSubject,
      message: cleanMessage,
      sourcePath: safeSourcePath,
      status: 'unread',
      createdAt: now,
    })

    await recordAuditLog(ctx, {
      hotelId: hotel._id,
      entityType: 'guest_message',
      entityId: messageId,
      action: 'guest_message_received',
      after: {
        fullName: cleanName,
        email: cleanEmail,
        subject: cleanSubject,
        preview:
          cleanMessage.length > 90
            ? `${cleanMessage.slice(0, 90).trim()}…`
            : cleanMessage,
      },
    })

    return { ok: true, messageId, createdAt: now }
  },
})

/**
 * Liste temps réel des messages visiteurs d'un hôtel pour l'espace d'administration.
 * Strictement réservée aux membres actifs (`receptionist`, `manager`, `super_admin`).
 */
export const listHotelMessages = query({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    await requireHotelRole(ctx, hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const rows = await ctx.db
      .query('guestMessages')
      .withIndex('by_hotel', (q) => q.eq('hotelId', hotelId))
      .order('desc')
      .collect()

    const unreadCount = rows.filter((m) => m.status === 'unread').length

    return {
      messages: rows.map((m) => ({
        id: m._id,
        fullName: m.fullName,
        email: m.email,
        phone: m.phone ?? '',
        subject: m.subject,
        message: m.message,
        sourcePath: m.sourcePath ?? '',
        status: m.status,
        readAt: m.readAt ?? null,
        createdAt: m.createdAt,
      })),
      unreadCount,
      totalCount: rows.length,
    }
  },
})

/**
 * Marque un message visiteur comme lu ou non lu (réceptionniste / gérant / super-admin).
 */
export const setGuestMessageStatus = mutation({
  args: {
    hotelId: v.id('hotels'),
    messageId: v.id('guestMessages'),
    status: v.union(v.literal('unread'), v.literal('read')),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const existing = await ctx.db.get(args.messageId)
    if (!existing || existing.hotelId !== args.hotelId) {
      throw new ConvexError('Message introuvable pour cet établissement.')
    }

    const now = Date.now()
    await ctx.db.patch(existing._id, {
      status: args.status,
      readAt: args.status === 'read' ? now : undefined,
      readByUserId: args.status === 'read' ? user._id : undefined,
    })

    return { ok: true, status: args.status }
  },
})

/**
 * Marque tous les messages non lus d'un hôtel comme lus en un clic.
 */
export const markAllMessagesRead = mutation({
  args: { hotelId: v.id('hotels') },
  handler: async (ctx, { hotelId }) => {
    const { user } = await requireHotelRole(ctx, hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const unread = await ctx.db
      .query('guestMessages')
      .withIndex('by_hotel_status', (q) =>
        q.eq('hotelId', hotelId).eq('status', 'unread'),
      )
      .collect()

    const now = Date.now()
    for (const msg of unread) {
      await ctx.db.patch(msg._id, {
        status: 'read',
        readAt: now,
        readByUserId: user._id,
      })
    }

    return { ok: true, updatedCount: unread.length }
  },
})

/**
 * Supprime définitivement un message visiteur de la boîte de réception.
 * Autorisé pour le réceptionniste, le gérant et le super-admin de CET hôtel uniquement.
 */
export const deleteGuestMessage = mutation({
  args: {
    hotelId: v.id('hotels'),
    messageId: v.id('guestMessages'),
  },
  handler: async (ctx, args) => {
    const { user } = await requireHotelRole(ctx, args.hotelId, [
      'receptionist',
      'manager',
      'super_admin',
    ])

    const existing = await ctx.db.get(args.messageId)
    if (!existing || existing.hotelId !== args.hotelId) {
      throw new ConvexError('Message introuvable pour cet établissement.')
    }

    await ctx.db.delete(existing._id)

    await recordAuditLog(ctx, {
      hotelId: args.hotelId,
      actorUserId: user._id,
      entityType: 'guest_message',
      entityId: existing._id,
      action: 'delete_guest_message',
      before: {
        fullName: existing.fullName,
        email: existing.email,
        subject: existing.subject,
      },
    })

    return { ok: true }
  },
})
