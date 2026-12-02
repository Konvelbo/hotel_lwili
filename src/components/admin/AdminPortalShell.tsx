import { useEffect, useRef } from 'react'
import type * as React from 'react'
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { UserButton } from '@clerk/tanstack-react-start'
import { useQuery } from 'convex/react'
import { toast } from 'sonner'
import {
  BedDouble,
  CalendarDays,
  ClipboardList,
  Clock,
  CreditCard,
  ExternalLink,
  Grid2X2,
  LayoutDashboard,
  MessageSquare,
  Settings,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { cn } from '@/lib/utils'
import { useAdminStore } from '@/lib/admin/admin-store'
import {
  installAdminAudioUnlock,
  playMessageNotificationSound,
} from '@/lib/admin/notification-sound'

interface AdminPortalShellProps {
  portalSlug: string
  hotelName: string
  isGracePeriodSlug?: boolean
  graceEndsAt?: number | null
  activePortalSlug?: string
  children: React.ReactNode
}

export function AdminPortalShell({
  portalSlug,
  hotelName,
  isGracePeriodSlug = false,
  graceEndsAt = null,
  activePortalSlug,
  children,
}: AdminPortalShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const navigate = useNavigate()
  const store = useAdminStore()
  const isConvexConnected = store.isConvexConnected
  const hotelId = store.hotelId as Id<'hotels'> | undefined
  const isManagerOrSuper =
    !store.currentUserRole ||
    store.currentUserRole === 'manager' ||
    store.currentUserRole === 'super_admin'

  // Abonnement temps réel aux messages visiteurs pour le badge et le toast + son en bas à droite
  const liveMessages = useQuery(
    api.messages.listHotelMessages,
    hotelId && isConvexConnected ? { hotelId } : 'skip',
  )
  const unreadMessagesCount = liveMessages?.unreadCount ?? 0
  const seenMessageIdsRef = useRef<Set<string> | null>(null)

  useEffect(() => {
    return installAdminAudioUnlock()
  }, [])

  useEffect(() => {
    if (!liveMessages) return
    const items = liveMessages.messages

    // Premier chargement : mémorise l'historique existant sans déclencher de toast/son
    if (seenMessageIdsRef.current === null) {
      seenMessageIdsRef.current = new Set(items.map((m) => m.id))
      return
    }

    const newlyArrived = items.filter((m) => !seenMessageIdsRef.current!.has(m.id))
    for (const m of items) {
      seenMessageIdsRef.current.add(m.id)
    }

    if (newlyArrived.length === 0) return

    void playMessageNotificationSound()

    for (const msg of newlyArrived.slice(0, 3)) {
      const preview =
        msg.message.length > 90
          ? `${msg.message.slice(0, 90).trim()}…`
          : msg.message
      toast(`Nouveau message · ${msg.fullName}`, {
        position: 'bottom-right',
        duration: 9000,
        description: `${msg.subject} — ${preview}`,
        className: 'border-l-4! border-l-[#b45309]!',
        action: {
          label: 'Lire',
          onClick: () => {
            navigate({
              to: '/$portalSlug/admin/messages',
              params: { portalSlug },
            })
          },
        },
      })
    }
  }, [liveMessages, navigate, portalSlug])

  const base = `/${portalSlug}/admin`

  const navItems = [
    {
      label: 'Tableau',
      to: '/$portalSlug/admin' as const,
      icon: LayoutDashboard,
      isActive: pathname === base || pathname === `${base}/`,
      managerOnly: false,
    },
    {
      label: 'Planning',
      to: '/$portalSlug/admin/planning' as const,
      icon: Grid2X2,
      isActive: pathname.startsWith(`${base}/planning`),
      managerOnly: false,
    },
    {
      label: 'Calendrier',
      to: '/$portalSlug/admin/calendrier' as const,
      icon: CalendarDays,
      isActive: pathname.startsWith(`${base}/calendrier`),
      managerOnly: false,
    },
    {
      label: 'Réservations',
      to: '/$portalSlug/admin/reservations' as const,
      icon: ClipboardList,
      isActive: pathname.startsWith(`${base}/reservations`),
      managerOnly: false,
    },
    {
      label: 'Chambres',
      to: '/$portalSlug/admin/chambres' as const,
      icon: BedDouble,
      isActive: pathname.startsWith(`${base}/chambres`),
      managerOnly: false,
    },
    {
      label: 'Clients',
      to: '/$portalSlug/admin/clients' as const,
      icon: Users,
      isActive: pathname.startsWith(`${base}/clients`),
      managerOnly: false,
      badgeCount: 0,
    },
    {
      label: 'Messages',
      to: '/$portalSlug/admin/messages' as const,
      icon: MessageSquare,
      isActive: pathname.startsWith(`${base}/messages`),
      managerOnly: false,
      badgeCount: unreadMessagesCount,
    },
    {
      label: 'Paiements',
      to: '/$portalSlug/admin/paiements' as const,
      icon: CreditCard,
      isActive: pathname.startsWith(`${base}/paiements`),
      managerOnly: false,
      badgeCount: 0,
    },
    {
      label: 'Équipe',
      to: '/$portalSlug/admin/equipe' as const,
      icon: ShieldCheck,
      isActive: pathname.startsWith(`${base}/equipe`),
      managerOnly: true,
    },
    {
      label: 'Paramètres',
      to: '/$portalSlug/admin/parametres' as const,
      icon: Settings,
      isActive: pathname.startsWith(`${base}/parametres`),
      managerOnly: true,
    },
  ].filter((item) => !item.managerOnly || isManagerOrSuper)

  const roleBadgeLabel =
    store.currentUserRole === 'receptionist'
      ? 'Réception'
      : store.currentUserRole === 'super_admin'
        ? 'Super-Admin'
        : 'Direction'

  return (
    <div className="min-h-screen bg-[#faf8f5] font-sans text-[#181513]">
      <header className="sticky top-0 z-40 border-b border-stone-800 bg-[#141210] text-white">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-none border border-[#fcd34d]/35 bg-[#fcd34d]/10 text-[#fcd34d]">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-serif text-base leading-none text-white sm:text-lg">
                  {hotelName}
                </span>
                <span className="border border-[#fcd34d]/35 bg-[#fcd34d]/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] text-[#fcd34d]">
                  {roleBadgeLabel}
                </span>
              </div>
              <p className="mt-1 flex items-center gap-2.5 text-[11px] text-stone-300">
                <span>Portail privé · Adresse renouvelée tous les 7 jours</span>
                {isConvexConnected && (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <span className="h-1.5 w-1.5 bg-emerald-400" />
                    <span>Synchronisé</span>
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              className="hidden h-9 items-center gap-1.5 border border-white/20 px-3.5 text-[11px] font-medium uppercase tracking-[0.1em] text-stone-200 transition-colors hover:border-white/50 hover:text-white sm:inline-flex"
              to="/"
            >
              <span>Site public</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <UserButton />
          </div>
        </div>

        {/* Barre d'onglets scrollable 1 clic mobile & desktop (cibles 44px) */}
        <div className="border-t border-white/10 bg-[#1a1715]">
          <nav
            aria-label="Navigation administration"
            className="mx-auto flex max-w-[1600px] items-center gap-1 overflow-x-auto px-4 sm:px-6"
          >
            {navItems.map((item) => {
              const Icon = item.icon
              const badge =
                'badgeCount' in item && typeof item.badgeCount === 'number'
                  ? item.badgeCount
                  : 0
              return (
                <Link
                  className={cn(
                    'relative inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-none px-3.5 text-[11px] font-medium uppercase tracking-[0.1em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#fcd34d]',
                    item.isActive
                      ? 'bg-white/10 text-[#fcd34d]'
                      : 'text-stone-300 hover:bg-white/5 hover:text-white',
                  )}
                  key={item.to}
                  params={{ portalSlug }}
                  to={item.to}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {badge > 0 && (
                    <span className="inline-flex min-w-[20px] items-center justify-center bg-[#b45309] px-1.5 py-0.5 text-xs font-semibold leading-none tabular-nums text-white">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                  {item.isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b45309]" />
                  )}
                </Link>
              )
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-7 sm:px-6 sm:py-9">
        {isGracePeriodSlug && graceEndsAt && (
          <div className="mb-6 flex flex-col justify-between gap-3 border border-amber-500/50 bg-amber-50 px-5 py-3.5 text-xs text-amber-950 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
              <span>
                <strong>Adresse du portail renouvelée :</strong> cette ancienne
                URL restera accessible encore{' '}
                <strong className="tabular-nums">
                  {Math.max(
                    1,
                    Math.ceil((graceEndsAt - Date.now()) / (60 * 1000)),
                  )}{' '}
                  min
                </strong>{' '}
                avant de basculer en 404. Utilisez la nouvelle adresse transmise
                par la direction.
              </span>
            </div>
            {isManagerOrSuper &&
              (activePortalSlug || store.adminPortalSlug) && (
                <Link
                  className="inline-flex h-9 shrink-0 items-center border border-[#181513] bg-[#181513] px-3.5 text-[11px] font-medium uppercase tracking-[0.1em] text-white hover:bg-stone-800"
                  params={{
                    portalSlug: activePortalSlug || store.adminPortalSlug,
                  }}
                  to="/$portalSlug/admin/equipe"
                >
                  Ouvrir la nouvelle URL
                </Link>
              )}
          </div>
        )}
        {children}
      </main>
    </div>
  )
}
