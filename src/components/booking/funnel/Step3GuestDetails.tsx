import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { BookingFunnelState } from './types'

interface Step3GuestDetailsProps {
  state: BookingFunnelState
  onUpdate: (patch: Partial<BookingFunnelState>) => void
  onBack: () => void
  onNext: () => void
}

const ARRIVAL_TIMES = [
  '14:00 – 16:00',
  '16:00 – 18:00',
  '18:00 – 20:00',
  '20:00 – 22:00',
  'Après 22:00 (arrivée tardive)',
]

export function Step3GuestDetails({
  state,
  onUpdate,
  onBack,
  onNext,
}: Step3GuestDetailsProps) {
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (state.guestName.trim().length < 2) {
      setError('Merci d’indiquer votre nom complet.')
      return
    }
    if (state.guestPhone.replace(/[^\d]/g, '').length < 8) {
      setError(
        'Merci d’indiquer un numéro de téléphone WhatsApp valide (ex. +226 70 00 00 00).',
      )
      return
    }
    if (state.guestEmail && !state.guestEmail.includes('@')) {
      setError('Adresse email invalide.')
      return
    }
    setError(null)
    onNext()
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit}>
      <div>
        <h2 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
          Vos coordonnées
        </h2>
        <p className="mt-1.5 text-xs text-stone-600">
          Aucun compte n’est requis. Ces informations servent uniquement à vous
          transmettre votre code de confirmation et préparer votre accueil.
        </p>
      </div>

      {/* Champ honeypot invisible anti-spam */}
      <input
        aria-hidden="true"
        autoComplete="off"
        className="hidden"
        name="website_company"
        onChange={(e) => onUpdate({ honeypot: e.target.value })}
        tabIndex={-1}
        type="text"
        value={state.honeypot}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="guest-name"
          >
            Nom et prénom *
          </label>
          <input
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="guest-name"
            onChange={(e) => onUpdate({ guestName: e.target.value })}
            placeholder="Ex : Aminata Ouédraogo"
            required
            type="text"
            value={state.guestName}
          />
        </div>

        <div>
          <label
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="guest-phone"
          >
            Téléphone / WhatsApp *
          </label>
          <input
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="guest-phone"
            onChange={(e) => onUpdate({ guestPhone: e.target.value })}
            placeholder="+226 70 12 34 56"
            required
            type="tel"
            value={state.guestPhone}
          />
        </div>

        <div>
          <label
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="guest-email"
          >
            Adresse email *
          </label>
          <input
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="guest-email"
            onChange={(e) => onUpdate({ guestEmail: e.target.value })}
            placeholder="nom@exemple.com"
            required
            type="email"
            value={state.guestEmail}
          />
        </div>

        <div className="sm:col-span-2">
          <label
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="guest-eta"
          >
            Heure d'arrivée estimée
          </label>
          <select
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="guest-eta"
            onChange={(e) => onUpdate({ estimatedArrivalTime: e.target.value })}
            value={state.estimatedArrivalTime}
          >
            {ARRIVAL_TIMES.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-stone-600"
            htmlFor="guest-requests"
          >
            Demandes spéciales (facultatif)
          </label>
          <textarea
            className="w-full rounded-none border border-stone-300 bg-[#faf8f5] p-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
            id="guest-requests"
            onChange={(e) => onUpdate({ specialRequests: e.target.value })}
            placeholder="Numéro de vol pour la navette, préférence rez-de-jardin, régime alimentaire..."
            rows={3}
            value={state.specialRequests}
          />
        </div>
      </div>

      {error && (
        <p className="border-l-2 border-rose-600 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}

      <div className="flex items-center justify-between border-t border-stone-200 pt-5">
        <Button onClick={onBack} type="button" variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" />
          <span>Chambre</span>
        </Button>
        <Button type="submit" variant="terracotta">
          <span>Voir le récapitulatif</span>
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      </div>
    </form>
  )
}
