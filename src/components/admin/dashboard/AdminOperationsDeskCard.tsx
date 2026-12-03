import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  Users,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatXof } from '@/lib/booking/pricing'
import { BOOKING_STATUS_LABELS_FR } from '@/lib/booking/status-machine'
import { adminStoreActions } from '@/lib/admin/admin-store'
import { formatIsoDateFrShort } from '@/lib/admin/kpi'
import type { AdminBookingItem } from '@/lib/admin/types'
import { formatUserError } from '@/lib/format-error'
import { cn } from '@/lib/utils'

interface AdminOperationsDeskCardProps {
  portalSlug: string
  arrivals: readonly AdminBookingItem[]
  departures: readonly AdminBookingItem[]
  inHouse: readonly AdminBookingItem[]
  pending: readonly AdminBookingItem[]
  onNotice?: (message: string) => void
}

type DeskTab = 'arrivals' | 'departures' | 'in_house' | 'pending'

export function AdminOperationsDeskCard({
  portalSlug,
  arrivals,
  departures,
  inHouse,
  pending,
  onNotice,
}: AdminOperationsDeskCardProps) {
  const [activeTab, setActiveTab] = useState<DeskTab>(() => {
    if (pending.length > 0) return 'pending'
    if (arrivals.length > 0) return 'arrivals'
    if (departures.length > 0) return 'departures'
    return 'in_house'
  })
  const [busyId, setBusyId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const tabs: readonly {
    key: DeskTab
    label: string
    count: number
    icon: typeof LogIn
    highlight?: boolean
  }[] = [
    {
      key: 'arrivals',
      label: 'Arrivées',
      count: arrivals.length,
      icon: LogIn,
    },
    {
      key: 'departures',
      label: 'Départs',
      count: departures.length,
      icon: LogOut,
    },
    {
      key: 'in_house',
      label: 'Présents',
      count: inHouse.length,
      icon: Users,
    },
    {
      key: 'pending',
      label: 'En attente',
      count: pending.length,
      icon: Clock,
      highlight: pending.length > 0,
    },
  ]

  const rows =
    activeTab === 'arrivals'
      ? arrivals
      : activeTab === 'departures'
        ? departures
        : activeTab === 'in_house'
          ? inHouse
          : pending

  const handleTransition = async (
    booking: AdminBookingItem,
    nextStatus: 'confirmed' | 'checked_in' | 'checked_out',
    successLabel: string,
  ) => {
    setErrorMsg(null)
    setBusyId(booking.id)
    try {
      await adminStoreActions.transitionBookingStatus(booking.id, nextStatus)
      onNotice?.(
        `${booking.bookingCode} (${booking.guestName}) : ${successLabel}.`,
      )
    } catch (err) {
      setErrorMsg(
        formatUserError(
          err,
          'Impossible de mettre à jour le statut de cette réservation.',
        ),
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section
      aria-labelledby="ops-desk-heading"
      className="flex flex-col border border-stone-200 bg-white"
    >
      {/* En-tête du poste réception */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-5 py-4 sm:px-6">
        <div>
          <h2
            id="ops-desk-heading"
            className="font-serif text-xl font-normal tracking-[-0.01em] text-[#181513]"
          >
            Feuille de route du jour
          </h2>
          <p className="mt-0.5 text-xs text-[#57534e]">
            Arrivées, départs, clients en séjour et demandes à confirmer en un
            clic.
          </p>
        </div>

        <Link
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 border border-stone-300 bg-[#faf8f5] px-3.5 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors duration-150 hover:border-[#181513] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] sm:w-auto"
          params={{ portalSlug }}
          to="/$portalSlug/admin/reservations"
        >
          <span>Toutes les réservations</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[#b45309]" />
        </Link>
      </div>

      {/* Onglets opérationnels */}
      <div
        aria-label="Vues opérationnelles du jour"
        className="grid grid-cols-2 divide-x divide-y divide-stone-200 border-b border-stone-200 bg-[#fbf9f6] sm:grid-cols-4 sm:divide-y-0"
        role="tablist"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon
          const selected = activeTab === tab.key
          return (
            <button
              aria-selected={selected}
              className={cn(
                'relative flex min-h-[46px] cursor-pointer items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-medium transition-colors duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309]',
                selected
                  ? 'bg-white text-[#181513]'
                  : 'text-[#57534e] hover:bg-white/70 hover:text-[#181513]',
              )}
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key)
                setErrorMsg(null)
              }}
              role="tab"
              type="button"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    selected ? 'text-[#b45309]' : 'text-[#57534e]',
                  )}
                />
                <span>{tab.label}</span>
              </span>
              <span
                className={cn(
                  'min-w-[24px] px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums',
                  tab.highlight
                    ? 'bg-[#b45309] text-white'
                    : selected
                      ? 'bg-[#181513] text-white'
                      : 'bg-stone-200/80 text-[#181513]',
                )}
              >
                {tab.count}
              </span>
              {selected && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b45309]"
                />
              )}
            </button>
          )
        })}
      </div>

      {errorMsg && (
        <div
          className="border-b border-rose-200 bg-[#fff1f2] px-5 py-3 text-xs font-medium text-[#9f1239]"
          role="alert"
        >
          {errorMsg}
        </div>
      )}

      {/* Tableau opérationnel */}
      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center bg-[#faf8f5]/60 px-6 py-10 text-center">
          <p className="text-sm font-medium text-[#181513]">
            {activeTab === 'arrivals' && 'Aucune arrivée prévue aujourd’hui.'}
            {activeTab === 'departures' && 'Aucun départ prévu aujourd’hui.'}
            {activeTab === 'in_house' && 'Aucun client actuellement en séjour.'}
            {activeTab === 'pending' &&
              'Aucune réservation en attente de confirmation.'}
          </p>
          <p className="mt-1 max-w-[46ch] text-xs leading-relaxed text-[#57534e]">
            Les réservations effectuées sur la vitrine ou saisies au guichet
            apparaissent ici automatiquement en temps réel.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link
              className="inline-flex h-10 items-center gap-1.5 border border-[#181513] bg-white px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:bg-[#181513] hover:text-white"
              params={{ portalSlug }}
              to="/$portalSlug/admin/planning"
            >
              <span>Ouvrir le planning</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Cartes empilées natives sur mobile (< md) — zéro défilement horizontal */}
          <div className="divide-y divide-stone-200 md:hidden">
            {rows.map((b) => {
              const balance = Math.max(0, b.totalXof - b.amountPaidXof)
              const isBusy = busyId === b.id
              const canConfirm = b.status === 'pending'
              const canCheckIn = b.status === 'confirmed'
              const canCheckOut = b.status === 'checked_in'

              return (
                <article className="space-y-3 p-4 text-xs" key={b.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="border border-stone-300 bg-[#faf8f5] px-2 py-0.5 font-semibold tabular-nums text-[#181513]">
                          {b.roomNumber}
                        </span>
                        <span className="truncate font-semibold text-[#181513]">
                          {b.guestName}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#57534e]">
                        {b.roomTypeName} ·{' '}
                        <span className="tabular-nums">{b.bookingCode}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p className="font-semibold text-[#181513]">
                        {formatXof(b.totalXof)}
                      </p>
                      {balance === 0 ? (
                        <span className="font-medium text-[#047857]">Soldé</span>
                      ) : (
                        <span className="font-semibold text-[#9f1239]">
                          Reste {formatXof(balance)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2.5 text-xs tabular-nums text-[#57534e]">
                    <span>
                      {formatIsoDateFrShort(b.checkIn)} →{' '}
                      {formatIsoDateFrShort(b.checkOut)} ({b.nights} nuit
                      {b.nights > 1 ? 's' : ''})
                    </span>
                    <span className="font-medium text-[#181513]">
                      {BOOKING_STATUS_LABELS_FR[b.status]}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    {b.guestPhone ? (
                      <a
                        className="inline-flex min-h-[40px] items-center tabular-nums text-xs font-medium text-[#57534e] underline decoration-stone-300 underline-offset-4 hover:text-[#181513]"
                        href={`tel:${b.guestPhone.replace(/\s+/g, '')}`}
                      >
                        {b.guestPhone}
                      </a>
                    ) : (
                      <span />
                    )}

                    {canConfirm ? (
                      <Button
                        className="h-10 px-4 text-xs"
                        disabled={isBusy}
                        onClick={() =>
                          void handleTransition(
                            b,
                            'confirmed',
                            'réservation confirmée',
                          )
                        }
                        size="sm"
                        type="button"
                        variant="terracotta"
                      >
                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                        <span>{isBusy ? 'Validation…' : 'Confirmer'}</span>
                      </Button>
                    ) : canCheckIn ? (
                      <Button
                        className="h-10 px-4 text-xs"
                        disabled={isBusy}
                        onClick={() =>
                          void handleTransition(
                            b,
                            'checked_in',
                            'check-in enregistré',
                          )
                        }
                        size="sm"
                        type="button"
                        variant="default"
                      >
                        <LogIn className="mr-1.5 h-3.5 w-3.5" />
                        <span>{isBusy ? 'En cours…' : 'Check-in'}</span>
                      </Button>
                    ) : canCheckOut ? (
                      <Button
                        className="h-10 px-4 text-xs"
                        disabled={isBusy}
                        onClick={() =>
                          void handleTransition(
                            b,
                            'checked_out',
                            'départ enregistré',
                          )
                        }
                        size="sm"
                        type="button"
                        variant="outline"
                      >
                        <LogOut className="mr-1.5 h-3.5 w-3.5" />
                        <span>{isBusy ? 'En cours…' : 'Check-out'}</span>
                      </Button>
                    ) : (
                      <Link
                        className="inline-flex h-10 items-center gap-1 border border-stone-300 bg-white px-4 text-xs font-medium uppercase tracking-[0.08em] text-[#181513] hover:border-[#181513]"
                        params={{ portalSlug }}
                        to="/$portalSlug/admin/reservations"
                      >
                        <span>Voir</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </article>
              )
            })}
          </div>

          {/* Tableau desktop (>= md) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[620px] border-collapse text-left text-xs">
            <thead className="border-b border-stone-200 bg-[#fbf9f6] text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]">
              <tr>
                <th className="px-5 py-3">Chambre</th>
                <th className="px-4 py-3">Client &amp; code</th>
                <th className="px-4 py-3">Séjour</th>
                <th className="px-4 py-3 text-right">Règlement</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200/80">
              {rows.map((b) => {
                const balance = Math.max(0, b.totalXof - b.amountPaidXof)
                const isBusy = busyId === b.id
                const canConfirm = b.status === 'pending'
                const canCheckIn = b.status === 'confirmed'
                const canCheckOut = b.status === 'checked_in'

                return (
                  <tr
                    className="transition-colors duration-150 hover:bg-[#faf8f5]"
                    key={b.id}
                  >
                    <td className="whitespace-nowrap px-5 py-3.5 align-middle">
                      <span className="inline-block border border-stone-300 bg-[#faf8f5] px-2 py-0.5 font-semibold tabular-nums text-[#181513]">
                        {b.roomNumber}
                      </span>
                      <span className="mt-1 block text-xs text-[#57534e]">
                        {b.roomTypeName}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 align-middle">
                      <p className="font-semibold text-[#181513]">
                        {b.guestName}
                      </p>
                      <p className="mt-0.5 tabular-nums text-xs text-[#57534e]">
                        {b.bookingCode} · {b.guestPhone}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 align-middle tabular-nums text-[#181513]">
                      <p>
                        {formatIsoDateFrShort(b.checkIn)} →{' '}
                        {formatIsoDateFrShort(b.checkOut)}
                      </p>
                      <p className="mt-0.5 text-xs text-[#57534e]">
                        {b.nights} nuit{b.nights > 1 ? 's' : ''}
                        {b.estimatedArrivalTime
                          ? ` · Arrivée ${b.estimatedArrivalTime}`
                          : ''}
                        {' · '}
                        {BOOKING_STATUS_LABELS_FR[b.status]}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-right align-middle tabular-nums">
                      <p className="font-semibold text-[#181513]">
                        {formatXof(b.totalXof)}
                      </p>
                      {balance === 0 ? (
                        <span className="mt-0.5 inline-block text-xs font-medium text-[#047857]">
                          Soldé
                        </span>
                      ) : (
                        <span className="mt-0.5 inline-block text-xs font-semibold text-[#9f1239]">
                          Reste {formatXof(balance)}
                        </span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-3.5 text-right align-middle">
                      {canConfirm ? (
                        <Button
                          className="h-9 px-3 text-xs"
                          disabled={isBusy}
                          onClick={() =>
                            void handleTransition(
                              b,
                              'confirmed',
                              'réservation confirmée',
                            )
                          }
                          size="sm"
                          type="button"
                          variant="terracotta"
                        >
                          <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                          <span>{isBusy ? 'Validation…' : 'Confirmer'}</span>
                        </Button>
                      ) : canCheckIn ? (
                        <Button
                          className="h-9 px-3 text-xs"
                          disabled={isBusy}
                          onClick={() =>
                            void handleTransition(
                              b,
                              'checked_in',
                              'check-in enregistré',
                            )
                          }
                          size="sm"
                          type="button"
                          variant="default"
                        >
                          <LogIn className="mr-1.5 h-3.5 w-3.5" />
                          <span>{isBusy ? 'En cours…' : 'Check-in'}</span>
                        </Button>
                      ) : canCheckOut ? (
                        <Button
                          className="h-9 px-3 text-xs"
                          disabled={isBusy}
                          onClick={() =>
                            void handleTransition(
                              b,
                              'checked_out',
                              'départ enregistré',
                            )
                          }
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          <LogOut className="mr-1.5 h-3.5 w-3.5" />
                          <span>{isBusy ? 'En cours…' : 'Check-out'}</span>
                        </Button>
                      ) : (
                        <Link
                          className="inline-flex h-9 items-center gap-1 border border-stone-300 bg-white px-3 text-xs font-medium uppercase tracking-[0.08em] text-[#181513] hover:border-[#181513]"
                          params={{ portalSlug }}
                          to="/$portalSlug/admin/reservations"
                        >
                          <span>Voir</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          </div>
        </>
      )}
    </section>
  )
}
