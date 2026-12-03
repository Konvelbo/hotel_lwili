import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { addDaysIso, getTodayInOuagadougou } from '@/lib/booking/dates'
import { useAdminStore } from '@/lib/admin/admin-store'
import type { AdminBlockItem, AdminBookingItem } from '@/lib/admin/types'
import { PlanningToolbar } from '@/components/admin/planning/PlanningToolbar'
import { PlanningGrid } from '@/components/admin/planning/PlanningGrid'
import { QuickCreateModal } from '@/components/admin/planning/QuickCreateModal'
import { BookingQuickActionModal } from '@/components/admin/planning/BookingQuickActionModal'

export const Route = createFileRoute('/$portalSlug/admin/planning')({
  component: AdminPlanningPage,
})

function AdminPlanningPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const todayIso = getTodayInOuagadougou()

  const [startDateIso, setStartDateIso] = useState(() => addDaysIso(todayIso, -1))
  const [daysCount, setDaysCount] = useState<14 | 30>(14)
  const [quickCreateState, setQuickCreateState] = useState<{
    open: boolean
    roomId: string
    dateIso: string
  }>({ open: false, roomId: store.rooms[0]?.id ?? '', dateIso: todayIso })

  const [selectedBooking, setSelectedBooking] =
    useState<AdminBookingItem | null>(null)
  const [selectedBlock, setSelectedBlock] = useState<AdminBlockItem | null>(
    null,
  )

  return (
    <div className="space-y-5">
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
          <span className="font-medium text-[#181513]">Planning</span>
        </nav>
        <h1 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
          Planning Chambres × {daysCount} jours
        </h1>
      </div>

      <PlanningToolbar
        daysCount={daysCount}
        onChangeDaysCount={setDaysCount}
        onOpenNewBooking={() =>
          setQuickCreateState({
            open: true,
            roomId: store.rooms[0]?.id ?? '',
            dateIso: todayIso,
          })
        }
        onResetToday={() => setStartDateIso(addDaysIso(todayIso, -1))}
        onShiftDays={(delta) =>
          setStartDateIso((prev) => addDaysIso(prev, delta))
        }
        startDateIso={startDateIso}
      />

      <PlanningGrid
        blocks={store.blocks}
        bookings={store.bookings}
        daysCount={daysCount}
        onBlockClick={(blk) => {
          setSelectedBooking(null)
          setSelectedBlock(blk)
        }}
        onBookingClick={(bk) => {
          setSelectedBlock(null)
          setSelectedBooking(bk)
        }}
        onEmptyCellClick={(roomId, dateIso) =>
          setQuickCreateState({ open: true, roomId, dateIso })
        }
        rooms={store.rooms}
        startDateIso={startDateIso}
        todayIso={todayIso}
      />

      <QuickCreateModal
        initialDateIso={quickCreateState.dateIso}
        initialRoomId={quickCreateState.roomId}
        isOpen={quickCreateState.open}
        onClose={() => setQuickCreateState((prev) => ({ ...prev, open: false }))}
        rooms={store.rooms}
      />

      <BookingQuickActionModal
        block={selectedBlock}
        booking={selectedBooking}
        onClose={() => {
          setSelectedBooking(null)
          setSelectedBlock(null)
        }}
      />
    </div>
  )
}
