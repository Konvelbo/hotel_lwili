import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  MessageCircle,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  VITRINE_CTA_DESTINATION_OPTIONS,
  buildVitrineCtaPreset,
  normalizeVitrineCtaConfig,
  serializeVitrineCtaConfig,
  type VitrineCtaConfig,
  type VitrineCtaPresetKey,
  type VitrineCtaSlot,
  type VitrineWhatsAppCtaSlot,
} from '@/lib/cta-config'
import { cn } from '@/lib/utils'

type CtaAdminTab = 'global' | 'home' | 'pages'
type PreviewTone = 'terracotta' | 'dark' | 'outline' | 'link' | 'whatsapp'

interface StandardSlotMeta {
  key:
    | 'navbarDesktop'
    | 'navbarMobile'
    | 'homeHeroCard'
    | 'homeAvailabilityLink'
    | 'homeArchitecture'
    | 'homeImmersion'
    | 'homeHeritagePrimary'
    | 'homeHeritageSecondary'
    | 'homeGalleryRooms'
    | 'homeReviews'
    | 'homeExperience'
    | 'chambresHeader'
    | 'calendrierHeader'
    | 'servicesHeader'
  title: string
  location: string
  previewTone: PreviewTone
}

const GLOBAL_STANDARD_SLOTS: StandardSlotMeta[] = [
  {
    key: 'navbarDesktop',
    title: 'Bouton principal de la barre de navigation',
    location: 'En haut à droite sur ordinateur (toutes les pages publiques)',
    previewTone: 'dark',
  },
  {
    key: 'navbarMobile',
    title: 'Bouton principal du menu mobile',
    location: 'En bas du tiroir de navigation sur smartphone',
    previewTone: 'terracotta',
  },
]

const HOME_STANDARD_SLOTS: StandardSlotMeta[] = [
  {
    key: 'homeHeroCard',
    title: 'Bannière Hero (accueil)',
    location: 'Carte flottante en bas à droite de la grande photo d’ouverture',
    previewTone: 'terracotta',
  },
  {
    key: 'homeAvailabilityLink',
    title: 'Lien rapide barre de disponibilité',
    location: 'À droite au-dessus du formulaire Arrivée / Départ sur l’accueil',
    previewTone: 'link',
  },
  {
    key: 'homeArchitecture',
    title: 'Section Patrimoine & Confort à Dapoya',
    location: 'Sous le texte d’architecture bioclimatique',
    previewTone: 'dark',
  },
  {
    key: 'homeImmersion',
    title: 'Section Immersion Sanctuaire (Zoom Parallax)',
    location: 'Sous le titre « Plongez au cœur de notre sanctuaire »',
    previewTone: 'dark',
  },
  {
    key: 'homeHeritagePrimary',
    title: 'Section Histoire & Lwili Peendé — Bouton principal',
    location: 'Action prioritaire du bloc éditorial Lwili Peendé',
    previewTone: 'terracotta',
  },
  {
    key: 'homeHeritageSecondary',
    title: 'Section Histoire & Lwili Peendé — Bouton secondaire',
    location: 'Action complémentaire à côté du bouton principal',
    previewTone: 'outline',
  },
  {
    key: 'homeGalleryRooms',
    title: 'Carrousel « Nos Chambres, Suites & Bungalows »',
    location: 'En-tête du carrousel à côté des flèches de navigation',
    previewTone: 'outline',
  },
  {
    key: 'homeReviews',
    title: 'Section Avis Clients Google Maps & Sphère 3D',
    location: 'Sous la carte d’avis vérifiés pour convertir la preuve sociale',
    previewTone: 'terracotta',
  },
  {
    key: 'homeExperience',
    title: 'Section « L’Expérience Lwili » (galerie photo)',
    location: 'Bouton centré sous les 5 clichés interactifs',
    previewTone: 'terracotta',
  },
]

const PAGES_STANDARD_SLOTS: StandardSlotMeta[] = [
  {
    key: 'chambresHeader',
    title: 'En-tête page /chambres',
    location: 'Bouton terracotta à côté du tarif « dès X FCFA / nuit »',
    previewTone: 'terracotta',
  },
  {
    key: 'calendrierHeader',
    title: 'En-tête page /calendrier',
    location: 'Bouton terracotta en haut à droite du calendrier mensuel',
    previewTone: 'terracotta',
  },
  {
    key: 'servicesHeader',
    title: 'Section Services (/services)',
    location: 'Bouton terracotta en tête de la grille des prestations 24h/24',
    previewTone: 'terracotta',
  },
]

