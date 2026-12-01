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

  /** Variante B : régénération instantanée en 1 clic de la route secrète `/$portalSlug/admin`. */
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
      <div className="mx-auto max-w-xl border border-amber-300 bg-white p-8">
        <div className="flex items-center gap-2 text-[#b45309]">
          <ShieldAlert className="h-5 w-5" />
          <span className="text-xs font-medium uppercase tracking-[0.14em]">
            Accès réservé à la direction
          </span>
        </div>
        <h1 className="mt-2 font-serif text-2xl font-normal text-[#181513]">
          Paramètres réservés au propriétaire
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          Seul le propriétaire ou un gérant peut modifier la configuration de
          l’établissement ou régénérer l’adresse secrète du portail.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#b45309]">
            Configuration &amp; Sécurité
          </span>
          <h1 className="mt-1 font-serif text-3xl font-normal text-[#181513]">
            Paramètres de l’établissement
          </h1>
        </div>
        <Link
          className="inline-flex items-center gap-1.5 border border-[#181513] bg-white px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:bg-[#181513] hover:text-white"
          params={{ portalSlug }}
          to="/$portalSlug/admin/equipe"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#b45309]" />
          <span>Gérer l’équipe &amp; les codes 7 jours</span>
        </Link>
      </div>

      {/* Bloc Variante B : Accès discret & Régénération en 1 clic */}
      <section className="border border-stone-800 bg-[#141210] p-6 text-white">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-amber-300">
              <KeyRound className="h-4 w-4" />
              <span>Accès discret (Variante B · Zéro lien en vitrine)</span>
            </div>
            <p className="text-xs text-stone-300">
              URL active :{' '}
              <code className="border border-white/15 bg-white/5 px-2 py-1 text-amber-200">
                /{portalSlug}/admin
              </code>
            </p>
            <p className="text-[11px] text-stone-400">
              En cas de départ d’un collaborateur ou de doute, régénérez cette
              adresse en 1 clic : l’ancienne URL renverra immédiatement une
              erreur 404.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              className="border-white/25 bg-white/5 text-white hover:bg-white hover:text-[#141210]"
              onClick={handleCopyAdminUrl}
              size="sm"
              type="button"
              variant="outline"
            >
              {copiedUrl ? (
                <>
                  <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
                  <span>Lien copié</span>
                </>
              ) : (
                <>
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  <span>Copier l’URL</span>
                </>
              )}
            </Button>

            <Button
              onClick={handleRotatePortalSlug}
              size="sm"
              type="button"
              variant="terracotta"
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              <span>Régénérer l’URL en 1 clic</span>
            </Button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Identité & règles métier */}
        <form
          className="space-y-4 border border-stone-200 bg-white p-6 lg:col-span-7"
          onSubmit={handleSave}
        >
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            Identité, taxes &amp; politique d’annulation
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] uppercase text-stone-600">
                Nom de l’hôtel
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
                onChange={(e) => setHotelName(e.target.value)}
                type="text"
                value={hotelName}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-stone-600">
                Téléphone réception
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                onChange={(e) => setHotelPhone(e.target.value)}
                type="text"
                value={hotelPhone}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-stone-600">
                WhatsApp (E.164)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                onChange={(e) => setHotelWhatsapp(e.target.value)}
                type="text"
                value={hotelWhatsapp}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] uppercase text-stone-600">
                Email alertes gérant
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm"
                onChange={(e) => setHotelEmail(e.target.value)}
                type="email"
                value={hotelEmail}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-stone-600">
                Annulation gratuite (heures)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                onChange={(e) => setFreeCancelHours(Number(e.target.value))}
                type="number"
                value={freeCancelHours}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-stone-600">
                Pénalité tardive (%)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                onChange={(e) => setLateCancelPenaltyPct(Number(e.target.value))}
                type="number"
                value={lateCancelPenaltyPct}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-stone-600">
                Acompte en ligne (%)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                onChange={(e) => setDepositPercent(Number(e.target.value))}
                type="number"
                value={depositPercent}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-stone-600">
                Taxe de séjour / nuit (FCFA)
              </label>
              <input
                className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums"
                onChange={(e) => setTouristTax(Number(e.target.value))}
                type="number"
                value={touristTax}
              />
            </div>
          </div>

          {savedNotice && (
            <p className="border border-emerald-700/20 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              Paramètres enregistrés.
            </p>
          )}

          <Button type="submit" variant="terracotta">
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
          <div className="max-h-96 divide-y divide-stone-100 overflow-y-auto text-xs">
            {store.auditLogs.map((log) => (
              <div className="py-2.5" key={log.id}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#181513]">{log.action}</strong>
                  <span className="text-[10px] text-stone-400">
                    {log.actor}
                  </span>
                </div>
                <p className="mt-0.5 text-stone-600">{log.target}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
