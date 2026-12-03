import { createFileRoute } from '@tanstack/react-router'
import { useMemo } from 'react'
import { formatXof } from '@/lib/booking/pricing'
import {
  deriveGuestsFromBookings,
  useAdminStore,
} from '@/lib/admin/admin-store'

export const Route = createFileRoute('/$portalSlug/admin/clients')({
  component: AdminClientsPage,
})

function AdminClientsPage() {
  const store = useAdminStore()
  const guests = useMemo(
    () => deriveGuestsFromBookings(store.bookings),
    [store.bookings],
  )

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-col justify-between gap-4 border border-stone-200 bg-white p-5 sm:flex-row sm:items-end sm:p-6">
        <div>
          <nav
            aria-label="Fil d'Ariane"
            className="mb-1.5 flex items-center gap-2 text-xs text-[#57534e]"
          >
            <span>Administration</span>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#181513]">Clients</span>
          </nav>
          <h1 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] sm:text-3xl">
            Fiches clients ({guests.length})
          </h1>
          <p className="mt-1 text-xs text-[#57534e]">
            Créées automatiquement à chaque réservation directe, téléphonique ou
            Booking.com.
          </p>
        </div>
      </div>

      {/* Vue cartes empilées sur mobile (< md) */}
      <div className="divide-y divide-stone-200 border border-stone-200 bg-white md:hidden">
        {guests.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[#57534e]">
            Aucun client enregistré pour le moment.
          </div>
        ) : (
          guests.map((g) => (
            <article
              className="space-y-2.5 p-4 text-xs"
              key={`${g.guestPhone}-${g.guestEmail}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <strong className="text-sm font-semibold text-[#181513]">
                  {g.guestName}
                </strong>
                <strong className="shrink-0 font-semibold tabular-nums text-[#b45309]">
                  {formatXof(g.totalSpentXof)}
                </strong>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534e]">
                {g.guestPhone && (
                  <a
                    className="tabular-nums text-[#181513] underline decoration-stone-300 underline-offset-4"
                    href={`tel:${g.guestPhone.replace(/\s+/g, '')}`}
                  >
                    {g.guestPhone}
                  </a>
                )}
                {g.guestEmail && (
                  <a
                    className="break-all text-[#57534e] underline decoration-stone-300 underline-offset-4"
                    href={`mailto:${g.guestEmail}`}
                  >
                    {g.guestEmail}
                  </a>
                )}
              </div>
              <div className="flex items-center justify-between border-t border-stone-100 pt-2 tabular-nums text-[#57534e]">
                <span>
                  <strong className="text-[#181513]">{g.staysCount}</strong>{' '}
                  séjour{g.staysCount > 1 ? 's' : ''}
                </span>
                <span>Dernière arrivée : {g.lastCheckIn}</span>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Tableau desktop (>= md) */}
      <div className="hidden overflow-x-auto border border-stone-200 bg-white md:block">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead className="border-b border-stone-200 bg-[#fbf9f6] text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]">
            <tr>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Téléphone / WhatsApp</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Séjours</th>
              <th className="px-4 py-3">Dernière arrivée</th>
              <th className="px-4 py-3 text-right">Total cumulé</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200/80">
            {guests.length === 0 ? (
              <tr>
                <td
                  className="px-4 py-8 text-center text-xs text-[#57534e]"
                  colSpan={6}
                >
                  Aucun client enregistré pour le moment.
                </td>
              </tr>
            ) : (
              guests.map((g) => (
                <tr
                  className="transition-colors duration-150 hover:bg-[#faf8f5]"
                  key={`${g.guestPhone}-${g.guestEmail}`}
                >
                  <td className="px-4 py-3.5 font-semibold text-[#181513]">
                    {g.guestName}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-[#181513]">
                    {g.guestPhone}
                  </td>
                  <td className="px-4 py-3.5 text-[#57534e]">
                    {g.guestEmail || '—'}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-[#181513]">
                    {g.staysCount}
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-[#57534e]">
                    {g.lastCheckIn}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#b45309]">
                    {formatXof(g.totalSpentXof)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
