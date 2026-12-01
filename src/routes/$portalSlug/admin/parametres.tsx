import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import {
  Check,
  Copy,
  KeyRound,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'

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
  const [savedNotice, setSavedNotice] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState(false)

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
          <h1 className="font-serif text-3xl font-normal tracking-[-0.015em] text-[#181513]">
            Paramètres de l’établissement
          </h1>
        </div>

        <Link
          className="inline-flex h-11 items-center gap-2 border border-[#181513] bg-white px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:bg-[#181513] hover:text-white"
          params={{ portalSlug }}
          to="/$portalSlug/admin/equipe"
        >
          <ShieldCheck className="h-4 w-4 text-[#b45309]" />
          <span>Gérer l’équipe &amp; les accès</span>
        </Link>
      </div>

      {/* Bloc Adresse privée renouvelée tous les 7 jours */}
      <section className="border border-stone-800 bg-[#141210] p-6 text-white">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-[#fcd34d]">
              <KeyRound className="h-4 w-4" />
              <span>Adresse privée du portail (renouvelée tous les 7 jours)</span>
            </div>
            <p className="text-xs text-stone-200">
              URL active :{' '}
              <code className="border border-white/20 bg-white/5 px-2.5 py-1 font-mono text-[#fcd34d]">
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

          <div className="flex flex-wrap gap-2.5">
            <Button
              className="h-11 border-white/25 bg-white/5 text-white hover:bg-white hover:text-[#141210]"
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
              className="h-11"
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
          className="space-y-5 border border-stone-200 bg-white p-6 lg:col-span-7"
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
    </div>
  )
}
