import { format } from 'date-fns'
import { fr } from 'date-fns/locale'
import { addDaysIso, parseIsoDateUtc } from '@/lib/booking/dates'
import { cn } from '@/lib/utils'
import type {
  AdminBlockItem,
  AdminBookingItem,
  AdminPhysicalRoom,
} from '@/lib/admin/types'
import {
  PLANNING_BLOCK_BAR_CLASS,
  PLANNING_STATUS_STYLES,
} from './status-styles'

interface PlanningGridProps {
  rooms: AdminPhysicalRoom[]
  bookings: AdminBookingItem[]
  blocks: AdminBlockItem[]
  startDateIso: string
  daysCount: 14 | 30
  todayIso: string
  onEmptyCellClick: (roomId: string, dateIso: string) => void
  onBookingClick: (booking: AdminBookingItem) => void
  onBlockClick: (block: AdminBlockItem) => void
}

/**
 * Grille Planning Hôtelier construite en CSS Grid pur (sans librairie payante).
 * Chambres physiques en lignes, jours en colonnes (14 ou 30 jours), pas de drag-and-drop en V1.
 */
export function PlanningGrid({
  rooms,
  bookings,
  blocks,
  startDateIso,
  daysCount,
  todayIso,
  onEmptyCellClick,
  onBookingClick,
  onBlockClick,
}: PlanningGridProps) {
  const days = Array.from({ length: daysCount }, (_, i) => {
    const iso = addDaysIso(startDateIso, i)
    const dt = parseIsoDateUtc(iso)
    const dayOfWeek = dt.getUTCDay()
    return {
      iso,
      dayShort: format(dt, 'EEEEE', { locale: fr }),
      dayNum: format(dt, 'dd'),
      monthShort: format(dt, 'MMM', { locale: fr }),
      isToday: iso === todayIso,
      isWeekend: dayOfWeek === 5 || dayOfWeek === 6,
    }
  })

  const endDateIso = addDaysIso(startDateIso, daysCount)
  const colWidthPx = daysCount === 14 ? 56 : 44
  const gridTemplateColumns = `clamp(108px, 32vw, 165px) repeat(${daysCount}, minmax(${colWidthPx}px, 1fr))`

  function computeSpan(startIso: string, endIso: string): {
    startIdx: number
    span: number
  } | null {
    if (endIso <= startDateIso || startIso >= endDateIso) return null
    const clampedStart = startIso < startDateIso ? startDateIso : startIso
    const clampedEnd = endIso > endDateIso ? endDateIso : endIso

    const startIdx = days.findIndex((d) => d.iso === clampedStart)
    if (startIdx === -1) return null

    const endIdxRaw = days.findIndex((d) => d.iso === clampedEnd)
    const endIdx = endIdxRaw === -1 ? daysCount : endIdxRaw
    const span = Math.max(1, endIdx - startIdx)
    return { startIdx, span }
  }

  return (
    <div className="border border-stone-200 bg-white font-sans">
      <div className="border-b border-stone-200 bg-[#fbf9f6] px-3.5 py-2 text-xs text-[#57534e] lg:hidden">
        Glissez horizontalement sur la grille pour parcourir les {daysCount} jours.
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-max">
        {/* En-tête des jours */}
        <div
          className="grid border-b border-stone-300 bg-[#141210] text-white"
          style={{ gridTemplateColumns }}
        >
          <div className="sticky left-0 z-20 flex items-center border-r border-stone-700 bg-[#141210] px-3 py-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-amber-300">
            Chambres ({rooms.length})
          </div>
          {days.map((d) => (
            <div
              className={cn(
                'flex flex-col items-center justify-center border-r border-stone-800 py-2 text-center tabular-nums last:border-r-0',
                d.isToday && 'bg-[#b45309] text-white',
                !d.isToday && d.isWeekend && 'bg-stone-900 text-amber-200/90',
              )}
              key={d.iso}
            >
              <span className="text-[10px] uppercase opacity-75">{d.dayShort}</span>
              <span className="text-xs font-semibold">{d.dayNum}</span>
              {d.dayNum === '01' && (
                <span className="text-[9px] uppercase text-amber-300">
                  {d.monthShort}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Lignes des chambres physiques */}
        {rooms.map((room) => {
          const roomBookings = bookings.filter(
            (b) => b.roomId === room.id && b.status !== 'cancelled' && b.status !== 'expired',
          )
          const roomBlocks = blocks.filter((blk) => blk.roomId === room.id)

          return (
            <div
              className="relative grid border-b border-stone-200 last:border-b-0"
              key={room.id}
              style={{ gridTemplateColumns }}
            >
              {/* Colonne fixe gauche : numéro + type */}
              <div className="sticky left-0 z-10 flex flex-col justify-center border-r border-stone-200 bg-[#faf8f5] px-3 py-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-bold tabular-nums text-[#181513]">
                    {room.roomNumber}
                  </span>
                  <span
                    className={cn(
                      'px-1.5 py-0.5 text-[9px] font-medium uppercase',
                      room.housekeepingStatus === 'dirty'
                        ? 'bg-amber-100 text-amber-900'
                        : room.housekeepingStatus === 'inspected'
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-stone-200 text-stone-700',
                    )}
                  >
                    {room.housekeepingStatus === 'dirty'
                      ? 'Sale'
                      : room.housekeepingStatus === 'inspected'
                        ? 'OK+'
                        : 'Propre'}
                  </span>
                </div>
                <span className="truncate text-[10px] text-stone-500">
                  {room.roomTypeName}
                </span>
              </div>

              {/* Cases jours cliquables */}
              {days.map((d) => (
                <button
                  aria-label={`Réserver ou bloquer ${room.roomNumber} le ${d.iso}`}
                  className={cn(
                    'h-12 cursor-pointer border-r border-stone-100 transition-colors hover:bg-amber-50/80 last:border-r-0',
                    d.isToday && 'bg-amber-50/40',
                    !d.isToday && d.isWeekend && 'bg-stone-50/70',
                  )}
                  key={d.iso}
                  onClick={() => onEmptyCellClick(room.id, d.iso)}
                  type="button"
                />
              ))}

              {/* Couche des barres multi-jours en overlay CSS Grid exact */}
              <div
                className="pointer-events-none absolute inset-0 grid items-center"
                style={{ gridTemplateColumns }}
              >
                {roomBookings.map((booking) => {
                  const spanInfo = computeSpan(booking.checkIn, booking.checkOut)
                  if (!spanInfo) return null
                  const styleSet = PLANNING_STATUS_STYLES[booking.status]
                  return (
                    <button
                      className={cn(
                        'pointer-events-auto z-[5] mx-0.5 flex h-8 cursor-pointer items-center justify-between overflow-hidden rounded-none px-2 text-left text-[11px] font-medium shadow-xs transition-colors',
                        styleSet.barClass,
                      )}
                      key={booking.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        onBookingClick(booking)
                      }}
                      style={{
                        gridColumn: `${spanInfo.startIdx + 2} / span ${spanInfo.span}`,
                        gridRow: 1,
                      }}
                      title={`${booking.bookingCode} · ${booking.guestName} (${booking.checkIn} → ${booking.checkOut})`}
                      type="button"
                    >
                      <span className="truncate">
                        {booking.guestName} · {booking.bookingCode}
                      </span>
                    </button>
                  )
                })}

                {roomBlocks.map((block) => {
                  const spanInfo = computeSpan(block.startDate, block.endDate)
                  if (!spanInfo) return null
                  return (
                    <button
                      className={cn(
                        'pointer-events-auto z-[5] mx-0.5 flex h-8 cursor-pointer items-center overflow-hidden rounded-none px-2 text-left text-[11px] font-medium shadow-xs',
                        PLANNING_BLOCK_BAR_CLASS,
                      )}
                      key={block.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        onBlockClick(block)
                      }}
                      style={{
                        gridColumn: `${spanInfo.startIdx + 2} / span ${spanInfo.span}`,
                        gridRow: 1,
                      }}
                      title={`Blocage : ${block.reason}`}
                      type="button"
                    >
                      <span className="truncate">Bloqué : {block.reason}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
        </div>
      </div>
    </div>
  )
}
