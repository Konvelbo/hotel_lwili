import { Link, createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { ArrowUpRight, Plus, X } from 'lucide-react'
import { HotelCalendar } from '@/components/comp-542'
import {
  buildCalendarCategoriesFromRooms,
  buildCalendarStayDates,
} from '@/components/calendar/lwili-calendar-data'
import type { CalendarEvent, EventColor } from '@/components/event-calendar'
import { Button } from '@/components/ui/button'
import { addDaysIso, getTodayInOuagadougou } from '@/lib/booking/dates'
import { formatXof } from '@/lib/booking/pricing'
import { useAdminStore } from '@/lib/admin/admin-store'

export const Route = createFileRoute('/$portalSlug/admin/calendrier')({
  component: AdminCalendrierPage,
})

function statusToCalendarColor(status: string): EventColor {
  switch (status) {
    case 'confirmed':
      return 'emerald'
    case 'pending':
      return 'amber'
    case 'checked_in':
      return 'sky'
    case 'checked_out':
      return 'orange'
    case 'cancelled':
    case 'no_show':
      return 'rose'
    default:
      return 'violet'
  }
}

const STATUS_LABEL_FR: Record<string, string> = {
  pending: 'En attente',
  confirmed: 'Confirmée',
  checked_in: 'Client arrivé',
  checked_out: 'Départ effectué',
  cancelled: 'Annulée',
  no_show: 'Non présenté',
  expired: 'Expirée',
  manual_block: 'Blocage / Maintenance',
  room_occupied: 'Chambre marquée occupée',
}

function AdminCalendrierPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null)
  const todayIso = getTodayInOuagadougou()
  const tomorrowIso = addDaysIso(todayIso, 1)

  const dynamicCategories = useMemo(
    () =>
      buildCalendarCategoriesFromRooms(
        store.rooms.map((r) => ({
          slug: r.roomTypeSlug,
          nameFr: r.roomTypeName,
          priceXof: r.basePriceXof,
          unitsCount: 1,
        })),
      ),
    [store.rooms],
  )

  const syncedEvents = useMemo<CalendarEvent[]>(() => {
    const coveredTodayRoomIds = new Set<string>()

    const bookingEvents: CalendarEvent[] = store.bookings.map((b) => {
      if (
        (b.status === 'pending' ||
          b.status === 'confirmed' ||
          b.status === 'checked_in') &&
        b.checkIn <= todayIso &&
        b.checkOut > todayIso &&
        b.roomId
      ) {
        coveredTodayRoomIds.add(b.roomId)
      }

      const { start, end } = buildCalendarStayDates(b.checkIn, b.checkOut)
      return {
        id: b.id,
        title: `${b.guestName} · ${b.bookingCode} (${b.roomNumber})`,
        description: `Du ${b.checkIn} au ${b.checkOut} · ${formatXof(b.totalXof)} · Payé ${formatXof(b.amountPaidXof)} · ${b.guestPhone}${b.internalNotes ? ` · ${b.internalNotes}` : ''}`,
        start,
        end,
        allDay: true,
        color: statusToCalendarColor(b.status),
        location: `${b.roomTypeName} · ${b.roomNumber}`,
        roomTypeSlug: b.roomTypeSlug,
        roomNumber: b.roomNumber,
        status: b.status,
        bookingCode: b.bookingCode,
      }
    })

    const blockEvents: CalendarEvent[] = store.blocks.map((blk) => {
      const room = store.rooms.find((r) => r.id === blk.roomId)
      if (blk.startDate <= todayIso && blk.endDate > todayIso) {
        coveredTodayRoomIds.add(blk.roomId)
      }
      const { start, end } = buildCalendarStayDates(blk.startDate, blk.endDate)
      return {
        id: blk.id,
        title: `Bloqué ${blk.roomNumber} · ${blk.reason}`,
        description: `Maintenance / indisponibilité interne (du ${blk.startDate} au ${blk.endDate})`,
        start,
        end,
        allDay: true,
        color: 'violet',
        location: `${room?.roomTypeName ?? 'Chambre'} · ${blk.roomNumber}`,
        roomTypeSlug: room?.roomTypeSlug ?? 'all',
        roomNumber: blk.roomNumber,
        status: 'manual_block',
      }
    })

    // Affiche aussi les chambres marquées manuellement Occupée / Maintenance depuis l'onglet Chambres
    const manualRoomStatusEvents: CalendarEvent[] = store.rooms
      .filter((r) => r.status !== 'active' && !coveredTodayRoomIds.has(r.id))
      .map((r) => {
        const isOccupied = r.status === 'occupied'
        const { start, end } = buildCalendarStayDates(todayIso, tomorrowIso)
        return {
          id: `room-status-${r.id}-${todayIso}`,
          title: isOccupied
            ? `${r.roomTypeName} (${r.roomNumber}) — Occupée`
            : `${r.roomTypeName} (${r.roomNumber}) — Maintenance`,
          description: isOccupied
            ? 'Statut marqué manuellement « Occupée » dans l’onglet Chambres (sans dossier réservation lié).'
            : 'Chambre en maintenance / hors service (gérée depuis l’onglet Chambres).',
          start,
          end,
          allDay: true,
          color: isOccupied ? 'sky' : 'violet',
          location: `${r.roomTypeName} · ${r.roomNumber}`,
          roomTypeSlug: r.roomTypeSlug,
          roomNumber: r.roomNumber,
          status: isOccupied ? 'room_occupied' : 'manual_block',
        }
      })

    return [...bookingEvents, ...blockEvents, ...manualRoomStatusEvents]
  }, [store.bookings, store.blocks, store.rooms, todayIso, tomorrowIso])

  const activeBookingsCount = store.bookings.filter(
    (b) =>
      b.status === 'pending' ||
      b.status === 'confirmed' ||
      b.status === 'checked_in',
  ).length

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col justify-between gap-4 border border-stone-200 bg-white p-5 sm:flex-row sm:items-end sm:p-6">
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
            <span className="font-medium text-[#181513]">Calendrier</span>
          </nav>
          <h1 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
            Calendrier complet des réservations &amp; blocages
          </h1>
          <p className="mt-1 text-sm text-[#57534e] tabular-nums">
            Synchronisé en direct · {activeBookingsCount} séjour
            {activeBookingsCount > 1 ? 's' : ''} actif
            {activeBookingsCount > 1 ? 's' : ''}, {store.bookings.length} au
            total et {store.blocks.length} blocage
            {store.blocks.length > 1 ? 's' : ''}.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          <Button asChild className="h-10 w-full sm:w-auto" size="sm" variant="terracotta">
            <Link params={{ portalSlug }} to="/$portalSlug/admin/planning">
              <Plus className="mr-1.5 h-4 w-4" />
              <span>Créer / bloquer dans le Planning</span>
            </Link>
          </Button>
          <Button asChild className="h-10 w-full sm:w-auto" size="sm" variant="outline">
            <Link params={{ portalSlug }} to="/$portalSlug/admin/reservations">
              <span>Liste des réservations</span>
              <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Panneau de détail temps réel au clic sur un séjour ou blocage */}
      {selectedEvent && (
        <div className="flex flex-col justify-between gap-4 border border-[#141210] bg-white p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="border border-stone-300 bg-[#faf8f5] px-2 py-0.5 text-xs font-medium text-[#181513]">
                {STATUS_LABEL_FR[selectedEvent.status ?? ''] ?? 'Événement'}
              </span>
              {selectedEvent.location && (
                <span className="text-xs text-[#57534e]">
                  {selectedEvent.location}
                </span>
              )}
            </div>
            <p className="font-serif text-lg text-[#181513]">
              {selectedEvent.title}
            </p>
            {selectedEvent.description && (
              <p className="text-xs text-[#57534e]">
                {selectedEvent.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {selectedEvent.bookingCode ? (
              <Button asChild className="h-9" size="sm" variant="terracotta">
                <Link
                  params={{ portalSlug }}
                  to="/$portalSlug/admin/reservations"
                >
                  <span>Gérer la réservation</span>
                  <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : selectedEvent.status === 'room_occupied' ? (
              <Button asChild className="h-9" size="sm" variant="outline">
                <Link params={{ portalSlug }} to="/$portalSlug/admin/chambres">
                  <span>Modifier dans Chambres</span>
                  <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            ) : (
              <Button asChild className="h-9" size="sm" variant="outline">
                <Link params={{ portalSlug }} to="/$portalSlug/admin/planning">
                  <span>Gérer dans le Planning</span>
                  <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
            <button
              aria-label="Fermer le détail"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-stone-200 bg-white text-[#57534e] hover:border-[#181513] hover:text-[#181513]"
              onClick={() => setSelectedEvent(null)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <HotelCalendar
        categories={dynamicCategories}
        events={syncedEvents}
        mode="admin"
        onEventClickCustom={(event) => setSelectedEvent(event)}
        readOnly={true}
      />
    </div>
  )
}
