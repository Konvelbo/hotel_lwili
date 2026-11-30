import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'
import { HotelCalendar } from '@/components/comp-542'
import type { CalendarEvent, EventColor } from '@/components/event-calendar'
import { parseIsoDateUtc } from '@/lib/booking/dates'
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

function AdminCalendrierPage() {
  const store = useAdminStore()

  const syncedEvents = useMemo<CalendarEvent[]>(() => {
    const bookingEvents: CalendarEvent[] = store.bookings.map((b) => ({
      id: b.id,
      title: `${b.guestName} · ${b.bookingCode} (${b.roomNumber})`,
      description: `${formatXof(b.totalXof)} · Payé ${formatXof(b.amountPaidXof)} · ${b.guestPhone}${b.internalNotes ? ` · ${b.internalNotes}` : ''}`,
      start: parseIsoDateUtc(b.checkIn),
      end: parseIsoDateUtc(b.checkOut),
      allDay: true,
      color: statusToCalendarColor(b.status),
      location: `${b.roomTypeName} · ${b.roomNumber}`,
      roomTypeSlug: b.roomTypeSlug,
      roomNumber: b.roomNumber,
      status: b.status,
      bookingCode: b.bookingCode,
    }))

    const blockEvents: CalendarEvent[] = store.blocks.map((blk) => {
      const room = store.rooms.find((r) => r.id === blk.roomId)
      return {
        id: blk.id,
        title: `Bloqué ${blk.roomNumber} · ${blk.reason}`,
        description: `Maintenance / indisponibilité interne (${blk.startDate} → ${blk.endDate})`,
        start: parseIsoDateUtc(blk.startDate),
        end: parseIsoDateUtc(blk.endDate),
        allDay: true,
        color: 'violet',
        location: `${room?.roomTypeName ?? 'Chambre'} · ${blk.roomNumber}`,
        roomTypeSlug: room?.roomTypeSlug ?? 'all',
        roomNumber: blk.roomNumber,
        status: 'manual_block',
      }
    })

    return [...bookingEvents, ...blockEvents]
  }, [store.bookings, store.blocks, store.rooms])

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col justify-between gap-4 border border-stone-200 bg-white p-5 sm:flex-row sm:items-end sm:p-6">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#b45309]">
            Gestion Réception &amp; Gérance · Synchronisé avec le Planning
          </span>
          <h1 className="mt-1 font-serif text-3xl font-normal text-[#181513]">
            Calendrier complet des réservations &amp; blocages
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Vue Mois / Semaine / Jour / Agenda en temps réel sur vos{' '}
            {store.bookings.length} réservations et {store.blocks.length}{' '}
            blocage(s).
          </p>
        </div>
      </div>

      <HotelCalendar events={syncedEvents} mode="admin" />
    </div>
  )
}
