import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Calculator,
  CalendarDays,
  Loader2,
  Mail,
  Save,
  User,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'
import {
  BOOKING_SOURCE_LABELS_FR,
  type AdminBookingItem,
  type BookingSource,
} from '@/lib/admin/types'
import {
  countNights,
  enumerateNights,
  isWeekendNight,
} from '@/lib/booking/dates'
import { formatXof } from '@/lib/booking/pricing'
import {
  BOOKING_STATUS_LABELS_FR,
  statusOccupiesRoom,
} from '@/lib/booking/status-machine'
import { formatUserError } from '@/lib/format-error'

interface BookingEditModalProps {
  booking: AdminBookingItem | null
  onClose: () => void
  onSaved?: (message: string) => void
}

const BOOKING_SOURCES: BookingSource[] = [
  'website',
  'whatsapp',
  'phone',
  'walk_in',
  'booking_com',
]

/**
 * Éditeur complet d'une réservation depuis l'administration :
 * dates (y compris arrivée anticipée / prolongation), chambre assignée,
 * nombre de voyageurs, heure d'arrivée, coordonnées client, tarif XOF,
 * demandes spéciales, notes internes et email de confirmation de mise à jour.
 */
export function BookingEditModal({
  booking,
  onClose,
  onSaved,
}: BookingEditModalProps) {
  const store = useAdminStore()

  const [roomId, setRoomId] = useState('')
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [adults, setAdults] = useState(2)
  const [children, setChildren] = useState(0)
  const [estimatedArrivalTime, setEstimatedArrivalTime] = useState('')
  const [source, setSource] = useState<BookingSource>('website')
  const [guestFullName, setGuestFullName] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [totalXof, setTotalXof] = useState(0)
  const [specialRequests, setSpecialRequests] = useState('')
  const [internalNotes, setInternalNotes] = useState('')
  const [notifyGuestByEmail, setNotifyGuestByEmail] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!booking) return
    setRoomId(booking.roomId || store.rooms[0]?.id || '')
    setCheckIn(booking.checkIn)
    setCheckOut(booking.checkOut)
    setAdults(booking.adults)
    setChildren(booking.children)
    setEstimatedArrivalTime(booking.estimatedArrivalTime ?? '')
    setSource(booking.source)
    setGuestFullName(booking.guestName)
    setGuestPhone(booking.guestPhone)
    setGuestEmail(booking.guestEmail)
    setTotalXof(booking.totalXof)
    setSpecialRequests(booking.specialRequests ?? '')
    setInternalNotes(booking.internalNotes ?? '')
    setNotifyGuestByEmail(Boolean(booking.guestEmail.trim()))
    setError(null)
  }, [booking, store.rooms])

  const selectedRoom = useMemo(
    () => store.rooms.find((r) => r.id === roomId) ?? null,
    [store.rooms, roomId],
  )

  const staysLocked = booking ? !statusOccupiesRoom(booking.status) : true

  const computedNights = useMemo(() => {
    if (!checkIn || !checkOut) return null
    try {
      return countNights(checkIn, checkOut)
    } catch {
      return null
    }
  }, [checkIn, checkOut])

  const suggestedTotalXof = useMemo(() => {
    if (!selectedRoom || !checkIn || !checkOut || computedNights === null) {
      return null
    }
    try {
      const nights = enumerateNights(checkIn, checkOut)
      let roomsTotal = 0
      for (const night of nights) {
        roomsTotal += isWeekendNight(night)
          ? selectedRoom.weekendPriceXof
          : selectedRoom.basePriceXof
      }
      const taxTotal = store.touristTaxPerNightXof * nights.length
      return roomsTotal + taxTotal
    } catch {
      return null
    }
  }, [
    selectedRoom,
    checkIn,
    checkOut,
    computedNights,
    store.touristTaxPerNightXof,
  ])

  // Détection locale instantanée de conflit de dates / chambre avant même l'envoi serveur
  const localConflictWarning = useMemo(() => {
    if (!booking || staysLocked || !selectedRoom || computedNights === null) {
      return null
    }
    try {
      const requestedNights = new Set(enumerateNights(checkIn, checkOut))
      for (const other of store.bookings) {
        if (other.id === booking.id) continue
        if (other.roomId !== selectedRoom.id || !statusOccupiesRoom(other.status)) {
          continue
        }
        for (const night of enumerateNights(other.checkIn, other.checkOut)) {
          if (requestedNights.has(night)) {
            return `Conflit détecté : la chambre ${selectedRoom.roomNumber} est déjà occupée par ${other.guestName} (${other.bookingCode}) la nuit du ${night}.`
          }
        }
      }
      for (const blk of store.blocks) {
        if (blk.roomId !== selectedRoom.id) continue
        for (const night of enumerateNights(blk.startDate, blk.endDate)) {
          if (requestedNights.has(night)) {
            return `Conflit détecté : la chambre ${selectedRoom.roomNumber} est bloquée (${blk.reason}) la nuit du ${night}.`
          }
        }
      }
    } catch {
      return null
    }
    return null
  }, [booking, staysLocked, selectedRoom, computedNights, checkIn, checkOut, store.bookings, store.blocks])

  if (!booking) return null

  const balanceRemaining = Math.max(0, totalXof - booking.amountPaidXof)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (computedNights === null) {
      setError('La date de départ doit être strictement postérieure à la date d’arrivée.')
      return
    }
    if (!roomId) {
      setError('Veuillez sélectionner une chambre physique.')
      return
    }
    if (guestFullName.trim().length < 2) {
      setError('Veuillez indiquer le nom complet du client.')
      return
    }
    if (guestPhone.replace(/[^\d]/g, '').length < 6) {
      setError('Veuillez indiquer un numéro de téléphone valide.')
      return
    }

    setSubmitting(true)
    try {
      const res = await adminStoreActions.updateBookingDetails({
        bookingId: booking.id,
        roomId,
        checkIn,
        checkOut,
        adults,
        children,
        guestFullName: guestFullName.trim(),
        guestPhone: guestPhone.trim(),
        guestEmail: guestEmail.trim() || undefined,
        estimatedArrivalTime: estimatedArrivalTime.trim() || undefined,
        specialRequests: specialRequests.trim() || undefined,
        internalNotes: internalNotes.trim() || undefined,
        source,
        totalXof: Math.max(0, Math.round(totalXof)),
        notifyGuestByEmail: notifyGuestByEmail && Boolean(guestEmail.trim()),
      })

      onSaved?.(
        res.emailQueued
          ? `Réservation ${booking.bookingCode} mise à jour et email récapitulatif envoyé au client.`
          : `Réservation ${booking.bookingCode} mise à jour avec succès.`,
      )
      onClose()
    } catch (err) {
      setError(
        formatUserError(
          err,
          'Impossible d’enregistrer les modifications de cette réservation.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open={Boolean(booking)}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-x-hidden overflow-y-auto rounded-none border-stone-200 bg-white p-0 font-sans sm:max-w-[680px]">
        <div className="border-b border-stone-200 bg-[#faf8f5] px-6 py-5 pr-12 text-[#181513]">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl font-normal text-[#181513]">
              Modifier la réservation {booking.bookingCode}
            </DialogTitle>
            <DialogDescription className="text-xs text-[#57534e]">
              Statut actuel :{' '}
              <strong className="text-[#b45309]">
                {BOOKING_STATUS_LABELS_FR[booking.status]}
              </strong>{' '}
              · Toute modification de dates ou de chambre vérifie
              automatiquement les disponibilités sur le planning.
            </DialogDescription>
          </DialogHeader>
        </div>

        <form className="space-y-6 p-6" onSubmit={handleSubmit}>
          {/* 1. Séjour, dates & chambre */}
          <fieldset className="space-y-4">
            <legend className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.11em] text-[#181513]">
              <CalendarDays className="h-4 w-4 text-[#b45309]" />
              <span>Séjour, dates &amp; chambre</span>
            </legend>

            {staysLocked && (
              <p className="border border-stone-300 bg-[#faf8f5] px-3.5 py-2.5 text-xs text-[#57534e]">
                Ce dossier est clôturé ({BOOKING_STATUS_LABELS_FR[booking.status]}) :
                les dates et la chambre sont verrouillées, mais vous pouvez
                encore corriger les coordonnées client ou les notes.
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Chambre assignée
                </label>
                <select
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none disabled:opacity-60"
                  disabled={staysLocked}
                  onChange={(e) => setRoomId(e.target.value)}
                  value={roomId}
                >
                  {store.rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber} — {r.roomTypeName} (
                      {formatXof(r.basePriceXof)}/nuit)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Date d’arrivée
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none disabled:opacity-60"
                  disabled={staysLocked}
                  onChange={(e) => setCheckIn(e.target.value)}
                  required
                  type="date"
                  value={checkIn}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Date de départ{' '}
                  {computedNights !== null && (
                    <span className="font-semibold text-[#b45309]">
                      ({computedNights} nuit{computedNights > 1 ? 's' : ''})
                    </span>
                  )}
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none disabled:opacity-60"
                  disabled={staysLocked}
                  onChange={(e) => setCheckOut(e.target.value)}
                  required
                  type="date"
                  value={checkOut}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Adultes
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  max={10}
                  min={1}
                  onChange={(e) => setAdults(Math.max(1, Number(e.target.value)))}
                  type="number"
                  value={adults}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Enfants
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  max={10}
                  min={0}
                  onChange={(e) =>
                    setChildren(Math.max(0, Number(e.target.value)))
                  }
                  type="number"
                  value={children}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Heure d’arrivée estimée
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  onChange={(e) => setEstimatedArrivalTime(e.target.value)}
                  placeholder="Ex : 14:00 – 16:00 ou Arrivée matinale"
                  type="text"
                  value={estimatedArrivalTime}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Canal / Source
                </label>
                <select
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  onChange={(e) => setSource(e.target.value as BookingSource)}
                  value={source}
                >
                  {BOOKING_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {BOOKING_SOURCE_LABELS_FR[src]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {localConflictWarning && (
              <div className="flex items-start gap-2.5 border border-rose-300 bg-rose-50 px-3.5 py-3 text-xs text-[#9f1239]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{localConflictWarning}</span>
              </div>
            )}
          </fieldset>

          {/* 2. Coordonnées du client */}
          <fieldset className="space-y-4 border-t border-stone-200 pt-5">
            <legend className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.11em] text-[#181513]">
              <User className="h-4 w-4 text-[#b45309]" />
              <span>Coordonnées du voyageur</span>
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Nom complet *
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  onChange={(e) => setGuestFullName(e.target.value)}
                  required
                  type="text"
                  value={guestFullName}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Téléphone / WhatsApp *
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  onChange={(e) => setGuestPhone(e.target.value)}
                  required
                  type="tel"
                  value={guestPhone}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Adresse email
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="client@exemple.com"
                  type="email"
                  value={guestEmail}
                />
              </div>
            </div>
          </fieldset>

          {/* 3. Tarif XOF & Notes */}
          <fieldset className="space-y-4 border-t border-stone-200 pt-5">
            <legend className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.11em] text-[#181513]">
              <Calculator className="h-4 w-4 text-[#b45309]" />
              <span>Tarification (FCFA) &amp; détails</span>
            </legend>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-end">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Montant total du séjour (FCFA)
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  min={0}
                  onChange={(e) =>
                    setTotalXof(Math.max(0, Number(e.target.value)))
                  }
                  step={500}
                  type="number"
                  value={totalXof}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                {suggestedTotalXof !== null &&
                  suggestedTotalXof !== totalXof && (
                    <Button
                      className="h-11 w-full justify-center"
                      onClick={() => setTotalXof(suggestedTotalXof)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      <Calculator className="mr-1.5 h-3.5 w-3.5 text-[#b45309]" />
                      <span className="tabular-nums">
                        Recalculer ({formatXof(suggestedTotalXof)})
                      </span>
                    </Button>
                  )}
                <p className="text-[11px] tabular-nums text-[#57534e]">
                  Déjà payé :{' '}
                  <strong className="text-[#047857]">
                    {formatXof(booking.amountPaidXof)}
                  </strong>{' '}
                  · Nouveau solde :{' '}
                  <strong className="text-[#b45309]">
                    {formatXof(balanceRemaining)}
                  </strong>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Demandes spéciales du client
                </label>
                <textarea
                  className="w-full rounded-none border border-stone-300 bg-[#faf8f5] p-3 text-xs text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Lit bébé, navette aéroport, étage souhaité..."
                  rows={3}
                  value={specialRequests}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Notes internes (réception)
                </label>
                <textarea
                  className="w-full rounded-none border border-stone-300 bg-[#faf8f5] p-3 text-xs text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Ex : Arrivée avancée suite au message WhatsApp du client..."
                  rows={3}
                  value={internalNotes}
                />
              </div>
            </div>

            {guestEmail.trim().length > 0 && (
              <label className="flex min-h-[40px] cursor-pointer items-center gap-3 border border-stone-200 bg-[#faf8f5] px-4 py-2.5 text-xs text-[#181513]">
                <input
                  checked={notifyGuestByEmail}
                  className="h-4 w-4 accent-[#b45309]"
                  onChange={(e) => setNotifyGuestByEmail(e.target.checked)}
                  type="checkbox"
                />
                <Mail className="h-4 w-4 shrink-0 text-[#b45309]" />
                <span>
                  Envoyer un email récapitulatif de modification à{' '}
                  <strong>{guestEmail.trim()}</strong>
                </span>
              </label>
            )}
          </fieldset>

          {error && (
            <div
              className="flex items-start gap-2.5 border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-[#9f1239]"
              role="alert"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <DialogFooter className="gap-2 border-t border-stone-200 pt-4 sm:justify-between">
            <Button
              className="h-11"
              disabled={submitting}
              onClick={onClose}
              type="button"
              variant="outline"
            >
              Annuler
            </Button>
            <Button
              className="h-11 px-6"
              disabled={submitting || Boolean(localConflictWarning)}
              type="submit"
              variant="terracotta"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  <span>Enregistrer les modifications</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
