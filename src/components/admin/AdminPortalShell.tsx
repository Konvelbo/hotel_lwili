import type * as React from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { UserButton } from '@clerk/tanstack-react-start'
import {
  BedDouble,
  CalendarDays,
  ClipboardList,
  CreditCard,
  ExternalLink,
  Grid2X2,
  LayoutDashboard,
  Settings,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAdminStore } from '@/lib/admin/admin-store'

interface AdminPortalShellProps {
  portalSlug: string
  hotelName: string
  children: React.ReactNode
}

export function AdminPortalShell({
  portalSlug,
  hotelName,
  children,
}: AdminPortalShellProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const store = useAdminStore()
  const isConvexConnected = store.isConvexConnected
  const isManagerOrSuper =
    !store.currentUserRole ||
    store.currentUserRole === 'manager' ||
    store.currentUserRole === 'super_admin'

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
    },
    {
      label: 'Paiements',
      to: '/$portalSlug/admin/paiements' as const,
      icon: CreditCard,
      isActive: pathname.startsWith(`${base}/paiements`),
      managerOnly: false,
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
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-none border border-amber-400/35 bg-amber-400/10 text-amber-300">
              <Shield className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-serif text-base leading-none text-white sm:text-lg">
                  {hotelName}
                </span>
                <span className="border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-amber-300">
                  {roleBadgeLabel}
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-2 text-[10px] text-stone-400">
                <span>Portail privé · Double sécurité 7 jours</span>
                {isConvexConnected && (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <span className="h-1.5 w-1.5 bg-emerald-400" />
                    Base synchronisée
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              className="hidden items-center gap-1.5 border border-white/15 px-3 py-1.5 text-[11px] uppercase tracking-[0.1em] text-stone-300 transition-colors hover:border-white/40 hover:text-white sm:inline-flex"
              to="/"
            >
              <span>Site public</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
            <UserButton />
          </div>
        </div>

        {/* Barre d'onglets scrollable 1 clic mobile & desktop */}
        <div className="border-t border-white/10 bg-[#1a1715]">
          <nav
            aria-label="Navigation administration"
            className="mx-auto flex max-w-[1600px] items-center gap-1 overflow-x-auto px-4 py-1.5 sm:px-6"
          >
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-none border px-3 py-2 text-[11px] font-medium uppercase tracking-[0.09em] transition-colors',
                    item.isActive
                      ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                      : 'border-transparent text-stone-300 hover:border-white/15 hover:text-white',
                  )}
                  key={item.to}
                  params={{ portalSlug }}
                  to={item.to}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  )
}
