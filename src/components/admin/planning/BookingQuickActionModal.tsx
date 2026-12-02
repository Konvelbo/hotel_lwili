import { useState } from 'react'
import { Pencil } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { formatXof } from '@/lib/booking/pricing'
import {
  BOOKING_STATUS_LABELS_FR,
  canTransitionBookingStatus,
} from '@/lib/booking/status-machine'
import { adminStoreActions } from '@/lib/admin/admin-store'
import {
  BOOKING_SOURCE_LABELS_FR,
  type AdminBlockItem,
  type AdminBookingItem,
} from '@/lib/admin/types'
import { BookingEditModal } from './BookingEditModal'

interface BookingQuickActionModalProps {
  booking: AdminBookingItem | null
  block: AdminBlockItem | null
  onClose: () => void
  onBookingEdited?: (message: string) => void
}

/**
 * Clic sur une barre du Planning CSS Grid : voir, modifier intégralement,
 * ou marquer « confirmé », « arrivé », « parti », « payé » ou « annulé ».
 */
export function BookingQuickActionModal({
  booking,
  block,
  onClose,
  onBookingEdited,
}: BookingQuickActionModalProps) {
  const [error, setError] = useState<string | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const isOpen = Boolean(booking || block)

  if (!isOpen) return null

  if (booking && editOpen) {
    return (
      <BookingEditModal
        booking={booking}
        onClose={() => {
          setEditOpen(false)
          onClose()
        }}
        onSaved={(msg) => {
          onBookingEdited?.(msg)
        }}
      />
    )
  }

  const runAction = async (fn: () => Promise<unknown> | void) => {
    setError(null)
    try {
      await fn()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action impossible.')
    }
  }

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open={isOpen}>
      <DialogContent className="rounded-none border-stone-200 bg-white font-sans sm:max-w-[500px]">
        {block ? (
          <>
            <DialogHeader className="pr-8">
              <DialogTitle className="font-serif text-xl font-normal text-[#181513]">
                Blocage — Chambre {block.roomNumber}
              </DialogTitle>
              <DialogDescription className="text-xs tabular-nums text-stone-500">
                Du {block.startDate} au {block.endDate} · {block.reason}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="mt-4">
              <Button onClick={onClose} type="button" variant="outline">
                Fermer
              </Button>
              <Button
                onClick={() =>
                  runAction(() => adminStoreActions.deleteBlock(block.id))
                }
                type="button"
                variant="destructive"
              >
                Supprimer ce blocage
              </Button>
            </DialogFooter>
          </>
        ) : booking ? (
          <>
            <DialogHeader className="pr-8">
              <DialogTitle className="font-serif text-xl font-normal text-[#181513]">
                {booking.bookingCode} · {booking.guestName}
              </DialogTitle>
              <DialogDescription className="text-xs text-[#57534e]">
                Chambre {booking.roomNumber} ({booking.roomTypeName}) ·{' '}
                {BOOKING_SOURCE_LABELS_FR[booking.source]}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-2.5 border border-stone-200 bg-[#faf8f5] p-4 text-xs tabular-nums">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[#57534e]">Statut actuel</span>
                <strong className="uppercase text-[#181513]">
                  {BOOKING_STATUS_LABELS_FR[booking.status]}
                </strong>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[#57534e]">Séjour</span>
                <strong className="text-right text-[#181513]">
                  {booking.checkIn} → {booking.checkOut} ({booking.nights} nuit
                  {booking.nights > 1 ? 's' : ''})
                </strong>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[#57534e]">Voyageurs</span>
                <strong className="text-[#181513]">
                  {booking.adults} adulte{booking.adults > 1 ? 's' : ''}
                  {booking.children > 0
                    ? ` · ${booking.children} enfant${booking.children > 1 ? 's' : ''}`
                    : ''}
                </strong>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[#57534e]">Téléphone</span>
                <strong className="text-[#181513]">{booking.guestPhone}</strong>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-stone-200 pt-2.5">
                <span className="text-[#57534e]">Total / Encaissé</span>
                <strong className="text-right text-[#181513]">
                  {formatXof(booking.totalXof)} ·{' '}
                  <span className="text-[#047857]">
                    {formatXof(booking.amountPaidXof)} payé
                  </span>
                </strong>
              </div>
              {booking.internalNotes && (
                <p className="border-t border-stone-200 pt-2 italic text-[#57534e]">
                  Note : {booking.internalNotes}
                </p>
              )}
            </div>

            {error && (
              <p className="border-l-2 border-rose-600 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </p>
            )}

            {/* Bouton principal de modification complète */}
            <Button
              className="h-11 w-full whitespace-normal text-center"
              onClick={() => setEditOpen(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              <Pencil className="mr-2 h-3.5 w-3.5 shrink-0 text-[#b45309]" />
              <span>Modifier la réservation</span>
            </Button>

            {/* Boutons d'actions terrain en 1 clic */}
            <div className="grid grid-cols-2 gap-2">
              {canTransitionBookingStatus(booking.status, 'confirmed') && (
                <Button
                  onClick={() =>
                    runAction(() =>
                      adminStoreActions.transitionBookingStatus(
                        booking.id,
                        'confirmed',
                      ),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="default"
                >
                  Marquer Confirmée
                </Button>
              )}

              {canTransitionBookingStatus(booking.status, 'checked_in') && (
                <Button
                  onClick={() =>
                    runAction(() =>
                      adminStoreActions.transitionBookingStatus(
                        booking.id,
                        'checked_in',
                      ),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="terracotta"
                >
                  Marquer Arrivé
                </Button>
              )}

              {canTransitionBookingStatus(booking.status, 'checked_out') && (
                <Button
                  onClick={() =>
                    runAction(() =>
                      adminStoreActions.transitionBookingStatus(
                        booking.id,
                        'checked_out',
                      ),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="default"
                >
                  Marquer Parti
                </Button>
              )}

              {booking.amountPaidXof < booking.totalXof &&
                booking.status !== 'cancelled' && (
                  <Button
                    onClick={() =>
                      runAction(() =>
                        adminStoreActions.recordManualPayment({
                          bookingId: booking.id,
                          amountXof: booking.totalXof - booking.amountPaidXof,
                          method: 'cash',
                          note: 'Solde encaissé depuis le planning',
                        }),
                      )
                    }
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    Marquer Payé (solde)
                  </Button>
                )}

              {canTransitionBookingStatus(booking.status, 'cancelled') && (
                <Button
                  onClick={() =>
                    runAction(() =>
                      adminStoreActions.transitionBookingStatus(
                        booking.id,
                        'cancelled',
                      ),
                    )
                  }
                  size="sm"
                  type="button"
                  variant="destructive"
                >
                  Annuler
                </Button>
              )}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
