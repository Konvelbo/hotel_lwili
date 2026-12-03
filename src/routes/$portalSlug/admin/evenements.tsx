import { useMemo, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMutation, useQuery } from 'convex/react'
import {
  CalendarRange,
  Eye,
  EyeOff,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Tag,
  Trash2,
} from 'lucide-react'
import { api } from '../../../../convex/_generated/api'
import type { Id } from '../../../../convex/_generated/dataModel'
import { showAdminNotificationToast } from '@/components/admin/AdminNotificationToast'
import { Button } from '@/components/ui/button'
import { useAdminStore } from '@/lib/admin/admin-store'
import { addDaysIso, getTodayInOuagadougou } from '@/lib/booking/dates'
import {
  applyEventAdjustmentToNight,
  formatPricingEventBadge,
  formatXof,
  type PricingEventAdjustmentKind,
  type PricingEventLifecycleStatus,
  type PricingEventTriggerMode,
} from '@/lib/booking/pricing'
import { formatUserError } from '@/lib/format-error'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/$portalSlug/admin/evenements')({
  component: AdminEventsPage,
})

type EventFilter = 'all' | PricingEventLifecycleStatus

const STATUS_LABELS: Record<PricingEventLifecycleStatus, string> = {
  active: 'En cours',
  scheduled: 'Programmé',
  paused: 'En pause',
  ended: 'Terminé',
}

const STATUS_CLASSES: Record<PricingEventLifecycleStatus, string> = {
  active: 'border-emerald-700/25 bg-emerald-50 text-emerald-900',
  scheduled: 'border-amber-400/50 bg-amber-50 text-amber-950',
  paused: 'border-stone-300 bg-stone-100 text-stone-700',
  ended: 'border-stone-200 bg-[#faf8f5] text-[#78716c]',
}

function AdminEventsPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const hotelId = store.hotelId as Id<'hotels'> | undefined
  const isManager =
    !store.currentUserRole ||
    store.currentUserRole === 'manager' ||
    store.currentUserRole === 'super_admin'

  const eventsData = useQuery(
    api.events.listHotelEvents,
    hotelId && store.isConvexConnected ? { hotelId } : 'skip',
  )
  const createEventMut = useMutation(api.events.createPricingEvent)
  const updateEventMut = useMutation(api.events.updatePricingEvent)
  const toggleActiveMut = useMutation(api.events.togglePricingEventActive)
  const deleteEventMut = useMutation(api.events.deletePricingEvent)

  const todayIso = eventsData?.todayIso ?? getTodayInOuagadougou()

  // Filtres liste
  const [filter, setFilter] = useState<EventFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  // État du formulaire création / édition
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [startDate, setStartDate] = useState(todayIso)
  const [endDate, setEndDate] = useState(addDaysIso(todayIso, 7))
  const [adjustmentKind, setAdjustmentKind] =
    useState<PricingEventAdjustmentKind>('discount_percent')
  const [adjustmentValue, setAdjustmentValue] = useState(15)
  const [triggerMode, setTriggerMode] =
    useState<PricingEventTriggerMode>('automatic')
  const [promoCode, setPromoCode] = useState('')
  const [appliesToAllRooms, setAppliesToAllRooms] = useState(true)
  const [selectedRoomSlugs, setSelectedRoomSlugs] = useState<string[]>([])
  const [minNights, setMinNights] = useState(1)
  const [priority, setPriority] = useState(10)
  const [maxUsesInput, setMaxUsesInput] = useState('')
  const [showOnVitrine, setShowOnVitrine] = useState(true)
  const [isActive, setIsActive] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const allEvents = eventsData?.events ?? []
  const summary = eventsData?.summary ?? {
    totalCount: 0,
    activeCount: 0,
    scheduledCount: 0,
    totalUses: 0,
    totalDiscountGrantedXof: 0,
  }

  const roomTypes = useMemo(() => store.roomTypes ?? [], [store.roomTypes])
  const sampleBasePrice = useMemo(() => {
    const first = roomTypes[0]?.basePriceXof
    return first && first > 0 ? first : 48000
  }, [roomTypes])

  const previewAdjustedPrice = useMemo(() => {
    if (!Number.isFinite(adjustmentValue) || adjustmentValue <= 0) {
      return sampleBasePrice
    }
    return applyEventAdjustmentToNight(
      sampleBasePrice,
      adjustmentKind,
      adjustmentValue,
    )
  }, [sampleBasePrice, adjustmentKind, adjustmentValue])

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allEvents.filter((ev) => {
      if (filter !== 'all' && ev.status !== filter) return false
      if (!q) return true
      return (
        ev.name.toLowerCase().includes(q) ||
        ev.description.toLowerCase().includes(q) ||
        ev.promoCode.toLowerCase().includes(q)
      )
    })
  }, [allEvents, filter, searchQuery])

  const resetForm = () => {
    setEditingId(null)
    setName('')
    setDescription('')
    setStartDate(todayIso)
    setEndDate(addDaysIso(todayIso, 7))
    setAdjustmentKind('discount_percent')
    setAdjustmentValue(15)
    setTriggerMode('automatic')
    setPromoCode('')
    setAppliesToAllRooms(true)
    setSelectedRoomSlugs([])
    setMinNights(1)
    setPriority(10)
    setMaxUsesInput('')
    setShowOnVitrine(true)
    setIsActive(true)
  }

  const startEditing = (ev: (typeof allEvents)[number]) => {
    setEditingId(ev.id)
    setName(ev.name)
    setDescription(ev.description)
    setStartDate(ev.startDate)
    setEndDate(ev.endDate)
    setAdjustmentKind(ev.adjustmentKind)
    setAdjustmentValue(ev.adjustmentValue)
    setTriggerMode(ev.triggerMode)
    setPromoCode(ev.promoCode)
    setAppliesToAllRooms(ev.appliesToAllRooms)
    setSelectedRoomSlugs(ev.roomTypeSlugs)
    setMinNights(ev.minNights)
    setPriority(ev.priority)
    setMaxUsesInput(ev.maxUses !== null ? String(ev.maxUses) : '')
    setShowOnVitrine(ev.showOnVitrine)
    setIsActive(ev.isActive)
    setConfirmDeleteId(null)
  }

  const handleAdjustmentKindChange = (nextKind: PricingEventAdjustmentKind) => {
    setAdjustmentKind(nextKind)
    if (nextKind === 'surcharge_percent') {
      setTriggerMode('automatic')
      if (adjustmentValue > 150 || adjustmentValue > 500) {
        setAdjustmentValue(20)
      }
    } else if (nextKind === 'discount_percent') {
      if (adjustmentValue > 70 || adjustmentValue > 100) {
        setAdjustmentValue(15)
      }
    } else if (nextKind === 'discount_fixed_xof') {
      if (adjustmentValue < 500) {
        setAdjustmentValue(5000)
      }
    }
  }

  const toggleRoomSlug = (slug: string) => {
    setSelectedRoomSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!hotelId || !isManager) return

    setSubmitting(true)
    try {
      const parsedMaxUses =
        maxUsesInput.trim().length > 0 ? Number(maxUsesInput) : undefined

      const payload = {
        hotelId,
        name: name.trim(),
        description: description.trim() || undefined,
        startDate,
        endDate,
        adjustmentKind,
        adjustmentValue: Number(adjustmentValue),
        triggerMode:
          adjustmentKind === 'surcharge_percent' ? 'automatic' : triggerMode,
        promoCode:
          adjustmentKind !== 'surcharge_percent' && triggerMode === 'promo_code'
            ? promoCode.trim().toUpperCase()
            : undefined,
        appliesToAllRooms,
        roomTypeSlugs: appliesToAllRooms ? [] : selectedRoomSlugs,
        minNights: Number(minNights),
        priority: Number(priority),
        showOnVitrine,
        isActive,
        maxUses:
          parsedMaxUses && Number.isFinite(parsedMaxUses) && parsedMaxUses > 0
            ? Math.round(parsedMaxUses)
            : undefined,
      }

      if (editingId) {
        await updateEventMut({
          ...payload,
          eventId: editingId as Id<'pricingEvents'>,
        })
      } else {
        await createEventMut(payload)
      }

      resetForm()
    } catch (err) {
      showAdminNotificationToast({
        title: 'Enregistrement impossible',
        description: formatUserError(
          err,
          'Impossible d’enregistrer cet événement.',
        ),
        duration: 6000,
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleActive = async (ev: (typeof allEvents)[number]) => {
    if (!hotelId || !isManager) return
    setBusyId(ev.id)
    try {
      await toggleActiveMut({
        hotelId,
        eventId: ev.id as Id<'pricingEvents'>,
        isActive: !ev.isActive,
      })
    } catch (err) {
      showAdminNotificationToast({
        title: 'Action impossible',
        description: formatUserError(
          err,
          'Impossible de modifier le statut de l’événement.',
        ),
        duration: 6000,
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (eventId: string) => {
    if (!hotelId || !isManager) return
    setBusyId(eventId)
    try {
      await deleteEventMut({
        hotelId,
        eventId: eventId as Id<'pricingEvents'>,
      })
      if (editingId === eventId) resetForm()
      setConfirmDeleteId(null)
    } catch (err) {
      showAdminNotificationToast({
        title: 'Suppression impossible',
        description: formatUserError(
          err,
          'Impossible de supprimer cet événement.',
        ),
        duration: 6000,
      })
    } finally {
      setBusyId(null)
    }
  }

  const countByStatus = (status: EventFilter) => {
    if (status === 'all') return allEvents.length
    return allEvents.filter((e) => e.status === status).length
  }

  return (
    <div className="space-y-6">
      {/* En-tête de section */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <nav
            aria-label="Fil d'Ariane"
            className="mb-2 flex items-center gap-2 text-xs text-[#57534e]"
          >
            <Link
              className="transition-colors hover:text-[#181513]"
              params={{ portalSlug }}
              to="/$portalSlug/admin"
            >
              Administration
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-[#181513]">Événements</span>
          </nav>
          <h1 className="font-serif text-3xl font-normal tracking-[-0.015em] text-[#181513]">
            Événements &amp; offres tarifaires
          </h1>
          <p className="mt-1 text-xs text-[#57534e] sm:text-sm">
            Programmez des réductions (SIAO, campagne Xiaohongshu, offres
            saisonnières) ou des majorations de pics de demande, automatiquement
            appliquées nuit par nuit.
          </p>
        </div>

        {!isManager && (
          <div className="border border-stone-200 bg-white px-3.5 py-2 text-xs text-[#57534e]">
            Lecture seule · Création et modification réservées à la direction
          </div>
        )}
      </div>

      {/* Bandeau KPI 4 cellules */}
      <section
        aria-label="Indicateurs des événements"
        className="grid grid-cols-2 divide-y divide-stone-200 border border-stone-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0"
      >
        <div className="border-r border-stone-200 p-5 lg:border-r-0">
          <span className="block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]">
            En cours
          </span>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[#047857]">
            {summary.activeCount}
          </p>
        </div>
        <div className="p-5">
          <span className="block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]">
            Programmés
          </span>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[#b45309]">
            {summary.scheduledCount}
          </p>
        </div>
        <div className="border-r border-stone-200 p-5 lg:border-r-0">
          <span className="block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]">
            Utilisations
          </span>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[#181513]">
            {summary.totalUses}
          </p>
        </div>
        <div className="p-5">
          <span className="block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]">
            Remises accordées
          </span>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-[#181513]">
            {formatXof(summary.totalDiscountGrantedXof)}
          </p>
        </div>
      </section>

      {/* Grille principale : Liste (7 col) + Studio création/édition (5 col) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className={cn('space-y-4', isManager ? 'lg:col-span-7' : 'lg:col-span-12')}>
          {/* Barre de filtres + recherche */}
          <div className="flex flex-col justify-between gap-3 border border-stone-200 bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5">
              {(
                ['all', 'active', 'scheduled', 'paused', 'ended'] as EventFilter[]
              ).map((key) => {
                const label =
                  key === 'all' ? 'Tous' : STATUS_LABELS[key]
                const active = filter === key
                return (
                  <button
                    className={cn(
                      'h-9 cursor-pointer rounded-none border px-3 text-xs font-medium uppercase tracking-[0.08em] tabular-nums transition-colors',
                      active
                        ? 'border-[#181513] bg-[#181513] text-white'
                        : 'border-stone-200 bg-white text-[#57534e] hover:border-stone-400 hover:text-[#181513]',
                    )}
                    key={key}
                    onClick={() => setFilter(key)}
                    type="button"
                  >
                    {label} ({countByStatus(key)})
                  </button>
                )
              })}
            </div>

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716c]" />
              <input
                aria-label="Rechercher un événement ou un code promo"
                className="h-9 w-full rounded-none border border-stone-200 bg-[#faf8f5] pl-8 pr-3 text-xs text-[#181513] placeholder:text-[#78716c] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nom ou code..."
                type="search"
                value={searchQuery}
              />
            </div>
          </div>

          {/* Liste des événements */}
          <div className="border border-stone-200 bg-white">
            {!store.isConvexConnected ? (
              <div className="p-10 text-center text-xs text-[#57534e]">
                Connexion au backend Convex requise pour synchroniser les
                événements.
              </div>
            ) : eventsData === undefined ? (
              <div className="p-10 text-center text-xs text-[#57534e]">
                Chargement des événements…
              </div>
            ) : filteredEvents.length === 0 ? (
              <div className="p-12 text-center">
                <Tag className="mx-auto h-6 w-6 text-[#78716c]" />
                <p className="mt-3 font-serif text-lg text-[#181513]">
                  Aucun événement dans cette vue
                </p>
                <p className="mt-1 text-xs text-[#57534e]">
                  Programmez votre premier événement (ex. SIAO −15 %, Offre
                  Xiaohongshu ou FESPACO +20 %) pour ajuster automatiquement vos
                  tarifs.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-stone-200">
                {filteredEvents.map((ev) => {
                  const isSurcharge = ev.adjustmentKind === 'surcharge_percent'
                  const badgeText = formatPricingEventBadge(
                    ev.adjustmentKind,
                    ev.adjustmentValue,
                  )
                  const isEditingThis = editingId === ev.id
                  const isConfirmingDel = confirmDeleteId === ev.id
                  const isBusy = busyId === ev.id

                  return (
                    <article
                      className={cn(
                        'p-5 transition-colors',
                        isEditingThis ? 'bg-amber-50/40' : 'bg-white',
                      )}
                      key={ev.id}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-serif text-lg font-normal text-[#181513]">
                              {ev.name}
                            </h2>
                            <span
                              className={cn(
                                'border px-2 py-0.5 text-xs font-semibold tabular-nums',
                                isSurcharge
                                  ? 'border-amber-400/60 bg-amber-50 text-amber-950'
                                  : 'border-emerald-700/25 bg-emerald-50 text-emerald-900',
                              )}
                            >
                              {badgeText}
                            </span>
                            <span
                              className={cn(
                                'border px-2 py-0.5 text-xs font-medium',
                                STATUS_CLASSES[ev.status],
                              )}
                            >
                              {STATUS_LABELS[ev.status]}
                            </span>
                          </div>

                          {ev.description && (
                            <p className="mt-1.5 text-xs leading-relaxed text-[#57534e]">
                              {ev.description}
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#57534e] tabular-nums">
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarRange className="h-3.5 w-3.5 text-[#78716c]" />
                              <span>
                                Du {ev.startDate} au {ev.endDate}
                              </span>
                            </span>

                            <span>
                              {ev.triggerMode === 'promo_code' ? (
                                <>
                                  Code :{' '}
                                  <strong className="font-semibold tracking-[0.08em] text-[#181513]">
                                    {ev.promoCode}
                                  </strong>
                                </>
                              ) : (
                                'Automatique sur les dates'
                              )}
                            </span>

                            <span>
                              {ev.appliesToAllRooms
                                ? 'Toutes les chambres'
                                : `${ev.roomTypeSlugs.length} chambre${ev.roomTypeSlugs.length > 1 ? 's' : ''} ciblée${ev.roomTypeSlugs.length > 1 ? 's' : ''}`}
                            </span>

                            {ev.minNights > 1 && (
                              <span>Min. {ev.minNights} nuits</span>
                            )}

                            <span className="inline-flex items-center gap-1">
                              {ev.showOnVitrine ? (
                                <>
                                  <Eye className="h-3.5 w-3.5 text-[#047857]" />
                                  <span>Visible vitrine</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="h-3.5 w-3.5 text-[#78716c]" />
                                  <span>Discret</span>
                                </>
                              )}
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[#78716c]">
                            <span>
                              Utilisations :{' '}
                              <strong className="text-[#181513]">
                                {ev.currentUses}
                                {ev.maxUses !== null ? ` / ${ev.maxUses}` : ''}
                              </strong>
                            </span>
                            {ev.totalDiscountGrantedXof > 0 && (
                              <span>
                                Remises cumulées :{' '}
                                <strong className="text-[#181513]">
                                  {formatXof(ev.totalDiscountGrantedXof)}
                                </strong>
                              </span>
                            )}
                            <span>Priorité {ev.priority}</span>
                          </div>
                        </div>

                        {isManager && (
                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <Button
                              className="h-9"
                              disabled={isBusy}
                              onClick={() => startEditing(ev)}
                              size="sm"
                              type="button"
                              variant="outline"
                            >
                              <Pencil className="mr-1.5 h-3.5 w-3.5" />
                              <span>Modifier</span>
                            </Button>

                            {ev.status !== 'ended' && (
                              <Button
                                className="h-9"
                                disabled={isBusy}
                                onClick={() => void handleToggleActive(ev)}
                                size="sm"
                                type="button"
                                variant="outline"
                              >
                                {ev.isActive ? (
                                  <>
                                    <Pause className="mr-1.5 h-3.5 w-3.5" />
                                    <span>Pause</span>
                                  </>
                                ) : (
                                  <>
                                    <Play className="mr-1.5 h-3.5 w-3.5" />
                                    <span>Activer</span>
                                  </>
                                )}
                              </Button>
                            )}

                            {isConfirmingDel ? (
                              <div className="flex items-center gap-1.5">
                                <Button
                                  className="h-9 border-rose-700 bg-rose-700 text-white hover:bg-rose-800"
                                  disabled={isBusy}
                                  onClick={() => void handleDelete(ev.id)}
                                  size="sm"
                                  type="button"
                                  variant="default"
                                >
                                  Confirmer
                                </Button>
                                <Button
                                  className="h-9"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(null)}
                                  size="sm"
                                  type="button"
                                  variant="outline"
                                >
                                  Annuler
                                </Button>
                              </div>
                            ) : (
                              <button
                                aria-label={`Supprimer ${ev.name}`}
                                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-stone-200 bg-white text-[#57534e] transition-colors hover:border-rose-700 hover:bg-rose-700 hover:text-white disabled:opacity-50"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(ev.id)}
                                title="Supprimer l’événement"
                                type="button"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Formulaire création / modification (Direction uniquement) */}
        {isManager && (
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <form
              className="space-y-4 border border-stone-200 bg-white p-5 sm:p-6"
              onSubmit={handleSubmit}
            >
              <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
                <div>
                  <h2 className="font-serif text-xl font-normal text-[#181513]">
                    {editingId
                      ? 'Modifier l’événement'
                      : 'Programmer un événement'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#57534e]">
                    Calcul nuit par nuit · Anti-cumul automatique · Tarifs déjà
                    confirmés protégés.
                  </p>
                </div>
                {editingId && (
                  <button
                    className="text-xs font-medium text-[#57534e] underline underline-offset-4 hover:text-[#181513]"
                    onClick={resetForm}
                    type="button"
                  >
                    Nouveau
                  </button>
                )}
              </div>

              {/* Nom */}
              <div>
                <label
                  className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                  htmlFor="ev-name"
                >
                  Nom de l’événement *
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  id="ev-name"
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex : SIAO 2026, Offre Xiaohongshu, FESPACO…"
                  required
                  type="text"
                  value={name}
                />
              </div>

              {/* Description courte vitrine */}
              <div>
                <label
                  className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                  htmlFor="ev-desc"
                >
                  Message court (facultatif)
                </label>
                <input
                  className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  id="ev-desc"
                  maxLength={260}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ex : Profitez d’un tarif préférentiel direct pendant l’événement."
                  type="text"
                  value={description}
                />
              </div>

              {/* Dates */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                    htmlFor="ev-start"
                  >
                    Début *
                  </label>
                  <input
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="ev-start"
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    type="date"
                    value={startDate}
                  />
                </div>
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                    htmlFor="ev-end"
                  >
                    Fin *
                  </label>
                  <input
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="ev-end"
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    required
                    type="date"
                    value={endDate}
                  />
                </div>
              </div>

              {/* Type d'ajustement */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]">
                  Type d’ajustement
                </span>
                <div className="grid grid-cols-1 divide-y divide-stone-300 border border-stone-300 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  {(
                    [
                      ['discount_percent', 'Réduction %'],
                      ['discount_fixed_xof', 'Réduction FCFA'],
                      ['surcharge_percent', 'Majoration %'],
                    ] as const
                  ).map(([kind, label]) => (
                    <button
                      className={cn(
                        'h-10 cursor-pointer px-2 text-xs font-medium transition-colors',
                        adjustmentKind === kind
                          ? 'bg-[#181513] text-white'
                          : 'bg-[#faf8f5] text-[#57534e] hover:bg-stone-100 hover:text-[#181513]',
                      )}
                      key={kind}
                      onClick={() => handleAdjustmentKindChange(kind)}
                      type="button"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Valeur + Aperçu prix */}
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                    htmlFor="ev-value"
                  >
                    {adjustmentKind === 'discount_fixed_xof'
                      ? 'Montant (FCFA / nuit) *'
                      : adjustmentKind === 'surcharge_percent'
                        ? 'Majoration (%) *'
                        : 'Réduction (%) *'}
                  </label>
                  <input
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="ev-value"
                    max={
                      adjustmentKind === 'discount_percent'
                        ? 70
                        : adjustmentKind === 'surcharge_percent'
                          ? 150
                          : 500000
                    }
                    min={adjustmentKind === 'discount_fixed_xof' ? 500 : 1}
                    onChange={(e) => setAdjustmentValue(Number(e.target.value))}
                    required
                    step={adjustmentKind === 'discount_fixed_xof' ? 500 : 1}
                    type="number"
                    value={adjustmentValue}
                  />
                </div>
                <div className="border border-stone-200 bg-[#faf8f5] px-3 py-2 text-xs tabular-nums">
                  <span className="block text-[#78716c]">Aperçu sur 1 nuit</span>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="text-[#78716c] line-through">
                      {formatXof(sampleBasePrice)}
                    </span>
                    <span className="font-semibold text-[#181513]">
                      {formatXof(previewAdjustedPrice)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Déclenchement (Automatique ou Code promo) */}
              {adjustmentKind !== 'surcharge_percent' && (
                <div className="space-y-3">
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]">
                      Déclenchement
                    </span>
                    <div className="grid grid-cols-2 border border-stone-300">
                      <button
                        className={cn(
                          'h-10 cursor-pointer text-xs font-medium transition-colors',
                          triggerMode === 'automatic'
                            ? 'bg-[#181513] text-white'
                            : 'bg-[#faf8f5] text-[#57534e] hover:bg-stone-100',
                        )}
                        onClick={() => setTriggerMode('automatic')}
                        type="button"
                      >
                        Automatique (dates)
                      </button>
                      <button
                        className={cn(
                          'h-10 cursor-pointer text-xs font-medium transition-colors',
                          triggerMode === 'promo_code'
                            ? 'bg-[#181513] text-white'
                            : 'bg-[#faf8f5] text-[#57534e] hover:bg-stone-100',
                        )}
                        onClick={() => setTriggerMode('promo_code')}
                        type="button"
                      >
                        Via code promo
                      </button>
                    </div>
                  </div>

                  {triggerMode === 'promo_code' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                          htmlFor="ev-code"
                        >
                          Code promo *
                        </label>
                        <input
                          className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                          id="ev-code"
                          maxLength={28}
                          onChange={(e) =>
                            setPromoCode(
                              e.target.value.toUpperCase().replace(/\s+/g, ''),
                            )
                          }
                          placeholder="EX : SIAO15"
                          required
                          type="text"
                          value={promoCode}
                        />
                      </div>
                      <div>
                        <label
                          className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                          htmlFor="ev-max-uses"
                        >
                          Max utilisations
                        </label>
                        <input
                          className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                          id="ev-max-uses"
                          min={1}
                          onChange={(e) => setMaxUsesInput(e.target.value)}
                          placeholder="Illimité"
                          type="number"
                          value={maxUsesInput}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Ciblage des chambres */}
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#181513]">
                  <input
                    checked={appliesToAllRooms}
                    className="h-4 w-4 accent-[#181513]"
                    onChange={(e) => setAppliesToAllRooms(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Appliquer à toutes les chambres</span>
                </label>

                {!appliesToAllRooms && (
                  <div className="max-h-36 space-y-1.5 overflow-y-auto border border-stone-200 bg-[#faf8f5] p-3">
                    {roomTypes.length === 0 ? (
                      <p className="text-xs text-[#78716c]">
                        Aucune catégorie chargée.
                      </p>
                    ) : (
                      roomTypes.map((rt) => (
                        <label
                          className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[#181513]"
                          key={rt.slug}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              checked={selectedRoomSlugs.includes(rt.slug)}
                              className="h-3.5 w-3.5 accent-[#181513]"
                              onChange={() => toggleRoomSlug(rt.slug)}
                              type="checkbox"
                            />
                            <span>{rt.nameFr}</span>
                          </span>
                          <span className="tabular-nums text-[#78716c]">
                            {formatXof(rt.basePriceXof ?? 0)}
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Séjour min & Priorité */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                    htmlFor="ev-min-nights"
                  >
                    Séjour min. (nuits)
                  </label>
                  <input
                    className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="ev-min-nights"
                    max={30}
                    min={1}
                    onChange={(e) =>
                      setMinNights(Math.max(1, Number(e.target.value)))
                    }
                    type="number"
                    value={minNights}
                  />
                </div>
                <div>
                  <label
                    className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                    htmlFor="ev-priority"
                  >
                    Priorité (anti-cumul)
                  </label>
                  <input
                    className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="ev-priority"
                    max={100}
                    min={0}
                    onChange={(e) => setPriority(Number(e.target.value))}
                    type="number"
                    value={priority}
                  />
                </div>
              </div>

              {/* Options vitrine & activation */}
              <div className="space-y-2 border-t border-stone-200 pt-3">
                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#181513]">
                  <input
                    checked={showOnVitrine}
                    className="mt-0.5 h-4 w-4 accent-[#181513]"
                    onChange={(e) => setShowOnVitrine(e.target.checked)}
                    type="checkbox"
                  />
                  <span>
                    <strong className="font-medium">
                      Afficher sur le site vitrine
                    </strong>
                    <span className="block text-[#78716c]">
                      Affiche le bandeau sobre et le prix barré sur /chambres et
                      /reservation.
                    </span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#181513]">
                  <input
                    checked={isActive}
                    className="h-4 w-4 accent-[#181513]"
                    onChange={(e) => setIsActive(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Événement actif (prêt à s’appliquer aux dates)</span>
                </label>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <Button
                  className="h-11 flex-1"
                  disabled={submitting || !store.isConvexConnected}
                  type="submit"
                  variant="terracotta"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  <span>
                    {submitting
                      ? 'Enregistrement…'
                      : editingId
                        ? 'Enregistrer les modifications'
                        : 'Programmer l’événement'}
                  </span>
                </Button>
                {editingId && (
                  <Button
                    className="h-11"
                    onClick={resetForm}
                    type="button"
                    variant="outline"
                  >
                    Annuler
                  </Button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
