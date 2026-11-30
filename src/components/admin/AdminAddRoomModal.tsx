import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { adminStoreActions } from '@/lib/admin/admin-store'
import type { AdminRoomTypeSummary, RoomPhotoPayload } from '@/lib/admin/types'
import { cn } from '@/lib/utils'

interface DraftPhoto {
  localId: string
  previewUrl: string
  storageId?: string
  url?: string
  altFr: string
  isCover: boolean
  uploading?: boolean
}

const LEGACY_AMENITY_MAP: Record<string, string> = {
  ac: 'Climatisation Split',
  wifi: 'Wi-Fi Fibre',
  breakfast: 'Petit-déjeuner inclus',
  tv: 'TV écran plat',
  minibar: 'Mini-bar',
  desk: 'Bureau de travail',
  terrace: 'Terrasse privative',
  shower: 'Douche à l’italienne',
  safe: 'Coffre-fort',
}

function formatAmenityCodeFr(code: string): string {
  return LEGACY_AMENITY_MAP[code.trim().toLowerCase()] ?? code.trim()
}

const DEFAULT_AMENITY_OPTIONS = [
  'Climatisation Split',
  'Wi-Fi Fibre',
  'Douche à l’italienne',
  'Petit-déjeuner inclus',
  'Terrasse privative',
  'TV écran plat',
  'Bureau de travail',
  'Mini-bar',
  'Coffre-fort',
  'Moustiquaire',
  'Eau chaude permanente',
  'Vue jardin',
]

