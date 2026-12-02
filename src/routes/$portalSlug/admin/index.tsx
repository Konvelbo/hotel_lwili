import { Link, createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Clock,
  Grid2X2,
  LogIn,
  LogOut,
  Plus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminAddRoomModal } from '@/components/admin/AdminAddRoomModal'
import { AdminOverdueArrivalsCard } from '@/components/admin/AdminOverdueArrivalsCard'
import { AdminRevenueChartCard } from '@/components/admin/AdminRevenueChartCard'
import { formatXof } from '@/lib/booking/pricing'
import { computeAdminDashboardKpis } from '@/lib/admin/kpi'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'
import { BOOKING_SOURCE_LABELS_FR, type BookingSource } from '@/lib/admin/types'

export const Route = createFileRoute('/$portalSlug/admin/')({
  component: AdminDashboardPage,
})

function AdminDashboardPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const [addRoomModalOpen, setAddRoomModalOpen] = useState(false)
  const [dashboardNotice, setDashboardNotice] = useState<string | null>(null)

  const kpis = useMemo(
    () => computeAdminDashboardKpis(store.rooms, store.bookings),
    [store.rooms, store.bookings],
  )

  const pendingBookings = store.bookings.filter((b) => b.status === 'pending')
  const totalSourcesCount = Math.max(
    1,
    Object.values(kpis.bySource).reduce((a, b) => a + b, 0),
  )

  return (
    <div className="space-y-8 font-sans">
      {/* En-tête sobre sans kicker (fil d'Ariane + titre Lora + accès rapides 44px) */}
      <div className="flex flex-col justify-between gap-4 border border-stone-200 bg-white p-5 sm:flex-row sm:items-end sm:p-6">
        <div>
          <nav
            aria-label="Fil d'Ariane"
            className="mb-1.5 flex items-center gap-2 text-xs text-[#57534e]"
          >
            <span>Administration</span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#181513]">Tableau de bord</span>
          </nav>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.015em] text-[#181513] text-balance">
            Bonjour — {store.hotelName}
          </h1>
          <p className="mt-1 text-xs tabular-nums text-[#57534e]">
            Situation du {kpis.todayIso} · Ouagadougou (UTC+0)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            className="h-11"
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
              <span>Planning 14 / 30 jours</span>
            </Link>
          </Button>
          <Button asChild className="h-11" size="sm" variant="outline">
            <Link params={{ portalSlug }} to="/$portalSlug/admin/calendrier">
              <CalendarDays className="mr-1.5 h-4 w-4" />
              <span>Calendrier</span>
            </Link>
          </Button>
        </div>
      </div>

      {dashboardNotice && (
        <div className="border border-[#047857]/30 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
          {dashboardNotice}
        </div>
      )}

      {/* Bandeau unifié des 4 compteurs opérationnels du jour (filets 1px) */}
      <section
        aria-label="Indicateurs opérationnels du jour"
        className="grid grid-cols-2 divide-y divide-stone-200 border border-stone-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0"
      >
        <div className="border-r border-stone-200 p-5 lg:border-r-0">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
            <span>Arrivées du jour</span>
            <LogIn className="h-4 w-4 text-[#047857]" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.arrivalsToday}
          </p>
          <span className="mt-0.5 block text-xs text-[#57534e]">
            Check-in attendus
          </span>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
            <span>Départs du jour</span>
            <LogOut className="h-4 w-4 text-[#181513]" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.departuresToday}
          </p>
          <span className="mt-0.5 block text-xs text-[#57534e]">
            Check-out prévus
          </span>
        </div>

        <div className="border-r border-stone-200 p-5 lg:border-r-0">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
            <span>Occupation</span>
            <BedDouble className="h-4 w-4 text-[#b45309]" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.occupancyRatePct} %
          </p>
          <span className="mt-0.5 block text-xs tabular-nums text-[#57534e]">
            {kpis.occupiedRoomsToday} / {kpis.activeRoomsTotal} chambres actives
          </span>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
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

      {/* Graphique interactif des revenus XOF (Jour / Semaine / Mois / Année) */}
      <AdminRevenueChartCard
        bookings={store.bookings}
        payments={store.payments}
        todayIso={kpis.todayIso}
      />

      {/* Réservations en attente + Rapport par source */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-serif text-xl font-normal text-[#181513]">
              Réservations en attente à traiter
            </h2>
            <Link
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-medium text-[#b45309] hover:underline"
              params={{ portalSlug }}
              to="/$portalSlug/admin/reservations"
            >
              <span>Tout voir</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pendingBookings.length === 0 ? (
            <div className="border border-stone-200 bg-[#faf8f5] px-4 py-8 text-center text-xs text-[#57534e]">
              <p>Aucune réservation en attente à traiter pour le moment.</p>
              <Link
                className="mt-2 inline-flex items-center gap-1 font-medium text-[#b45309] hover:underline"
                params={{ portalSlug }}
                to="/$portalSlug/admin/reservations"
              >
                <span>Consulter toutes les réservations</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-stone-200">
              {pendingBookings.map((b) => (
                <div
                  className="flex flex-col justify-between gap-3 py-3.5 text-xs sm:flex-row sm:items-center"
                  key={b.id}
                >
                  <div>
                    <strong className="text-sm font-medium text-[#181513]">
                      {b.bookingCode} · {b.guestName}
                    </strong>
                    <p className="mt-0.5 tabular-nums text-[#57534e]">
                      Chambre {b.roomNumber} · {b.checkIn} → {b.checkOut} ·{' '}
                      <strong className="text-[#181513]">
                        {formatXof(b.totalXof)}
                      </strong>
                    </p>
                  </div>
                  <Button
                    className="h-10 shrink-0"
                    onClick={() =>
                      adminStoreActions.transitionBookingStatus(
                        b.id,
                        'confirmed',
                      )
                    }
                    size="sm"
                    variant="default"
                  >
                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    <span>Confirmer</span>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-5">
          <h2 className="mb-4 font-serif text-xl font-normal text-[#181513]">
            Rapport par source de réservation
          </h2>
          <div className="space-y-3.5 text-xs">
            {(Object.keys(BOOKING_SOURCE_LABELS_FR) as BookingSource[]).map(
              (src) => {
                const count = kpis.bySource[src] ?? 0
                const pct = Math.round((count / totalSourcesCount) * 100)
                return (
                  <div key={src}>
                    <div className="mb-1.5 flex justify-between tabular-nums">
                      <span className="text-[#181513]">
                        {BOOKING_SOURCE_LABELS_FR[src]}
                      </span>
                      <span className="font-semibold text-[#181513]">
                        {count} ({pct} %)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-stone-200/70">
                      <div
                        className="h-full bg-[#b45309] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              },
            )}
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
