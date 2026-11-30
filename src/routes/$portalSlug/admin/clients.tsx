import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatXof } from '@/lib/booking/pricing'
import {
  deriveGuestsFromBookings,
  useAdminStore,
} from '@/lib/admin/admin-store'
import { buildGuestsCsv, downloadCsvFile } from '@/lib/admin/csv'

export const Route = createFileRoute('/$portalSlug/admin/clients')({
  component: AdminClientsPage,
})

function AdminClientsPage() {
  const store = useAdminStore()
  const guests = useMemo(
    () => deriveGuestsFromBookings(store.bookings),
    [store.bookings],
  )

  const handleExportCsv = () => {
    const csv = buildGuestsCsv(guests)
    downloadCsvFile('clients-hotel-lwili.csv', csv)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#b45309]">
            Base clients automatique
          </span>
          <h1 className="mt-1 font-serif text-3xl font-normal text-[#181513]">
            Fiches clients ({guests.length})
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            Créées automatiquement à chaque réservation directe, téléphonique ou
            Booking.com.
          </p>
        </div>

        <Button onClick={handleExportCsv} variant="default">
          <Download className="mr-2 h-4 w-4" />
          <span>Exporter en CSV</span>
        </Button>
      </div>

      <div className="overflow-x-auto border border-stone-200 bg-white">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead className="border-b border-stone-200 bg-[#faf8f5] text-[10px] uppercase tracking-[0.12em] text-stone-500">
            <tr>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Téléphone / WhatsApp</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Séjours</th>
              <th className="px-4 py-3">Dernière arrivée</th>
              <th className="px-4 py-3 text-right">Total cumulé</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {guests.map((g) => (
              <tr className="hover:bg-[#faf8f5]" key={`${g.guestPhone}-${g.guestEmail}`}>
                <td className="px-4 py-3.5 font-semibold text-[#181513]">
                  {g.guestName}
                </td>
                <td className="px-4 py-3.5 tabular-nums text-stone-700">
                  {g.guestPhone}
                </td>
                <td className="px-4 py-3.5 text-stone-600">
                  {g.guestEmail || '—'}
                </td>
                <td className="px-4 py-3.5 tabular-nums text-[#181513]">
                  {g.staysCount}
                </td>
                <td className="px-4 py-3.5 tabular-nums text-stone-600">
                  {g.lastCheckIn}
                </td>
                <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#b45309]">
                  {formatXof(g.totalSpentXof)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
