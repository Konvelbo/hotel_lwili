import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MessageCircle,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatXof } from '@/lib/booking/pricing'
import {
  buildBookingWhatsAppMessage,
  buildWhatsAppUrl,
} from '@/lib/whatsapp'
import {
  PAYMENT_CHOICE_LABELS,
  type ConfirmedBookingResult,
} from './types'

interface Step3ConfirmationProps {
  result: ConfirmedBookingResult
  onStartNewBooking: () => void
}

export function Step3Confirmation({
  result,
  onStartNewBooking,
}: Step3ConfirmationProps) {
  const [copied, setCopied] = useState(false)

  const paymentLabel = PAYMENT_CHOICE_LABELS[result.paymentChoice]
  const whatsAppHref = buildWhatsAppUrl(
    buildBookingWhatsAppMessage({
      bookingCode: result.bookingCode,
      roomName: `${result.roomTypeName} (${result.roomNumber})`,
      checkIn: result.checkIn,
      checkOut: result.checkOut,
      nights: result.nights,
      adults: result.adults,
      children: result.children,
      guestName: result.guestName,
      totalXof: result.totalXof,
      paymentLabel,
    }),
  )

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(result.bookingCode)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div className="space-y-6">
      <div className="border border-emerald-700/25 bg-emerald-50/70 p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-emerald-700 bg-emerald-700 text-white">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-800">
              Réservation enregistrée
            </span>
            <h2 className="mt-1 font-serif text-2xl font-normal text-[#181513] sm:text-3xl">
              Merci {result.guestName}, votre chambre est réservée
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-stone-700">
              Conservez précieusement votre code ci-dessous. Un email
              récapitulatif a été programmé vers{' '}
              <strong>{result.guestEmail}</strong> et notre réception a été
              alertée.
            </p>
          </div>
        </div>

        {/* Code de réservation mis en avant */}
        <div className="mt-6 flex flex-col justify-between gap-3 border border-stone-300 bg-white p-4 sm:flex-row sm:items-center">
          <div>
            <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-stone-600">
              Votre code de réservation
            </span>
            <span
              className="mt-0.5 block font-sans text-2xl font-bold tracking-[0.12em] tabular-nums text-[#181513]"
              data-testid="booking-confirmation-code"
            >
              {result.bookingCode}
            </span>
          </div>
          <Button onClick={handleCopyCode} size="sm" variant="outline">
            {copied ? (
              <>
                <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-700" />
                <span>Code copié</span>
              </>
            ) : (
              <>
                <Copy className="mr-1.5 h-3.5 w-3.5" />
                <span>Copier le code</span>
              </>
            )}
          </Button>
        </div>

        {result.holdExpiresAt && (
          <div className="mt-4 flex items-center gap-2 border border-amber-500/30 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
            <Clock className="h-4 w-4 shrink-0 text-[#b45309]" />
            <span>
              Chambre verrouillée pendant <strong>15 minutes</strong> le temps
              de finaliser votre règlement en ligne (
              {formatXof(result.depositRequiredXof)}).
            </span>
          </div>
        )}
      </div>

      {/* Détails compacts */}
      <div className="grid grid-cols-1 gap-3 border border-stone-200 bg-white p-5 text-xs sm:grid-cols-2">
        <div className="flex justify-between border-b border-stone-100 pb-2 sm:col-span-2">
          <span className="text-stone-500">Hébergement attribué</span>
          <strong className="text-[#181513]">
            {result.roomTypeName} · Chambre {result.roomNumber}
          </strong>
        </div>
        <div className="flex justify-between border-b border-stone-100 pb-2">
          <span className="text-stone-500">Arrivée</span>
          <strong className="tabular-nums text-[#181513]">
            {result.checkIn}
          </strong>
        </div>
        <div className="flex justify-between border-b border-stone-100 pb-2">
          <span className="text-stone-500">Départ</span>
          <strong className="tabular-nums text-[#181513]">
            {result.checkOut}
          </strong>
        </div>
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-2">
          <span className="shrink-0 text-stone-500">Règlement choisi</span>
          <strong className="text-right text-[#181513]">{paymentLabel}</strong>
        </div>
        <div className="flex justify-between border-b border-stone-100 pb-2">
          <span className="text-stone-500">Montant total TTC</span>
          <strong className="tabular-nums text-[#b45309]">
            {formatXof(result.totalXof)}
          </strong>
        </div>
      </div>

      {/* Actions post-réservation */}
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="terracotta">
          <a href={whatsAppHref} rel="noreferrer" target="_blank">
            <MessageCircle className="mr-2 h-4 w-4" />
            <span>Envoyer sur WhatsApp à la réception</span>
          </a>
        </Button>

        <Button asChild variant="default">
          <Link
            search={{ code: result.bookingCode, contact: result.guestPhone }}
            to="/ma-reservation"
          >
            <Search className="mr-2 h-4 w-4" />
            <span>Accéder à « Ma réservation »</span>
          </Link>
        </Button>

        <Button onClick={onStartNewBooking} type="button" variant="outline">
          Nouvelle réservation
        </Button>
      </div>
    </div>
  )
}