const PRESET_HREFS: ReadonlySet<string> = new Set(
  VITRINE_CTA_DESTINATION_OPTIONS.map((opt) => opt.value),
)

const INPUT_CLASS =
  'h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none'

function PreviewButton({
  label,
  tone,
  disabled,
}: {
  label: string
  tone: PreviewTone
  disabled?: boolean
}) {
  if (disabled) {
    return (
      <span className="inline-flex h-9 items-center border border-dashed border-stone-300 px-3 text-xs uppercase tracking-[0.08em] text-[#57534e]">
        Masqué sur la vitrine
      </span>
    )
  }

  if (tone === 'whatsapp') {
    return (
      <span className="inline-flex h-9 items-center gap-2 bg-emerald-700 px-3.5 text-xs font-medium uppercase tracking-[0.1em] text-white">
        <MessageCircle className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate max-w-[200px]">{label}</span>
      </span>
    )
  }

  if (tone === 'link') {
    return (
      <span className="inline-flex h-9 items-center gap-1.5 text-xs font-medium uppercase tracking-[0.1em] text-[#b45309] underline underline-offset-4">
        <span className="truncate max-w-[220px]">{label}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
      </span>
    )
  }

  if (tone === 'outline') {
    return (
      <span className="inline-flex h-9 items-center gap-1.5 border border-[#181513] bg-white px-3.5 text-xs font-medium uppercase tracking-[0.1em] text-[#181513]">
        <span className="truncate max-w-[200px]">{label}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
      </span>
    )
  }

  if (tone === 'dark') {
    return (
      <span className="inline-flex h-9 items-center gap-1.5 bg-[#181513] px-3.5 text-xs font-medium uppercase tracking-[0.1em] text-white">
        <span className="truncate max-w-[200px]">{label}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
      </span>
    )
  }

  return (
    <span className="inline-flex h-9 items-center gap-1.5 bg-[#b45309] px-3.5 text-xs font-medium uppercase tracking-[0.1em] text-white">
      <span className="truncate max-w-[200px]">{label}</span>
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
    </span>
  )
}

