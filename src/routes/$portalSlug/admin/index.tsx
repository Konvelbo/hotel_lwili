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
  TrendingUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminAddRoomModal } from '@/components/admin/AdminAddRoomModal'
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
      {/* En-tête + accès rapides (< 3 clics) */}
      <div className="flex flex-col justify-between gap-4 border border-stone-200 bg-white p-5 sm:flex-row sm:items-end sm:p-6">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#b45309]">
            Tableau de bord · {kpis.todayIso} (Ouagadougou)
          </span>
          <h1 className="mt-1 font-serif text-3xl font-normal text-[#181513]">
            Bonjour — {store.hotelName}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => setAddRoomModalOpen(true)}
            size="sm"
            type="button"
            variant="terracotta"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            <span>Ajouter une chambre</span>
          </Button>
          <Button asChild size="sm" variant="default">
            <Link params={{ portalSlug }} to="/$portalSlug/admin/planning">
              <Grid2X2 className="mr-1.5 h-3.5 w-3.5" />
              <span>Planning 14 / 30 jours</span>
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link params={{ portalSlug }} to="/$portalSlug/admin/calendrier">
              <CalendarDays className="mr-1.5 h-3.5 w-3.5" />
              <span>Calendrier</span>
            </Link>
          </Button>
        </div>
      </div>

      {dashboardNotice && (
        <div className="border border-emerald-700/30 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-950">
          {dashboardNotice}
        </div>
      )}

      {/* KPIs Opérationnels du jour */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="uppercase tracking-[0.1em]">Arrivées du jour</span>
            <LogIn className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.arrivalsToday}
          </p>
        </div>

        <div className="border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="uppercase tracking-[0.1em]">Départs du jour</span>
            <LogOut className="h-4 w-4 text-sky-700" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.departuresToday}
          </p>
        </div>

        <div className="border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="uppercase tracking-[0.1em]">Occupation</span>
            <BedDouble className="h-4 w-4 text-[#b45309]" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-[#181513]">
            {kpis.occupancyRatePct} %
          </p>
          <span className="text-[11px] tabular-nums text-stone-500">
            {kpis.occupiedRoomsToday} / {kpis.activeRoomsTotal} chambres
          </span>
        </div>

        <div className="border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="uppercase tracking-[0.1em]">En attente</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-amber-700">
            {kpis.pendingToReviewCount}
          </p>
          <span className="text-[11px] text-stone-500">À traiter</span>
        </div>
      </div>

      {/* Revenus XOF (Jour / Semaine / Mois) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { label: 'Revenu estimé du jour', value: kpis.revenueTodayXof },
          { label: 'Revenu des 7 derniers jours', value: kpis.revenueWeekXof },
          { label: 'Revenu cumulé du mois', value: kpis.revenueMonthXof },
        ].map((rev) => (
          <div
            className="flex items-center justify-between border border-stone-200 bg-white p-5"
            key={rev.label}
          >
            <div>
              <span className="block text-[10px] uppercase tracking-[0.12em] text-stone-500">
                {rev.label}
              </span>
              <span className="mt-1 block text-xl font-bold tabular-nums text-[#181513]">
                {formatXof(rev.value)}
              </span>
            </div>
            <TrendingUp className="h-5 w-5 text-[#b45309]" />
          </div>
        ))}
      </div>

      {/* Réservations en attente + Rapport par source */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="border border-stone-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl font-normal text-[#181513]">
              Réservations en attente à traiter
            </h2>
            <Link
              className="inline-flex items-center gap-1 text-xs font-medium text-[#b45309] hover:underline"
              params={{ portalSlug }}
              to="/$portalSlug/admin/reservations"
            >
              <span>Tout voir</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {pendingBookings.length === 0 ? (
            <p className="py-6 text-center text-xs text-stone-500">
              Aucune réservation en attente pour le moment.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {pendingBookings.map((b) => (
                <div
                  className="flex flex-col justify-between gap-3 py-3 text-xs sm:flex-row sm:items-center"
                  key={b.id}
                >
                  <div>
                    <strong className="text-sm text-[#181513]">
                      {b.bookingCode} · {b.guestName}
                    </strong>
                    <p className="mt-0.5 tabular-nums text-stone-500">
                      Chambre {b.roomNumber} · {b.checkIn} → {b.checkOut} ·{' '}
                      <strong className="text-[#181513]">
                        {formatXof(b.totalXof)}
                      </strong>
                    </p>
                  </div>
                  <Button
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

        <section className="border border-stone-200 bg-white p-5 lg:col-span-5">
          <h2 className="mb-4 font-serif text-xl font-normal text-[#181513]">
            Rapport par source de réservation
          </h2>
          <div className="space-y-3 text-xs">
            {(Object.keys(BOOKING_SOURCE_LABELS_FR) as BookingSource[]).map(
              (src) => {
                const count = kpis.bySource[src] ?? 0
                const pct = Math.round((count / totalSourcesCount) * 100)
                return (
                  <div key={src}>
                    <div className="mb-1 flex justify-between tabular-nums">
                      <span className="text-stone-700">
                        {BOOKING_SOURCE_LABELS_FR[src]}
                      </span>
                      <span className="font-semibold text-[#181513]">
                        {count} ({pct} %)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-stone-100">
                      <div
                        className="h-full bg-[#b45309]"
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