/**
 * Redimensionne et compresse une image locale (max 1600px, WebP/JPEG) avant envoi
 * vers Convex File Storage pour garder le site ultra-rapide.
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
  onClose: () => void
  onSaved: (message: string) => void
}

export function AdminAddRoomModal({
  open,
  editingRoomType,
  onClose,
  onSaved,
}: AdminAddRoomModalProps) {
  const isEditing = Boolean(editingRoomType)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [nameFr, setNameFr] = useState('')
  const [category, setCategory] = useState<'signature' | 'patrimoine'>('signature')
  const [rulesFr, setRulesFr] = useState('')
  const [descriptionFr, setDescriptionFr] = useState('')
  const [bedConfigFr, setBedConfigFr] = useState('1 Lit King Size')
  const [areaSqm, setAreaSqm] = useState(34)
  const [maxAdults, setMaxAdults] = useState(2)
  const [maxChildren, setMaxChildren] = useState(1)
  const [maxOccupancy, setMaxOccupancy] = useState(3)
  const [weekdayPriceXof, setWeekdayPriceXof] = useState(45000)
  const [weekendPriceXof, setWeekendPriceXof] = useState(50000)
  const [breakfastIncluded, setBreakfastIncluded] = useState(true)
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([
    'Climatisation Split',
    'Wi-Fi Fibre',
    'Douche à l’italienne',
    'Petit-déjeuner inclus',
  ])
  const [customAmenity, setCustomAmenity] = useState('')
  const [roomNumbersRaw, setRoomNumbersRaw] = useState('')
  const [floor, setFloor] = useState('Jardin')
  const [isPublished, setIsPublished] = useState(true)
  const [photos, setPhotos] = useState<DraftPhoto[]>([])
  const [isDraggingFiles, setIsDraggingFiles] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Synchronise le formulaire à l'ouverture (création ou édition)
  useEffect(() => {
    if (!open) return
    setError(null)
    if (editingRoomType) {
      setNameFr(editingRoomType.nameFr)
      setCategory(
        editingRoomType.category === 'patrimoine' ||
          editingRoomType.category === 'chambre'
          ? 'patrimoine'
          : 'signature',
      )
      setRulesFr(editingRoomType.rulesFr ?? '')
      setDescriptionFr(editingRoomType.descriptionFr ?? '')
      setBedConfigFr(editingRoomType.bedConfigFr ?? '1 Lit Double Grand Confort')
      setAreaSqm(editingRoomType.areaSqm ?? 32)
      setMaxAdults(editingRoomType.maxAdults ?? 2)
      setMaxChildren(editingRoomType.maxChildren ?? 0)
      setMaxOccupancy(editingRoomType.maxOccupancy ?? 2)
      setWeekdayPriceXof(editingRoomType.basePriceXof ?? 45000)
      setWeekendPriceXof(
        editingRoomType.weekendPriceXof ?? editingRoomType.basePriceXof ?? 50000,
      )
      setBreakfastIncluded(editingRoomType.breakfastIncluded ?? true)
      setSelectedAmenities(
        Array.from(
          new Set(
            (editingRoomType.amenityCodes ?? []).map(formatAmenityCodeFr),
          ),
        ),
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
      setCategory('signature')
      setRulesFr('Pavillon Indépendant · Vue Jardin')
      setDescriptionFr('')
      setBedConfigFr('1 Lit King Size')
      setAreaSqm(36)
      setMaxAdults(2)
      setMaxChildren(1)
      setMaxOccupancy(3)
      setWeekdayPriceXof(45000)
      setWeekendPriceXof(50000)
      setBreakfastIncluded(true)
      setSelectedAmenities([
        'Climatisation Split',
        'Wi-Fi Fibre',
        'Douche à l’italienne',
        'Petit-déjeuner inclus',
      ])
      setRoomNumbersRaw('')
      setFloor('Jardin')
      setIsPublished(true)
      setPhotos([])
    }
  }, [open, editingRoomType])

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

  const toggleAmenity = (label: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label],
    )
  }

  const handleAddCustomAmenity = () => {
    const clean = customAmenity.trim()
    if (!clean) return
    if (!selectedAmenities.includes(clean)) {
      setSelectedAmenities((prev) => [...prev, clean])
    }
    setCustomAmenity('')
  }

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

      setPhotos((prev) => [
        ...prev,
        {
          localId,
          previewUrl,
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
        setPhotos((prev) => prev.filter((p) => p.localId !== localId))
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

  const removePhoto = (localId: string) => {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.localId !== localId)
      if (next.length > 0 && !next.some((p) => p.isCover)) {
        next[0] = { ...next[0], isCover: true }
      }
      return next
    })
  }

  const isUploadingAny = photos.some((p) => p.uploading)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (isUploadingAny) {
      setError('Attendez la fin de l’envoi des images avant d’enregistrer.')
      return
    }
    if (nameFr.trim().length < 2) {
      setError('Saisissez un nom pour la chambre (ex. Suite Royale Terrasse).')
      return
    }
    if (descriptionFr.trim().length < 10) {
      setError('Ajoutez une courte description (au moins 10 caractères).')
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
      setError('Ajoutez au moins une photo de la chambre.')
      return
    }

    setIsSubmitting(true)
    try {
      if (isEditing && editingRoomType) {
        await adminStoreActions.updateRoomTypeDetails({
          roomTypeId: editingRoomType.id,
          roomTypeSlug: editingRoomType.slug,
          nameFr: nameFr.trim(),
          category,
          descriptionFr: descriptionFr.trim(),
          rulesFr: rulesFr.trim() || undefined,
          bedConfigFr: bedConfigFr.trim(),
          areaSqm: Number(areaSqm) || 30,
          maxAdults: Math.max(1, Number(maxAdults) || 2),
          maxChildren: Math.max(0, Number(maxChildren) || 0),
          maxOccupancy: Math.max(
            Number(maxAdults) || 2,
            Number(maxOccupancy) || 2,
          ),
          weekdayPriceXof: Math.max(5000, Number(weekdayPriceXof) || 40000),
          weekendPriceXof: Math.max(5000, Number(weekendPriceXof) || 45000),
          breakfastIncluded,
          amenityCodes: selectedAmenities,
          isPublished,
          photos: photoPayloads,
        })
        onSaved(`Fiche « ${nameFr.trim()} » mise à jour et synchronisée sur le site.`)
      } else {
        const parsedNumbers = roomNumbersRaw
          .split(/[,;]+/)
          .map((s) => s.trim().toUpperCase())
          .filter((s) => s.length > 0)

        if (parsedNumbers.length === 0) {
          setError('Indiquez au moins un numéro de chambre (ex. R01 ou R01, R02).')
          setIsSubmitting(false)
          return
        }

        await adminStoreActions.createRoomWithDetails({
          nameFr: nameFr.trim(),
          category,
          descriptionFr: descriptionFr.trim(),
          rulesFr: rulesFr.trim() || undefined,
          bedConfigFr: bedConfigFr.trim(),
          areaSqm: Number(areaSqm) || 30,
          maxAdults: Math.max(1, Number(maxAdults) || 2),
          maxChildren: Math.max(0, Number(maxChildren) || 0),
          maxOccupancy: Math.max(
            Number(maxAdults) || 2,
            Number(maxOccupancy) || 2,
          ),
          weekdayPriceXof: Math.max(5000, Number(weekdayPriceXof) || 40000),
          weekendPriceXof: Math.max(5000, Number(weekendPriceXof) || 45000),
          breakfastIncluded,
          amenityCodes: selectedAmenities,
          isPublished,
          initialRooms: parsedNumbers.map((roomNumber) => ({
            roomNumber,
            floor: floor.trim() || 'RDC',
          })),
          photos: photoPayloads,
        })
        onSaved(
          `Chambre « ${nameFr.trim()} » (${parsedNumbers.join(', ')}) créée et publiée dans Convex.`,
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
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col border border-stone-300 bg-white text-[#181513] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête modal */}
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 bg-[#141210] px-6 py-5 text-white">
          <div>
            <h2 className="font-serif text-2xl font-normal">
              {isEditing
                ? `Modifier « ${editingRoomType?.nameFr} »`
                : 'Ajouter une nouvelle chambre'}
            </h2>
            <p className="mt-1 text-xs text-stone-300">
              Les photos, tarifs et équipements enregistrés apparaissent en
              direct sur l’accueil, <code>/chambres</code> et le tunnel de
              réservation.
            </p>
          </div>
          <button
            aria-label="Fermer"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-white/20 text-white hover:bg-white/10"
            disabled={isSubmitting}
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Corps scrollable */}
        <form
          className="flex-1 space-y-6 overflow-y-auto px-6 py-6"
          id="admin-room-form"
          onSubmit={handleSubmit}
        >
          {error && (
            <div className="border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
              {error}
            </div>
          )}

          {/* 1. Photos de la chambre */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-[0.12em] text-[#181513]">
                Photos de la chambre {!isEditing && '*'}
              </label>
              <span className="text-[11px] text-stone-500">
                JPG, PNG ou WebP · Plusieurs photos possibles
              </span>
            </div>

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
              <Upload className="h-6 w-6 text-[#b45309]" />
              <p className="text-xs text-stone-700">
                Glissez vos photos ici ou cliquez pour choisir depuis votre
                appareil
              </p>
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
              <Button
                onClick={() => fileInputRef.current?.click()}
                size="sm"
                type="button"
                variant="outline"
              >
                <ImagePlus className="mr-1.5 h-4 w-4" />
                <span>Choisir des images</span>
              </Button>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo) => (
                  <div
                    className={cn(
                      'group relative border bg-stone-900',
                      photo.isCover
                        ? 'border-[#b45309] ring-1 ring-[#b45309]'
                        : 'border-stone-200',
                    )}
                    key={photo.localId}
                  >
                    <div className="relative h-28 w-full overflow-hidden">
                      <img
                        alt={photo.altFr}
                        className="h-full w-full object-cover"
                        src={photo.previewUrl}
                      />
                      {photo.uploading && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
                          <Loader2 className="h-5 w-5 animate-spin" />
                        </div>
                      )}
                      {photo.isCover && (
                        <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 bg-[#b45309] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-white">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          Couverture
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1 bg-white px-2 py-1.5 text-[11px]">
                      <button
                        className={cn(
                          'cursor-pointer font-medium transition-colors',
                          photo.isCover
                            ? 'text-[#b45309]'
                            : 'text-stone-600 hover:text-[#181513]',
                        )}
                        disabled={photo.uploading || photo.isCover}
                        onClick={() => setCoverPhoto(photo.localId)}
                        type="button"
                      >
                        {photo.isCover ? 'Photo principale' : 'Mettre en une'}
                      </button>
                      <button
                        aria-label="Supprimer cette photo"
                        className="cursor-pointer p-1 text-stone-500 hover:text-rose-700"
                        onClick={() => removePhoto(photo.localId)}
                        type="button"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Identité & description */}
          <div className="grid grid-cols-1 gap-4 border-t border-stone-200 pt-5 sm:grid-cols-2">
            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                htmlFor="room-name"
              >
                Nom de la chambre / suite *
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="room-name"
                onChange={(e) => setNameFr(e.target.value)}
                placeholder="Ex : Suite Royale Terrasse"
                required
                type="text"
                value={nameFr}
              />
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                htmlFor="room-category"
              >
                Section sur la page /chambres
              </label>
              <select
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="room-category"
                onChange={(e) =>
                  setCategory(e.target.value as 'signature' | 'patrimoine')
                }
                value={category}
              >
                <option value="signature">Bungalows &amp; Suites Signature</option>
                <option value="patrimoine">Chambres Patrimoine &amp; Artisanat</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                htmlFor="room-location"
              >
                Emplacement / Vue (affiché sous le titre)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="room-location"
                onChange={(e) => setRulesFr(e.target.value)}
                placeholder="Ex : Pavillon Sud · Vue Jardin & Piscine"
                type="text"
                value={rulesFr}
              />
            </div>

            <div className="sm:col-span-2">
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                htmlFor="room-description"
              >
                Description complète *
              </label>
              <textarea
                className="w-full rounded-none border border-stone-300 bg-[#faf8f5] p-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="room-description"
                onChange={(e) => setDescriptionFr(e.target.value)}
                placeholder="Décrivez le confort, les matériaux, la vue, la salle de bain et les atouts de la chambre..."
                required
                rows={3}
                value={descriptionFr}
              />
            </div>
          </div>

          {/* 3. Caractéristiques, capacité & tarifs */}
          <div className="grid grid-cols-1 gap-4 border-t border-stone-200 pt-5 sm:grid-cols-2">
            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                htmlFor="room-beds"
              >
                Configuration literie
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="room-beds"
                onChange={(e) => setBedConfigFr(e.target.value)}
                placeholder="Ex : 1 Lit King Size + salon"
                type="text"
                value={bedConfigFr}
              />
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                htmlFor="room-area"
              >
                Surface (m²)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="room-area"
                min={10}
                onChange={(e) => setAreaSqm(Number(e.target.value))}
                type="number"
                value={areaSqm}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:col-span-2">
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-600"
                  htmlFor="room-adults"
                >
                  Max adultes
                </label>
                <input
                  className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                  id="room-adults"
                  max={10}
                  min={1}
                  onChange={(e) => {
                    const v = Math.max(1, Number(e.target.value))
                    setMaxAdults(v)
                    if (maxOccupancy < v) setMaxOccupancy(v)
                  }}
                  type="number"
                  value={maxAdults}
                />
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-600"
                  htmlFor="room-children"
                >
                  Max enfants
                </label>
                <input
                  className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                  id="room-children"
                  max={6}
                  min={0}
                  onChange={(e) => setMaxChildren(Math.max(0, Number(e.target.value)))}
                  type="number"
                  value={maxChildren}
                />
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.08em] text-stone-600"
                  htmlFor="room-occupancy"
                >
                  Capacité max
                </label>
                <input
                  className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                  id="room-occupancy"
                  max={12}
                  min={1}
                  onChange={(e) =>
                    setMaxOccupancy(Math.max(1, Number(e.target.value)))
                  }
                  type="number"
                  value={maxOccupancy}
                />
              </div>
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                htmlFor="room-weekday-price"
              >
                Tarif semaine (FCFA / nuit) *
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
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
                className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                htmlFor="room-weekend-price"
              >
                Tarif week-end (FCFA / nuit) *
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="room-weekend-price"
                min={5000}
                onChange={(e) => setWeekendPriceXof(Number(e.target.value))}
                required
                step={1000}
                type="number"
                value={weekendPriceXof}
              />
            </div>
          </div>

          {/* 4. Unités physiques (en création) */}
          {!isEditing && (
            <div className="grid grid-cols-1 gap-4 border-t border-stone-200 pt-5 sm:grid-cols-2">
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                  htmlFor="room-numbers"
                >
                  Numéro(s) de chambre *
                </label>
                <input
                  className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm uppercase tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                  id="room-numbers"
                  onChange={(e) => setRoomNumbersRaw(e.target.value.toUpperCase())}
                  placeholder="Ex : R01 (ou R01, R02)"
                  required
                  type="text"
                  value={roomNumbersRaw}
                />
                <p className="mt-1 text-[11px] text-stone-500">
                  Séparez par des virgules pour créer plusieurs unités identiques.
                </p>
              </div>
              <div>
                <label
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.1em] text-stone-600"
                  htmlFor="room-floor"
                >
                  Étage / Zone
                </label>
                <input
                  className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                  id="room-floor"
                  onChange={(e) => setFloor(e.target.value)}
                  placeholder="Ex : Jardin, RDC, 1er étage"
                  type="text"
                  value={floor}
                />
              </div>
            </div>
          )}

          {/* 5. Équipements inclus */}
          <div className="space-y-3 border-t border-stone-200 pt-5">
            <label className="block text-xs font-semibold uppercase tracking-[0.12em] text-[#181513]">
              Équipements &amp; atouts inclus
            </label>
            <div className="flex flex-wrap gap-2">
              {Array.from(
                new Set([...DEFAULT_AMENITY_OPTIONS, ...selectedAmenities]),
              ).map((label) => {
                const active = selectedAmenities.includes(label)
                return (
                  <button
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 border px-3 py-1.5 text-xs transition-colors',
                      active
                        ? 'border-[#181513] bg-[#181513] text-white'
                        : 'border-stone-300 bg-[#faf8f5] text-stone-700 hover:border-stone-500',
                    )}
                    key={label}
                    onClick={() => toggleAmenity(label)}
                    type="button"
                  >
                    {active && <Check className="h-3 w-3 text-amber-400" />}
                    <span>{label}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex gap-2">
              <input
                className="h-9 flex-1 rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs"
                onChange={(e) => setCustomAmenity(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddCustomAmenity()
                  }
                }}
                placeholder="Ajouter un autre équipement (ex : Balcon, Baignoire...)"
                type="text"
                value={customAmenity}
              />
              <Button
                onClick={handleAddCustomAmenity}
                size="sm"
                type="button"
                variant="outline"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                <span>Ajouter</span>
              </Button>
            </div>
          </div>

          {/* 6. Options */}
          <div className="flex flex-wrap gap-6 border-t border-stone-200 pt-4 text-xs">
            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#181513]">
              <input
                checked={breakfastIncluded}
                className="h-4 w-4 accent-[#b45309]"
                onChange={(e) => setBreakfastIncluded(e.target.checked)}
                type="checkbox"
              />
              <span>Petit-déjeuner inclus dans le tarif</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#181513]">
              <input
                checked={isPublished}
                className="h-4 w-4 accent-[#b45309]"
                onChange={(e) => setIsPublished(e.target.checked)}
                type="checkbox"
              />
              <span>Afficher immédiatement sur le site public</span>
            </label>
          </div>
        </form>

        {/* Pied de modal */}
        <div className="flex items-center justify-between gap-3 border-t border-stone-200 bg-[#faf8f5] px-6 py-4">
          <Button
            disabled={isSubmitting}
            onClick={onClose}
            type="button"
            variant="outline"
          >
            Annuler
          </Button>
          <Button
            disabled={isSubmitting || isUploadingAny}
            form="admin-room-form"
            type="submit"
            variant="terracotta"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                <span>Enregistrement...</span>
              </>
            ) : isEditing ? (
              <span>Enregistrer les modifications</span>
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
  )
}
