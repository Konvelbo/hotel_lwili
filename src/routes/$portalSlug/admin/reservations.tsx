import { Link, createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { Pencil, Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getTodayInOuagadougou } from '@/lib/booking/dates'
import { formatXof } from '@/lib/booking/pricing'
import {
  BOOKING_STATUS_LABELS_FR,
  type BookingStatus,
} from '@/lib/booking/status-machine'
import { useAdminStore } from '@/lib/admin/admin-store'
import {
  BOOKING_SOURCE_LABELS_FR,
  type AdminBookingItem,
} from '@/lib/admin/types'
import { AdminOverdueArrivalsCard } from '@/components/admin/AdminOverdueArrivalsCard'
import { PLANNING_STATUS_STYLES } from '@/components/admin/planning/status-styles'
import { QuickCreateModal } from '@/components/admin/planning/QuickCreateModal'
import { BookingQuickActionModal } from '@/components/admin/planning/BookingQuickActionModal'
import { BookingEditModal } from '@/components/admin/planning/BookingEditModal'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/$portalSlug/admin/reservations')({
  component: AdminReservationsPage,
})

function AdminReservationsPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const [queryText, setQueryText] = useState('')
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>('all')
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedBooking, setSelectedBooking] =
    useState<AdminBookingItem | null>(null)
  const [editingBooking, setEditingBooking] =
    useState<AdminBookingItem | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase()
    return store.bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false
      if (!q) return true
      return (
        b.bookingCode.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        b.guestPhone.toLowerCase().includes(q) ||
        b.roomNumber.toLowerCase().includes(q)
      )
    })
  }, [store.bookings, queryText, statusFilter])

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <nav
            aria-label="Fil d'Ariane"
            className="mb-1.5 flex items-center gap-2 text-xs text-[#57534e]"
          >
            <Link
              className="transition-colors hover:text-[#181513]"
              params={{ portalSlug }}
              to="/$portalSlug/admin"
            >
              Administration
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#181513]">Réservations</span>
          </nav>
          <h1 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
            Liste des réservations ({filtered.length})
          </h1>
        </div>
        <Button
          className="h-11 w-full sm:w-auto"
          onClick={() => setCreateOpen(true)}
          variant="terracotta"
        >
          <Plus className="mr-2 h-4 w-4" />
          <span>Réservation manuelle</span>
        </Button>
      </div>

      {/* Alertes arrivées en retard (délai de grâce J+1) */}
      <AdminOverdueArrivalsCard />

      {notice && (
        <div
          className="border border-[#047857]/30 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950"
          role="status"
        >
          {notice}
        </div>
      )}

      {/* Filtres & recherche */}
      <div className="flex flex-col gap-3 border border-stone-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] pr-3 pl-9 text-sm focus:border-[#b45309] focus:outline-none"
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Rechercher par code (LWL-...), nom, téléphone ou chambre..."
            type="search"
            value={queryText}
          />
        </div>
        <select
          className="h-10 rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
          onChange={(e) =>
            setStatusFilter(e.target.value as BookingStatus | 'all')
          }
          value={statusFilter}
        >
          <option value="all">Tous les statuts</option>
          {(Object.keys(BOOKING_STATUS_LABELS_FR) as BookingStatus[]).map(
            (st) => (
              <option key={st} value={st}>
                {BOOKING_STATUS_LABELS_FR[st]}
              </option>
            ),
          )}
        </select>
      </div>

      {/* Cartes empilées sur mobile (< md) */}
      <div className="divide-y divide-stone-200 border border-stone-200 bg-white md:hidden">
        {filtered.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-[#57534e]">
            Aucune réservation ne correspond à vos filtres.
          </div>
        ) : (
          filtered.map((b) => {
            const st = PLANNING_STATUS_STYLES[b.status]
            return (
              <article className="space-y-3 p-4 text-xs" key={b.id}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="font-semibold tabular-nums text-[#181513]">
                        {b.bookingCode}
                      </strong>
                      <span className="text-xs text-[#57534e]">
                        · {BOOKING_SOURCE_LABELS_FR[b.source]}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#181513]">
                      {b.guestName}
                    </p>
                    {b.guestPhone && (
                      <a
                        className="mt-0.5 inline-block tabular-nums text-xs text-[#57534e] underline decoration-stone-300 underline-offset-4"
                        href={`tel:${b.guestPhone.replace(/\s+/g, '')}`}
                      >
                        {b.guestPhone}
                      </a>
                    )}
                  </div>
                  <span
                    className={cn(
                      'shrink-0 border px-2 py-0.5 text-xs font-semibold uppercase tracking-[0.06em]',
                      st.badgeClass,
                    )}
                  >
                    {BOOKING_STATUS_LABELS_FR[b.status]}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3 border-t border-stone-100 pt-2.5 tabular-nums">
                  <div>
                    <dt className="text-xs text-[#57534e]">Chambre</dt>
                    <dd className="mt-0.5 font-medium text-[#181513]">
                      {b.roomNumber} · {b.roomTypeName}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-xs text-[#57534e]">Séjour</dt>
                    <dd className="mt-0.5 font-medium text-[#181513]">
                      {b.checkIn} → {b.checkOut}
                    </dd>
                    <dd className="text-xs text-[#57534e]">
                      {b.nights} nuit{b.nights > 1 ? 's' : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#57534e]">Total</dt>
                    <dd className="mt-0.5 font-semibold text-[#181513]">
                      {formatXof(b.totalXof)}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-xs text-[#57534e]">Encaissé</dt>
                    <dd className="mt-0.5 font-semibold text-[#047857]">
                      {formatXof(b.amountPaidXof)}
                    </dd>
                  </div>
                </dl>

                <div className="grid grid-cols-2 gap-2 border-t border-stone-100 pt-3">
                  <Button
                    className="h-10 w-full"
                    onClick={() => {
                      setNotice(null)
                      setEditingBooking(b)
                    }}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5 text-[#b45309]" />
                    <span>Modifier</span>
                  </Button>
                  <Button
                    className="h-10 w-full"
                    onClick={() => setSelectedBooking(b)}
                    size="sm"
                    type="button"
                    variant="default"
                  >
                    Gérer
                  </Button>
                </div>
              </article>
            )
          })
        )}
      </div>

      {/* Tableau desktop (>= md) */}
      <div className="hidden overflow-x-auto border border-stone-200 bg-white md:block">
        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
          <thead className="border-b border-stone-200 bg-[#faf8f5] text-xs uppercase tracking-[0.08em] text-[#57534e]">
            <tr>
              <th className="px-4 py-3">Code &amp; Source</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Chambre</th>
              <th className="px-4 py-3">Séjour</th>
              <th className="px-4 py-3">Total / Payé</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filtered.map((b) => {
              const st = PLANNING_STATUS_STYLES[b.status]
              return (
                <tr className="hover:bg-[#faf8f5]/80" key={b.id}>
                  <td className="px-4 py-3.5 tabular-nums">
                    <strong className="block text-[#181513]">
                      {b.bookingCode}
                    </strong>
                    <span className="text-xs text-[#57534e]">
                      {BOOKING_SOURCE_LABELS_FR[b.source]}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <strong className="block text-[#181513]">
                      {b.guestName}
                    </strong>
                    <span className="text-xs tabular-nums text-[#57534e]">
                      {b.guestPhone}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <strong className="tabular-nums text-[#181513]">
                      {b.roomNumber}
                    </strong>
                    <span className="block text-xs text-[#57534e]">
                      {b.roomTypeName}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    <span className="block text-[#181513]">
                      {b.checkIn} → {b.checkOut}
                    </span>
                    <span className="text-xs text-[#57534e]">
                      {b.nights} nuit{b.nights > 1 ? 's' : ''}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums">
                    <strong className="block text-[#181513]">
                      {formatXof(b.totalXof)}
                    </strong>
                    <span className="text-xs text-emerald-700">
                      Payé : {formatXof(b.amountPaidXof)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span
                      className={cn(
                        'inline-block border px-2 py-0.5 text-xs font-semibold uppercase tracking-[0.06em]',
                        st.badgeClass,
                      )}
                    >
                      {BOOKING_STATUS_LABELS_FR[b.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        onClick={() => {
                          setNotice(null)
                          setEditingBooking(b)
                        }}
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        <Pencil className="mr-1.5 h-3.5 w-3.5 text-[#b45309]" />
                        <span>Modifier</span>
                      </Button>
                      <Button
                        onClick={() => setSelectedBooking(b)}
                        size="sm"
                        type="button"
                        variant="default"
                      >
                        Gérer
                      </Button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  className="px-4 py-10 text-center text-sm text-[#57534e]"
                  colSpan={7}
                >
                  Aucune réservation ne correspond à vos filtres.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <QuickCreateModal
        initialDateIso={getTodayInOuagadougou()}
        initialRoomId={store.rooms[0]?.id ?? ''}
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        rooms={store.rooms}
      />

      <BookingQuickActionModal
        block={null}
        booking={selectedBooking}
        onBookingEdited={(msg) => setNotice(msg)}
        onClose={() => setSelectedBooking(null)}
      />

      <BookingEditModal
        booking={editingBooking}
        onClose={() => setEditingBooking(null)}
        onSaved={(msg) => setNotice(msg)}
      />
    </div>
  )
}
