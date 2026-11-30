import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { addDaysIso, countNights } from '@/lib/booking/dates'
import { formatXof } from '@/lib/booking/pricing'
import { adminStoreActions } from '@/lib/admin/admin-store'
import type { AdminPhysicalRoom, BookingSource } from '@/lib/admin/types'
import { cn } from '@/lib/utils'

interface QuickCreateModalProps {
  isOpen: boolean
  rooms: AdminPhysicalRoom[]
  initialRoomId: string
  initialDateIso: string
  onClose: () => void
}

/**
 * Formulaire rapide déclenché au clic sur une case vide du Planning CSS Grid :
 * permet de créer une réservation manuelle OU de bloquer la chambre (maintenance) en < 3 clics.
 */
export function QuickCreateModal({
  isOpen,
  rooms,
  initialRoomId,
  initialDateIso,
  onClose,
}: QuickCreateModalProps) {
  const [tab, setTab] = useState<'booking' | 'block'>('booking')
  const [roomId, setRoomId] = useState(initialRoomId)
  const [checkIn, setCheckIn] = useState(initialDateIso)
  const [checkOut, setCheckOut] = useState(addDaysIso(initialDateIso, 2))
  const [guestName, setGuestName] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [source, setSource] = useState<BookingSource>('phone')
  const [status, setStatus] = useState<'pending' | 'confirmed'>('confirmed')
  const [reason, setReason] = useState('Maintenance / Travaux')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    setRoomId(initialRoomId || rooms[0]?.id || '')
    setCheckIn(initialDateIso)
    setCheckOut(addDaysIso(initialDateIso, 2))
    setGuestName('')
    setGuestPhone('')
    setError(null)
  }, [isOpen, initialRoomId, initialDateIso, rooms])

  const selectedRoom = rooms.find((r) => r.id === roomId) ?? rooms[0]
  let estimatedTotalXof = 0
  try {
    const nights = countNights(checkIn, checkOut)
    estimatedTotalXof = (selectedRoom?.basePriceXof ?? 40000) * nights
  } catch {
    estimatedTotalXof = 0
  }

  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsSaving(true)
    try {
      if (tab === 'booking') {
        if (!guestName.trim() || !guestPhone.trim()) {
          setError('Nom et téléphone du client requis.')
          setIsSaving(false)
          return
        }
        await adminStoreActions.createManualBooking({
          roomId,
          checkIn,
          checkOut,
          guestName,
          guestPhone,
          adults: 2,
          children: 0,
          totalXof: estimatedTotalXof,
          source,
          status,
        })
      } else {
        await adminStoreActions.createBlock({
          roomId,
          startDate: checkIn,
          endDate: checkOut,
          reason,
        })
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog onOpenChange={(open) => !open && onClose()} open={isOpen}>
      <DialogContent className="rounded-none border-stone-200 bg-white font-sans sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl font-normal text-[#181513]">
            Action rapide sur le planning
          </DialogTitle>
          <DialogDescription className="text-xs text-stone-500">
            Contrôle anti-double réservation vérifié avant enregistrement.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 border border-stone-300">
          <button
            className={cn(
              'cursor-pointer py-2 text-xs font-medium uppercase tracking-[0.1em]',
              tab === 'booking'
                ? 'bg-[#181513] text-white'
                : 'bg-[#faf8f5] text-stone-600',
            )}
            onClick={() => {
              setTab('booking')
              setError(null)
            }}
            type="button"
          >
            Réservation rapide
          </button>
          <button
            className={cn(
              'cursor-pointer py-2 text-xs font-medium uppercase tracking-[0.1em]',
              tab === 'block'
                ? 'bg-violet-700 text-white'
                : 'bg-[#faf8f5] text-stone-600',
            )}
            onClick={() => {
              setTab('block')
              setError(null)
            }}
            type="button"
          >
            Bloquer des dates
          </button>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-stone-600">
              Chambre physique
            </label>
            <select
              className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
              onChange={(e) => setRoomId(e.target.value)}
              value={roomId}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.roomNumber} — {r.roomTypeName} ({formatXof(r.basePriceXof)}/nuit)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                Arrivée
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                onChange={(e) => {
                  setCheckIn(e.target.value)
                  if (e.target.value >= checkOut) {
                    setCheckOut(addDaysIso(e.target.value, 1))
                  }
                }}
                required
                type="date"
                value={checkIn}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                Départ (exclu)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                min={addDaysIso(checkIn, 1)}
                onChange={(e) => setCheckOut(e.target.value)}
                required
                type="date"
                value={checkOut}
              />
            </div>
          </div>

          {tab === 'booking' ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                    Nom du client *
                  </label>
                  <input
                    className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Ex : M. Sawadogo"
                    required
                    type="text"
                    value={guestName}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                    Téléphone *
                  </label>
                  <input
                    className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                    onChange={(e) => setGuestPhone(e.target.value)}
                    placeholder="+226 70 ..."
                    required
                    type="tel"
                    value={guestPhone}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                    Source
                  </label>
                  <select
                    className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
                    onChange={(e) => setSource(e.target.value as BookingSource)}
                    value={source}
                  >
                    <option value="phone">Téléphone</option>
                    <option value="walk_in">Sur place</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="booking_com">Booking.com</option>
                    <option value="website">Site direct</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                    Statut initial
                  </label>
                  <select
                    className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
                    onChange={(e) =>
                      setStatus(e.target.value as 'pending' | 'confirmed')
                    }
                    value={status}
                  >
                    <option value="confirmed">Confirmée</option>
                    <option value="pending">En attente</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between border border-stone-200 bg-[#faf8f5] px-3.5 py-2.5 text-xs tabular-nums">
                <span className="text-stone-600">Montant calculé</span>
                <strong className="text-sm text-[#b45309]">
                  {formatXof(estimatedTotalXof)}
                </strong>
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-[0.12em] text-stone-600">
                Motif du blocage
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
                onChange={(e) => setReason(e.target.value)}
                placeholder="Maintenance climatisation, usage interne..."
                required
                type="text"
                value={reason}
              />
            </div>
          )}

          {error && (
            <p className="border-l-2 border-rose-600 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button onClick={onClose} type="button" variant="outline">
              Annuler
            </Button>
            <Button disabled={isSaving} type="submit" variant="terracotta">
              {isSaving
                ? 'Enregistrement...'
                : tab === 'booking'
                  ? 'Enregistrer la réservation'
                  : 'Bloquer la chambre'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
