import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import {
  CheckCircle2,
  DoorClosed,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pencil,
  Plus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminAddRoomModal } from '@/components/admin/AdminAddRoomModal'
import { formatXof } from '@/lib/booking/pricing'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'
import { formatUserError } from '@/lib/format-error'
import {
  HOUSEKEEPING_LABELS_FR,
  ROOM_STATUS_LABELS_FR,
  type AdminRoomTypeSummary,
  type HousekeepingStatus,
  type RoomOperationalStatus,
} from '@/lib/admin/types'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/$portalSlug/admin/chambres')({
  component: AdminChambresPage,
})

function AdminChambresPage() {
  const store = useAdminStore()
  const [seasonName, setSeasonName] = useState('')
  const [seasonStart, setSeasonStart] = useState('2027-02-20')
  const [seasonEnd, setSeasonEnd] = useState('2027-03-01')
  const [seasonDelta, setSeasonDelta] = useState(20)
  const [seasonMinNights, setSeasonMinNights] = useState(2)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  // Modal ajout / édition de chambre complète + photos
  const [roomModalOpen, setRoomModalOpen] = useState(false)
  const [editingRoomType, setEditingRoomType] =
    useState<AdminRoomTypeSummary | null>(null)

  // Ajout rapide d'une unité physique sur une catégorie existante
  const [showAddUnitForm, setShowAddUnitForm] = useState(false)
  const [newUnitTypeSlug, setNewUnitTypeSlug] = useState('')
  const [newUnitNumber, setNewUnitNumber] = useState('')
  const [newUnitFloor, setNewUnitFloor] = useState('RDC')

  const roomTypesList = store.roomTypes ?? []

  const freeRoomsCount = store.rooms.filter((r) => r.status === 'active').length
  const takenRoomsCount = store.rooms.filter(
    (r) => r.status === 'occupied',
  ).length
  const unavailableRoomsCount = store.rooms.filter(
    (r) => r.status === 'maintenance' || r.status === 'out_of_service',
  ).length

  // Regroupe les tarifs, visuels et disponibilité vitrine par catégorie (source `store.roomTypes`)
  const categories = (
    roomTypesList.length > 0
      ? roomTypesList
      : Array.from(
          new Map(
            store.rooms.map((r) => [
              r.roomTypeSlug,
              {
                id: r.roomTypeSlug,
                slug: r.roomTypeSlug,
                nameFr: r.roomTypeName,
                basePriceXof: r.basePriceXof,
                weekendPriceXof: r.weekendPriceXof,
                isPublished: true,
              } as AdminRoomTypeSummary,
            ]),
          ).values(),
        )
  ).map((rt) => {
    const units = store.rooms.filter((x) => x.roomTypeSlug === rt.slug)
    const activeCount = units.filter((u) => u.status === 'active').length
    const occupiedCount = units.filter((u) => u.status === 'occupied').length

    return {
      roomType: rt,
      slug: rt.slug,
      name: rt.nameFr,
      weekday: rt.basePriceXof ?? units[0]?.basePriceXof ?? 40000,
      weekend: rt.weekendPriceXof ?? units[0]?.weekendPriceXof ?? 44000,
      count: units.length,
      activeCount,
      occupiedCount,
      isPublished: rt.isPublished,
      coverImageUrl: rt.coverImageUrl,
      photosCount: rt.photos?.length ?? 0,
    }
  })

  const runAction = async (key: string, fn: () => Promise<void>, msg: string) => {
    setBusyKey(key)
    setFeedback(null)
    try {
      await fn()
      setFeedback(msg)
    } catch (err) {
      setFeedback(formatUserError(err, 'Erreur lors de la mise à jour.'))
    } finally {
      setBusyKey(null)
    }
  }

  const handleAddSeason = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!seasonName.trim()) return
    await adminStoreActions.addSeason({
      name: seasonName.trim(),
      startDate: seasonStart,
      endDate: seasonEnd,
      weekdayDeltaPct: seasonDelta,
      minNights: seasonMinNights,
    })
    setSeasonName('')
  }

  const handleAddUnit = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetSlug = newUnitTypeSlug || categories[0]?.slug
    if (!targetSlug || !newUnitNumber.trim()) return
    await runAction(
      'add-unit',
      async () => {
        await adminStoreActions.createPhysicalRoom({
          roomTypeSlug: targetSlug,
          roomNumber: newUnitNumber.trim().toUpperCase(),
          floor: newUnitFloor.trim() || 'RDC',
        })
        setNewUnitNumber('')
        setShowAddUnitForm(false)
      },
      `Unité ${newUnitNumber.trim().toUpperCase()} ajoutée au parc hôtelier.`,
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#b45309]">
            Parc hôtelier &amp; Vitrine temps réel
          </span>
          <h1 className="mt-1 font-serif text-3xl font-normal text-[#181513]">
            Chambres, Photos, Occupation &amp; Tarifs
          </h1>
          <p className="mt-1 text-xs text-stone-600">
            Ajoutez de nouvelles chambres avec leurs photos et caractéristiques,
            ou marquez une chambre comme <strong>prise</strong> : la page
            d’accueil et <code>/chambres</code> se mettent à jour instantanément.
          </p>
        </div>

        {/* Actions création + synthèse instantanée */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            onClick={() => {
              setEditingRoomType(null)
              setRoomModalOpen(true)
            }}
            type="button"
            variant="terracotta"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            <span>Ajouter une chambre</span>
          </Button>
          <Button
            onClick={() => {
              if (!newUnitTypeSlug && categories[0]) {
                setNewUnitTypeSlug(categories[0].slug)
              }
              setShowAddUnitForm((v) => !v)
            }}
            type="button"
            variant="outline"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            <span>Ajouter un numéro d’unité</span>
          </Button>
        </div>
      </div>

      {/* Synthèse instantanée */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-sans tabular-nums">
        <span className="border border-emerald-700/30 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-900">
          {freeRoomsCount} libre{freeRoomsCount > 1 ? 's' : ''}
        </span>
        <span className="border border-rose-700/30 bg-rose-50 px-3 py-1.5 font-semibold text-rose-900">
          {takenRoomsCount} prise{takenRoomsCount > 1 ? 's' : ''}
        </span>
        {unavailableRoomsCount > 0 && (
          <span className="border border-stone-300 bg-stone-100 px-3 py-1.5 font-semibold text-stone-700">
            {unavailableRoomsCount} maintenance / HS
          </span>
        )}
        <span className="border border-stone-200 bg-white px-3 py-1.5 text-stone-700">
          {categories.length} catégorie{categories.length > 1 ? 's' : ''} ·{' '}
          {store.rooms.length} unité{store.rooms.length > 1 ? 's' : ''}
        </span>
      </div>

      {showAddUnitForm && categories.length > 0 && (
        <form
          className="grid grid-cols-1 gap-3 border border-stone-300 bg-white p-4 sm:grid-cols-12 sm:items-end"
          onSubmit={handleAddUnit}
        >
          <div className="sm:col-span-5">
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.1em] text-stone-500">
              Catégorie existante
            </label>
            <select
              className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
              onChange={(e) => setNewUnitTypeSlug(e.target.value)}
              value={newUnitTypeSlug || categories[0]?.slug}
            >
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.1em] text-stone-500">
              Numéro *
            </label>
            <input
              className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm uppercase tabular-nums"
              onChange={(e) => setNewUnitNumber(e.target.value.toUpperCase())}
              placeholder="Ex : B04"
              required
              type="text"
              value={newUnitNumber}
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.1em] text-stone-500">
              Étage / Zone
            </label>
            <input
              className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
              onChange={(e) => setNewUnitFloor(e.target.value)}
              placeholder="Ex : Jardin"
              type="text"
              value={newUnitFloor}
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              className="h-10 w-full"
              disabled={busyKey === 'add-unit'}
              type="submit"
              variant="default"
            >
              Enregistrer
            </Button>
          </div>
        </form>
      )}

      {feedback && (
        <div className="border border-amber-400/50 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-950">
          {feedback}
        </div>
      )}

      {/* 1. Chambres physiques : bascule 1 clic Prise / Libre + ménage */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-normal text-[#181513]">
          Chambres physiques ({store.rooms.length} unités)
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {store.rooms.map((room) => {
            const isTaken = room.status === 'occupied'
            const isFree = room.status === 'active'
            const isBusy = busyKey === `room-${room.id}`

            return (
              <div
                className={cn(
                  'flex flex-col justify-between gap-3 border bg-white p-4 transition-colors',
                  isTaken
                    ? 'border-rose-300 bg-rose-50/30'
                    : isFree
                      ? 'border-stone-200'
                      : 'border-amber-300 bg-amber-50/20',
                )}
                key={room.id}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold tabular-nums text-[#181513]">
                        Chambre {room.roomNumber}
                      </span>
                      <span
                        className={cn(
                          'px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em]',
                          isFree
                            ? 'bg-emerald-100 text-emerald-900'
                            : isTaken
                              ? 'bg-rose-800 text-white'
                              : 'bg-amber-100 text-amber-900',
                        )}
                      >
                        {ROOM_STATUS_LABELS_FR[room.status]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-stone-600">
                      {room.roomTypeName} · {room.floor}
                    </p>
                  </div>

                  <select
                    aria-label={`Statut opérationnel ${room.roomNumber}`}
                    className="h-8 rounded-none border border-stone-300 bg-[#faf8f5] px-2 text-[11px]"
                    disabled={isBusy}
                    onChange={(e) => {
                      const next = e.target.value as RoomOperationalStatus
                      runAction(
                        `room-${room.id}`,
                        () => adminStoreActions.updateRoomStatus(room.id, next),
                        `Chambre ${room.roomNumber} → ${ROOM_STATUS_LABELS_FR[next]}.`,
                      )
                    }}
                    value={room.status}
                  >
                    <option value="active">Libre</option>
                    <option value="occupied">Prise / Occupée</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="out_of_service">Hors service</option>
                  </select>
                </div>

                {/* Bouton 1 clic Prise / Libre */}
                <button
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-center gap-2 border px-3 py-2 text-xs font-semibold uppercase tracking-[0.08em] transition-colors disabled:opacity-50',
                    isFree
                      ? 'border-rose-800/30 bg-rose-50 text-rose-900 hover:bg-rose-800 hover:text-white'
                      : 'border-emerald-800/30 bg-emerald-50 text-emerald-900 hover:bg-emerald-800 hover:text-white',
                  )}
                  disabled={isBusy}
                  onClick={() => {
                    const nextStatus: RoomOperationalStatus = isFree
                      ? 'occupied'
                      : 'active'
                    runAction(
                      `room-${room.id}`,
                      () =>
                        adminStoreActions.updateRoomStatus(room.id, nextStatus),
                      nextStatus === 'occupied'
                        ? `Chambre ${room.roomNumber} marquée comme prise.`
                        : `Chambre ${room.roomNumber} libérée et disponible à la réservation.`,
                    )
                  }}
                  type="button"
                >
                  {isFree ? (
                    <>
                      <DoorClosed className="h-3.5 w-3.5" />
                      <span>Marquer comme prise</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Marquer comme libre</span>
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
                  <span className="text-[10px] uppercase tracking-[0.1em] text-stone-500">
                    Ménage :
                  </span>
                  <div className="flex border border-stone-200">
                    {(
                      ['dirty', 'clean', 'inspected'] as HousekeepingStatus[]
                    ).map((hk) => (
                      <button
                        className={cn(
                          'cursor-pointer px-2 py-1 text-[10px] font-medium uppercase transition-colors',
                          room.housekeepingStatus === hk
                            ? hk === 'dirty'
                              ? 'bg-amber-600 text-white'
                              : hk === 'inspected'
                                ? 'bg-emerald-700 text-white'
                                : 'bg-[#181513] text-white'
                            : 'bg-[#faf8f5] text-stone-600 hover:bg-stone-200',
                        )}
                        key={hk}
                        onClick={() =>
                          adminStoreActions.updateHousekeeping(room.id, hk)
                        }
                        type="button"
                      >
                        {HOUSEKEEPING_LABELS_FR[hk]}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* 2. Contrôle vitrine & grille tarifaire par catégorie (entiers XOF) */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-normal text-[#181513]">
          Visibilité sur la page de présentation &amp; Tarifs (XOF)
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {categories.map((cat) => {
            const allTaken = cat.activeCount === 0
            const isBusyCat = busyKey === `cat-${cat.slug}`

            return (
              <div
                className={cn(
                  'border bg-white p-5',
                  !cat.isPublished
                    ? 'border-stone-300 bg-stone-50/70'
                    : allTaken
                      ? 'border-rose-300'
                      : 'border-stone-200',
                )}
                key={cat.slug}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden border border-stone-200 bg-stone-100">
                      {cat.coverImageUrl ? (
                        <img
                          alt={cat.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                          src={cat.coverImageUrl}
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-stone-400">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h3 className="font-serif text-lg text-[#181513]">
                        {cat.name}
                      </h3>
                      <p className="mt-0.5 text-xs tabular-nums text-stone-500">
                        {cat.activeCount} / {cat.count} unité
                        {cat.count > 1 ? 's' : ''} libre
                        {cat.activeCount > 1 ? 's' : ''}
                        {cat.roomType.areaSqm ? ` · ${cat.roomType.areaSqm} m²` : ''}
                        {cat.roomType.maxOccupancy
                          ? ` · Max ${cat.roomType.maxOccupancy} pers.`
                          : ''}
                      </p>
                      <button
                        className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#b45309] underline underline-offset-4 hover:text-[#92400e]"
                        onClick={() => {
                          setEditingRoomType(cat.roomType)
                          setRoomModalOpen(true)
                        }}
                        type="button"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>
                          Modifier fiche &amp; photos ({cat.photosCount})
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Statut affiché sur le site public */}
                  <span
                    className={cn(
                      'px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em]',
                      !cat.isPublished
                        ? 'bg-stone-800 text-white'
                        : allTaken
                          ? 'bg-rose-800 text-white'
                          : 'bg-emerald-100 text-emerald-900',
                    )}
                  >
                    {!cat.isPublished
                      ? 'Retirée de la vitrine'
                      : allTaken
                        ? 'Marquée « Déjà prise »'
                        : 'Affichée · Disponible'}
                  </span>
                </div>

                {/* Actions rapides vitrine */}
                <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    className={cn(
                      'flex cursor-pointer items-center justify-center gap-1.5 border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors disabled:opacity-50',
                      allTaken
                        ? 'border-emerald-700/40 bg-emerald-50 text-emerald-900 hover:bg-emerald-800 hover:text-white'
                        : 'border-rose-700/40 bg-rose-50 text-rose-900 hover:bg-rose-800 hover:text-white',
                    )}
                    disabled={isBusyCat}
                    onClick={() =>
                      runAction(
                        `cat-${cat.slug}`,
                        () =>
                          adminStoreActions.setCategoryOccupancy(
                            cat.slug,
                            !allTaken,
                          ),
                        !allTaken
                          ? `${cat.name} marquée « Déjà prise » sur la vitrine.`
                          : `${cat.name} libérée sur la vitrine.`,
                      )
                    }
                    type="button"
                  >
                    {allTaken ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Libérer la catégorie</span>
                      </>
                    ) : (
                      <>
                        <DoorClosed className="h-3.5 w-3.5" />
                        <span>Marquer complète (Prise)</span>
                      </>
                    )}
                  </button>

                  <button
                    className={cn(
                      'flex cursor-pointer items-center justify-center gap-1.5 border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors disabled:opacity-50',
                      cat.isPublished
                        ? 'border-stone-300 bg-[#faf8f5] text-stone-800 hover:bg-[#181513] hover:text-white'
                        : 'border-[#b45309] bg-[#b45309] text-white hover:bg-[#92400e]',
                    )}
                    disabled={isBusyCat}
                    onClick={() =>
                      runAction(
                        `cat-${cat.slug}`,
                        () =>
                          adminStoreActions.setCategoryPublished(
                            cat.slug,
                            !cat.isPublished,
                          ),
                        cat.isPublished
                          ? `${cat.name} retirée de la page de présentation.`
                          : `${cat.name} de nouveau affichée sur la page de présentation.`,
                      )
                    }
                    type="button"
                  >
                    {cat.isPublished ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Retirer de la vitrine</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>Afficher sur la vitrine</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-stone-100 pt-4">
                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.1em] text-stone-500">
                      Semaine (FCFA)
                    </label>
                    <input
                      className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums"
                      defaultValue={cat.weekday}
                      onBlur={(e) =>
                        adminStoreActions.updateCategoryPrice(
                          cat.slug,
                          Number(e.target.value) || cat.weekday,
                          cat.weekend,
                        )
                      }
                      step={1000}
                      type="number"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] uppercase tracking-[0.1em] text-stone-500">
                      Week-end (FCFA)
                    </label>
                    <input
                      className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums"
                      defaultValue={cat.weekend}
                      onBlur={(e) =>
                        adminStoreActions.updateCategoryPrice(
                          cat.slug,
                          cat.weekday,
                          Number(e.target.value) || cat.weekend,
                        )
                      }
                      step={1000}
                      type="number"
                    />
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-stone-500">
                  Actuel : {formatXof(cat.weekday)} / {formatXof(cat.weekend)} ·
                  Les réservations existantes conservent leur tarif figé.
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* 3. Saisons & événements (FESPACO, SIAO...) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            Saisons &amp; événements tarifaires
          </h2>
          <div className="divide-y divide-stone-200 border border-stone-200 bg-white">
            {store.seasons.map((s) => (
              <div
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-xs"
                key={s.id}
              >
                <div>
                  <strong className="block text-sm text-[#181513]">
                    {s.name}
                  </strong>
                  <span className="tabular-nums text-stone-500">
                    {s.startDate} → {s.endDate} · Séjour min {s.minNights} nuits
                  </span>
                </div>
                <span className="border border-amber-400/50 bg-amber-50 px-2.5 py-1 font-semibold tabular-nums text-amber-900">
                  +{s.weekdayDeltaPct} %
                </span>
              </div>
            ))}
          </div>
        </div>

        <form
          className="space-y-3 border border-stone-200 bg-white p-5 lg:col-span-5"
          onSubmit={handleAddSeason}
        >
          <h3 className="font-serif text-lg text-[#181513]">
            Ajouter une saison / événement
          </h3>
          <input
            className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
            onChange={(e) => setSeasonName(e.target.value)}
            placeholder="Ex : Fêtes de fin d'année"
            required
            type="text"
            value={seasonName}
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs tabular-nums"
              onChange={(e) => setSeasonStart(e.target.value)}
              type="date"
              value={seasonStart}
            />
            <input
              className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs tabular-nums"
              onChange={(e) => setSeasonEnd(e.target.value)}
              type="date"
              value={seasonEnd}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[10px] uppercase text-stone-500">
                Majoration (%)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                onChange={(e) => setSeasonDelta(Number(e.target.value))}
                type="number"
                value={seasonDelta}
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] uppercase text-stone-500">
                Séjour min (nuits)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                min={1}
                onChange={(e) => setSeasonMinNights(Number(e.target.value))}
                type="number"
                value={seasonMinNights}
              />
            </div>
          </div>
          <Button className="w-full" type="submit" variant="terracotta">
            <Plus className="mr-2 h-4 w-4" />
            <span>Ajouter la saison</span>
          </Button>
        </form>
      </section>
      {/* Modal Ajout / Modification chambre complète & photos */}
      <AdminAddRoomModal
        editingRoomType={editingRoomType}
        onClose={() => {
          setRoomModalOpen(false)
          setEditingRoomType(null)
        }}
        onSaved={(msg) => setFeedback(msg)}
        open={roomModalOpen}
      />
    </div>
  )
}
