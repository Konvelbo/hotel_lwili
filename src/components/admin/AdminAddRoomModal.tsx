import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Loader2,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { adminStoreActions } from '@/lib/admin/admin-store'
import type {
  AdminPhysicalRoom,
  AdminRoomTypeSummary,
  RoomPhotoPayload,
} from '@/lib/admin/types'
import {
  ALL_PREDEFINED_ROOM_AMENITIES,
  DEFAULT_NEW_ROOM_AMENITIES,
  ROOM_AMENITY_GROUPS,
  normalizeRoomAmenities,
} from '@/lib/booking/room-amenities'
import { cn } from '@/lib/utils'

interface DraftPhoto {
  localId: string
  previewUrl: string
  isObjectUrl?: boolean
  storageId?: string
  url?: string
  altFr: string
  isCover: boolean
  uploading?: boolean
}

type ModalSection = 'info' | 'amenities'

/**
 * Redimensionne et compresse une image locale (max 1600px, WebP) avant envoi
 * vers Convex File Storage pour garder le chargement rapide même avec 20+ photos.
 */
async function optimizeImageForUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return file
  }
  try {
    const bitmap = await createImageBitmap(file)
    const maxDim = 1600
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.84),
    )
    if (!blob || blob.size >= file.size) {
      return file
    }
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'chambre'
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' })
  } catch {
    return file
  }
}

interface AdminAddRoomModalProps {
  open: boolean
  editingRoomType?: AdminRoomTypeSummary | null
  editingPhysicalRoom?: AdminPhysicalRoom | null
  onClose: () => void
  onSaved: (message: string) => void
}

