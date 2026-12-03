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
import { parseIsoDateUtc } from '@/lib/booking/dates'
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

function formatReadableDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: 'UTC',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(parseIsoDateUtc(iso))
  } catch {
    return iso
  }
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
    <div className="space-y-7">
      <div className="border border-[#047857]/30 bg-emerald-50/70 p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#047857] bg-[#047857] text-white">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] text-balance sm:text-3xl">
              Merci {result.guestName}, votre chambre est réservée
            </h2>
            <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[#181513]">
              Conservez précieusement votre code de suivi ci-dessous. Un email
              récapitulatif a été transmis vers{' '}
              <strong>{result.guestEmail}</strong> et notre réception a été
              alertée.
            </p>
          </div>
        </div>

        {/* Code de réservation mis en avant */}
        <div className="mt-6 flex flex-col justify-between gap-4 border border-[#181513] bg-white p-5 sm:flex-row sm:items-center">
          <div>
            <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-[#57534e]">
              Code de suivi de votre séjour
            </span>
            <span
              className="mt-1 block font-sans text-2xl font-bold tracking-[0.12em] tabular-nums text-[#181513]"
              data-testid="booking-confirmation-code"
            >
              {result.bookingCode}
            </span>
          </div>
          <Button
            className="h-11"
            onClick={handleCopyCode}
            size="sm"
            variant="outline"
          >
            {copied ? (
              <>
                <Check className="mr-1.5 h-4 w-4 text-[#047857]" />
                <span>Code copié</span>
              </>
            ) : (
              <>
                <Copy className="mr-1.5 h-4 w-4" />
                <span>Copier le code</span>
              </>
            )}
          </Button>
        </div>

        {result.holdExpiresAt && (
          <div className="mt-4 flex items-center gap-2.5 border border-amber-500/40 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <Clock className="h-4 w-4 shrink-0 text-[#b45309]" />
            <span>
              Chambre verrouillée pendant <strong>15 minutes</strong> le temps
              de finaliser votre règlement en ligne (
              <strong className="tabular-nums">
                {formatXof(result.depositRequiredXof)}
              </strong>
              ).
            </span>
          </div>
        )}
      </div>

      {/* Détails structurés */}
      <dl className="grid grid-cols-1 divide-y divide-stone-200 border border-stone-200 bg-white px-5 text-xs sm:grid-cols-2 sm:gap-x-8">
        <div className="flex justify-between py-3.5 sm:col-span-2">
          <dt className="text-[#57534e]">Hébergement attribué</dt>
          <dd className="font-semibold text-[#181513]">
            {result.roomTypeName} · Chambre {result.roomNumber}
          </dd>
        </div>
        <div className="flex justify-between py-3.5">
          <dt className="text-[#57534e]">Arrivée</dt>
          <dd className="font-semibold tabular-nums text-[#181513]">
            {formatReadableDate(result.checkIn)}
          </dd>
        </div>
        <div className="flex justify-between py-3.5">
          <dt className="text-[#57534e]">Départ</dt>
          <dd className="font-semibold tabular-nums text-[#181513]">
            {formatReadableDate(result.checkOut)}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3 py-3.5">
          <dt className="shrink-0 text-[#57534e]">Règlement choisi</dt>
          <dd className="text-right font-semibold text-[#181513]">
            {paymentLabel}
          </dd>
        </div>
        <div className="flex justify-between py-3.5">
          <dt className="text-[#57534e]">Montant total TTC</dt>
          <dd className="font-bold tabular-nums text-[#b45309]">
            {formatXof(result.totalXof)}
          </dd>
        </div>
      </dl>

      {/* Actions post-réservation */}
      <div className="flex flex-wrap gap-3">
        <Button
          asChild
          className="h-auto min-h-12 w-full max-w-full whitespace-normal px-4 py-3 text-center leading-snug sm:w-auto sm:whitespace-nowrap sm:px-6"
          variant="terracotta"
        >
          <a href={whatsAppHref} rel="noreferrer" target="_blank">
            <MessageCircle className="mr-2 h-4 w-4 shrink-0" />
            <span>Envoyer sur WhatsApp à la réception</span>
          </a>
        </Button>

        <Button
          asChild
          className="h-auto min-h-12 w-full max-w-full whitespace-normal px-5 py-3 text-center sm:w-auto sm:whitespace-nowrap"
          variant="default"
        >
          <Link
            search={{ code: result.bookingCode, contact: result.guestPhone }}
            to="/ma-reservation"
          >
            <Search className="mr-2 h-4 w-4 shrink-0" />
            <span>Suivre ma réservation</span>
          </Link>
        </Button>

        <Button
          className="h-auto min-h-12 w-full max-w-full whitespace-normal px-5 py-3 text-center sm:w-auto sm:whitespace-nowrap"
          onClick={onStartNewBooking}
          type="button"
          variant="outline"
        >
          Nouvelle réservation
        </Button>
      </div>
    </div>
  )
}
