import { useEffect, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Loader2,
  Mail,
  Send,
  Tag,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { formatXof } from '@/lib/booking/pricing'
import { adminStoreActions, useAdminStore } from '@/lib/admin/admin-store'
import { formatUserError } from '@/lib/format-error'
import {
  PAYMENT_METHOD_LABELS_FR,
  type AdminPaymentRecord,
  type ManualPaymentMethod,
} from '@/lib/admin/types'

export const Route = createFileRoute('/$portalSlug/admin/paiements')({
  component: AdminPaiementsPage,
})

function formatFrDateTime(ts: number | undefined): string {
  if (!ts) return '—'
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toISOString().slice(0, 16)
  }
}

async function triggerDirectPdfDownload(url: string, filename: string) {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const blob = await res.blob()
    const blobUrl = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2500)
  } catch {
    // Fallback sécurisé vers ouverture directe si CORS/navigateur bloque blob
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}

function AdminPaiementsPage() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const payableBookings = store.bookings.filter(
    (b) => b.status !== 'cancelled' && b.status !== 'expired',
  )

  const [selectedBookingId, setSelectedBookingId] = useState(
    payableBookings[0]?.id ?? '',
  )
  const [amountInput, setAmountInput] = useState(() => {
    const first = payableBookings[0]
    return first ? String(Math.max(0, first.totalXof - first.amountPaidXof)) : ''
  })
  const [method, setMethod] = useState<ManualPaymentMethod>('cash')
  const [note, setNote] = useState('')
  const [overrideEmail, setOverrideEmail] = useState('')

  // Mentions DGI avancées (facultatives, repliées par défaut)
  const [showDgiDetails, setShowDgiDetails] = useState(false)
  const [stickerNumber, setStickerNumber] = useState('')
  const [customerCompany, setCustomerCompany] = useState('')
  const [customerIfu, setCustomerIfu] = useState('')
  const [customerRccm, setCustomerRccm] = useState('')
  const [customerAddress, setCustomerAddress] = useState('')

  // États actions & sélection de facture pour envoi manuel / sticker
  const [submittingMode, setSubmittingMode] = useState<
    'send' | 'manual' | null
  >(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null)
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  // Panneau de détail / modification DGI ou envoi manuel sur une facture existante
  const [activeInvoiceId, setActiveInvoiceId] = useState<string | null>(null)
  const [manualEmailDraft, setManualEmailDraft] = useState('')
  const [stickerDraft, setStickerDraft] = useState('')
  const [companyDraft, setCompanyDraft] = useState('')
  const [ifuDraft, setIfuDraft] = useState('')
  const [rccmDraft, setRccmDraft] = useState('')
  const [addressDraft, setAddressDraft] = useState('')

  // Synchronise la réservation sélectionnée dès que Convex charge les réservations
  useEffect(() => {
    if (payableBookings.length === 0) return
    const exists = payableBookings.some((b) => b.id === selectedBookingId)
    if (!exists) {
      const first = payableBookings[0]
      setSelectedBookingId(first.id)
      setAmountInput(String(Math.max(0, first.totalXof - first.amountPaidXof)))
    }
  }, [payableBookings, selectedBookingId])

  const selectedBooking = payableBookings.find(
    (b) => b.id === selectedBookingId,
  )
  const selectedBalanceXof = selectedBooking
    ? Math.max(0, selectedBooking.totalXof - selectedBooking.amountPaidXof)
    : 0
  const deposit30Xof = selectedBooking
    ? Math.round((selectedBooking.totalXof * (store.depositPercent || 30)) / 100)
    : 0

  const activeInvoice: AdminPaymentRecord | null =
    store.payments.find((p) => p.id === activeInvoiceId) ?? null

  const openInvoicePanel = (payment: AdminPaymentRecord) => {
    setActiveInvoiceId(payment.id)
    setManualEmailDraft(payment.invoiceEmailSentTo || payment.guestEmail || '')
    setStickerDraft(payment.invoiceStickerNumber || '')
    setCompanyDraft(payment.invoiceCustomerCompany || '')
    setIfuDraft(payment.invoiceCustomerIfu || '')
    setRccmDraft(payment.invoiceCustomerRccm || '')
    setAddressDraft(payment.invoiceCustomerAddress || '')
  }

  const handleBookingSelect = (bookingId: string) => {
    setSelectedBookingId(bookingId)
    setFormError(null)
    const found = payableBookings.find((b) => b.id === bookingId)
    if (found) {
      setAmountInput(String(Math.max(0, found.totalXof - found.amountPaidXof)))
      setOverrideEmail('')
    }
  }

  const handleConfirmPayment = async (sendInvoiceEmail: boolean) => {
    setFormError(null)
    setFeedbackNotice(null)

    if (!selectedBookingId || !selectedBooking) {
      setFormError('Veuillez sélectionner une réservation à encaisser.')
      return
    }

    const parsedAmount = Math.round(Number(amountInput))
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError(
        'Veuillez saisir un montant entier positif en FCFA (ex. 319600).',
      )
      return
    }

    const effectiveEmail = (
      overrideEmail.trim() ||
      selectedBooking.guestEmail ||
      ''
    ).trim()

    if (sendInvoiceEmail && (!effectiveEmail || !effectiveEmail.includes('@'))) {
      setFormError(
        'Aucun email client valide sur ce dossier. Renseignez une adresse email ci-dessous ou cliquez sur « Confirmer sans envoyer ».',
      )
      return
    }

    setSubmittingMode(sendInvoiceEmail ? 'send' : 'manual')
    try {
      const rec = await adminStoreActions.recordManualPayment({
        bookingId: selectedBookingId,
        amountXof: parsedAmount,
        method,
        note,
        sendInvoiceEmail,
        overrideRecipientEmail: overrideEmail.trim() || undefined,
        stickerNumber: stickerNumber.trim() || undefined,
        customerCompany: customerCompany.trim() || undefined,
        customerIfu: customerIfu.trim() || undefined,
        customerRccm: customerRccm.trim() || undefined,
        customerAddress: customerAddress.trim() || undefined,
      })

      setNote('')
      setStickerNumber('')
      setOverrideEmail('')
      setActiveInvoiceId(rec.id)
      setManualEmailDraft(effectiveEmail)
      setStickerDraft(stickerNumber.trim())
      setCompanyDraft(customerCompany.trim())
      setIfuDraft(customerIfu.trim())
      setRccmDraft(customerRccm.trim())
      setAddressDraft(customerAddress.trim())

      const nextBalance = Math.max(0, selectedBalanceXof - parsedAmount)
      setAmountInput(String(nextBalance))

      setFeedbackNotice(
        sendInvoiceEmail
          ? `Paiement confirmé (${rec.invoiceNumber ?? rec.receiptNumber} · ${formatXof(rec.amountXof)}). Facture PDF DGI générée et envoi programmé vers ${effectiveEmail}.`
          : `Paiement confirmé (${rec.invoiceNumber ?? rec.receiptNumber} · ${formatXof(rec.amountXof)}). Facture PDF DGI générée et prête au téléchargement ou à l’envoi manuel.`,
      )
    } catch (err) {
      setFormError(
        formatUserError(err, 'Impossible d’enregistrer cet encaissement.'),
      )
    } finally {
      setSubmittingMode(null)
    }
  }

  const handleDownloadPdf = async (payment: AdminPaymentRecord) => {
    if (!payment.invoicePdfUrl) return
    setDownloadingId(payment.id)
    try {
      const safeNum = (payment.invoiceNumber || payment.receiptNumber).replace(
        /[^A-Za-z0-9-_]/g,
        '',
      )
      await triggerDirectPdfDownload(
        payment.invoicePdfUrl,
        `Facture-${safeNum}-${payment.bookingCode}.pdf`,
      )
    } finally {
      setDownloadingId(null)
    }
  }

  const handleManualSendEmail = async (
    payment: AdminPaymentRecord,
    customEmail?: string,
  ) => {
    const recipient = (customEmail ?? payment.guestEmail ?? '').trim()
    if (!recipient || !recipient.includes('@')) {
      openInvoicePanel(payment)
      setFormError(
        'Renseignez l’adresse email du client dans le panneau Facture ci-dessous avant d’envoyer.',
      )
      return
    }
    setFormError(null)
    setBusyPaymentId(payment.id)
    try {
      await adminStoreActions.sendPaymentInvoiceByEmail({
        paymentId: payment.id,
        recipientEmail: recipient,
      })
      setFeedbackNotice(
        `Envoi de la facture PDF ${payment.invoiceNumber ?? payment.receiptNumber} lancé vers ${recipient}.`,
      )
    } catch (err) {
      setFormError(
        formatUserError(
          err,
          'Impossible d’envoyer cette facture par email.',
        ),
      )
    } finally {
      setBusyPaymentId(null)
    }
  }

  const handleSaveDgiMetadata = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeInvoice) return
    setFormError(null)
    setBusyPaymentId(activeInvoice.id)
    try {
      await adminStoreActions.updatePaymentInvoiceMetadata({
        paymentId: activeInvoice.id,
        stickerNumber: stickerDraft.trim() || undefined,
        customerCompany: companyDraft.trim() || undefined,
        customerIfu: ifuDraft.trim() || undefined,
        customerRccm: rccmDraft.trim() || undefined,
        customerAddress: addressDraft.trim() || undefined,
      })
      setFeedbackNotice(
        `Mentions DGI mises à jour sur ${activeInvoice.invoiceNumber ?? activeInvoice.receiptNumber}. Le PDF a été régénéré.`,
      )
    } catch (err) {
      setFormError(
        formatUserError(
          err,
          'Impossible de mettre à jour les mentions DGI.',
        ),
      )
    } finally {
      setBusyPaymentId(null)
    }
  }

  const totalCollectedXof = store.payments.reduce(
    (sum, p) => sum + p.amountXof,
    0,
  )

  return (
    <div className="space-y-8">
      {/* En-tête sobre sans kicker (fil d'Ariane + titre Lora + KPI caisse) */}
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
            <span className="font-medium text-[#181513]">
              Paiements &amp; Factures DGI
            </span>
          </nav>
          <h1 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] sm:text-3xl">
            Paiements, acomptes &amp; factures PDF
          </h1>
          <p className="mt-1.5 max-w-[68ch] text-sm leading-relaxed text-[#57534e]">
            Confirmez les paiements au guichet, générez automatiquement une
            facture A4 conforme aux mentions DGI Burkina Faso (Art. 564 CGI),
            téléchargez le PDF ou envoyez-le directement par email au client.
          </p>
        </div>

        <div className="border border-stone-200 bg-white px-5 py-3 text-left sm:text-right">
          <span className="block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]">
            Total encaissé
          </span>
          <strong className="mt-0.5 block text-xl font-bold tabular-nums text-[#047857]">
            {formatXof(totalCollectedXof)}
          </strong>
        </div>
      </div>

      {formError && (
        <div
          className="flex items-start gap-2.5 border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-[#9f1239]"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {feedbackNotice && (
        <div className="flex items-center justify-between gap-3 border border-[#047857]/30 bg-emerald-50 px-4 py-3 text-xs text-emerald-950">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#047857]" />
            <span>{feedbackNotice}</span>
          </div>
          <button
            className="cursor-pointer font-medium underline hover:text-[#181513]"
            onClick={() => setFeedbackNotice(null)}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* COLONNE GAUCHE : Formulaire d'encaissement caisse + 2 boutons au choix */}
        <section className="space-y-5 border border-stone-200 bg-white p-4 sm:p-6 xl:col-span-5">
          <div className="border-b border-stone-200 pb-4">
            <h2 className="font-serif text-xl font-normal text-[#181513]">
              Confirmer un paiement à la caisse
            </h2>
            <p className="mt-1 text-xs text-[#57534e]">
              Un numéro de facture séquentiel ininterrompu et un PDF A4 DGI sont
              générés automatiquement à chaque confirmation.
            </p>
          </div>

          {payableBookings.length === 0 ? (
            <div className="border border-stone-200 bg-[#faf8f5] p-6 text-center text-sm text-[#57534e]">
              Aucune réservation active à encaisser pour le moment.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
                  htmlFor="pay-booking-select"
                >
                  Réservation à encaisser
                </label>
                <select
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  id="pay-booking-select"
                  onChange={(e) => handleBookingSelect(e.target.value)}
                  value={selectedBookingId}
                >
                  {payableBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bookingCode} · {b.guestName} (Solde :{' '}
                      {formatXof(Math.max(0, b.totalXof - b.amountPaidXof))})
                    </option>
                  ))}
                </select>
                {selectedBooking && (
                  <p className="mt-1.5 text-xs text-[#57534e] tabular-nums">
                    Total séjour :{' '}
                    <strong className="text-[#181513]">
                      {formatXof(selectedBooking.totalXof)}
                    </strong>{' '}
                    · Déjà payé :{' '}
                    <strong className="text-[#047857]">
                      {formatXof(selectedBooking.amountPaidXof)}
                    </strong>{' '}
                    · Email client :{' '}
                    <strong className="text-[#181513]">
                      {selectedBooking.guestEmail || 'non renseigné'}
                    </strong>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label
                    className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
                    htmlFor="pay-amount-xof"
                  >
                    Montant encaissé (FCFA) *
                  </label>
                  <input
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm font-semibold tabular-nums text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="pay-amount-xof"
                    inputMode="numeric"
                    min={1}
                    onChange={(e) => {
                      setAmountInput(e.target.value)
                      setFormError(null)
                    }}
                    placeholder="Ex : 319600"
                    required
                    step={1}
                    type="number"
                    value={amountInput}
                  />
                  {selectedBooking && selectedBalanceXof > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        className="cursor-pointer border border-stone-300 bg-[#faf8f5] px-2 py-1 text-[11px] font-medium text-[#181513] hover:border-[#181513] hover:bg-white tabular-nums"
                        onClick={() =>
                          setAmountInput(String(selectedBalanceXof))
                        }
                        type="button"
                      >
                        Solde ({formatXof(selectedBalanceXof)})
                      </button>
                      {deposit30Xof > 0 && deposit30Xof < selectedBalanceXof && (
                        <button
                          className="cursor-pointer border border-stone-300 bg-[#faf8f5] px-2 py-1 text-[11px] font-medium text-[#181513] hover:border-[#181513] hover:bg-white tabular-nums"
                          onClick={() => setAmountInput(String(deposit30Xof))}
                          type="button"
                        >
                          Acompte {store.depositPercent || 30}% (
                          {formatXof(deposit30Xof)})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label
                    className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
                    htmlFor="pay-method"
                  >
                    Moyen de règlement
                  </label>
                  <select
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="pay-method"
                    onChange={(e) =>
                      setMethod(e.target.value as ManualPaymentMethod)
                    }
                    value={method}
                  >
                    {(
                      Object.keys(
                        PAYMENT_METHOD_LABELS_FR,
                      ) as ManualPaymentMethod[]
                    ).map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_METHOD_LABELS_FR[m]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
                  htmlFor="pay-note"
                >
                  Référence transaction / Note caisse (facultatif)
                </label>
                <input
                  className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                  id="pay-note"
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Réf. Orange Money, reçu TPE, caisse..."
                  type="text"
                  value={note}
                />
              </div>

              {selectedBooking && !selectedBooking.guestEmail && (
                <div>
                  <label
                    className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
                    htmlFor="pay-override-email"
                  >
                    Email client pour l’envoi de la facture (facultatif)
                  </label>
                  <input
                    className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="pay-override-email"
                    onChange={(e) => setOverrideEmail(e.target.value)}
                    placeholder="client@exemple.com"
                    type="email"
                    value={overrideEmail}
                  />
                </div>
              )}

              {/* Accordéon mentions DGI avancées (Client pro IFU/RCCM & Sticker DGI) */}
              <div className="border border-stone-200 bg-[#faf8f5]">
                <button
                  aria-expanded={showDgiDetails}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-[#181513] hover:bg-stone-100"
                  onClick={() => setShowDgiDetails((prev) => !prev)}
                  type="button"
                >
                  <span className="inline-flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#b45309]" />
                    <span>
                      Client pro (IFU / RCCM) &amp; N° Sticker DGI (facultatif)
                    </span>
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-[#57534e] transition-transform duration-200',
                      showDgiDetails && 'rotate-180',
                    )}
                  />
                </button>

                {showDgiDetails && (
                  <div className="grid grid-cols-1 gap-3 border-t border-stone-200 bg-white p-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534e]">
                        N° Sticker DGI (si déjà apposé)
                      </label>
                      <input
                        className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 font-mono text-xs text-[#181513]"
                        onChange={(e) => setStickerNumber(e.target.value)}
                        placeholder="Ex : BF-DGI-2026-004812"
                        type="text"
                        value={stickerNumber}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534e]">
                        Raison sociale / Entreprise / ONG
                      </label>
                      <input
                        className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513]"
                        onChange={(e) => setCustomerCompany(e.target.value)}
                        placeholder="Ex : Société Faso Consult SARL"
                        type="text"
                        value={customerCompany}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534e]">
                        IFU client
                      </label>
                      <input
                        className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513]"
                        onChange={(e) => setCustomerIfu(e.target.value)}
                        placeholder="Ex : 00145892K"
                        type="text"
                        value={customerIfu}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534e]">
                        RCCM client
                      </label>
                      <input
                        className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513]"
                        onChange={(e) => setCustomerRccm(e.target.value)}
                        placeholder="Ex : BF OUA 2022 B 1234"
                        type="text"
                        value={customerRccm}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534e]">
                        Adresse / Boîte postale client
                      </label>
                      <input
                        className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513]"
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="Ex : 01 BP 4512 Ouagadougou 01"
                        type="text"
                        value={customerAddress}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* LES 2 BOUTONS DE CONFIRMATION AU CHOIX */}
              <div className="space-y-2.5 border-t border-stone-200 pt-4">
                <Button
                  className="h-auto min-h-[48px] w-full whitespace-normal py-2.5 text-center leading-snug"
                  disabled={submittingMode !== null}
                  onClick={() => void handleConfirmPayment(true)}
                  type="button"
                  variant="terracotta"
                >
                  {submittingMode === 'send' ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" />
                      <span>Génération PDF &amp; envoi...</span>
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4 shrink-0" />
                      <span>Confirmer &amp; envoyer la facture par mail</span>
                    </>
                  )}
                </Button>

                <Button
                  className="h-auto min-h-[44px] w-full whitespace-normal py-2.5 text-center leading-snug"
                  disabled={submittingMode !== null}
                  onClick={() => void handleConfirmPayment(false)}
                  type="button"
                  variant="outline"
                >
                  {submittingMode === 'manual' ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" />
                      <span>Génération de la facture PDF...</span>
                    </>
                  ) : (
                    <>
                      <FileCheck2 className="mr-2 h-4 w-4 shrink-0" />
                      <span>Confirmer sans envoyer (envoi manuel)</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* COLONNE DROITE : Historique des factures PDF normalisées & actions directes */}
        <section className="space-y-5 xl:col-span-7">
          <div className="border border-stone-200 bg-white">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-[#b45309]" />
                <h2 className="font-serif text-xl font-normal text-[#181513]">
                  Factures normalisées ({store.payments.length})
                </h2>
              </div>
              <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534e]">
                Format A4 · Norme DGI
              </span>
            </div>

            {store.payments.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-[#57534e]">
                Aucune facture émise pour le moment. Confirmez un paiement à
                gauche pour générer la première facture normalisée PDF.
              </div>
            ) : (
              <>
                {/* Cartes empilées sur mobile (< md) */}
                <div className="divide-y divide-stone-200 md:hidden">
                  {store.payments.map((p) => {
                    const invNum = p.invoiceNumber || p.receiptNumber
                    const isPdfReady = Boolean(p.invoicePdfUrl)
                    const isSending =
                      busyPaymentId === p.id ||
                      p.invoiceEmailStatus === 'queued'
                    const isSelectedRow = activeInvoiceId === p.id

                    return (
                      <article
                        className={cn(
                          'space-y-3 p-4 text-xs',
                          isSelectedRow && 'bg-[#faf8f5]',
                        )}
                        key={p.id}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <strong className="block font-semibold tabular-nums text-[#181513]">
                              {invNum}
                            </strong>
                            <span className="text-xs tabular-nums text-[#57534e]">
                              {formatFrDateTime(p.paidAt)}
                            </span>
                          </div>
                          <div className="shrink-0 text-right">
                            <strong className="block text-sm font-bold tabular-nums text-[#047857]">
                              {formatXof(p.amountXof)}
                            </strong>
                            {p.invoiceEmailStatus === 'sent' ? (
                              <span className="mt-1 inline-flex items-center gap-1 border border-[#047857]/30 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-[#047857]">
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Envoyée</span>
                              </span>
                            ) : p.invoiceEmailStatus === 'queued' ? (
                              <span className="mt-1 inline-flex items-center gap-1 border border-amber-400/50 bg-amber-50 px-2 py-0.5 text-xs font-medium text-[#92400e]">
                                <Clock className="h-3 w-3" />
                                <span>Envoi…</span>
                              </span>
                            ) : p.invoiceEmailStatus === 'failed' ? (
                              <span className="mt-1 inline-flex items-center gap-1 border border-rose-300 bg-rose-50 px-2 py-0.5 text-xs font-medium text-[#9f1239]">
                                <AlertCircle className="h-3 w-3" />
                                <span>Échec</span>
                              </span>
                            ) : (
                              <span className="mt-1 inline-flex items-center gap-1 border border-stone-300 bg-[#faf8f5] px-2 py-0.5 text-xs font-medium text-[#57534e]">
                                Non envoyée
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="border-t border-stone-100 pt-2">
                          <p className="font-medium text-[#181513]">
                            {p.bookingCode} · {p.guestName}
                          </p>
                          <p className="mt-0.5 break-all text-xs text-[#57534e]">
                            {PAYMENT_METHOD_LABELS_FR[p.method]}
                            {p.guestEmail ? ` · ${p.guestEmail}` : ''}
                          </p>
                          {p.invoiceStickerNumber && (
                            <span className="mt-1.5 inline-flex items-center gap-1 border border-stone-300 bg-white px-1.5 py-0.5 font-mono text-xs text-[#181513]">
                              <Tag className="h-3 w-3 text-[#b45309]" />
                              {p.invoiceStickerNumber}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-1">
                          <button
                            className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 border border-[#181513] bg-[#181513] px-2 text-xs font-medium uppercase tracking-[0.06em] text-white transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
                            disabled={!isPdfReady || downloadingId === p.id}
                            onClick={() => void handleDownloadPdf(p)}
                            type="button"
                          >
                            {downloadingId === p.id || !isPdfReady ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            <span>PDF</span>
                          </button>
                          <button
                            className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 border border-[#b45309] bg-white px-2 text-xs font-medium uppercase tracking-[0.06em] text-[#b45309] transition-colors hover:bg-[#b45309] hover:text-white disabled:opacity-50"
                            disabled={isSending}
                            onClick={() => void handleManualSendEmail(p)}
                            type="button"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>
                              {p.invoiceEmailStatus === 'sent'
                                ? 'Renvoyer'
                                : 'Envoyer'}
                            </span>
                          </button>
                          <button
                            className="inline-flex h-10 cursor-pointer items-center justify-center border border-stone-300 bg-white px-2 text-xs font-medium text-[#57534e] hover:border-[#181513] hover:text-[#181513]"
                            onClick={() => openInvoicePanel(p)}
                            type="button"
                          >
                            DGI
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>

                {/* Tableau desktop (>= md) */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead className="border-b border-stone-200 bg-[#fbf9f6] text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                    <tr>
                      <th className="px-4 py-3.5">Facture</th>
                      <th className="px-4 py-3.5">Dossier &amp; Client</th>
                      <th className="px-4 py-3.5">Montant</th>
                      <th className="px-4 py-3.5">Email client</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {store.payments.map((p) => {
                      const invNum = p.invoiceNumber || p.receiptNumber
                      const isPdfReady = Boolean(p.invoicePdfUrl)
                      const isSending =
                        busyPaymentId === p.id ||
                        p.invoiceEmailStatus === 'queued'
                      const isSelectedRow = activeInvoiceId === p.id

                      return (
                        <tr
                          className={cn(
                            'transition-colors hover:bg-[#faf8f5]',
                            isSelectedRow && 'bg-[#faf8f5]',
                          )}
                          key={p.id}
                        >
                          <td className="px-4 py-3.5">
                            <strong className="block font-semibold tabular-nums text-[#181513]">
                              {invNum}
                            </strong>
                            <span className="text-[11px] text-[#57534e] tabular-nums">
                              {formatFrDateTime(p.paidAt)}
                            </span>
                            {p.invoiceStickerNumber && (
                              <span className="mt-1 inline-flex items-center gap-1 border border-stone-300 bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#181513]">
                                <Tag className="h-2.5 w-2.5 text-[#b45309]" />
                                {p.invoiceStickerNumber}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <strong className="block text-[#181513]">
                              {p.bookingCode} · {p.guestName}
                            </strong>
                            <span className="block text-[11px] text-[#57534e]">
                              {PAYMENT_METHOD_LABELS_FR[p.method]}
                              {p.guestEmail ? ` · ${p.guestEmail}` : ''}
                            </span>
                          </td>

                          <td className="px-4 py-3.5 font-semibold tabular-nums text-[#047857]">
                            {formatXof(p.amountXof)}
                          </td>

                          <td className="px-4 py-3.5">
                            {p.invoiceEmailStatus === 'sent' ? (
                              <span className="inline-flex items-center gap-1 border border-[#047857]/30 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-[#047857]">
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Envoyée</span>
                              </span>
                            ) : p.invoiceEmailStatus === 'queued' ? (
                              <span className="inline-flex items-center gap-1 border border-amber-400/50 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-[#92400e]">
                                <Clock className="h-3 w-3" />
                                <span>Envoi…</span>
                              </span>
                            ) : p.invoiceEmailStatus === 'failed' ? (
                              <span
                                className="inline-flex items-center gap-1 border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-[#9f1239]"
                                title={p.invoiceEmailError || 'Échec d’envoi'}
                              >
                                <AlertCircle className="h-3 w-3" />
                                <span>Échec</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 border border-stone-300 bg-[#faf8f5] px-2 py-0.5 text-[11px] font-medium text-[#57534e]">
                                <span>Non envoyée</span>
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-[#181513] bg-[#181513] px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-white transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
                                disabled={!isPdfReady || downloadingId === p.id}
                                onClick={() => void handleDownloadPdf(p)}
                                title={
                                  isPdfReady
                                    ? 'Télécharger la facture normalisée PDF'
                                    : 'Génération du PDF en cours...'
                                }
                                type="button"
                              >
                                {downloadingId === p.id || !isPdfReady ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Download className="h-3.5 w-3.5" />
                                )}
                                <span>PDF</span>
                              </button>

                              <button
                                className="inline-flex h-9 cursor-pointer items-center gap-1.5 border border-[#b45309] bg-white px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#b45309] transition-colors hover:bg-[#b45309] hover:text-white disabled:opacity-50"
                                disabled={isSending}
                                onClick={() => void handleManualSendEmail(p)}
                                title="Envoyer la facture PDF par email au client"
                                type="button"
                              >
                                <Mail className="h-3.5 w-3.5" />
                                <span>
                                  {p.invoiceEmailStatus === 'sent'
                                    ? 'Renvoyer'
                                    : 'Envoyer'}
                                </span>
                              </button>

                              <button
                                className="inline-flex h-9 cursor-pointer items-center border border-stone-300 bg-white px-2.5 text-[11px] font-medium text-[#57534e] hover:border-[#181513] hover:text-[#181513]"
                                onClick={() => openInvoicePanel(p)}
                                title="Options DGI / Sticker / Email manuel"
                                type="button"
                              >
                                DGI
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                </div>
              </>
            )}
          </div>

          {/* Panneau détaillé de la facture sélectionnée (aperçu, envoi email personnalisé, N° Sticker DGI) */}
          {activeInvoice && (
            <div className="space-y-5 border border-[#181513] bg-white p-4 sm:p-6">
              <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-4 sm:flex-row sm:items-start">
                <div>
                  <h3 className="font-serif text-2xl font-normal text-[#181513]">
                    Facture{' '}
                    {activeInvoice.invoiceNumber || activeInvoice.receiptNumber}
                  </h3>
                  <p className="mt-1 text-xs text-[#57534e] tabular-nums">
                    Dossier <strong>{activeInvoice.bookingCode}</strong> ·{' '}
                    {activeInvoice.guestName} ·{' '}
                    <strong className="text-[#047857]">
                      {formatXof(activeInvoice.amountXof)}
                    </strong>{' '}
                    ({PAYMENT_METHOD_LABELS_FR[activeInvoice.method]})
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeInvoice.invoicePdfUrl ? (
                    <>
                      <Button
                        className="h-10"
                        onClick={() => void handleDownloadPdf(activeInvoice)}
                        size="sm"
                        type="button"
                        variant="default"
                      >
                        <Download className="mr-1.5 h-3.5 w-3.5" />
                        <span>Télécharger PDF</span>
                      </Button>
                      <Button
                        asChild
                        className="h-10"
                        size="sm"
                        variant="outline"
                      >
                        <a
                          href={activeInvoice.invoicePdfUrl}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                          <span>Ouvrir / Imprimer</span>
                        </a>
                      </Button>
                    </>
                  ) : (
                    <span className="inline-flex h-10 items-center gap-2 border border-stone-200 bg-[#faf8f5] px-3 text-xs text-[#57534e]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#b45309]" />
                      <span>Génération PDF en cours...</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Envoi manuel vers une adresse email précise */}
              <div className="space-y-2 border-b border-stone-200 pb-5">
                <label
                  className="block text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]"
                  htmlFor="manual-send-email-input"
                >
                  Envoi manuel de la facture PDF par email
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    className="h-11 flex-1 rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id="manual-send-email-input"
                    onChange={(e) => setManualEmailDraft(e.target.value)}
                    placeholder="adresse-client@exemple.com"
                    type="email"
                    value={manualEmailDraft}
                  />
                  <Button
                    className="h-11 shrink-0"
                    disabled={busyPaymentId === activeInvoice.id}
                    onClick={() =>
                      void handleManualSendEmail(
                        activeInvoice,
                        manualEmailDraft,
                      )
                    }
                    type="button"
                    variant="terracotta"
                  >
                    <Send className="mr-1.5 h-4 w-4" />
                    <span>Envoyer le PDF maintenant</span>
                  </Button>
                </div>
                {activeInvoice.invoiceEmailStatus === 'sent' && (
                  <p className="text-xs text-[#047857]">
                    Dernier envoi réussi le{' '}
                    {formatFrDateTime(activeInvoice.invoiceEmailSentAt)} à{' '}
                    <strong>{activeInvoice.invoiceEmailSentTo}</strong>.
                  </p>
                )}
                {activeInvoice.invoiceEmailStatus === 'failed' &&
                  activeInvoice.invoiceEmailError && (
                    <p className="text-xs text-[#9f1239]">
                      Dernière erreur : {activeInvoice.invoiceEmailError}
                    </p>
                  )}
              </div>

              {/* Report N° Sticker DGI / Mentions client professionnel */}
              <form className="space-y-3" onSubmit={handleSaveDgiMetadata}>
                <p className="text-[11px] font-medium uppercase tracking-[0.11em] text-[#57534e]">
                  Mentions DGI (N° Sticker &amp; Client professionnel) — régénère
                  le PDF
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#57534e]">
                      N° Sticker DGI (report sur duplicata)
                    </label>
                    <input
                      className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 font-mono text-xs text-[#181513]"
                      onChange={(e) => setStickerDraft(e.target.value)}
                      placeholder="Ex : BF-DGI-2026-004812"
                      type="text"
                      value={stickerDraft}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#57534e]">
                      Raison sociale client
                    </label>
                    <input
                      className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513]"
                      onChange={(e) => setCompanyDraft(e.target.value)}
                      placeholder="Entreprise / ONG"
                      type="text"
                      value={companyDraft}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#57534e]">
                      IFU client
                    </label>
                    <input
                      className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513]"
                      onChange={(e) => setIfuDraft(e.target.value)}
                      placeholder="N° IFU client"
                      type="text"
                      value={ifuDraft}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#57534e]">
                      RCCM client
                    </label>
                    <input
                      className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513]"
                      onChange={(e) => setRccmDraft(e.target.value)}
                      placeholder="N° RCCM client"
                      type="text"
                      value={rccmDraft}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-[#57534e]">
                      Adresse / Boîte postale client
                    </label>
                    <input
                      className="h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-xs text-[#181513]"
                      onChange={(e) => setAddressDraft(e.target.value)}
                      placeholder="01 BP ... Ouagadougou"
                      type="text"
                      value={addressDraft}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <Button
                    className="h-10 w-full sm:w-auto"
                    disabled={busyPaymentId === activeInvoice.id}
                    size="sm"
                    type="submit"
                    variant="outline"
                  >
                    Enregistrer &amp; régénérer le PDF
                  </Button>
                  <button
                    className="min-h-[36px] cursor-pointer text-xs text-[#57534e] underline hover:text-[#181513]"
                    onClick={() => setActiveInvoiceId(null)}
                    type="button"
                  >
                    Fermer le panneau
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
