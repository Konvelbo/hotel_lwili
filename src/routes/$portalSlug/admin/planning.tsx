import { createFileRoute } from '@tanstack/react-router'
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
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#b45309]">
          Planning d’occupation · CSS Grid
        </span>
        <h1 className="mt-1 font-serif text-3xl font-normal text-[#181513]">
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
