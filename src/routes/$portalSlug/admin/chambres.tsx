import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import {
  BedDouble,
  CalendarRange,
  CheckCircle2,
  Eye,
  EyeOff,
  MapPin,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  Wrench,
} from 'lucide-react'
import { AdminAddRoomModal } from '@/components/admin/AdminAddRoomModal'
import { Button } from '@/components/ui/button'
import { RoomCardPhotoSlideshow } from '@/components/ui/room-auto-photo-carousel'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'
import {
  HOUSEKEEPING_LABELS_FR,
  ROOM_STATUS_LABELS_FR,
  type AdminPhysicalRoom,
  type AdminRoomTypeSummary,
  type HousekeepingStatus,
  type RoomOperationalStatus,
} from '@/lib/admin/types'
import { getTodayInOuagadougou } from '@/lib/booking/dates'
import { formatXof } from '@/lib/booking/pricing'
import { normalizeRoomAmenities } from '@/lib/booking/room-amenities'
import { formatUserError } from '@/lib/format-error'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/$portalSlug/admin/chambres')({
  component: AdminRoomsPage,
})

type ActiveTab = 'rooms' | 'seasons'
type RoomFilterKey =
  | 'all'
  | 'free'
  | 'occupied'
  | 'dirty'
  | 'maintenance'
  | 'hidden'

