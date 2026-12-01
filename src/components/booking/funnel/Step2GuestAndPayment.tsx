import { useState } from 'react'
import {
  ArrowLeft,
  Banknote,
  ChevronDown,
  Clock,
  CreditCard,
  Lock,
  MessageSquarePlus,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatXof, type PricingQuote } from '@/lib/booking/pricing'
import { LWILI_HOTEL_CONFIG } from '@/lib/booking/lwili-catalog'
import type { BookingFunnelState, PaymentChoice } from './types'

interface Step2GuestAndPaymentProps {
  state: BookingFunnelState
  quote: PricingQuote
  isSubmitting: boolean
  submitError: string | null
  onUpdate: (patch: Partial<BookingFunnelState>) => void
  onBack: () => void
  onConfirm: () => void
}

const ARRIVAL_TIMES = [
  '14:00 – 16:00',
  '16:00 – 18:00',
  '18:00 – 20:00',
  '20:00 – 22:00',
  'Après 22:00 (arrivée tardive)',
]

export function Step2GuestAndPayment({
  state,
  quote,
  isSubmitting,
  submitError,
  onUpdate,
  onBack,
  onConfirm,
}: Step2GuestAndPaymentProps) {
  const [validationError, setValidationError] = useState<string | null>(null)
  const [showSpecialRequests, setShowSpecialRequests] = useState(
    () => state.specialRequests.trim().length > 0,
  )

  const paymentOptions: Array<{
    value: PaymentChoice
    title: string
    badge: string
    amountLabel: string
    description: string
    icon: typeof Banknote
    holdNote?: string
  }> = [
    {
      value: 'pay_on_arrival',
      title: 'Payer à l’arrivée à la réception',
      badge: 'Sans avance',
      amountLabel: '0 FCFA maintenant',
      description:
        'Réservez sans avance bancaire. Règlement sur place en espèces (FCFA/EUR), Mobile Money ou carte au guichet.',
      icon: Banknote,
    },
    {
      value: 'online_deposit',
      title: `Acompte en ligne (${quote.depositPercent} %)`,
      badge: 'Mobile Money & Carte',
      amountLabel: `${formatXof(quote.depositRequiredXof)} maintenant`,
      description: `Orange Money, Moov Money, Visa ou Mastercard (via LigdiCash). Solde de ${formatXof(quote.balanceDueXof)} réglé à l’arrivée.`,
      icon: Smartphone,
      holdNote: `Chambre verrouillée pendant ${LWILI_HOTEL_CONFIG.holdDurationMinutes} minutes le temps du règlement sécurisé.`,
    },
    {
      value: 'online_full',
      title: 'Paiement intégral en ligne (100 %)',
      badge: 'Mobile Money & Carte',
      amountLabel: formatXof(quote.totalXof),
      description:
        'Orange Money, Moov Money, Visa ou Mastercard (via LigdiCash). Réglez l’intégralité à l’avance pour un check-in express à Dapoya.',
      icon: CreditCard,
      holdNote: `Verrouillage temporaire de ${LWILI_HOTEL_CONFIG.holdDurationMinutes} minutes pendant la validation du paiement.`,
    },
  ]

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (state.guestName.trim().length < 2) {
      setValidationError('Merci d’indiquer votre nom complet.')
      return
    }
    if (state.guestPhone.replace(/[^\d]/g, '').length < 8) {
      setValidationError(
        'Merci d’indiquer un numéro de téléphone WhatsApp valide (ex. +226 70 12 34 56).',
      )
      return
    }
    if (!state.guestEmail.trim() || !state.guestEmail.includes('@')) {
      setValidationError(
        'Merci d’indiquer une adresse email valide pour recevoir votre code.',
      )
      return
    }
    setValidationError(null)
    onConfirm()
  }

  const activeError = validationError || submitError

  return (
    <form className="space-y-7" noValidate onSubmit={handleSubmit}>
      {/* 1. COORDONNÉES DU VOYAGEUR */}
      <div className="space-y-5">
        <div>
          <h2 className="font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
            Vos coordonnées &amp; règlement
          </h2>
          <p className="mt-1.5 text-xs text-stone-600">
            Aucun compte requis. Vos coordonnées servent uniquement à vous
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
              onChange={(e) => {
                onUpdate({ guestName: e.target.value })
                setValidationError(null)
              }}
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
              onChange={(e) => {
                onUpdate({ guestPhone: e.target.value })
                setValidationError(null)
              }}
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
              onChange={(e) => {
                onUpdate({ guestEmail: e.target.value })
                setValidationError(null)
              }}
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
              Heure d’arrivée estimée
            </label>
            <select
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
              id="guest-eta"
              onChange={(e) =>
                onUpdate({ estimatedArrivalTime: e.target.value })
              }
              value={state.estimatedArrivalTime}
            >
              {ARRIVAL_TIMES.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Demandes spéciales en accordéon discret */}
        <div>
          <button
            aria-expanded={showSpecialRequests}
            className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-600 transition-colors hover:text-[#181513]"
            onClick={() => setShowSpecialRequests((prev) => !prev)}
            type="button"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-[#b45309]" />
            <span>Ajouter une demande spéciale (facultatif)</span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 transition-transform duration-200',
                showSpecialRequests && 'rotate-180',
              )}
            />
          </button>

          {showSpecialRequests && (
            <div className="mt-2.5">
              <textarea
                className="w-full rounded-none border border-stone-300 bg-[#faf8f5] p-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                id="guest-requests"
                onChange={(e) =>
                  onUpdate({ specialRequests: e.target.value })
                }
                placeholder="Numéro de vol pour la navette, préférence rez-de-jardin, régime alimentaire..."
                rows={3}
                value={state.specialRequests}
              />
            </div>
          )}
        </div>
      </div>

      {/* 2. MODE DE RÈGLEMENT */}
      <div className="space-y-3 border-t border-stone-200 pt-6">
        <div>
          <h3 className="font-serif text-xl font-normal text-[#181513]">
            Mode de règlement
          </h3>
          <p className="mt-1 text-xs text-stone-600">
            Paiement à l’arrivée ou règlement en ligne par Mobile Money et carte
            bancaire (aucune donnée de carte stockée sur nos serveurs).
          </p>
        </div>

        <div className="space-y-2.5">
          {paymentOptions.map((opt) => {
            const Icon = opt.icon
            const isSelected = state.paymentChoice === opt.value
            return (
              <button
                aria-pressed={isSelected}
                className={cn(
                  'flex w-full cursor-pointer items-start gap-3.5 rounded-none border p-4 text-left transition-colors',
                  isSelected
                    ? 'border-[#181513] bg-[#faf8f5] ring-1 ring-[#181513]'
                    : 'border-stone-200 bg-white hover:border-stone-400',
                )}
                key={opt.value}
                onClick={() => onUpdate({ paymentChoice: opt.value })}
                type="button"
              >
                <div
                  className={cn(
                    'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border',
                    isSelected
                      ? 'border-[#b45309] bg-[#b45309] text-white'
                      : 'border-stone-200 bg-[#faf8f5] text-stone-600',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>

                <div className="flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-normal text-[#181513] sm:text-lg">
                        {opt.title}
                      </span>
                      <span className="border border-stone-300 bg-white px-2 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.08em] text-stone-700">
                        {opt.badge}
                      </span>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-[#b45309]">
                      {opt.amountLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    {opt.description}
                  </p>
                  {opt.holdNote && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
                      <Clock className="h-3.5 w-3.5 text-[#b45309]" />
                      <span>{opt.holdNote}</span>
                    </p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Rappel annulation gratuite (mobile + réassurance finale) */}
      <div className="flex items-start gap-3 border border-emerald-700/20 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
        <div>
          <strong className="font-semibold">
            Annulation gratuite jusqu’à {LWILI_HOTEL_CONFIG.freeCancelHours}h
            avant l’arrivée
          </strong>
          <p className="mt-0.5 text-emerald-900/80">
            Total TTC figé :{' '}
            <strong className="tabular-nums">
              {formatXof(quote.totalXof)}
            </strong>{' '}
            (≈ {Math.round(quote.totalXof / 655.957)} €) · sans frais cachés.
          </p>
        </div>
      </div>

      {activeError && (
        <p className="border-l-2 border-rose-600 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {activeError}
        </p>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-3 border-t border-stone-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button
          disabled={isSubmitting}
          onClick={onBack}
          type="button"
          variant="outline"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          <span>Séjour &amp; chambre</span>
        </Button>

        <Button disabled={isSubmitting} type="submit" variant="terracotta">
          <Lock className="mr-2 h-4 w-4" />
          <span>
            {isSubmitting
              ? 'Verrouillage de la chambre...'
              : 'Confirmer ma réservation'}
          </span>
        </Button>
      </div>
    </form>
  )
}
