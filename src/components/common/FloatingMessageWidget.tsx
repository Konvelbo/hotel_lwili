import { useEffect, useId, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { useMutation } from 'convex/react'
import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  Send,
  X,
} from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import { LWILI_HOTEL_CONFIG } from '@/lib/booking/lwili-catalog'
import { formatUserError } from '@/lib/format-error'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'
import { cn } from '@/lib/utils'

const INPUT_CLASS =
  'h-10 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] placeholder:text-[#57534e]/75 transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none'

const LABEL_CLASS =
  'mb-1 block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]'

/**
 * Bouton flottant bas-gauche ouvrant une chat-box de messagerie directe
 * vers la réception de la Résidence Hôtel Lwili (stockée en temps réel dans Convex).
 * Masqué automatiquement sur toute route d'administration.
 */
export function FloatingMessageWidget() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { hotel } = usePublicVitrineConfig()
  const sendGuestMessage = useMutation(api.messages.sendPublicGuestMessage)

  const formId = useId()
  const firstInputRef = useRef<HTMLInputElement>(null)

  const [isOpen, setIsOpen] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [honeypot, setHoneypot] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [sentSubject, setSentSubject] = useState<string | null>(null)

  const isAdminRoute = pathname.includes('/admin')

  // Fermer avec Échap et focus automatique sur le premier champ à l'ouverture
  useEffect(() => {
    if (!isOpen) return
    const timer = window.setTimeout(() => {
      if (!sentSubject) {
        firstInputRef.current?.focus()
      }
    }, 60)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, sentSubject])

  if (isAdminRoute) {
    return null
  }

  const resetForm = () => {
    setFullName('')
    setEmail('')
    setPhone('')
    setSubject('')
    setMessage('')
    setHoneypot('')
    setErrorMsg(null)
    setSentSubject(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)

    const cleanName = fullName.trim()
    const cleanEmail = email.trim()
    const cleanPhone = phone.trim()
    const cleanSubject = subject.trim()
    const cleanMessage = message.trim()

    if (cleanName.length < 2) {
      setErrorMsg('Veuillez renseigner votre nom complet.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Veuillez saisir une adresse email valide.')
      return
    }
    if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 6) {
      setErrorMsg(
        'Le numéro de téléphone semble incomplet (laissez vide ou indiquez au moins 6 chiffres).',
      )
      return
    }
    if (cleanSubject.length < 2) {
      setErrorMsg('Veuillez indiquer l’objet de votre message.')
      return
    }
    if (cleanMessage.length < 5) {
      setErrorMsg('Veuillez rédiger votre message (au moins 5 caractères).')
      return
    }

    setSubmitting(true)
    try {
      await sendGuestMessage({
        hotelSlug: LWILI_HOTEL_CONFIG.slug,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone || undefined,
        subject: cleanSubject,
        message: cleanMessage,
        sourcePath: pathname || '/',
        honeypot: honeypot || undefined,
      })
      setSentSubject(cleanSubject)
      setFullName('')
      setEmail('')
      setPhone('')
      setSubject('')
      setMessage('')
      setHoneypot('')
    } catch (err) {
      setErrorMsg(
        formatUserError(
          err,
          'Impossible d’envoyer votre message pour le moment. Veuillez réessayer.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      {/* Fenêtre Chat-Box flottante en bas à gauche (0px strict) */}
      {isOpen && (
        <section
          aria-labelledby={`${formId}-title`}
          className="fixed left-3 bottom-16 z-50 flex w-[min(calc(100vw-1.5rem),400px)] max-h-[min(calc(100vh-5.5rem),640px)] flex-col overflow-hidden rounded-none border border-stone-300 bg-white font-sans text-[#181513] shadow-[0_24px_60px_-12px_rgba(20,18,16,0.42)] sm:left-5 sm:bottom-20 sm:w-[min(calc(100vw-2rem),400px)]"
          data-lwili-chatbox="true"
          role="dialog"
          style={{
            animation: 'lwiliModalScaleIn 220ms cubic-bezier(0.16, 1, 0.3, 1) both',
            transformOrigin: 'left bottom',
          }}
        >
          {/* En-tête sombre éditorial */}
          <div className="flex items-start justify-between gap-3 border-b-2 border-[#b45309] bg-[#141210] px-5 py-4 text-white">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0 bg-emerald-400"
                />
                <h2
                  id={`${formId}-title`}
                  className="truncate font-serif text-lg font-normal text-white"
                >
                  Écrire à la réception
                </h2>
              </div>
              <p className="mt-1 text-xs text-stone-300">
                {hotel.name} · Message transmis en direct à notre équipe
              </p>
            </div>
            <button
              aria-label="Fermer la fenêtre de message"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-none border border-white/15 bg-white/5 text-stone-200 transition-colors hover:border-white/40 hover:text-white"
              onClick={() => setIsOpen(false)}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Corps scrollable */}
          <div className="overflow-y-auto p-4 sm:p-5">
            {sentSubject ? (
              <div className="space-y-4 py-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center border border-emerald-700/25 bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-serif text-xl font-normal text-[#181513]">
                    Message envoyé
                  </h3>
                  <p className="text-xs leading-relaxed text-[#57534e] sm:text-sm">
                    Votre message{' '}
                    <strong className="font-medium text-[#181513]">
                      « {sentSubject} »
                    </strong>{' '}
                    a bien été transmis à la réception. Notre équipe vous
                    répondra très rapidement.
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                  <button
                    className="h-10 flex-1 cursor-pointer rounded-none border border-[#181513] bg-white px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:bg-[#181513] hover:text-white"
                    onClick={resetForm}
                    type="button"
                  >
                    Nouveau message
                  </button>
                  <button
                    className="h-10 flex-1 cursor-pointer rounded-none bg-[#b45309] px-4 text-xs font-medium uppercase tracking-[0.1em] text-white transition-colors hover:bg-[#92400e]"
                    onClick={() => {
                      resetForm()
                      setIsOpen(false)
                    }}
                    type="button"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            ) : (
              <form className="space-y-3.5" onSubmit={handleSubmit} noValidate>
                {/* Champ honeypot anti-spam discret */}
                <div aria-hidden="true" className="hidden">
                  <label htmlFor={`${formId}-website`}>Site web</label>
                  <input
                    autoComplete="off"
                    id={`${formId}-website`}
                    name="website"
                    tabIndex={-1}
                    type="text"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                  />
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor={`${formId}-name`}>
                    Nom au complet *
                  </label>
                  <input
                    ref={firstInputRef}
                    autoComplete="name"
                    className={INPUT_CLASS}
                    id={`${formId}-name`}
                    maxLength={120}
                    placeholder="Ex. Aminata Ouédraogo"
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={LABEL_CLASS} htmlFor={`${formId}-email`}>
                      Email *
                    </label>
                    <input
                      autoComplete="email"
                      className={INPUT_CLASS}
                      id={`${formId}-email`}
                      maxLength={160}
                      placeholder="nom@exemple.com"
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={LABEL_CLASS} htmlFor={`${formId}-phone`}>
                      Téléphone{' '}
                      <span className="normal-case tracking-normal text-stone-500">
                        (facultatif)
                      </span>
                    </label>
                    <input
                      autoComplete="tel"
                      className={cn(INPUT_CLASS, 'tabular-nums')}
                      id={`${formId}-phone`}
                      maxLength={40}
                      placeholder="+226 70 00 00 00"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className={LABEL_CLASS} htmlFor={`${formId}-subject`}>
                    Objet *
                  </label>
                  <input
                    className={INPUT_CLASS}
                    id={`${formId}-subject`}
                    maxLength={160}
                    placeholder="Ex. Disponibilité bungalow, navette aéroport…"
                    required
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      className="block text-xs font-medium uppercase tracking-[0.1em] text-[#57534e]"
                      htmlFor={`${formId}-message`}
                    >
                      Message *
                    </label>
                    <span className="text-xs tabular-nums text-[#57534e]">
                      {message.length}/3000
                    </span>
                  </div>
                  <textarea
                    className="min-h-[96px] w-full resize-y rounded-none border border-stone-300 bg-[#faf8f5] p-3 text-sm leading-relaxed text-[#181513] placeholder:text-[#57534e]/75 transition-colors focus:border-[#b45309] focus:bg-white focus:outline-none"
                    id={`${formId}-message`}
                    maxLength={3000}
                    placeholder="Écrivez votre message à la réception…"
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </div>

                {errorMsg && (
                  <p
                    className="border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900"
                    role="alert"
                  >
                    {errorMsg}
                  </p>
                )}

                <button
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-none bg-[#b45309] px-5 font-sans text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#92400e] disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={submitting}
                  type="submit"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Envoi en cours…</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Envoyer le message</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </section>
      )}

      {/* Bouton déclencheur flottant (compact icône 44×44 discret sur mobile, bouton libellé dès sm) */}
      <button
        aria-expanded={isOpen}
        aria-label={
          isOpen
            ? 'Fermer la messagerie directe'
            : 'Envoyer un message à la réception Hôtel Lwili'
        }
        className={cn(
          'group fixed left-3 bottom-3 z-50 inline-flex h-11 w-11 cursor-pointer items-center justify-center gap-2.5 rounded-none border px-0 font-sans text-xs font-medium uppercase tracking-[0.12em] shadow-lg transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] sm:left-5 sm:bottom-5 sm:w-auto sm:px-4 sm:shadow-xl',
          isOpen
            ? 'border-stone-700 bg-[#141210] text-white hover:bg-stone-900'
            : 'border-[#fcd34d]/50 bg-[#141210]/90 text-[#fcd34d] backdrop-blur-xs hover:border-[#b45309] hover:bg-[#b45309] hover:text-white sm:border-[#b45309] sm:bg-[#b45309] sm:text-white sm:backdrop-blur-none sm:hover:border-[#92400e] sm:hover:bg-[#92400e]',
        )}
        data-lwili-chat-trigger="true"
        onClick={() => setIsOpen((prev) => !prev)}
        type="button"
      >
        {isOpen ? (
          <>
            <X className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Fermer</span>
          </>
        ) : (
          <>
            <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
              <MessageSquare className="h-4 w-4" />
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 h-2 w-2 bg-emerald-400"
              />
            </span>
            <span className="hidden sm:inline">Message</span>
          </>
        )}
      </button>
    </>
  )
}
