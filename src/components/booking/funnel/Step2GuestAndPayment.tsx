import { useState } from 'react'
import {
  AlertCircle,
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
    <form className="space-y-8" noValidate onSubmit={handleSubmit}>
      {/* 1. COORDONNÉES DU VOYAGEUR */}
      <section className="space-y-5">
        <div className="border-b border-stone-200 pb-6">
          <h2 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] text-balance sm:text-3xl">
            Vos coordonnées &amp; règlement
          </h2>
          <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[#57534e]">
            Aucun compte requis. Vos informations servent uniquement à vous
            transmettre votre code de suivi et préparer votre accueil à Dapoya.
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
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
              htmlFor="guest-name"
            >
              Nom et prénom *
            </label>
            <input
              autoComplete="name"
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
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
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
              htmlFor="guest-phone"
            >
              Téléphone / WhatsApp *
            </label>
            <input
              autoComplete="tel"
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] placeholder:text-[#57534e] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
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
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
              htmlFor="guest-email"
            >
              Adresse email *
            </label>
            <input
              autoComplete="email"
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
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
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
              htmlFor="guest-eta"
            >
              Heure d’arrivée estimée
            </label>
            <select
              className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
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
            className="inline-flex h-10 cursor-pointer items-center gap-2 text-xs font-medium text-[#57534e] transition-colors hover:text-[#181513] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]"
            onClick={() => setShowSpecialRequests((prev) => !prev)}
            type="button"
          >
            <MessageSquarePlus className="h-4 w-4 text-[#b45309]" />
            <span>Ajouter une demande spéciale (facultatif)</span>
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 transition-transform duration-200',
                showSpecialRequests && 'rotate-180',
              )}
            />
          </button>

          {showSpecialRequests && (
            <div className="mt-2">
              <textarea
                className="w-full rounded-none border border-stone-300 bg-[#faf8f5] p-3.5 text-sm text-[#181513] placeholder:text-[#57534e] transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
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
      </section>

      {/* 2. MODE DE RÈGLEMENT (filets fins + indicateur radio orthogonal 0px) */}
      <section className="space-y-4 border-t border-stone-200 pt-7">
        <div>
          <h3 className="font-serif text-xl font-normal text-[#181513]">
            Mode de règlement
          </h3>
          <p className="mt-1 max-w-[62ch] text-xs leading-relaxed text-[#57534e]">
            Règlement sur place à l’arrivée ou en ligne via Mobile Money et
            carte bancaire (aucune donnée bancaire stockée sur nos serveurs).
          </p>
        </div>

        <div className="divide-y divide-stone-200 border border-stone-200">
          {paymentOptions.map((opt) => {
            const Icon = opt.icon
            const isSelected = state.paymentChoice === opt.value
            return (
              <button
                aria-pressed={isSelected}
                className={cn(
                  'flex w-full cursor-pointer items-start gap-4 rounded-none p-4 text-left transition-colors focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#b45309] sm:p-5',
                  isSelected
                    ? 'bg-[#faf8f5]'
                    : 'bg-white hover:bg-[#fbf9f6]',
                )}
                key={opt.value}
                onClick={() => onUpdate({ paymentChoice: opt.value })}
                type="button"
              >
                {/* Indicateur radio orthogonal */}
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1 flex h-4 w-4 shrink-0 items-center justify-center border transition-colors',
                    isSelected
                      ? 'border-[#b45309] bg-[#b45309]'
                      : 'border-stone-400 bg-white',
                  )}
                >
                  {isSelected && <span className="h-1.5 w-1.5 bg-white" />}
                </span>

                <div
                  className={cn(
                    'mt-0.5 hidden h-9 w-9 shrink-0 items-center justify-center border sm:flex',
                    isSelected
                      ? 'border-[#181513] bg-[#181513] text-[#fcd34d]'
                      : 'border-stone-200 bg-[#faf8f5] text-[#57534e]',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-normal text-[#181513] sm:text-lg">
                        {opt.title}
                      </span>
                      <span className="border border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#57534e]">
                        {opt.badge}
                      </span>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-[#b45309]">
                      {opt.amountLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 max-w-[60ch] text-xs leading-relaxed text-[#57534e]">
                    {opt.description}
                  </p>
                  {opt.holdNote && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#92400e]">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#b45309]" />
                      <span>{opt.holdNote}</span>
                    </p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Rappel compact visible uniquement sur mobile (sur desktop la barre latérale porte déjà ce récap) */}
      <div className="flex items-start gap-3 border border-[#047857]/25 bg-emerald-50/70 p-4 text-xs text-emerald-950 lg:hidden">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" />
        <div>
          <strong className="font-semibold">
            Annulation gratuite jusqu’à {LWILI_HOTEL_CONFIG.freeCancelHours}h
            avant l’arrivée
          </strong>
          <p className="mt-0.5 text-[#181513]">
            Total TTC figé :{' '}
            <strong className="tabular-nums text-[#b45309]">
              {formatXof(quote.totalXof)}
            </strong>{' '}
            (≈ {Math.round(quote.totalXof / 655.957)} €) · sans frais cachés.
          </p>
        </div>
      </div>

      {activeError && (
        <div
          className="flex items-start gap-2.5 border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-[#9f1239]"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{activeError}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-3 border-t border-stone-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Button
          className="h-auto min-h-12 w-full max-w-full whitespace-normal px-5 py-3 text-center sm:w-auto sm:whitespace-nowrap"
          disabled={isSubmitting}
          onClick={onBack}
          type="button"
          variant="outline"
        >
          <ArrowLeft className="mr-2 h-4 w-4 shrink-0" />
          <span>Séjour &amp; chambre</span>
        </Button>

        <Button
          className="h-auto min-h-12 w-full max-w-full whitespace-normal px-5 py-3 text-center sm:w-auto sm:whitespace-nowrap sm:px-7"
          disabled={isSubmitting}
          type="submit"
          variant="terracotta"
        >
          <Lock className="mr-2 h-4 w-4 shrink-0" />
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