function AdminRoomsPage() {
  const store = useAdminStore()
  const todayIso = getTodayInOuagadougou()
  const isManager =
    !store.currentUserRole ||
    store.currentUserRole === 'manager' ||
    store.currentUserRole === 'super_admin'

  const [activeTab, setActiveTab] = useState<ActiveTab>('rooms')
  const [filterKey, setFilterKey] = useState<RoomFilterKey>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null)
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const [roomModalOpen, setRoomModalOpen] = useState(false)
  const [editingPair, setEditingPair] = useState<{
    roomType: AdminRoomTypeSummary | null
    physicalRoom: AdminPhysicalRoom | null
  }>({ roomType: null, physicalRoom: null })

  // Formulaire saison tarifaire
  const [seasonName, setSeasonName] = useState('')
  const [seasonStart, setSeasonStart] = useState('2026-12-20')
  const [seasonEnd, setSeasonEnd] = useState('2027-01-05')
  const [seasonDelta, setSeasonDelta] = useState(20)
  const [seasonMinNights, setSeasonMinNights] = useState(2)

  const showToast = (msg: string) => {
    setErrorFeedback(null)
    setFeedback(msg)
  }

  const showError = (err: unknown, fallback: string) => {
    setFeedback(null)
    setErrorFeedback(formatUserError(err, fallback))
  }

  const roomTypeBySlug = useMemo(() => {
    const map = new Map<string, AdminRoomTypeSummary>()
    for (const rt of store.roomTypes ?? []) {
      map.set(rt.slug, rt)
    }
    return map
  }, [store.roomTypes])

  // Client actuellement en séjour (ou confirmé pour ce soir) sur chaque chambre physique
  const activeGuestByRoomId = useMemo(() => {
    const map = new Map<
      string,
      { guestName: string; bookingCode: string; checkOut: string; status: string }
    >()
    for (const bk of store.bookings) {
      if (!bk.roomId) continue
      const isCheckedIn = bk.status === 'checked_in'
      const isActiveTonight =
        (bk.status === 'confirmed' || bk.status === 'pending') &&
        bk.checkIn <= todayIso &&
        bk.checkOut > todayIso
      if (isCheckedIn || isActiveTonight) {
        const existing = map.get(bk.roomId)
        if (!existing || isCheckedIn) {
          map.set(bk.roomId, {
            guestName: bk.guestName,
            bookingCode: bk.bookingCode,
            checkOut: bk.checkOut,
            status: bk.status,
          })
        }
      }
    }
    return map
  }, [store.bookings, todayIso])

  // Vue consolidée 1 chambre = 1 fiche autonome
  const roomCards = useMemo(() => {
    return store.rooms.map((room) => {
      const rt = roomTypeBySlug.get(room.roomTypeSlug)
      const activeGuest = activeGuestByRoomId.get(room.id)
      const isOccupiedNow =
        room.status === 'occupied' || Boolean(activeGuest)
      const isMaintenance =
        room.status === 'maintenance' || room.status === 'out_of_service'
      const isFreeNow = !isOccupiedNow && !isMaintenance
      const isPublished = rt?.isPublished ?? true

      const rawPhotos = rt?.photos ?? []
      const cover = rawPhotos.find((p) => p.isCover) ?? rawPhotos[0]
      const orderedPhotos = cover
        ? [
            cover.url,
            ...rawPhotos
              .filter((p) => p !== cover && Boolean(p.url))
              .map((p) => p.url),
          ]
        : rt?.coverImageUrl
          ? [rt.coverImageUrl]
          : []

      return {
        room,
        roomType: rt ?? null,
        activeGuest,
        isOccupiedNow,
        isMaintenance,
        isFreeNow,
        isPublished,
        photos: orderedPhotos,
        amenities: normalizeRoomAmenities(rt?.amenityCodes ?? []),
        displayName: rt?.nameFr ?? room.roomTypeName,
      }
    })
  }, [store.rooms, roomTypeBySlug, activeGuestByRoomId])

  const counts = useMemo(() => {
    let free = 0
    let occupied = 0
    let dirty = 0
    let maintenance = 0
    let hidden = 0
    for (const c of roomCards) {
      if (c.isFreeNow) free += 1
      if (c.isOccupiedNow) occupied += 1
      if (c.room.housekeepingStatus === 'dirty') dirty += 1
      if (c.isMaintenance) maintenance += 1
      if (!c.isPublished) hidden += 1
    }
    return {
      total: roomCards.length,
      free,
      occupied,
      dirty,
      maintenance,
      hidden,
      needsAction: dirty + maintenance,
    }
  }, [roomCards])

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return roomCards.filter((card) => {
      if (filterKey === 'free' && !card.isFreeNow) return false
      if (filterKey === 'occupied' && !card.isOccupiedNow) return false
      if (filterKey === 'dirty' && card.room.housekeepingStatus !== 'dirty') {
        return false
      }
      if (filterKey === 'maintenance' && !card.isMaintenance) return false
      if (filterKey === 'hidden' && card.isPublished) return false

      if (!q) return true
      const haystack = [
        card.displayName,
        card.room.roomNumber,
        card.room.floor,
        card.activeGuest?.guestName ?? '',
        ...card.amenities,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [roomCards, filterKey, searchQuery])

  const handleStatusChange = async (
    room: AdminPhysicalRoom,
    displayName: string,
    nextStatus: RoomOperationalStatus,
  ) => {
    setBusyKey(`status-${room.id}`)
    try {
      await adminStoreActions.updateRoomStatus(room.id, nextStatus)
      showToast(
        `${displayName} → ${ROOM_STATUS_LABELS_FR[nextStatus]} (site public synchronisé).`,
      )
    } catch (err) {
      showError(err, 'Impossible de modifier l’état de la chambre.')
    } finally {
      setBusyKey(null)
    }
  }

  const handleHousekeepingChange = async (
    room: AdminPhysicalRoom,
    displayName: string,
    nextHk: HousekeepingStatus,
  ) => {
    setBusyKey(`hk-${room.id}`)
    try {
      await adminStoreActions.updateHousekeeping(room.id, nextHk)
      showToast(`${displayName} → Ménage : ${HOUSEKEEPING_LABELS_FR[nextHk]}.`)
    } catch (err) {
      showError(err, 'Impossible de mettre à jour le ménage.')
    } finally {
      setBusyKey(null)
    }
  }

  const handleTogglePublished = async (
    roomTypeSlug: string,
    displayName: string,
    nextPublished: boolean,
  ) => {
    setBusyKey(`pub-${roomTypeSlug}`)
    try {
      await adminStoreActions.setCategoryPublished(roomTypeSlug, nextPublished)
      showToast(
        nextPublished
          ? `« ${displayName} » est maintenant affichée sur le site public.`
          : `« ${displayName} » a été masquée du site public.`,
      )
    } catch (err) {
      showError(err, 'Impossible de modifier la visibilité sur le site.')
    } finally {
      setBusyKey(null)
    }
  }

  const handleAddSeason = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!seasonName.trim()) return
    setBusyKey('add-season')
    try {
      await adminStoreActions.addSeason({
        name: seasonName.trim(),
        startDate: seasonStart,
        endDate: seasonEnd,
        weekdayDeltaPct: seasonDelta,
        minNights: seasonMinNights,
      })
      showToast(`Saison « ${seasonName.trim()} » enregistrée.`)
      setSeasonName('')
    } catch (err) {
      showError(err, 'Impossible d’ajouter cette saison tarifaire.')
    } finally {
      setBusyKey(null)
    }
  }

  const handleDeleteSeason = async (id: string, name: string) => {
    setBusyKey(`del-season-${id}`)
    try {
      await adminStoreActions.deleteSeason(id)
      showToast(`Saison « ${name} » supprimée.`)
    } catch (err) {
      showError(err, 'Impossible de supprimer cette saison.')
    } finally {
      setBusyKey(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* En-tête simple sans kicker */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <h1 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
            Chambres de l’hôtel
          </h1>
          <p className="mt-1 text-sm text-[#57534e]">
            Chaque chambre possède sa propre fiche, ses photos (sans limite),
            son tarif et son état en direct.
          </p>
        </div>

        {isManager && (
          <Button
            className="h-11"
            onClick={() => {
              setEditingPair({ roomType: null, physicalRoom: null })
              setRoomModalOpen(true)
            }}
            type="button"
            variant="terracotta"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            <span>Ajouter une chambre</span>
          </Button>
        )}
      </div>

      {/* Onglets épurés (2 onglets uniquement) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200">
        <div className="flex gap-1" role="tablist">
          <button
            aria-selected={activeTab === 'rooms'}
            className={cn(
              'inline-flex h-11 cursor-pointer items-center gap-2 border-b-2 px-4 text-xs font-semibold uppercase tracking-[0.1em] transition-colors',
              activeTab === 'rooms'
                ? 'border-[#b45309] text-[#181513]'
                : 'border-transparent text-[#57534e] hover:text-[#181513]',
            )}
            onClick={() => setActiveTab('rooms')}
            role="tab"
            type="button"
          >
            <BedDouble className="h-4 w-4" />
            <span>Mes chambres</span>
            <span className="border border-stone-300 bg-[#faf8f5] px-1.5 py-0.5 text-[11px] tabular-nums text-[#181513]">
              {counts.total}
            </span>
          </button>

          <button
            aria-selected={activeTab === 'seasons'}
            className={cn(
              'inline-flex h-11 cursor-pointer items-center gap-2 border-b-2 px-4 text-xs font-semibold uppercase tracking-[0.1em] transition-colors',
              activeTab === 'seasons'
                ? 'border-[#b45309] text-[#181513]'
                : 'border-transparent text-[#57534e] hover:text-[#181513]',
            )}
            onClick={() => setActiveTab('seasons')}
            role="tab"
            type="button"
          >
            <CalendarRange className="h-4 w-4" />
            <span>Saisons tarifaires</span>
            <span className="border border-stone-300 bg-[#faf8f5] px-1.5 py-0.5 text-[11px] tabular-nums text-[#181513]">
              {store.seasons.length}
            </span>
          </button>
        </div>
      </div>

      {/* Messages de retour */}
      {feedback && (
        <div className="flex items-center justify-between gap-3 border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{feedback}</span>
          </div>
          <button
            className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-900 underline"
            onClick={() => setFeedback(null)}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}

      {errorFeedback && (
        <div className="flex items-center justify-between gap-3 border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-950">
          <span>{errorFeedback}</span>
          <button
            className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.08em] text-rose-900 underline"
            onClick={() => setErrorFeedback(null)}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}

      {/* ONGLET 1 : MES CHAMBRES (1 chambre = 1 carte individuelle) */}
      {activeTab === 'rooms' && (
        <div className="space-y-5">
          {/* 4 compteurs cliquables */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <button
              className={cn(
                'cursor-pointer border bg-white p-4 text-left transition-colors',
                filterKey === 'all'
                  ? 'border-[#181513] ring-1 ring-[#181513]'
                  : 'border-stone-200 hover:border-stone-400',
              )}
              onClick={() => setFilterKey('all')}
              type="button"
            >
              <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#57534e]">
                Total chambres
              </span>
              <span className="mt-1.5 block font-sans text-2xl font-semibold tabular-nums text-[#181513]">
                {counts.total}
              </span>
              <span className="mt-1 block text-xs text-[#57534e]">
                {counts.total - counts.hidden} publiée
                {counts.total - counts.hidden > 1 ? 's' : ''} sur le site
              </span>
            </button>

            <button
              className={cn(
                'cursor-pointer border bg-white p-4 text-left transition-colors',
                filterKey === 'free'
                  ? 'border-emerald-700 ring-1 ring-emerald-700'
                  : 'border-stone-200 hover:border-emerald-400',
              )}
              onClick={() => setFilterKey('free')}
              type="button"
            >
              <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-emerald-800">
                Libres aujourd’hui
              </span>
              <span className="mt-1.5 block font-sans text-2xl font-semibold tabular-nums text-emerald-900">
                {counts.free}
              </span>
              <span className="mt-1 block text-xs text-[#57534e]">
                Prêtes à la réservation
              </span>
            </button>

            <button
              className={cn(
                'cursor-pointer border bg-white p-4 text-left transition-colors',
                filterKey === 'occupied'
                  ? 'border-sky-700 ring-1 ring-sky-700'
                  : 'border-stone-200 hover:border-sky-400',
              )}
              onClick={() => setFilterKey('occupied')}
              type="button"
            >
              <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-sky-900">
                Occupées
              </span>
              <span className="mt-1.5 block font-sans text-2xl font-semibold tabular-nums text-sky-950">
                {counts.occupied}
              </span>
              <span className="mt-1 block text-xs text-[#57534e]">
                Client en séjour ou bloquée
              </span>
            </button>

            <button
              className={cn(
                'cursor-pointer border bg-white p-4 text-left transition-colors',
                filterKey === 'dirty' || filterKey === 'maintenance'
                  ? 'border-[#b45309] ring-1 ring-[#b45309]'
                  : 'border-stone-200 hover:border-amber-400',
              )}
              onClick={() =>
                setFilterKey(counts.dirty > 0 ? 'dirty' : 'maintenance')
              }
              type="button"
            >
              <span className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#b45309]">
                À nettoyer / Maintenance
              </span>
              <span className="mt-1.5 block font-sans text-2xl font-semibold tabular-nums text-[#181513]">
                {counts.needsAction}
              </span>
              <span className="mt-1 block text-xs text-[#57534e] tabular-nums">
                {counts.dirty} ménage · {counts.maintenance} maintenance
              </span>
            </button>
          </div>

          {/* Barre de filtres + recherche */}
          <div className="flex flex-col gap-3 border border-stone-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', `Toutes (${counts.total})`],
                  ['free', `Libres (${counts.free})`],
                  ['occupied', `Occupées (${counts.occupied})`],
                  ['dirty', `À nettoyer (${counts.dirty})`],
                  ['maintenance', `Maintenance (${counts.maintenance})`],
                  ['hidden', `Masquées (${counts.hidden})`],
                ] as Array<[RoomFilterKey, string]>
              ).map(([key, label]) => (
                <button
                  className={cn(
                    'h-9 cursor-pointer border px-3 text-xs font-medium tabular-nums transition-colors',
                    filterKey === key
                      ? 'border-[#181513] bg-[#181513] text-white'
                      : 'border-stone-200 bg-[#faf8f5] text-[#57534e] hover:border-stone-400 hover:text-[#181513]',
                  )}
                  key={key}
                  onClick={() => setFilterKey(key)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#57534e]" />
              <input
                aria-label="Rechercher une chambre"
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] pr-3 pl-9 text-xs text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Chercher Bungalow, Jardin, Baignoire…"
                type="search"
                value={searchQuery}
              />
            </div>
          </div>

          {/* Grille de cartes individuelles */}
          {filteredCards.length === 0 ? (
            <div className="border border-stone-200 bg-white p-10 text-center">
              <BedDouble className="mx-auto h-8 w-8 text-stone-300" />
              <h2 className="mt-3 font-serif text-xl font-normal text-[#181513]">
                Aucune chambre ne correspond à ce filtre
              </h2>
              <p className="mt-1 text-xs text-[#57534e]">
                Réinitialisez les filtres ou ajoutez une nouvelle chambre.
              </p>
              <Button
                className="mt-4"
                onClick={() => {
                  setFilterKey('all')
                  setSearchQuery('')
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                Afficher toutes les chambres
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredCards.map((card, idx) => {
                const { room, roomType, activeGuest } = card
                const statusBadge = card.isMaintenance
                  ? {
                      label: ROOM_STATUS_LABELS_FR[room.status],
                      className: 'border-amber-800 bg-amber-700 text-white',
                    }
                  : card.isOccupiedNow
                    ? {
                        label: 'Occupée',
                        className: 'border-sky-900 bg-sky-800 text-white',
                      }
                    : {
                        label: 'Libre',
                        className:
                          'border-emerald-900 bg-emerald-700 text-white',
                      }

                return (
                  <article
                    className={cn(
                      'flex flex-col overflow-hidden border bg-white transition-colors',
                      card.isPublished
                        ? 'border-stone-200 hover:border-stone-400'
                        : 'border-stone-300 bg-stone-50/60',
                    )}
                    key={room.id}
                  >
                    {/* Bandeau photo propre à cette chambre */}
                    <div className="relative aspect-[16/10] w-full bg-stone-200">
                      <RoomCardPhotoSlideshow
                        alt={card.displayName}
                        imageClassName={cn(
                          !card.isPublished && 'opacity-70 grayscale-[35%]',
                        )}
                        intervalMs={4200}
                        photos={card.photos}
                        staggerDelayMs={(idx % 5) * 650}
                      />

                      <span
                        className={cn(
                          'absolute top-2.5 left-2.5 z-10 border px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.09em]',
                          statusBadge.className,
                        )}
                      >
                        {statusBadge.label}
                      </span>

                      {!card.isPublished && (
                        <span className="absolute top-2.5 right-2.5 z-10 border border-white/20 bg-[#141210]/90 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-amber-300">
                          Masquée du site
                        </span>
                      )}

                      {room.housekeepingStatus === 'dirty' && (
                        <span className="absolute bottom-2.5 left-2.5 z-10 inline-flex items-center gap-1 border border-amber-900/20 bg-amber-100/95 px-2 py-0.5 text-[10.5px] font-semibold text-amber-950">
                          <Sparkles className="h-3 w-3 text-[#b45309]" />
                          <span>À nettoyer</span>
                        </span>
                      )}
                    </div>

                    {/* Informations essentielles */}
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="truncate font-serif text-xl font-normal text-[#181513]">
                            {card.displayName}
                          </h2>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#57534e]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-[#b45309]" />
                              {room.floor}
                            </span>
                            {roomType?.areaSqm && (
                              <span className="tabular-nums">
                                · {roomType.areaSqm} m²
                              </span>
                            )}
                            {roomType?.maxOccupancy && (
                              <span className="tabular-nums">
                                · Max {roomType.maxOccupancy} pers.
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <span className="block font-sans text-base font-semibold tabular-nums text-[#181513]">
                            {formatXof(room.basePriceXof)}
                          </span>
                          <span className="block text-[11px] tabular-nums text-[#57534e]">
                            / nuit
                            {room.weekendPriceXof !== room.basePriceXof
                              ? ` · WE ${formatXof(room.weekendPriceXof)}`
                              : ''}
                          </span>
                        </div>
                      </div>

                      {/* Client actuellement présent */}
                      {activeGuest && (
                        <div className="mt-3 flex items-center gap-2 border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950">
                          <UserCheck className="h-4 w-4 shrink-0 text-sky-700" />
                          <div className="min-w-0">
                            <span className="block truncate font-semibold">
                              {activeGuest.guestName}
                            </span>
                            <span className="block text-[11px] tabular-nums text-sky-800">
                              {activeGuest.bookingCode} · Départ le{' '}
                              {activeGuest.checkOut}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Aperçu des équipements */}
                      {card.amenities.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {card.amenities.slice(0, 4).map((am) => (
                            <span
                              className="border border-stone-200 bg-[#faf8f5] px-2 py-0.5 text-[11px] text-[#57534e]"
                              key={am}
                            >
                              {am}
                            </span>
                          ))}
                          {card.amenities.length > 4 && (
                            <span className="border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#57534e]">
                              +{card.amenities.length - 4} autres
                            </span>
                          )}
                        </div>
                      )}

                      {/* Contrôles opérationnels directs (État + Ménage) */}
                      <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-stone-100 pt-3.5">
                        <div>
                          <label
                            className="mb-1 block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                            htmlFor={`status-${room.id}`}
                          >
                            État
                          </label>
                          <select
                            className="h-10 w-full cursor-pointer rounded-none border border-stone-300 bg-[#faf8f5] px-2.5 text-xs font-medium text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none disabled:opacity-50"
                            disabled={busyKey === `status-${room.id}`}
                            id={`status-${room.id}`}
                            onChange={(e) =>
                              void handleStatusChange(
                                room,
                                card.displayName,
                                e.target.value as RoomOperationalStatus,
                              )
                            }
                            value={room.status}
                          >
                            <option value="active">Libre</option>
                            <option value="occupied">Occupée</option>
                            <option value="maintenance">Maintenance</option>
                            <option value="out_of_service">Hors service</option>
                          </select>
                        </div>

                        <div>
                          <label
                            className="mb-1 block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                            htmlFor={`hk-${room.id}`}
                          >
                            Ménage
                          </label>
                          <select
                            className="h-10 w-full cursor-pointer rounded-none border border-stone-300 bg-[#faf8f5] px-2.5 text-xs font-medium text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none disabled:opacity-50"
                            disabled={busyKey === `hk-${room.id}`}
                            id={`hk-${room.id}`}
                            onChange={(e) =>
                              void handleHousekeepingChange(
                                room,
                                card.displayName,
                                e.target.value as HousekeepingStatus,
                              )
                            }
                            value={room.housekeepingStatus}
                          >
                            <option value="dirty">À nettoyer</option>
                            <option value="clean">Propre</option>
                            <option value="inspected">Inspectée</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Pied de carte : Visibilité site public + Modifier */}
                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-stone-200 bg-[#faf8f5] px-4 py-3">
                      {isManager ? (
                        <button
                          className={cn(
                            'inline-flex h-9 cursor-pointer items-center gap-1.5 border px-2.5 text-xs font-medium transition-colors disabled:opacity-50',
                            card.isPublished
                              ? 'border-stone-300 bg-white text-[#181513] hover:border-[#181513]'
                              : 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100',
                          )}
                          disabled={busyKey === `pub-${room.roomTypeSlug}`}
                          onClick={() =>
                            void handleTogglePublished(
                              room.roomTypeSlug,
                              card.displayName,
                              !card.isPublished,
                            )
                          }
                          type="button"
                        >
                          {card.isPublished ? (
                            <>
                              <Eye className="h-3.5 w-3.5 text-emerald-700" />
                              <span>Sur le site</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="h-3.5 w-3.5 text-[#b45309]" />
                              <span>Masquée</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#57534e]">
                          <Wrench className="h-3.5 w-3.5" />
                          <span>Code {room.roomNumber}</span>
                        </span>
                      )}

                      {isManager && roomType && (
                        <Button
                          className="h-9"
                          onClick={() => {
                            setEditingPair({
                              roomType,
                              physicalRoom: room,
                            })
                            setRoomModalOpen(true)
                          }}
                          size="sm"
                          type="button"
                          variant="outline"
                        >
                          <Pencil className="mr-1.5 h-3.5 w-3.5 text-[#b45309]" />
                          <span>Modifier</span>
                        </Button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ONGLET 2 : SAISONS TARIFAIRES */}
      {activeTab === 'seasons' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="border border-stone-200 bg-white">
              <div className="border-b border-stone-200 bg-[#faf8f5] px-5 py-3.5">
                <h2 className="font-serif text-lg font-normal text-[#181513]">
                  Périodes et événements configurés ({store.seasons.length})
                </h2>
                <p className="mt-0.5 text-xs text-[#57534e]">
                  Majorations automatiques lors des temps forts (FESPACO, SIAO,
                  fêtes de fin d’année).
                </p>
              </div>

              {store.seasons.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#57534e]">
                  Aucune saison tarifaire enregistrée pour le moment.
                </div>
              ) : (
                <div className="divide-y divide-stone-200">
                  {store.seasons.map((season) => (
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                      key={season.id}
                    >
                      <div>
                        <p className="font-medium text-[#181513]">
                          {season.name}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums text-[#57534e]">
                          Du {season.startDate} au {season.endDate} · Min{' '}
                          {season.minNights} nuit
                          {season.minNights > 1 ? 's' : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-amber-950">
                          +{season.weekdayDeltaPct} %
                        </span>

                        {isManager && (
                          <button
                            aria-label={`Supprimer ${season.name}`}
                            className="flex h-9 w-9 cursor-pointer items-center justify-center border border-rose-200 bg-white text-rose-700 transition-colors hover:bg-rose-700 hover:text-white disabled:opacity-50"
                            disabled={busyKey === `del-season-${season.id}`}
                            onClick={() =>
                              void handleDeleteSeason(season.id, season.name)
                            }
                            title="Supprimer cette saison"
                            type="button"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {isManager && (
            <div className="lg:col-span-5">
              <form
                className="space-y-4 border border-stone-200 bg-white p-5"
                onSubmit={handleAddSeason}
              >
                <div>
                  <h2 className="font-serif text-lg font-normal text-[#181513]">
                    Nouvelle période tarifaire
                  </h2>
                  <p className="mt-0.5 text-xs text-[#57534e]">
                    Définissez une période spéciale avec sa majoration.
                  </p>
                </div>

                <div>
                  <label
                    className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#57534e]"
                    htmlFor="season-name"
                  >
                    Nom de l’événement / saison *
                  </label>
                  <input
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="season-name"
                    onChange={(e) => setSeasonName(e.target.value)}
                    placeholder="Ex : Fêtes de fin d’année"
                    required
                    type="text"
                    value={seasonName}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#57534e]"
                      htmlFor="season-start"
                    >
                      Début
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="season-start"
                      onChange={(e) => setSeasonStart(e.target.value)}
                      required
                      type="date"
                      value={seasonStart}
                    />
                  </div>

                  <div>
                    <label
                      className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#57534e]"
                      htmlFor="season-end"
                    >
                      Fin
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="season-end"
                      onChange={(e) => setSeasonEnd(e.target.value)}
                      required
                      type="date"
                      value={seasonEnd}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#57534e]"
                      htmlFor="season-delta"
                    >
                      Majoration (%)
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="season-delta"
                      max={150}
                      min={0}
                      onChange={(e) => setSeasonDelta(Number(e.target.value))}
                      type="number"
                      value={seasonDelta}
                    />
                  </div>

                  <div>
                    <label
                      className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#57534e]"
                      htmlFor="season-min"
                    >
                      Séjour min (nuits)
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="season-min"
                      max={14}
                      min={1}
                      onChange={(e) =>
                        setSeasonMinNights(Math.max(1, Number(e.target.value)))
                      }
                      type="number"
                      value={seasonMinNights}
                    />
                  </div>
                </div>

                <Button
                  className="h-11 w-full"
                  disabled={busyKey === 'add-season'}
                  type="submit"
                  variant="terracotta"
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  <span>Ajouter cette période</span>
                </Button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Modale unifiée d'ajout / modification de chambre */}
      <AdminAddRoomModal
        editingPhysicalRoom={editingPair.physicalRoom}
        editingRoomType={editingPair.roomType}
        onClose={() => {
          setRoomModalOpen(false)
          setEditingPair({ roomType: null, physicalRoom: null })
        }}
        onSaved={(msg) => showToast(msg)}
        open={roomModalOpen}
      />
    </div>
  )
}
