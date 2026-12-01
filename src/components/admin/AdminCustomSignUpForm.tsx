import { useState } from 'react'
import { useSignUp } from '@clerk/tanstack-react-start/legacy'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  User,
} from 'lucide-react'

export const PENDING_STAFF_SIGNUP_STORAGE_KEY = 'lwili_pending_staff_signup_v1'

export interface PendingStaffDraft {
  fullName: string
  phone: string
  email: string
}

export function savePendingStaffDraft(draft: PendingStaffDraft) {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(
      PENDING_STAFF_SIGNUP_STORAGE_KEY,
      JSON.stringify(draft),
    )
  } catch {
    // ignore storage errors
  }
}

export function readPendingStaffDraft(): PendingStaffDraft | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(PENDING_STAFF_SIGNUP_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PendingStaffDraft>
    if (
      typeof parsed.fullName === 'string' &&
      typeof parsed.phone === 'string'
    ) {
      return {
        fullName: parsed.fullName,
        phone: parsed.phone,
        email: typeof parsed.email === 'string' ? parsed.email : '',
      }
    }
    return null
  } catch {
    return null
  }
}

export function clearPendingStaffDraft() {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(PENDING_STAFF_SIGNUP_STORAGE_KEY)
  } catch {
    // ignore
  }
}

interface ClerkErrorItem {
  code?: string
  message?: string
  longMessage?: string
  meta?: { paramName?: string }
}

function extractClerkErrors(err: unknown): ClerkErrorItem[] {
  if (
    typeof err === 'object' &&
    err !== null &&
    'errors' in err &&
    Array.isArray((err as { errors?: unknown }).errors)
  ) {
    return (err as { errors: ClerkErrorItem[] }).errors
  }
  return []
}

function formatClerkErrorFr(err: unknown, fallback: string): string {
  const errors = extractClerkErrors(err)
  const first = errors[0]
  if (first?.code) {
    switch (first.code) {
      case 'form_identifier_exists':
        return 'Un compte existe déjà avec cette adresse email. Cliquez sur l’onglet « Se connecter ».'
      case 'form_password_pwned':
        return 'Ce mot de passe est trop courant ou compromis. Choisissez un mot de passe plus robuste.'
      case 'form_password_length_too_short':
        return 'Le mot de passe doit contenir au moins 8 caractères.'
      case 'form_param_format_invalid':
        return 'Format invalide. Vérifiez votre adresse email et vos informations.'
      case 'form_code_incorrect':
        return 'Code de vérification email incorrect. Vérifiez le dernier code reçu dans votre boîte mail.'
      case 'verification_expired':
        return 'Ce code de vérification a expiré. Cliquez sur « Renvoyer le code ».'
      case 'verification_failed':
        return 'Trop de codes erronés. Demandez un nouveau code de vérification.'
      case 'too_many_requests':
        return 'Trop de tentatives en peu de temps. Patientez une minute puis réessayez.'
      case 'captcha_invalid':
      case 'captcha_missing_token':
        return 'Vérification anti-robot en cours. Patientez 2 secondes puis cliquez à nouveau.'
      default:
        break
    }
  }
  if (first?.longMessage) return first.longMessage
  if (first?.message) return first.message
  if (err instanceof Error && err.message) return err.message
  return fallback
}

function splitFullName(fullName: string): {
  firstName: string
  lastName: string
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length <= 1) {
    return { firstName: parts[0] || '', lastName: '' }
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  }
}