function DestinationField({
  value,
  onChange,
  idPrefix,
}: {
  value: string
  onChange: (nextHref: string) => void
  idPrefix: string
}) {
  const isPreset = PRESET_HREFS.has(value)
  const selectValue = isPreset ? value : '__custom__'

  return (
    <div className="space-y-2">
      <label
        className="block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]"
        htmlFor={`${idPrefix}-dest`}
      >
        Destination au clic
      </label>
      <select
        id={`${idPrefix}-dest`}
        className={INPUT_CLASS}
        value={selectValue}
        onChange={(e) => {
          const next = e.target.value
          if (next === '__custom__') {
            if (isPreset) onChange('https://')
            return
          }
          onChange(next)
        }}
      >
        {VITRINE_CTA_DESTINATION_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
        <option value="__custom__">Lien personnalisé (/route, #ancre, https://…)</option>
      </select>

      {!isPreset && (
        <input
          aria-label="URL personnalisée"
          className={INPUT_CLASS}
          placeholder="/reservation, #section ou https://..."
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  )
}

function StandardSlotCard({
  meta,
  slot,
  onChange,
}: {
  meta: StandardSlotMeta
  slot: VitrineCtaSlot
  onChange: (next: VitrineCtaSlot) => void
}) {
  return (
    <div
      className={cn(
        'border p-4 sm:p-5 transition-colors',
        slot.enabled
          ? 'border-stone-200 bg-white'
          : 'border-stone-200/80 bg-[#faf8f5]/80',
      )}
    >
      <div className="flex flex-col justify-between gap-3 border-b border-stone-100 pb-3.5 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h3 className="font-serif text-base font-normal text-[#181513]">
            {meta.title}
          </h3>
          <p className="mt-0.5 text-xs text-[#57534e]">{meta.location}</p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <PreviewButton
            disabled={!slot.enabled}
            label={slot.label || 'Bouton'}
            tone={slot.href === 'whatsapp' ? 'whatsapp' : meta.previewTone}
          />
          <button
            aria-pressed={slot.enabled}
            className={cn(
              'h-9 min-w-[92px] cursor-pointer rounded-none border px-3 text-xs font-medium uppercase tracking-[0.1em] transition-colors',
              slot.enabled
                ? 'border-emerald-700/30 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                : 'border-stone-300 bg-white text-[#57534e] hover:border-[#181513] hover:text-[#181513]',
            )}
            onClick={() => onChange({ ...slot, enabled: !slot.enabled })}
            type="button"
          >
            {slot.enabled ? 'Actif' : 'Masqué'}
          </button>
        </div>
      </div>

      {slot.enabled && (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label
              className="mb-1.5 block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]"
              htmlFor={`cta-${meta.key}-label`}
            >
              Libellé du bouton
            </label>
            <input
              id={`cta-${meta.key}-label`}
              className={INPUT_CLASS}
              maxLength={80}
              type="text"
              value={slot.label}
              onChange={(e) => onChange({ ...slot, label: e.target.value })}
            />
          </div>

          <DestinationField
            idPrefix={`cta-${meta.key}`}
            value={slot.href}
            onChange={(href) => onChange({ ...slot, href })}
          />
        </div>
      )}
    </div>
  )
}

function WhatsAppSlotCard({
  idPrefix,
  title,
  location,
  hotelWhatsapp,
  slot,
  onChange,
}: {
  idPrefix: string
  title: string
  location: string
  hotelWhatsapp: string
  slot: VitrineWhatsAppCtaSlot
  onChange: (next: VitrineWhatsAppCtaSlot) => void
}) {
  return (
    <div
      className={cn(
        'border p-4 sm:p-5 transition-colors',
        slot.enabled
          ? 'border-emerald-800/20 bg-white'
          : 'border-stone-200/80 bg-[#faf8f5]/80',
      )}
    >
      <div className="flex flex-col justify-between gap-3 border-b border-stone-100 pb-3.5 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h3 className="font-serif text-base font-normal text-[#181513]">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-[#57534e]">
            {location} · Numéro connecté :{' '}
            <strong className="font-medium tabular-nums text-[#181513]">
              {hotelWhatsapp}
            </strong>
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <PreviewButton
            disabled={!slot.enabled}
            label={slot.label || 'WhatsApp'}
            tone="whatsapp"
          />
          <button
            aria-pressed={slot.enabled}
            className={cn(
              'h-9 min-w-[92px] cursor-pointer rounded-none border px-3 text-xs font-medium uppercase tracking-[0.1em] transition-colors',
              slot.enabled
                ? 'border-emerald-700/30 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                : 'border-stone-300 bg-white text-[#57534e] hover:border-[#181513] hover:text-[#181513]',
            )}
            onClick={() => onChange({ ...slot, enabled: !slot.enabled })}
            type="button"
          >
            {slot.enabled ? 'Actif' : 'Masqué'}
          </button>
        </div>
      </div>

      {slot.enabled && (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-4">
            <label
              className="mb-1.5 block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]"
              htmlFor={`${idPrefix}-label`}
            >
              Libellé du bouton
            </label>
            <input
              id={`${idPrefix}-label`}
              className={INPUT_CLASS}
              maxLength={60}
              type="text"
              value={slot.label}
              onChange={(e) => onChange({ ...slot, label: e.target.value })}
            />
          </div>
          <div className="md:col-span-8">
            <label
              className="mb-1.5 block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]"
              htmlFor={`${idPrefix}-message`}
            >
              Message pré-rempli envoyé sur WhatsApp
            </label>
            <textarea
              id={`${idPrefix}-message`}
              className="min-h-[74px] w-full rounded-none border border-stone-300 bg-[#faf8f5] p-3 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
              maxLength={320}
              value={slot.message}
              onChange={(e) => onChange({ ...slot, message: e.target.value })}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export interface AdminCtaConfigSectionProps {
  ctaConfigJson?: string
  hotelWhatsapp: string
  onSaveCtaConfig: (serializedJson: string) => Promise<void>
}

export function AdminCtaConfigSection({
  ctaConfigJson,
  hotelWhatsapp,
  onSaveCtaConfig,
}: AdminCtaConfigSectionProps) {
  const initialConfig = useMemo(
    () => normalizeVitrineCtaConfig(ctaConfigJson),
    [ctaConfigJson],
  )
  const [draft, setDraft] = useState<VitrineCtaConfig>(initialConfig)
  const [activeTab, setActiveTab] = useState<CtaAdminTab>('global')
  const [saving, setSaving] = useState(false)
  const [savedOk, setSavedOk] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    setDraft(initialConfig)
  }, [initialConfig])

  const isDirty =
    serializeVitrineCtaConfig(draft) !==
    serializeVitrineCtaConfig(initialConfig)

  const activeCount = useMemo(() => {
    const flags = [
      draft.navbarDesktop.enabled,
      draft.navbarMobile.enabled,
      draft.floatingWhatsApp.enabled,
      draft.homeHeroCard.enabled,
      draft.homeAvailabilityLink.enabled,
      draft.homeArchitecture.enabled,
      draft.homeImmersion.enabled,
      draft.homeHeritagePrimary.enabled,
      draft.homeHeritageSecondary.enabled,
      draft.homeGalleryRooms.enabled,
      draft.homeReviews.enabled,
      draft.homeExperience.enabled,
      draft.chambresHeader.enabled,
      draft.calendrierHeader.enabled,
      draft.calendrierGroupWhatsApp.enabled,
      draft.servicesHeader.enabled,
      draft.footerBanner.enabled,
      draft.footerBanner.secondaryEnabled,
    ]
    return {
      active: flags.filter(Boolean).length,
      total: flags.length,
    }
  }, [draft])

  const applyPreset = (preset: VitrineCtaPresetKey) => {
    setDraft(buildVitrineCtaPreset(preset))
    setErrorMsg(null)
    setSavedOk(false)
  }

  const handleSave = async () => {
    setSaving(true)
    setErrorMsg(null)
    setSavedOk(false)
    try {
      const serialized = serializeVitrineCtaConfig(draft)
      await onSaveCtaConfig(serialized)
      setSavedOk(true)
      setTimeout(() => setSavedOk(false), 3000)
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer la configuration CTA.',
      )
    } finally {
      setSaving(false)
    }
  }

  const tabs: Array<{ key: CtaAdminTab; label: string; count: number }> = [
    { key: 'global', label: 'Navigation & WhatsApp', count: 3 },
    { key: 'home', label: 'Page d’accueil', count: 9 },
    { key: 'pages', label: 'Pages & Pied de page', count: 5 },
  ]

  return (
    <section
      aria-labelledby="admin-cta-heading"
      className="border border-stone-200 bg-white"
    >
      {/* En-tête éditorial */}
      <div className="border-b border-stone-200 bg-[#faf8f5] p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="admin-cta-heading"
                className="font-serif text-2xl font-normal text-[#181513]"
              >
                Configuration des CTA de la vitrine
              </h2>
              <span className="border border-[#b45309]/30 bg-amber-50 px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#b45309]">
                {activeCount.active} / {activeCount.total} actifs
              </span>
              {isDirty && (
                <span className="border border-amber-500/40 bg-amber-100/80 px-2.5 py-0.5 text-xs font-medium text-amber-950">
                  Modifications non enregistrées
                </span>
              )}
            </div>
            <p className="max-w-[70ch] text-xs leading-relaxed text-[#57534e] sm:text-sm">
              Pilotez en temps réel chaque bouton d’action sur l’ensemble du
              site public : libellés, destinations (`/reservation`, `/chambres`,
              `/calendrier`, WhatsApp direct) et visibilité.
            </p>
          </div>

          <a
            className="inline-flex h-10 shrink-0 items-center gap-1.5 border border-stone-300 bg-white px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:border-[#181513]"
            href="/"
            rel="noopener noreferrer"
            target="_blank"
          >
            <span>Voir la vitrine</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#b45309]" />
          </a>
        </div>

        {/* Presets stratégiques en 1 clic */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-4">
          <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]">
            <Sparkles className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Modèles rapides :</span>
          </span>
          <button
            className="h-9 cursor-pointer rounded-none border border-[#b45309]/40 bg-white px-3.5 text-xs font-medium text-[#181513] transition-colors hover:border-[#b45309] hover:bg-amber-50"
            onClick={() => applyPreset('optimized')}
            type="button"
          >
            Parcours optimisé (/reservation + /chambres + /calendrier)
          </button>
          <button
            className="h-9 cursor-pointer rounded-none border border-stone-300 bg-white px-3.5 text-xs font-medium text-[#57534e] transition-colors hover:border-[#181513] hover:text-[#181513]"
            onClick={() => applyPreset('catalog')}
            type="button"
          >
            Catalogue d’abord (/chambres)
          </button>
          <button
            className="h-9 cursor-pointer rounded-none border border-stone-300 bg-white px-3.5 text-xs font-medium text-[#57534e] transition-colors hover:border-emerald-700 hover:text-emerald-900"
            onClick={() => applyPreset('whatsapp')}
            type="button"
          >
            Priorité WhatsApp
          </button>
        </div>
      </div>

      {/* Onglets d'organisation (0px masonry) */}
      <div
        role="tablist"
        aria-label="Sections CTA de la vitrine"
        className="grid grid-cols-1 divide-y divide-stone-200 border-b border-stone-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.key
          return (
            <button
              key={tab.key}
              role="tab"
              aria-selected={isSelected}
              className={cn(
                'relative flex min-h-[48px] cursor-pointer items-center justify-between px-5 py-3 text-left text-xs font-medium uppercase tracking-[0.1em] transition-colors',
                isSelected
                  ? 'bg-[#faf8f5] text-[#181513]'
                  : 'bg-white text-[#57534e] hover:bg-stone-50 hover:text-[#181513]',
              )}
              onClick={() => setActiveTab(tab.key)}
              type="button"
            >
              <span>{tab.label}</span>
              <span className="tabular-nums text-[#57534e]">{tab.count}</span>
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b45309]"
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Contenu des emplacements par onglet */}
      <div className="space-y-4 p-6">
        {activeTab === 'global' && (
          <>
            {GLOBAL_STANDARD_SLOTS.map((meta) => (
              <StandardSlotCard
                key={meta.key}
                meta={meta}
                slot={draft[meta.key]}
                onChange={(next) =>
                  setDraft((prev) => ({ ...prev, [meta.key]: next }))
                }
              />
            ))}
            <WhatsAppSlotCard
              idPrefix="cta-floating-whatsapp"
              title="Message WhatsApp par défaut (liens & pied de page)"
              location="Utilisé pour l’icône WhatsApp du pied de page et tout CTA orienté vers WhatsApp"
              hotelWhatsapp={hotelWhatsapp}
              slot={draft.floatingWhatsApp}
              onChange={(next) =>
                setDraft((prev) => ({ ...prev, floatingWhatsApp: next }))
              }
            />
          </>
        )}

        {activeTab === 'home' &&
          HOME_STANDARD_SLOTS.map((meta) => (
            <StandardSlotCard
              key={meta.key}
              meta={meta}
              slot={draft[meta.key]}
              onChange={(next) =>
                setDraft((prev) => ({ ...prev, [meta.key]: next }))
              }
            />
          ))}

        {activeTab === 'pages' && (
          <>
            {PAGES_STANDARD_SLOTS.map((meta) => (
              <StandardSlotCard
                key={meta.key}
                meta={meta}
                slot={draft[meta.key]}
                onChange={(next) =>
                  setDraft((prev) => ({ ...prev, [meta.key]: next }))
                }
              />
            ))}

            <WhatsAppSlotCard
              idPrefix="cta-calendrier-whatsapp"
              title="Bloc séjours groupes sur /calendrier"
              location="Bouton WhatsApp dédié en bas de la page Calendrier"
              hotelWhatsapp={hotelWhatsapp}
              slot={draft.calendrierGroupWhatsApp}
              onChange={(next) =>
                setDraft((prev) => ({ ...prev, calendrierGroupWhatsApp: next }))
              }
            />

            {/* Bandeau éditorial du pied de page (principal + secondaire) */}
            <div className="border border-stone-200 bg-white p-4 sm:p-5">
              <div className="flex flex-col justify-between gap-3 border-b border-stone-100 pb-3.5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="font-serif text-base font-normal text-[#181513]">
                    Bandeau d’invitation pied de page (« Votre séjour vous attend. »)
                  </h3>
                  <p className="mt-0.5 text-xs text-[#57534e]">
                    Visible en bas de toutes les pages publiques juste avant le
                    colophon Lwili
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <PreviewButton
                    disabled={!draft.footerBanner.enabled}
                    label={draft.footerBanner.label}
                    tone={
                      draft.footerBanner.href === 'whatsapp'
                        ? 'whatsapp'
                        : 'terracotta'
                    }
                  />
                  {draft.footerBanner.secondaryEnabled && (
                    <PreviewButton
                      label={draft.footerBanner.secondaryLabel}
                      tone={
                        draft.footerBanner.secondaryHref === 'whatsapp'
                          ? 'whatsapp'
                          : 'outline'
                      }
                    />
                  )}
                </div>
              </div>

              <div className="mt-4 space-y-5">
                {/* Action principale footer */}
                <div className="space-y-3 border-b border-stone-100 pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#181513]">
                      Bouton principal
                    </span>
                    <button
                      aria-pressed={draft.footerBanner.enabled}
                      className={cn(
                        'h-8 min-w-[84px] cursor-pointer rounded-none border px-2.5 text-xs font-medium uppercase tracking-[0.1em]',
                        draft.footerBanner.enabled
                          ? 'border-emerald-700/30 bg-emerald-50 text-emerald-900'
                          : 'border-stone-300 bg-white text-[#57534e]',
                      )}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          footerBanner: {
                            ...prev.footerBanner,
                            enabled: !prev.footerBanner.enabled,
                          },
                        }))
                      }
                      type="button"
                    >
                      {draft.footerBanner.enabled ? 'Actif' : 'Masqué'}
                    </button>
                  </div>
                  {draft.footerBanner.enabled && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <label
                          className="mb-1.5 block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]"
                          htmlFor="cta-footer-primary-label"
                        >
                          Libellé
                        </label>
                        <input
                          id="cta-footer-primary-label"
                          className={INPUT_CLASS}
                          maxLength={80}
                          type="text"
                          value={draft.footerBanner.label}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              footerBanner: {
                                ...prev.footerBanner,
                                label: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                      <DestinationField
                        idPrefix="cta-footer-primary"
                        value={draft.footerBanner.href}
                        onChange={(href) =>
                          setDraft((prev) => ({
                            ...prev,
                            footerBanner: { ...prev.footerBanner, href },
                          }))
                        }
                      />
                    </div>
                  )}
                </div>

                {/* Action secondaire footer */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#181513]">
                      Bouton secondaire
                    </span>
                    <button
                      aria-pressed={draft.footerBanner.secondaryEnabled}
                      className={cn(
                        'h-8 min-w-[84px] cursor-pointer rounded-none border px-2.5 text-xs font-medium uppercase tracking-[0.1em]',
                        draft.footerBanner.secondaryEnabled
                          ? 'border-emerald-700/30 bg-emerald-50 text-emerald-900'
                          : 'border-stone-300 bg-white text-[#57534e]',
                      )}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          footerBanner: {
                            ...prev.footerBanner,
                            secondaryEnabled:
                              !prev.footerBanner.secondaryEnabled,
                          },
                        }))
                      }
                      type="button"
                    >
                      {draft.footerBanner.secondaryEnabled ? 'Actif' : 'Masqué'}
                    </button>
                  </div>
                  {draft.footerBanner.secondaryEnabled && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <label
                          className="mb-1.5 block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]"
                          htmlFor="cta-footer-secondary-label"
                        >
                          Libellé secondaire
                        </label>
                        <input
                          id="cta-footer-secondary-label"
                          className={INPUT_CLASS}
                          maxLength={80}
                          type="text"
                          value={draft.footerBanner.secondaryLabel}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              footerBanner: {
                                ...prev.footerBanner,
                                secondaryLabel: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                      <DestinationField
                        idPrefix="cta-footer-secondary"
                        value={draft.footerBanner.secondaryHref}
                        onChange={(secondaryHref) =>
                          setDraft((prev) => ({
                            ...prev,
                            footerBanner: {
                              ...prev.footerBanner,
                              secondaryHref,
                            },
                          }))
                        }
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Barre de sauvegarde en bas de section */}
      <div className="flex flex-col justify-between gap-3 border-t border-stone-200 bg-[#faf8f5] px-6 py-4 sm:flex-row sm:items-center">
        <div className="min-h-[20px]">
          {errorMsg && (
            <p className="text-xs font-medium text-rose-800">{errorMsg}</p>
          )}
          {savedOk && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-900">
              <Check className="h-4 w-4 text-emerald-700" />
              <span>
                Configuration CTA enregistrée et appliquée instantanément sur la
                vitrine.
              </span>
            </p>
          )}
          {!errorMsg && !savedOk && (
            <p className="text-xs text-[#57534e]">
              Les modifications sont diffusées en direct sans redémarrage sur
              toutes les pages publiques.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            className="h-11"
            onClick={() => applyPreset('optimized')}
            size="sm"
            type="button"
            variant="outline"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            <span>Réinitialiser</span>
          </Button>
          <Button
            className="h-11 px-6"
            disabled={saving}
            onClick={handleSave}
            type="button"
            variant="terracotta"
          >
            <Save className="mr-2 h-4 w-4" />
            <span>
              {saving ? 'Enregistrement…' : 'Enregistrer la configuration CTA'}
            </span>
          </Button>
        </div>
      </div>
    </section>
  )
}
