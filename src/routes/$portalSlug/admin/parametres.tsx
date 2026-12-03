import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  Check,
  Clock,
  Copy,
  KeyRound,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminCtaConfigSection } from '@/components/admin/AdminCtaConfigSection'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'
import { DEFAULT_NO_SHOW_POLICY } from '@/lib/booking/no-show-policy'

export const Route = createFileRoute('/$portalSlug/admin/parametres')({
  component: AdminParametresPage,
})

function AdminParametresPage() {
  const { portalSlug } = Route.useParams()
  const navigate = useNavigate()
  const store = useAdminStore()
  const isManager =
    !store.currentUserRole ||
    store.currentUserRole === 'manager' ||
    store.currentUserRole === 'super_admin'

  const [hotelName, setHotelName] = useState(store.hotelName)
  const [hotelPhone, setHotelPhone] = useState(store.hotelPhone)
  const [hotelWhatsapp, setHotelWhatsapp] = useState(store.hotelWhatsapp)
  const [hotelEmail, setHotelEmail] = useState(store.hotelEmail)
  const [freeCancelHours, setFreeCancelHours] = useState(store.freeCancelHours)
  const [lateCancelPenaltyPct, setLateCancelPenaltyPct] = useState(
    store.lateCancelPenaltyPct,
  )
  const [depositPercent, setDepositPercent] = useState(store.depositPercent)
  const [touristTax, setTouristTax] = useState(store.touristTaxPerNightXof)
  const [autoCancelNoShowEnabled, setAutoCancelNoShowEnabled] = useState(
    store.autoCancelNoShowEnabled ??
      DEFAULT_NO_SHOW_POLICY.autoCancelNoShowEnabled,
  )
  const [noShowGraceDays, setNoShowGraceDays] = useState(
    store.noShowGraceDays ?? DEFAULT_NO_SHOW_POLICY.noShowGraceDays,
  )
  const [noShowReminderHour, setNoShowReminderHour] = useState(
    store.noShowReminderHour ?? DEFAULT_NO_SHOW_POLICY.noShowReminderHour,
  )
  const [noShowCutoffHour, setNoShowCutoffHour] = useState(
    store.noShowCutoffHour ?? DEFAULT_NO_SHOW_POLICY.noShowCutoffHour,
  )
  const [autoCancelPaidBookings, setAutoCancelPaidBookings] = useState(
    store.autoCancelPaidBookings ??
      DEFAULT_NO_SHOW_POLICY.autoCancelPaidBookings,
  )
  const [savedNotice, setSavedNotice] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState(false)

  useEffect(() => {
    setHotelName(store.hotelName)
    setHotelPhone(store.hotelPhone)
    setHotelWhatsapp(store.hotelWhatsapp)
    setHotelEmail(store.hotelEmail)
    setFreeCancelHours(store.freeCancelHours)
    setLateCancelPenaltyPct(store.lateCancelPenaltyPct)
    setDepositPercent(store.depositPercent)
    setTouristTax(store.touristTaxPerNightXof)
    setAutoCancelNoShowEnabled(
      store.autoCancelNoShowEnabled ??
        DEFAULT_NO_SHOW_POLICY.autoCancelNoShowEnabled,
    )
    setNoShowGraceDays(
      store.noShowGraceDays ?? DEFAULT_NO_SHOW_POLICY.noShowGraceDays,
    )
    setNoShowReminderHour(
      store.noShowReminderHour ?? DEFAULT_NO_SHOW_POLICY.noShowReminderHour,
    )
    setNoShowCutoffHour(
      store.noShowCutoffHour ?? DEFAULT_NO_SHOW_POLICY.noShowCutoffHour,
    )
    setAutoCancelPaidBookings(
      store.autoCancelPaidBookings ??
        DEFAULT_NO_SHOW_POLICY.autoCancelPaidBookings,
    )
  }, [
    store.hotelName,
    store.hotelPhone,
    store.hotelWhatsapp,
    store.hotelEmail,
    store.freeCancelHours,
    store.lateCancelPenaltyPct,
    store.depositPercent,
    store.touristTaxPerNightXof,
    store.autoCancelNoShowEnabled,
    store.noShowGraceDays,
    store.noShowReminderHour,
    store.noShowCutoffHour,
    store.autoCancelPaidBookings,
  ])

  const currentAdminUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/${store.adminPortalSlug}/admin`
      : `/${store.adminPortalSlug}/admin`

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    adminStoreActions.updateHotelSettings({
      hotelName,
      hotelPhone,
      hotelWhatsapp,
      hotelEmail,
      freeCancelHours,
      lateCancelPenaltyPct,
      depositPercent,
      touristTaxPerNightXof: touristTax,
      autoCancelNoShowEnabled,
      noShowGraceDays,
      noShowReminderHour,
      noShowCutoffHour,
      autoCancelPaidBookings,
    })
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2500)
  }

  const handleCopyAdminUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentAdminUrl)
      setCopiedUrl(true)
      setTimeout(() => setCopiedUrl(false), 2000)
    } catch {
      // ignore
    }
  }

  const handleRotatePortalSlug = async () => {
    const nextSlug = await adminStoreActions.rotateAdminPortalSlug()
    navigate({
      to: '/$portalSlug/admin/parametres',
      params: { portalSlug: nextSlug },
      replace: true,
    })
  }

  if (!isManager) {
    return (
      <div className="mx-auto max-w-xl border border-stone-200 bg-white p-8">
        <div className="mb-4 flex h-11 w-11 items-center justify-center border border-amber-300 bg-amber-50 text-[#b45309]">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <h1 className="font-serif text-2xl font-normal text-[#181513]">
          Paramètres réservés à la direction
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
          Seul le propriétaire ou un gérant peut modifier la configuration de
          l’établissement ou renouveler l’adresse privée du portail.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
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
            <span className="font-medium text-[#181513]">Paramètres</span>
          </nav>
          <h1 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] sm:text-3xl">
            Paramètres de l’établissement
          </h1>
        </div>

        <Link
          className="inline-flex h-11 w-full items-center justify-center gap-2 border border-[#181513] bg-white px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:bg-[#181513] hover:text-white sm:w-auto"
          params={{ portalSlug }}
          to="/$portalSlug/admin/equipe"
        >
          <ShieldCheck className="h-4 w-4 text-[#b45309]" />
          <span>Gérer l’équipe &amp; les accès</span>
        </Link>
      </div>

      {/* Bloc Adresse privée renouvelée tous les 7 jours */}
      <section className="border border-stone-800 bg-[#141210] p-4 text-white sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-[#fcd34d]">
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>Adresse privée du portail (renouvelée tous les 7 jours)</span>
            </div>
            <p className="text-xs text-stone-200">
              URL active :{' '}
              <code className="break-all border border-white/20 bg-white/5 px-2.5 py-1 font-mono text-[#fcd34d]">
                /{portalSlug}/admin
              </code>
            </p>
            <p className="max-w-[65ch] text-xs leading-relaxed text-stone-300">
              En cas de départ d’un collaborateur, renouvelez cette adresse en 1
              clic : l’ancienne URL reste accessible pendant 1 heure de grâce
              avant de renvoyer 404, et la nouvelle est envoyée automatiquement
              par mail à la direction et à tous les membres actifs.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
            <Button
              className="h-11 w-full border-white/25 bg-white/5 text-white hover:bg-white hover:text-[#141210] sm:w-auto"
              onClick={handleCopyAdminUrl}
              size="sm"
              type="button"
              variant="outline"
            >
              {copiedUrl ? (
                <>
                  <Check className="mr-1.5 h-4 w-4 text-emerald-400" />
                  <span>Lien copié</span>
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-4 w-4" />
                  <span>Copier l’URL</span>
                </>
              )}
            </Button>

            <Button
              className="h-11 w-full sm:w-auto"
              onClick={handleRotatePortalSlug}
              size="sm"
              type="button"
              variant="terracotta"
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              <span>Renouveler l’URL en 1 clic</span>
            </Button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Identité & règles métier */}
        <form
          className="space-y-5 border border-stone-200 bg-white p-4 sm:p-6 lg:col-span-7"
          onSubmit={handleSave}
        >
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            Identité, taxes &amp; politique d’annulation
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                Nom de l’hôtel
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setHotelName(e.target.value)}
                type="text"
                value={hotelName}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                Téléphone réception
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setHotelPhone(e.target.value)}
                type="text"
                value={hotelPhone}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                WhatsApp (E.164)
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setHotelWhatsapp(e.target.value)}
                type="text"
                value={hotelWhatsapp}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                Email alertes gérant
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setHotelEmail(e.target.value)}
                type="email"
                value={hotelEmail}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                Annulation gratuite (heures)
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setFreeCancelHours(Number(e.target.value))}
                type="number"
                value={freeCancelHours}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                Pénalité tardive (%)
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setLateCancelPenaltyPct(Number(e.target.value))}
                type="number"
                value={lateCancelPenaltyPct}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                Acompte en ligne (%)
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setDepositPercent(Number(e.target.value))}
                type="number"
                value={depositPercent}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                Taxe de séjour / nuit (FCFA)
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                onChange={(e) => setTouristTax(Number(e.target.value))}
                type="number"
                value={touristTax}
              />
            </div>
          </div>

          {/* Section Gestion automatique des non-présentations (No-Show J+1) */}
          <div className="space-y-4 border-t border-stone-200 pt-5">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#b45309]" />
              <h3 className="font-serif text-lg font-normal text-[#181513]">
                Non-présentations (No-Show) &amp; délai de grâce
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-[#57534e]">
              Si un client ne se présente pas le jour prévu, un email de relance
              avec boutons 1-clic (confirmer l’arrivée tardive ou annuler) lui
              est envoyé automatiquement pendant le délai de grâce avant la
              libération de la chambre (heure de Ouagadougou UTC+0).
            </p>

            <div className="space-y-2.5 border border-stone-200 bg-[#faf8f5] p-4 text-xs">
              <label className="flex min-h-[36px] cursor-pointer items-start gap-3">
                <input
                  checked={autoCancelNoShowEnabled}
                  className="mt-0.5 h-4 w-4 accent-[#b45309]"
                  onChange={(e) => setAutoCancelNoShowEnabled(e.target.checked)}
                  type="checkbox"
                />
                <span>
                  <strong className="block text-[#181513]">
                    Activer la clôture automatique en Non-présentation
                  </strong>
                  <span className="text-[#57534e]">
                    Libère automatiquement les nuits restantes en fin de délai
                    de grâce sans confirmation du client.
                  </span>
                </span>
              </label>

              <label className="flex min-h-[36px] cursor-pointer items-start gap-3 border-t border-stone-200 pt-2.5">
                <input
                  checked={!autoCancelPaidBookings}
                  className="mt-0.5 h-4 w-4 accent-[#047857]"
                  onChange={(e) => setAutoCancelPaidBookings(!e.target.checked)}
                  type="checkbox"
                />
                <span>
                  <strong className="block text-[#181513]">
                    Protéger les réservations avec acompte ou paiement reçu
                  </strong>
                  <span className="text-[#57534e]">
                    Recommandé : envoie la relance email et alerte le gérant
                    sans jamais annuler automatiquement une réservation déjà
                    payée.
                  </span>
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Jours de grâce (J+N)
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  max={7}
                  min={1}
                  onChange={(e) => setNoShowGraceDays(Number(e.target.value))}
                  type="number"
                  value={noShowGraceDays}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Heure relance email (h)
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  max={20}
                  min={6}
                  onChange={(e) =>
                    setNoShowReminderHour(Number(e.target.value))
                  }
                  type="number"
                  value={noShowReminderHour}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Heure coupure No-Show (h)
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  max={23}
                  min={12}
                  onChange={(e) => setNoShowCutoffHour(Number(e.target.value))}
                  type="number"
                  value={noShowCutoffHour}
                />
              </div>
            </div>
          </div>

          {savedNotice && (
            <p className="border border-[#047857]/30 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-950">
              Paramètres enregistrés avec succès.
            </p>
          )}

          <Button className="h-11 px-6" type="submit" variant="terracotta">
            <Save className="mr-2 h-4 w-4" />
            <span>Enregistrer les paramètres</span>
          </Button>
        </form>

        {/* Journal d'activité */}
        <section className="border border-stone-200 bg-white p-6 lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#b45309]" />
            <h2 className="font-serif text-xl font-normal text-[#181513]">
              Journal d’activité
            </h2>
          </div>
          <div className="max-h-96 divide-y divide-stone-200 overflow-y-auto text-xs">
            {store.auditLogs.length === 0 ? (
              <p className="py-6 text-[#57534e]">
                Aucune activité enregistrée pour le moment.
              </p>
            ) : (
              store.auditLogs.map((log) => (
                <div className="py-3" key={log.id}>
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-[#181513]">{log.action}</strong>
                    <span className="text-[11px] text-[#57534e]">
                      {log.actor}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#57534e]">{log.target}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Configuration centralisée des CTA sur toute la vitrine publique */}
      <AdminCtaConfigSection
        ctaConfigJson={store.ctaConfigJson}
        hotelWhatsapp={hotelWhatsapp || store.hotelWhatsapp}
        onSaveCtaConfig={async (ctaConfigJson) => {
          await adminStoreActions.updateHotelSettings({ ctaConfigJson })
        }}
      />
    </div>
  )
}
