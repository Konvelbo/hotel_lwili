import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Printer, PlusCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatXof } from '@/lib/booking/pricing'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'
import {
  PAYMENT_METHOD_LABELS_FR,
  type AdminPaymentRecord,
  type ManualPaymentMethod,
} from '@/lib/admin/types'

export const Route = createFileRoute('/$portalSlug/admin/paiements')({
  component: AdminPaiementsPage,
})

function AdminPaiementsPage() {
  const store = useAdminStore()
  const payableBookings = store.bookings.filter(
    (b) => b.status !== 'cancelled' && b.status !== 'expired',
  )

  const [selectedBookingId, setSelectedBookingId] = useState(
    payableBookings[0]?.id ?? '',
  )
  const [amountXof, setAmountXof] = useState(() => {
    const first = payableBookings[0]
    return first ? Math.max(0, first.totalXof - first.amountPaidXof) : 0
  })
  const [method, setMethod] = useState<ManualPaymentMethod>('cash')
  const [note, setNote] = useState('')
  const [receiptToPrint, setReceiptToPrint] =
    useState<AdminPaymentRecord | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const handleBookingSelect = (bookingId: string) => {
    setSelectedBookingId(bookingId)
    const found = payableBookings.find((b) => b.id === bookingId)
    if (found) {
      setAmountXof(Math.max(0, found.totalXof - found.amountPaidXof))
    }
  }

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedBookingId || amountXof <= 0) return
    const rec = await adminStoreActions.recordManualPayment({
      bookingId: selectedBookingId,
      amountXof,
      method,
      note,
    })
    setReceiptToPrint(rec)
    setNote('')
    setMessage(
      `Paiement enregistré (${rec.receiptNumber} · ${formatXof(rec.amountXof)}).`,
    )
  }

  const totalCollectedXof = store.payments.reduce(
    (sum, p) => sum + p.amountXof,
    0,
  )

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#b45309]">
            Caisse &amp; Facturation XOF
          </span>
          <h1 className="mt-1 font-serif text-3xl font-normal text-[#181513]">
            Paiements, acomptes &amp; reçus
          </h1>
        </div>
        <div className="border border-stone-200 bg-white px-4 py-2.5 text-right">
          <span className="block text-[10px] uppercase tracking-[0.12em] text-stone-500">
            Total encaissé
          </span>
          <strong className="text-lg tabular-nums text-emerald-700">
            {formatXof(totalCollectedXof)}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Formulaire d'encaissement guichet */}
        <form
          className="space-y-4 border border-stone-200 bg-white p-5 lg:col-span-5"
          onSubmit={handleRecordPayment}
        >
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            Enregistrer un paiement au guichet
          </h2>

          <div>
            <label className="mb-1 block text-[11px] uppercase tracking-[0.1em] text-stone-600">
              Réservation
            </label>
            <select
              className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs"
              onChange={(e) => handleBookingSelect(e.target.value)}
              value={selectedBookingId}
            >
              {payableBookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bookingCode} · {b.guestName} (Solde :{' '}
                  {formatXof(Math.max(0, b.totalXof - b.amountPaidXof))})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-[0.1em] text-stone-600">
                Montant (FCFA)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums"
                min={500}
                onChange={(e) => setAmountXof(Number(e.target.value))}
                required
                step={500}
                type="number"
                value={amountXof}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-[0.1em] text-stone-600">
                Moyen de règlement
              </label>
              <select
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs"
                onChange={(e) =>
                  setMethod(e.target.value as ManualPaymentMethod)
                }
                value={method}
              >
                {(
                  Object.keys(PAYMENT_METHOD_LABELS_FR) as ManualPaymentMethod[]
                ).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS_FR[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] uppercase tracking-[0.1em] text-stone-600">
              Référence / Note (facultatif)
            </label>
            <input
              className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
              onChange={(e) => setNote(e.target.value)}
              placeholder="Réf. transaction Orange Money, reçu caisse..."
              type="text"
              value={note}
            />
          </div>

          {message && (
            <p className="border border-emerald-700/20 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {message}
            </p>
          )}

          <Button className="w-full" type="submit" variant="terracotta">
            <PlusCircle className="mr-2 h-4 w-4" />
            <span>Encaisser et émettre le reçu</span>
          </Button>
        </form>

        {/* Historique des transactions */}
        <section className="space-y-4 lg:col-span-7">
          <div className="overflow-x-auto border border-stone-200 bg-white">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead className="border-b border-stone-200 bg-[#faf8f5] text-[10px] uppercase tracking-[0.12em] text-stone-500">
                <tr>
                  <th className="px-4 py-3">Reçu</th>
                  <th className="px-4 py-3">Dossier &amp; Client</th>
                  <th className="px-4 py-3">Moyen</th>
                  <th className="px-4 py-3 text-right">Montant</th>
                  <th className="px-4 py-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {store.payments.map((p) => (
                  <tr className="hover:bg-[#faf8f5]" key={p.id}>
                    <td className="px-4 py-3 font-semibold tabular-nums text-[#181513]">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3">
                      <strong className="block text-[#181513]">
                        {p.bookingCode}
                      </strong>
                      <span className="text-[11px] text-stone-500">
                        {p.guestName}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {PAYMENT_METHOD_LABELS_FR[p.method]}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                      {formatXof(p.amountXof)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        onClick={() => setReceiptToPrint(p)}
                        size="sm"
                        variant="outline"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {receiptToPrint && (
            <div className="border-2 border-[#181513] bg-white p-6">
              <div className="flex items-start justify-between border-b border-stone-200 pb-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#b45309]">
                    Reçu officiel de paiement
                  </p>
                  <h3 className="mt-1 font-serif text-2xl text-[#181513]">
                    {store.hotelName}
                  </h3>
                  <p className="text-xs text-stone-500">
                    12-63 Avenue Sacré-Cœur de Dapoya, Ouagadougou ·{' '}
                    {store.hotelPhone}
                  </p>
                </div>
                <Button
                  onClick={() => window.print()}
                  size="sm"
                  variant="default"
                >
                  <Printer className="mr-1.5 h-3.5 w-3.5" />
                  <span>Imprimer / PDF</span>
                </Button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs tabular-nums">
                <span className="text-stone-500">Numéro de reçu :</span>
                <strong>{receiptToPrint.receiptNumber}</strong>
                <span className="text-stone-500">Code réservation :</span>
                <strong>{receiptToPrint.bookingCode}</strong>
                <span className="text-stone-500">Client :</span>
                <strong>{receiptToPrint.guestName}</strong>
                <span className="text-stone-500">Mode :</span>
                <strong>{PAYMENT_METHOD_LABELS_FR[receiptToPrint.method]}</strong>
                <span className="text-stone-500">Montant encaissé :</span>
                <strong className="text-base text-[#b45309]">
                  {formatXof(receiptToPrint.amountXof)}
                </strong>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