export function AdminCustomSignUpForm({
  onSwitchToSignIn,
}: {
  onSwitchToSignIn: () => void
}) {
  const { isLoaded, signUp, setActive } = useSignUp()

  const [step, setStep] = useState<'form' | 'verify_email'>('form')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [emailCode, setEmailCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isLoaded || !signUp) return

    setError(null)
    setNotice(null)

    const cleanName = fullName.trim()
    const cleanPhone = phone.trim()
    const cleanEmail = email.trim().toLowerCase()

    if (cleanName.length < 2) {
      setError('Veuillez saisir votre nom et prénom au complet.')
      return
    }
    if (cleanPhone.replace(/[^\d]/g, '').length < 8) {
      setError(
        'Veuillez saisir un numéro de téléphone valide (au moins 8 chiffres, ex. +226 70 00 00 00).',
      )
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Veuillez saisir une adresse email valide.')
      return
    }
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }

    setSubmitting(true)
    try {
      // Sauvegarde locale immédiate pour auto-enregistrement instantané dans Convex après validation
      savePendingStaffDraft({
        fullName: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
      })

      const { firstName, lastName } = splitFullName(cleanName)
      const metadata = { fullName: cleanName, phone: cleanPhone }

      let result
      try {
        result = await signUp.create({
          emailAddress: cleanEmail,
          password,
          firstName,
          lastName: lastName || undefined,
          unsafeMetadata: metadata,
        })
      } catch (createErr) {
        // Si l'instance Clerk n'a pas activé les champs first_name / last_name dans le Dashboard,
        // on retente proprement avec uniquement email + mot de passe + unsafeMetadata.
        const clerkErrors = extractClerkErrors(createErr)
        const unknownNameParam = clerkErrors.some(
          (item) =>
            item.code === 'form_param_unknown' &&
            (item.meta?.paramName === 'first_name' ||
              item.meta?.paramName === 'last_name'),
        )
        if (!unknownNameParam) throw createErr

        result = await signUp.create({
          emailAddress: cleanEmail,
          password,
          unsafeMetadata: metadata,
        })
      }

      if (result.status === 'complete' && result.createdSessionId) {
        await setActive({ session: result.createdSessionId })
        return
      }

      // Envoie le code de vérification email à 6 chiffres (gratuit, sans SMS)
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' })
      setStep('verify_email')
      setNotice(`Code de vérification envoyé à ${cleanEmail}.`)
    } catch (err) {
      setError(
        formatClerkErrorFr(
          err,
          'Impossible de créer le compte pour le moment. Vérifiez vos informations.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyEmailCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isLoaded || !signUp) return

    const cleanCode = emailCode.trim()
    if (cleanCode.length < 4) {
      setError('Saisissez le code à 6 chiffres reçu par email.')
      return
    }

    setError(null)
    setNotice(null)
    setSubmitting(true)
    try {
      const attempt = await signUp.attemptEmailAddressVerification({
        code: cleanCode,
      })

      if (attempt.status === 'complete' && attempt.createdSessionId) {
        // Active la session sur place : reste sur `/$portalSlug/admin` sans redirection vers `/`
        await setActive({ session: attempt.createdSessionId })
        return
      }

      setError(
        'Vérification incomplète. Vérifiez le code reçu par email puis réessayez.',
      )
    } catch (err) {
      setError(
        formatClerkErrorFr(
          err,
          'Code de vérification invalide ou expiré. Réessayez ou demandez un nouveau code.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendEmailCode = async () => {
    if (!isLoaded || !signUp) return
    setError(null)
    setNotice(null)
    setResending(true)
    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' })
      setNotice(`Un nouveau code vient d’être envoyé à ${email.trim()}.`)
    } catch (err) {
      setError(
        formatClerkErrorFr(err, 'Impossible de renvoyer le code pour le moment.'),
      )
    } finally {
      setResending(false)
    }
  }

  if (step === 'verify_email') {
    return (
      <form className="space-y-4 p-6 text-[#181513]" onSubmit={handleVerifyEmailCode}>
        <div>
          <h2 className="font-serif text-xl font-normal text-[#181513]">
            Vérifiez votre adresse email
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534e]">
            Saisissez le code à 6 chiffres envoyé à{' '}
            <strong className="text-[#181513]">{email.trim()}</strong> pour
            transmettre votre compte à la direction.
          </p>
        </div>

        <div>
          <label
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
            htmlFor="signup-email-code"
          >
            Code de vérification email *
          </label>
          <input
            autoComplete="one-time-code"
            autoFocus
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-center font-mono text-lg tracking-[0.25em] text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
            id="signup-email-code"
            inputMode="numeric"
            maxLength={8}
            onChange={(e) => setEmailCode(e.target.value)}
            placeholder="000000"
            required
            type="text"
            value={emailCode}
          />
        </div>

        {notice && (
          <p className="border border-[#047857]/30 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950">
            {notice}
          </p>
        )}

        {error && (
          <p
            className="border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-[#9f1239]"
            role="alert"
          >
            {error}
          </p>
        )}

        <button
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-[#b45309] px-4 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#92400e] disabled:opacity-60"
          disabled={submitting || !isLoaded}
          type="submit"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Validation en cours...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Confirmer mon email</span>
            </>
          )}
        </button>

        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 text-[#57534e] transition-colors hover:text-[#181513]"
            onClick={() => {
              setStep('form')
              setEmailCode('')
              setError(null)
              setNotice(null)
            }}
            type="button"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Modifier mes infos</span>
          </button>

          <button
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 font-medium text-[#b45309] transition-colors hover:text-[#92400e] disabled:opacity-60"
            disabled={resending}
            onClick={() => void handleResendEmailCode()}
            type="button"
          >
            <RefreshCw
              className={resending ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'}
            />
            <span>Renvoyer le code</span>
          </button>
        </div>
      </form>
    )
  }

  return (
    <form className="space-y-4 p-6 text-[#181513]" onSubmit={handleCreateAccount}>
      <div>
        <label
          className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
          htmlFor="signup-fullname"
        >
          Nom et prénom au complet *
        </label>
        <div className="relative">
          <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534e]" />
          <input
            autoComplete="name"
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] pr-3.5 pl-10 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
            id="signup-fullname"
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ex : Aminata Ouédraogo"
            required
            type="text"
            value={fullName}
          />
        </div>
      </div>

      <div>
        <label
          className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
          htmlFor="signup-phone"
        >
          Numéro de téléphone (WhatsApp / appel) *
        </label>
        <div className="relative">
          <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534e]" />
          <input
            autoComplete="tel"
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] pr-3.5 pl-10 text-sm tabular-nums text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
            id="signup-phone"
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Ex : +226 70 00 00 00"
            required
            type="tel"
            value={phone}
          />
        </div>
      </div>

      <div>
        <label
          className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
          htmlFor="signup-email"
        >
          Adresse email *
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#57534e]" />
          <input
            autoComplete="email"
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] pr-3.5 pl-10 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
            id="signup-email"
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Ex : aminata@gmail.com"
            required
            type="email"
            value={email}
          />
        </div>
      </div>

      <div>
        <label
          className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
          htmlFor="signup-password"
        >
          Mot de passe (8 caractères min.) *
        </label>
        <div className="relative">
          <input
            autoComplete="new-password"
            className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] pr-11 pl-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
            id="signup-password"
            minLength={8}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Choisissez un mot de passe"
            required
            type={showPassword ? 'text' : 'password'}
            value={password}
          />
          <button
            aria-label={
              showPassword
                ? 'Masquer le mot de passe'
                : 'Afficher le mot de passe'
            }
            className="absolute top-1/2 right-0 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center text-[#57534e] hover:text-[#181513]"
            onClick={() => setShowPassword((prev) => !prev)}
            type="button"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Conteneur requis par la protection anti-bot Clerk sur formulaire personnalisé */}
      <div id="clerk-captcha" />

      {error && (
        <div
          className="border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-[#9f1239]"
          role="alert"
        >
          <p>{error}</p>
          {error.includes('existe déjà') && (
            <button
              className="mt-1.5 cursor-pointer font-semibold underline hover:text-[#181513]"
              onClick={onSwitchToSignIn}
              type="button"
            >
              Aller vers « Se connecter »
            </button>
          )}
        </div>
      )}

      <button
        className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-[#b45309] px-4 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#92400e] disabled:opacity-60"
        disabled={submitting || !isLoaded}
        type="submit"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Création du compte...</span>
          </>
        ) : (
          <span>Créer mon compte</span>
        )}
      </button>
    </form>
  )
}