export function AdminAddRoomModal({
  open,
  editingRoomType,
  editingPhysicalRoom,
  onClose,
  onSaved,
}: AdminAddRoomModalProps) {
  const isEditing = Boolean(editingRoomType)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const objectUrlsRef = useRef<string[]>([])

  const [activeSection, setActiveSection] = useState<ModalSection>('info')
  const [nameFr, setNameFr] = useState('')
  const [floor, setFloor] = useState('Jardin')
  const [category, setCategory] = useState<'signature' | 'patrimoine'>('signature')
  const [descriptionFr, setDescriptionFr] = useState('')
  const [bedConfigFr, setBedConfigFr] = useState('1 Lit Queen Size')
  const [areaSqm, setAreaSqm] = useState(32)
  const [maxAdults, setMaxAdults] = useState(2)
  const [maxChildren, setMaxChildren] = useState(1)
  const [weekdayPriceXof, setWeekdayPriceXof] = useState(45000)
  const [hasCustomWeekendRate, setHasCustomWeekendRate] = useState(false)
  const [weekendPriceXof, setWeekendPriceXof] = useState<string>('')
  const [breakfastIncluded, setBreakfastIncluded] = useState(true)
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([
    ...DEFAULT_NEW_ROOM_AMENITIES,
  ])
  const [customAmenity, setCustomAmenity] = useState('')
  const [isPublished, setIsPublished] = useState(true)
  const [photos, setPhotos] = useState<DraftPhoto[]>([])
  const [isDraggingFiles, setIsDraggingFiles] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const revokeAllObjectUrls = () => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url)
    }
    objectUrlsRef.current = []
  }

  // Synchronise le formulaire à l'ouverture (création ou modification)
  useEffect(() => {
    if (!open) {
      revokeAllObjectUrls()
      return
    }
    setError(null)
    setCustomAmenity('')
    setActiveSection('info')

    if (editingRoomType) {
      const basePrice =
        editingRoomType.basePriceXof ??
        editingPhysicalRoom?.basePriceXof ??
        45000
      const resolvedWeekend =
        editingRoomType.weekendPriceXof ??
        editingPhysicalRoom?.weekendPriceXof ??
        basePrice
      const differs = resolvedWeekend !== basePrice

      setNameFr(editingRoomType.nameFr)
      setFloor(editingPhysicalRoom?.floor ?? 'Jardin')
      setCategory(
        editingRoomType.category === 'patrimoine' ||
          editingRoomType.category === 'chambre'
          ? 'patrimoine'
          : 'signature',
      )
      setDescriptionFr(editingRoomType.descriptionFr ?? '')
      setBedConfigFr(editingRoomType.bedConfigFr ?? '1 Lit Double Grand Confort')
      setAreaSqm(editingRoomType.areaSqm ?? 30)
      setMaxAdults(editingRoomType.maxAdults ?? 2)
      setMaxChildren(editingRoomType.maxChildren ?? 0)
      setWeekdayPriceXof(basePrice)
      setHasCustomWeekendRate(differs)
      setWeekendPriceXof(differs ? String(resolvedWeekend) : '')
      setBreakfastIncluded(editingRoomType.breakfastIncluded ?? true)
      setSelectedAmenities(
        normalizeRoomAmenities(editingRoomType.amenityCodes ?? []),
      )
      setIsPublished(editingRoomType.isPublished)
      setPhotos(
        (editingRoomType.photos ?? []).map((p, idx) => ({
          localId: p.id ?? `existing-${idx}`,
          previewUrl: p.url,
          storageId: p.storageId,
          url: p.storageId ? undefined : p.url,
          altFr: p.altFr || editingRoomType.nameFr,
          isCover: p.isCover,
        })),
      )
    } else {
      setNameFr('')
      setFloor('Jardin')
      setCategory('signature')
      setDescriptionFr('')
      setBedConfigFr('1 Lit Queen Size')
      setAreaSqm(32)
      setMaxAdults(2)
      setMaxChildren(1)
      setWeekdayPriceXof(45000)
      setHasCustomWeekendRate(false)
      setWeekendPriceXof('')
      setBreakfastIncluded(true)
      setSelectedAmenities([...DEFAULT_NEW_ROOM_AMENITIES])
      setIsPublished(true)
      setPhotos([])
    }
  }, [open, editingRoomType, editingPhysicalRoom])

  useEffect(() => {
    return () => {
      revokeAllObjectUrls()
    }
  }, [])

  // Fermeture à la touche Échap
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, isSubmitting, onClose])

  if (!open) return null

  const predefinedLookup = new Set(
    ALL_PREDEFINED_ROOM_AMENITIES.map((a) => a.toLowerCase()),
  )
  const customSelectedAmenities = selectedAmenities.filter(
    (label) => !predefinedLookup.has(label.toLowerCase()),
  )

  const toggleAmenity = (label: string) => {
    setSelectedAmenities((prev) => {
      const exists = prev.some(
        (item) => item.toLowerCase() === label.toLowerCase(),
      )
      const next = exists
        ? prev.filter((item) => item.toLowerCase() !== label.toLowerCase())
        : [...prev, label]
      if (label === 'Petit-déjeuner inclus') {
        setBreakfastIncluded(!exists)
      }
      return next
    })
  }

  const handleToggleBreakfast = (checked: boolean) => {
    setBreakfastIncluded(checked)
    setSelectedAmenities((prev) => {
      const has = prev.some(
        (a) => a.toLowerCase() === 'petit-déjeuner inclus',
      )
      if (checked && !has) return [...prev, 'Petit-déjeuner inclus']
      if (!checked && has) {
        return prev.filter(
          (a) => a.toLowerCase() !== 'petit-déjeuner inclus',
        )
      }
      return prev
    })
  }

  const handleAddCustomAmenity = () => {
    const clean = customAmenity.trim()
    if (!clean) return
    if (
      !selectedAmenities.some(
        (item) => item.toLowerCase() === clean.toLowerCase(),
      )
    ) {
      setSelectedAmenities((prev) => [...prev, clean])
    }
    setCustomAmenity('')
  }

  /**
   * Ajout illimité de photos : chaque lot sélectionné ou déposé s'ajoute à la suite
   * sans aucune limite de nombre.
   */
  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setError(null)

    const validFiles = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/'),
    )
    if (validFiles.length === 0) {
      setError('Sélectionnez uniquement des fichiers images (JPG, PNG, WebP).')
      return
    }

    for (const rawFile of validFiles) {
      const localId = `upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const previewUrl = URL.createObjectURL(rawFile)
      objectUrlsRef.current.push(previewUrl)

      setPhotos((prev) => [
        ...prev,
        {
          localId,
          previewUrl,
          isObjectUrl: true,
          altFr: nameFr.trim() || rawFile.name.replace(/\.[^.]+$/, ''),
          isCover: prev.length === 0,
          uploading: true,
        },
      ])

      try {
        const optimized = await optimizeImageForUpload(rawFile)
        const uploaded = await adminStoreActions.uploadRoomPhoto(optimized)
        setPhotos((prev) =>
          prev.map((p) =>
            p.localId === localId
              ? {
                  ...p,
                  storageId: uploaded.storageId,
                  url: uploaded.url,
                  uploading: false,
                }
              : p,
          ),
        )
      } catch (err) {
        setPhotos((prev) => {
          const filtered = prev.filter((p) => p.localId !== localId)
          if (filtered.length > 0 && !filtered.some((p) => p.isCover)) {
            filtered[0] = { ...filtered[0], isCover: true }
          }
          return filtered
        })
        setError(
          err instanceof Error
            ? err.message
            : 'Erreur lors du téléversement d’une image.',
        )
      }
    }
  }

  const setCoverPhoto = (localId: string) => {
    setPhotos((prev) =>
      prev.map((p) => ({ ...p, isCover: p.localId === localId })),
    )
  }

  const movePhoto = (index: number, delta: -1 | 1) => {
    setPhotos((prev) => {
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const copy = prev.slice()
      const [moved] = copy.splice(index, 1)
      copy.splice(target, 0, moved)
      return copy
    })
  }

  const removePhoto = (localId: string) => {
    setPhotos((prev) => {
      const removed = prev.find((p) => p.localId === localId)
      if (removed?.isObjectUrl) {
        URL.revokeObjectURL(removed.previewUrl)
      }
      const next = prev.filter((p) => p.localId !== localId)
      if (next.length > 0 && !next.some((p) => p.isCover)) {
        next[0] = { ...next[0], isCover: true }
      }
      return next
    })
  }

  const uploadingCount = photos.filter((p) => p.uploading).length
  const isUploadingAny = uploadingCount > 0
  const computedMaxOccupancy = Math.max(
    1,
    Number(maxAdults || 1) + Number(maxChildren || 0),
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (isUploadingAny) {
      setActiveSection('info')
      setError(
        `Patientez pendant l’envoi de ${uploadingCount} photo${uploadingCount > 1 ? 's' : ''}…`,
      )
      return
    }
    if (nameFr.trim().length < 2) {
      setActiveSection('info')
      setError('Saisissez un nom clair pour la chambre (ex. Bungalow n°4).')
      return
    }
    if (descriptionFr.trim().length < 10) {
      setActiveSection('info')
      setError(
        'Ajoutez une courte description présentée au client (au moins 10 caractères).',
      )
      return
    }

    const photoPayloads: RoomPhotoPayload[] = photos
      .filter((p) => Boolean(p.storageId || p.url))
      .map((p) => ({
        storageId: p.storageId,
        url: p.storageId ? undefined : p.url,
        altFr: p.altFr || nameFr.trim(),
        isCover: p.isCover,
      }))

    if (!isEditing && photoPayloads.length === 0) {
      setActiveSection('info')
      setError('Ajoutez au moins une photo de cette chambre.')
      return
    }

    const resolvedWeekdayPrice = Math.max(5000, Number(weekdayPriceXof) || 40000)
    const parsedWeekend = Number(weekendPriceXof)
    const resolvedWeekendPrice =
      hasCustomWeekendRate &&
      weekendPriceXof.trim() !== '' &&
      Number.isFinite(parsedWeekend) &&
      parsedWeekend >= 5000
        ? Math.round(parsedWeekend)
        : resolvedWeekdayPrice

    const cleanFloor = floor.trim() || 'Jardin'
    const autoSubtitle = `${category === 'signature' ? 'Pavillon / Suite' : 'Chambre'} · ${cleanFloor}`

    setIsSubmitting(true)
    try {
      if (isEditing && editingRoomType) {
        await adminStoreActions.updateRoomTypeDetails({
          roomTypeId: editingRoomType.id,
          roomTypeSlug: editingRoomType.slug,
          roomId: editingPhysicalRoom?.id,
          floor: cleanFloor,
          nameFr: nameFr.trim(),
          category,
          descriptionFr: descriptionFr.trim(),
          rulesFr: autoSubtitle,
          bedConfigFr: bedConfigFr.trim() || '1 Lit Double Grand Confort',
          areaSqm: Math.max(10, Number(areaSqm) || 30),
          maxAdults: Math.max(1, Number(maxAdults) || 2),
          maxChildren: Math.max(0, Number(maxChildren) || 0),
          maxOccupancy: computedMaxOccupancy,
          weekdayPriceXof: resolvedWeekdayPrice,
          weekendPriceXof: resolvedWeekendPrice,
          breakfastIncluded,
          amenityCodes: selectedAmenities,
          isPublished,
          photos: photoPayloads,
        })
        onSaved(
          `Chambre « ${nameFr.trim()} » enregistrée (${photoPayloads.length} photo${photoPayloads.length > 1 ? 's' : ''}) et synchronisée sur le site.`,
        )
      } else {
        await adminStoreActions.createRoomWithDetails({
          nameFr: nameFr.trim(),
          category,
          descriptionFr: descriptionFr.trim(),
          rulesFr: autoSubtitle,
          bedConfigFr: bedConfigFr.trim() || '1 Lit Queen Size',
          areaSqm: Math.max(10, Number(areaSqm) || 30),
          maxAdults: Math.max(1, Number(maxAdults) || 2),
          maxChildren: Math.max(0, Number(maxChildren) || 0),
          maxOccupancy: computedMaxOccupancy,
          weekdayPriceXof: resolvedWeekdayPrice,
          weekendPriceXof: resolvedWeekendPrice,
          breakfastIncluded,
          amenityCodes: selectedAmenities,
          isPublished,
          floor: cleanFloor,
          photos: photoPayloads,
        })
        onSaved(
          `Chambre « ${nameFr.trim()} » créée (${photoPayloads.length} photo${photoPayloads.length > 1 ? 's' : ''}) et ajoutée à l’hôtel.`,
        )
      }
      onClose()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer cette chambre.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      aria-label={isEditing ? 'Modifier la chambre' : 'Ajouter une chambre'}
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6"
      onClick={() => !isSubmitting && onClose()}
      role="dialog"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-none border border-stone-300 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-[#141210] px-5 py-4 text-white sm:px-6">
          <div className="min-w-0">
            <h2 className="font-serif text-xl font-normal text-white text-balance sm:text-2xl">
              {isEditing
                ? `Modifier « ${editingRoomType?.nameFr} »`
                : 'Ajouter une chambre'}
            </h2>
            <p className="mt-1 text-xs text-stone-300">
              Chaque chambre possède ses propres photos, sa description, son
              tarif et ses équipements.
            </p>
          </div>
          <button
            aria-label="Fermer la fenêtre"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-none border border-white/25 bg-white/10 text-white transition-colors hover:bg-white hover:text-[#141210] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            disabled={isSubmitting}
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation en 2 sections paires (sans numérotation artificielle) */}
        <div
          className="grid grid-cols-2 border-b border-stone-200 bg-[#faf8f5]"
          role="tablist"
        >
          <button
            aria-selected={activeSection === 'info'}
            className={cn(
              'flex h-12 cursor-pointer items-center justify-center gap-2 border-b-2 px-4 text-xs font-semibold uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309]',
              activeSection === 'info'
                ? 'border-[#b45309] bg-white text-[#181513]'
                : 'border-transparent text-[#57534e] hover:bg-white/60 hover:text-[#181513]',
            )}
            onClick={() => setActiveSection('info')}
            role="tab"
            type="button"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Informations &amp; photos</span>
            <span className="border border-stone-300 bg-[#faf8f5] px-1.5 py-0.5 text-xs tabular-nums text-[#181513]">
              {photos.length}
            </span>
          </button>

          <button
            aria-selected={activeSection === 'amenities'}
            className={cn(
              'flex h-12 cursor-pointer items-center justify-center gap-2 border-b-2 border-l border-l-stone-200 px-4 text-xs font-semibold uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309]',
              activeSection === 'amenities'
                ? 'border-[#b45309] bg-white text-[#181513]'
                : 'border-transparent text-[#57534e] hover:bg-white/60 hover:text-[#181513]',
            )}
            onClick={() => setActiveSection('amenities')}
            role="tab"
            type="button"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Équipements inclus</span>
            <span className="border border-stone-300 bg-[#faf8f5] px-1.5 py-0.5 text-xs tabular-nums text-[#181513]">
              {selectedAmenities.length}
            </span>
          </button>
        </div>

        {/* Corps scrollable */}
        <form
          className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6"
          id="admin-room-form"
          noValidate
          onSubmit={handleSubmit}
        >
          {error && (
            <div className="border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
              {error}
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 1 : INFORMATIONS DE LA CHAMBRE & PHOTOS                */}
          {/* ============================================================== */}
          {activeSection === 'info' && (
            <div className="space-y-6">
              {/* Identité, Emplacement & Rangée */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                    htmlFor="room-name"
                  >
                    Nom de la chambre *
                  </label>
                  <input
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="room-name"
                    onChange={(e) => setNameFr(e.target.value)}
                    placeholder="Ex : Bungalow n°4, Suite n°3, Chambre n°4"
                    required
                    type="text"
                    value={nameFr}
                  />
                </div>

                <div className="sm:col-span-5">
                  <label
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                    htmlFor="room-floor"
                  >
                    Emplacement
                  </label>
                  <input
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="room-floor"
                    onChange={(e) => setFloor(e.target.value)}
                    placeholder="Ex : Jardin, Patio, Piscine, RDC"
                    type="text"
                    value={floor}
                  />
                </div>

                <div className="sm:col-span-12">
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]">
                    Rangée d’affichage sur la page Chambres
                  </span>
                  <div className="grid grid-cols-2 gap-1 border border-stone-200 bg-[#faf8f5] p-1">
                    <button
                      className={cn(
                        'h-10 cursor-pointer rounded-none border px-3 text-xs font-semibold uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]',
                        category === 'signature'
                          ? 'border-[#181513] bg-white text-[#181513]'
                          : 'border-transparent bg-transparent text-[#57534e] hover:text-[#181513]',
                      )}
                      onClick={() => setCategory('signature')}
                      type="button"
                    >
                      Bungalows &amp; Suites
                    </button>
                    <button
                      className={cn(
                        'h-10 cursor-pointer rounded-none border px-3 text-xs font-semibold uppercase tracking-[0.08em] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]',
                        category === 'patrimoine'
                          ? 'border-[#181513] bg-white text-[#181513]'
                          : 'border-transparent bg-transparent text-[#57534e] hover:text-[#181513]',
                      )}
                      onClick={() => setCategory('patrimoine')}
                      type="button"
                    >
                      Chambres
                    </button>
                  </div>
                </div>
              </div>

              {/* Tarif & Capacité (tarif week-end facultatif) */}
              <div className="space-y-4 border-t border-stone-200 pt-5">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div className="col-span-2 sm:col-span-1">
                    <label
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                      htmlFor="room-weekday-price"
                    >
                      Prix / nuit (FCFA) *
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="room-weekday-price"
                      min={5000}
                      onChange={(e) => setWeekdayPriceXof(Number(e.target.value))}
                      required
                      step={1000}
                      type="number"
                      value={weekdayPriceXof}
                    />
                  </div>

                  <div>
                    <label
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                      htmlFor="room-adults"
                    >
                      Adultes max
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="room-adults"
                      max={10}
                      min={1}
                      onChange={(e) =>
                        setMaxAdults(Math.max(1, Number(e.target.value)))
                      }
                      type="number"
                      value={maxAdults}
                    />
                  </div>

                  <div>
                    <label
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                      htmlFor="room-children"
                    >
                      Enfants max
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="room-children"
                      max={6}
                      min={0}
                      onChange={(e) =>
                        setMaxChildren(Math.max(0, Number(e.target.value)))
                      }
                      type="number"
                      value={maxChildren}
                    />
                  </div>
                </div>

                <p className="text-xs tabular-nums text-[#57534e]">
                  Capacité totale affichée au client :{' '}
                  <strong className="font-semibold text-[#181513]">
                    {computedMaxOccupancy} voyageur
                    {computedMaxOccupancy > 1 ? 's' : ''}
                  </strong>
                </p>

                {/* Option facultative : tarif week-end différent */}
                <div className="border border-stone-200 bg-[#faf8f5] p-3.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#181513]">
                    <input
                      checked={hasCustomWeekendRate}
                      className="h-4 w-4 accent-[#b45309]"
                      onChange={(e) => {
                        const checked = e.target.checked
                        setHasCustomWeekendRate(checked)
                        if (checked && !weekendPriceXof) {
                          setWeekendPriceXof(String(weekdayPriceXof))
                        }
                        if (!checked) {
                          setWeekendPriceXof('')
                        }
                      }}
                      type="checkbox"
                    />
                    <span>
                      Appliquer un tarif différent le week-end{' '}
                      <span className="font-normal text-[#57534e]">
                        (facultatif — nuits du vendredi et samedi)
                      </span>
                    </span>
                  </label>

                  {hasCustomWeekendRate && (
                    <div className="mt-3 max-w-xs">
                      <label
                        className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                        htmlFor="room-weekend-price"
                      >
                        Tarif week-end (FCFA / nuit)
                      </label>
                      <input
                        className="h-11 w-full rounded-none border border-stone-300 bg-white px-3 text-sm font-semibold tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                        id="room-weekend-price"
                        min={5000}
                        onChange={(e) => setWeekendPriceXof(e.target.value)}
                        placeholder={String(weekdayPriceXof)}
                        step={1000}
                        type="number"
                        value={weekendPriceXof}
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <div className="sm:col-span-3">
                    <label
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                      htmlFor="room-bed"
                    >
                      Literie
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="room-bed"
                      onChange={(e) => setBedConfigFr(e.target.value)}
                      placeholder="Ex : 1 Lit Queen Size + moustiquaire"
                      type="text"
                      value={bedConfigFr}
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label
                      className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                      htmlFor="room-area"
                    >
                      Surface (m²)
                    </label>
                    <input
                      className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                      id="room-area"
                      max={250}
                      min={10}
                      onChange={(e) => setAreaSqm(Number(e.target.value))}
                      type="number"
                      value={areaSqm}
                    />
                  </div>
                </div>
              </div>

              {/* Description client */}
              <div className="border-t border-stone-200 pt-5">
                <label
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]"
                  htmlFor="room-description"
                >
                  Description présentée au client *
                </label>
                <textarea
                  className="min-h-[96px] w-full rounded-none border border-stone-300 bg-[#faf8f5] p-3 text-sm leading-relaxed text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  id="room-description"
                  onChange={(e) => setDescriptionFr(e.target.value)}
                  placeholder="Décrivez l’ambiance, la vue, le calme, la salle de bain et les points forts de cette chambre…"
                  required
                  value={descriptionFr}
                />
              </div>

              {/* Galerie photos ILLIMITÉE propre à cette chambre */}
              <div className="space-y-3 border-t border-stone-200 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#181513]">
                      Photos propres à cette chambre *
                    </span>
                    <p className="mt-0.5 text-xs text-[#57534e]">
                      Ajoutez autant de photos que vous souhaitez (sans limite) —
                      elles défileront automatiquement sur le site.
                    </p>
                  </div>
                  <span className="border border-stone-300 bg-[#faf8f5] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#181513]">
                    {photos.length} photo{photos.length > 1 ? 's' : ''}
                  </span>
                </div>

                <input
                  accept="image/*"
                  className="hidden"
                  multiple
                  onChange={(e) => {
                    void handleFilesSelected(e.target.files)
                    e.target.value = ''
                  }}
                  ref={fileInputRef}
                  type="file"
                />

                <div
                  className={cn(
                    'flex flex-col items-center justify-center gap-2 border-2 border-dashed px-4 py-6 text-center transition-colors',
                    isDraggingFiles
                      ? 'border-[#b45309] bg-amber-50/70'
                      : 'border-stone-300 bg-[#faf8f5] hover:border-stone-500',
                  )}
                  onDragLeave={() => setIsDraggingFiles(false)}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setIsDraggingFiles(true)
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    setIsDraggingFiles(false)
                    void handleFilesSelected(e.dataTransfer.files)
                  }}
                >
                  <Upload className="h-5 w-5 text-[#b45309]" />
                  <p className="text-xs font-medium text-[#181513]">
                    Glissez vos photos ici ou sélectionnez plusieurs fichiers à
                    la suite
                  </p>
                  <p className="text-xs text-[#57534e]">
                    JPG, PNG ou WebP · Compression automatique · Nombre de photos
                    illimité
                  </p>
                  <Button
                    className="mt-1 h-10"
                    onClick={() => fileInputRef.current?.click()}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <ImagePlus className="mr-1.5 h-4 w-4 text-[#b45309]" />
                    <span>
                      {photos.length > 0
                        ? 'Ajouter encore des photos'
                        : 'Choisir des photos'}
                    </span>
                  </Button>
                </div>

                {photos.length > 0 && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {photos.map((photo, idx) => (
                      <div
                        className={cn(
                          'group relative flex flex-col overflow-hidden border bg-white',
                          photo.isCover
                            ? 'border-[#b45309] ring-1 ring-[#b45309]'
                            : 'border-stone-200',
                        )}
                        key={photo.localId}
                      >
                        <div className="relative aspect-[4/3] w-full bg-stone-200">
                          <img
                            alt={photo.altFr}
                            className="h-full w-full object-cover"
                            src={photo.previewUrl}
                          />
                          <span className="absolute top-1.5 left-1.5 bg-[#141210]/85 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white">
                            #{idx + 1}
                          </span>
                          {photo.isCover && (
                            <span className="absolute top-1.5 right-1.5 bg-[#b45309] px-1.5 py-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-white">
                              Principale
                            </span>
                          )}
                          {photo.uploading && (
                            <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
                              <Loader2 className="h-5 w-5 animate-spin" />
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1 border-t border-stone-200 bg-[#faf8f5] p-1.5">
                          <div className="flex items-center gap-1">
                            <button
                              aria-label="Déplacer à gauche"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center border border-stone-300 bg-white text-[#181513] hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-35"
                              disabled={idx === 0 || photo.uploading}
                              onClick={() => movePhoto(idx, -1)}
                              title="Avancer dans le défilement"
                              type="button"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              aria-label="Déplacer à droite"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center border border-stone-300 bg-white text-[#181513] hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-35"
                              disabled={
                                idx === photos.length - 1 || photo.uploading
                              }
                              onClick={() => movePhoto(idx, 1)}
                              title="Reculer dans le défilement"
                              type="button"
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            {!photo.isCover && (
                              <button
                                aria-label="Définir comme photo principale"
                                className="flex h-7 w-7 cursor-pointer items-center justify-center border border-stone-300 bg-white text-[#57534e] hover:border-[#b45309] hover:text-[#b45309]"
                                disabled={photo.uploading}
                                onClick={() => setCoverPhoto(photo.localId)}
                                title="Définir comme photo principale"
                                type="button"
                              >
                                <Star className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              aria-label="Supprimer cette photo"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center border border-rose-200 bg-white text-rose-700 hover:bg-rose-700 hover:text-white"
                              disabled={photo.uploading}
                              onClick={() => removePhoto(photo.localId)}
                              title="Supprimer cette photo"
                              type="button"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Visibilité site public */}
              <div className="border-t border-stone-200 pt-4 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#181513]">
                  <input
                    checked={isPublished}
                    className="h-4 w-4 accent-[#b45309]"
                    onChange={(e) => setIsPublished(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Afficher cette chambre sur le site public</span>
                </label>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* SECTION 2 : ÉQUIPEMENTS INCLUS                                 */}
          {/* ============================================================== */}
          {activeSection === 'amenities' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
                <div>
                  <h3 className="font-serif text-lg font-normal text-[#181513]">
                    Équipements &amp; atouts de la chambre
                  </h3>
                  <p className="mt-0.5 text-xs text-[#57534e]">
                    Cochez tous les équipements présents dans cette chambre pour
                    informer clairement vos clients.
                  </p>
                </div>
                <span className="border border-stone-300 bg-[#faf8f5] px-2.5 py-1 text-xs font-semibold tabular-nums text-[#181513]">
                  {selectedAmenities.length} sélectionné
                  {selectedAmenities.length > 1 ? 's' : ''}
                </span>
              </div>

              {/* Petit-déjeuner inclus mis en évidence */}
              <div className="border border-stone-200 bg-[#faf8f5] px-4 py-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2.5 font-medium text-[#181513]">
                  <input
                    checked={breakfastIncluded}
                    className="h-4 w-4 accent-[#b45309]"
                    onChange={(e) => handleToggleBreakfast(e.target.checked)}
                    type="checkbox"
                  />
                  <span>Petit-déjeuner inclus dans le tarif de cette chambre</span>
                </label>
              </div>

              <div className="space-y-3.5">
                {ROOM_AMENITY_GROUPS.map((group) => (
                  <div
                    className="border border-stone-200 bg-[#faf8f5]/70 p-3.5"
                    key={group.id}
                  >
                    <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]">
                      {group.label}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.items.map((label) => {
                        const active = selectedAmenities.some(
                          (a) => a.toLowerCase() === label.toLowerCase(),
                        )
                        return (
                          <button
                            className={cn(
                              'inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-none border px-3 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]',
                              active
                                ? 'border-[#181513] bg-[#181513] font-medium text-white'
                                : 'border-stone-300 bg-white text-[#181513] hover:border-[#181513]',
                            )}
                            key={label}
                            onClick={() => toggleAmenity(label)}
                            type="button"
                          >
                            {active && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                            )}
                            <span>{label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {customSelectedAmenities.length > 0 && (
                <div className="border border-stone-200 bg-white p-3.5">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#57534e]">
                    Équipements personnalisés ajoutés
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {customSelectedAmenities.map((label) => (
                      <button
                        className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-none border border-[#181513] bg-[#181513] px-3 py-1.5 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]"
                        key={label}
                        onClick={() => toggleAmenity(label)}
                        title="Cliquer pour retirer"
                        type="button"
                      >
                        <Check className="h-3.5 w-3.5 text-amber-400" />
                        <span>{label}</span>
                        <X className="ml-0.5 h-3 w-3 text-stone-300" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2 border-t border-stone-200 pt-4">
                <input
                  className="h-11 flex-1 rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  onChange={(e) => setCustomAmenity(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddCustomAmenity()
                    }
                  }}
                  placeholder="Ajouter un autre équipement (ex : Jacuzzi, Cuisine équipée, Machine Nespresso…)"
                  type="text"
                  value={customAmenity}
                />
                <Button
                  className="h-11 shrink-0"
                  onClick={handleAddCustomAmenity}
                  type="button"
                  variant="outline"
                >
                  <Plus className="mr-1 h-4 w-4" />
                  <span>Ajouter</span>
                </Button>
              </div>
            </div>
          )}
        </form>

        {/* Pied de modal avec navigation fluide entre les 2 sections */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#faf8f5] px-6 py-4">
          <Button
            className="h-11"
            disabled={isSubmitting}
            onClick={onClose}
            type="button"
            variant="outline"
          >
            Annuler
          </Button>

          <div className="flex items-center gap-2.5">
            {activeSection === 'info' ? (
              <Button
                className="h-11"
                disabled={isSubmitting}
                onClick={() => setActiveSection('amenities')}
                type="button"
                variant="outline"
              >
                <span>Équipements ({selectedAmenities.length})</span>
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            ) : (
              <Button
                className="h-11"
                disabled={isSubmitting}
                onClick={() => setActiveSection('info')}
                type="button"
                variant="outline"
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                <span>Informations</span>
              </Button>
            )}

            <Button
              className="h-11"
              disabled={isSubmitting || isUploadingAny}
              form="admin-room-form"
              type="submit"
              variant="terracotta"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  <span>Enregistrement…</span>
                </>
              ) : isUploadingAny ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  <span>Envoi des photos ({uploadingCount})…</span>
                </>
              ) : isEditing ? (
                <span>Enregistrer la chambre</span>
              ) : (
                <>
                  <Plus className="mr-1.5 h-4 w-4" />
                  <span>Créer la chambre</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
