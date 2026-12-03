import { Link, createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useQuery } from 'convex/react'
import {
  ArrowUpRight,
  BarChart3,
  BedDouble,
  CalendarDays,
  Clock,
  Grid2X2,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Tag,
} from 'lucide-react'
import { api } from '../../../../convex/_generated/api'
import type { Id } from '../../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/button'
import { AdminAddRoomModal } from '@/components/admin/AdminAddRoomModal'
import { AdminOverdueArrivalsCard } from '@/components/admin/AdminOverdueArrivalsCard'
import { AdminOperationsDeskCard } from '@/components/admin/dashboard/AdminOperationsDeskCard'
import {
  computeAdminDashboardAnalytics,
  formatIsoDateFrShort,
} from '@/lib/admin/kpi'
import { useAdminStore } from '@/lib/admin/admin-store'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/$portalSlug/admin/')({
  component: AdminDashboardPage,
})

function AdminDashboardPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const [addRoomModalOpen, setAddRoomModalOpen] = useState(false)
  const [dashboardNotice, setDashboardNotice] = useState<string | null>(null)

  const hotelId = store.hotelId as Id<'hotels'> | undefined
  const isConvexConnected = Boolean(store.isConvexConnected && hotelId)
  const isManager =
    !store.currentUserRole ||
    store.currentUserRole === 'manager' ||
    store.currentUserRole === 'super_admin'

  // Indicateurs temps réel complémentaires (messages visiteurs non lus & offres actives)
  const liveMessages = useQuery(
    api.messages.listHotelMessages,
    isConvexConnected && hotelId ? { hotelId } : 'skip',
  )
  const liveEvents = useQuery(
    api.events.listHotelEvents,
    isConvexConnected && hotelId ? { hotelId } : 'skip',
  )

  const unreadMessagesCount = liveMessages?.unreadCount ?? 0
  const activePricingEventsCount = liveEvents?.summary.activeCount ?? 0

  const analytics = useMemo(
    () =>
      computeAdminDashboardAnalytics({
        rooms: store.rooms,
        bookings: store.bookings,
        payments: store.payments,
        blocks: store.blocks,
        period: 'today',
      }),
    [store.rooms, store.bookings, store.payments, store.blocks],
  )

  const { kpis, roomInventory } = analytics
  const totalRoomsSafe = Math.max(1, roomInventory.totalRooms)

  return (
    <div className="space-y-6 font-sans">
      {/* En-tête sobre Réception & Jour J */}
      <header className="border border-stone-200 bg-white">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-end sm:p-6">
          <div>
            <nav
              aria-label="Fil d'Ariane"
              className="mb-1.5 flex items-center gap-2 text-xs text-[#57534e]"
            >
              <span>Administration</span>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-[#181513]">
                Réception &amp; Jour J
              </span>
            </nav>
            <h1 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] text-balance sm:text-3xl">
              Bonjour — {store.hotelName}
            </h1>
            <p className="mt-1 text-xs tabular-nums text-[#57534e]">
              Situation du {formatIsoDateFrShort(kpis.todayIso)} · Ouagadougou
              (UTC+0)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button
              className="col-span-2 h-11 sm:col-span-1"
              onClick={() => setAddRoomModalOpen(true)}
              size="sm"
              type="button"
              variant="terracotta"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              <span>Ajouter une chambre</span>
            </Button>
            <Button asChild className="h-11" size="sm" variant="default">
              <Link params={{ portalSlug }} to="/$portalSlug/admin/planning">
                <Grid2X2 className="mr-1.5 h-4 w-4" />
                <span>Planning</span>
              </Link>
            </Button>
            <Button asChild className="h-11" size="sm" variant="outline">
              <Link params={{ portalSlug }} to="/$portalSlug/admin/calendrier">
                <CalendarDays className="mr-1.5 h-4 w-4" />
                <span>Calendrier</span>
              </Link>
            </Button>
            {isManager && (
              <Button
                asChild
                className="col-span-2 h-11 sm:col-span-1"
                size="sm"
                variant="outline"
              >
                <Link params={{ portalSlug }} to="/$portalSlug/admin/finances">
                  <BarChart3 className="mr-1.5 h-4 w-4 text-[#b45309]" />
                  <span>Finances</span>
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Barre inférieure : alertes rapides cliquables */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#fbf9f6] px-5 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              className={cn(
                'inline-flex h-9 items-center gap-1.5 border px-3 font-medium tabular-nums transition-colors duration-150',
                kpis.pendingToReviewCount > 0
                  ? 'border-[#b45309]/40 bg-amber-50 text-[#92400e] hover:border-[#b45309]'
                  : 'border-stone-200 bg-white text-[#57534e] hover:border-stone-400 hover:text-[#181513]',
              )}
              params={{ portalSlug }}
              to="/$portalSlug/admin/reservations"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{kpis.pendingToReviewCount} en attente</span>
            </Link>

            <Link
              className={cn(
                'inline-flex h-9 items-center gap-1.5 border px-3 font-medium tabular-nums transition-colors duration-150',
                unreadMessagesCount > 0
                  ? 'border-[#b45309]/40 bg-amber-50 text-[#92400e] hover:border-[#b45309]'
                  : 'border-stone-200 bg-white text-[#57534e] hover:border-stone-400 hover:text-[#181513]',
              )}
              params={{ portalSlug }}
              to="/$portalSlug/admin/messages"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>
                {unreadMessagesCount} message
                {unreadMessagesCount > 1 ? 's' : ''} non lu
                {unreadMessagesCount > 1 ? 's' : ''}
              </span>
            </Link>

            <Link
              className={cn(
                'inline-flex h-9 items-center gap-1.5 border px-3 font-medium tabular-nums transition-colors duration-150',
                activePricingEventsCount > 0
                  ? 'border-[#047857]/35 bg-emerald-50 text-[#047857] hover:border-[#047857]'
                  : 'border-stone-200 bg-white text-[#57534e] hover:border-stone-400 hover:text-[#181513]',
              )}
              params={{ portalSlug }}
              to="/$portalSlug/admin/evenements"
            >
              <Tag className="h-3.5 w-3.5" />
              <span>
                {activePricingEventsCount} offre
                {activePricingEventsCount > 1 ? 's' : ''} active
                {activePricingEventsCount > 1 ? 's' : ''}
              </span>
            </Link>
          </div>

          <span className="text-xs tabular-nums text-[#57534e]">
            {roomInventory.freeCleanCount} chambre
            {roomInventory.freeCleanCount > 1 ? 's' : ''} prête
            {roomInventory.freeCleanCount > 1 ? 's' : ''} à vendre maintenant
          </span>
        </div>
      </header>

      {dashboardNotice && (
        <div
          className="flex items-center justify-between gap-3 border border-[#047857]/30 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950"
          role="status"
        >
          <span>{dashboardNotice}</span>
          <button
            className="cursor-pointer text-xs uppercase tracking-[0.08em] text-[#047857] hover:underline"
            onClick={() => setDashboardNotice(null)}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Bandeau unifié des 4 compteurs opérationnels du jour */}
      <section
        aria-label="Indicateurs opérationnels du jour"
        className="grid grid-cols-2 divide-y divide-stone-200 border border-stone-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0"
      >
        <div className="border-r border-stone-200 p-5 lg:border-r-0">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>Arrivées du jour</span>
            <LogIn className="h-4 w-4 text-[#047857]" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.arrivalsToday}
          </p>
          <span className="mt-0.5 block text-xs text-[#57534e]">
            Check-in attendus aujourd’hui
          </span>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>Départs du jour</span>
            <LogOut className="h-4 w-4 text-[#181513]" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.departuresToday}
          </p>
          <span className="mt-0.5 block text-xs text-[#57534e]">
            Check-out prévus aujourd’hui
          </span>
        </div>

        <div className="border-r border-stone-200 p-5 lg:border-r-0">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>Occupation du jour</span>
            <BedDouble className="h-4 w-4 text-[#b45309]" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.occupancyRatePct} %
          </p>
          <span className="mt-0.5 block text-xs tabular-nums text-[#57534e]">
            {kpis.occupiedRoomsToday} / {kpis.activeRoomsTotal} chambres
            commercialisables
          </span>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-[0.08em] text-[#57534e]">
            <span>En attente</span>
            <Clock className="h-4 w-4 text-[#b45309]" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#b45309]">
            {kpis.pendingToReviewCount}
          </p>
          <span className="mt-0.5 block text-xs text-[#57534e]">
            Demandes à confirmer
          </span>
        </div>
      </section>

      {/* Alertes prioritaires d'arrivées en retard (délai de grâce J+1 No-Show) */}
      <AdminOverdueArrivalsCard />

      {/* Bloc central épuré : Feuille de route du jour + État du parc & Ménage */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <AdminOperationsDeskCard
            arrivals={analytics.arrivalsTodayList}
            departures={analytics.departuresTodayList}
            inHouse={analytics.inHouseTodayList}
            onNotice={(msg) => setDashboardNotice(msg)}
            pending={analytics.pendingList}
            portalSlug={portalSlug}
          />
        </div>

        <section
          aria-labelledby="fleet-status-heading"
          className="flex flex-col justify-between border border-stone-200 bg-white p-5 sm:p-6 xl:col-span-4"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2
                id="fleet-status-heading"
                className="font-serif text-xl font-normal text-[#181513]"
              >
                État du parc &amp; ménage
              </h2>
              <Link
                className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309] hover:underline"
                params={{ portalSlug }}
                to="/$portalSlug/admin/chambres"
              >
                <span>Gérer</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <p className="mt-0.5 text-xs tabular-nums text-[#57534e]">
              {roomInventory.totalRooms} chambres au total ·{' '}
              {roomInventory.sellableRooms} commercialisables
            </p>

            {/* Barre segmentée 0px */}
            <div
              aria-label="Répartition visuelle du parc chambres"
              className="mt-5 flex h-3 w-full overflow-hidden bg-stone-200"
            >
              {roomInventory.freeCleanCount > 0 && (
                <div
                  className="bg-[#047857]"
                  style={{
                    width: `${(roomInventory.freeCleanCount / totalRoomsSafe) * 100}%`,
                  }}
                />
              )}
              {roomInventory.occupiedCount > 0 && (
                <div
                  className="bg-[#b45309]"
                  style={{
                    width: `${(roomInventory.occupiedCount / totalRoomsSafe) * 100}%`,
                  }}
                />
              )}
              {roomInventory.freeDirtyCount > 0 && (
                <div
                  className="bg-[#9f1239]"
                  style={{
                    width: `${(roomInventory.freeDirtyCount / totalRoomsSafe) * 100}%`,
                  }}
                />
              )}
              {roomInventory.blockedTodayCount + roomInventory.maintenanceCount >
                0 && (
                <div
                  className="bg-[#57534e]"
                  style={{
                    width: `${((roomInventory.blockedTodayCount + roomInventory.maintenanceCount) / totalRoomsSafe) * 100}%`,
                  }}
                />
              )}
            </div>

            <dl className="mt-5 divide-y divide-stone-200/80 text-xs tabular-nums">
              <div className="flex items-center justify-between py-3">
                <dt className="inline-flex items-center gap-2 text-[#181513]">
                  <span className="h-2.5 w-2.5 bg-[#047857]" />
                  <span>Libres &amp; prêtes à vendre</span>
                </dt>
                <dd className="text-sm font-semibold text-[#047857]">
                  {roomInventory.freeCleanCount}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="inline-flex items-center gap-2 text-[#181513]">
                  <span className="h-2.5 w-2.5 bg-[#b45309]" />
                  <span>Occupées aujourd’hui</span>
                </dt>
                <dd className="text-sm font-semibold text-[#181513]">
                  {roomInventory.occupiedCount}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="inline-flex items-center gap-2 text-[#181513]">
                  <span className="h-2.5 w-2.5 bg-[#9f1239]" />
                  <span>Libres à nettoyer</span>
                </dt>
                <dd className="text-sm font-semibold text-[#9f1239]">
                  {roomInventory.freeDirtyCount}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="inline-flex items-center gap-2 text-[#181513]">
                  <span className="h-2.5 w-2.5 bg-[#57534e]" />
                  <span>Maintenance / Bloquées</span>
                </dt>
                <dd className="text-sm font-semibold text-[#57534e]">
                  {roomInventory.maintenanceCount +
                    roomInventory.blockedTodayCount}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 border-t border-stone-200 pt-4">
            <Button asChild className="h-11 w-full" variant="outline">
              <Link params={{ portalSlug }} to="/$portalSlug/admin/chambres">
                <span>Ouvrir la gestion des chambres</span>
                <ArrowUpRight className="ml-1.5 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>
      </div>

      <AdminAddRoomModal
        onClose={() => setAddRoomModalOpen(false)}
        onSaved={(msg) => setDashboardNotice(msg)}
        open={addRoomModalOpen}
      />
    </div>
  )
}
