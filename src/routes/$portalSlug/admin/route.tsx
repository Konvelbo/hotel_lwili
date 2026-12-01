import { useState } from 'react'
import { Outlet, createFileRoute } from '@tanstack/react-router'
import { SignIn, SignUp, useAuth } from '@clerk/tanstack-react-start'
import { useQuery } from 'convex/react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { api } from '../../../../convex/_generated/api'
import type { Id } from '../../../../convex/_generated/dataModel'
import { AdminClerkConvexProvider } from '@/integrations/convex/admin-provider'
import { AdminPortalNotFound } from '@/components/admin/AdminPortalNotFound'
import { AdminPortalShell } from '@/components/admin/AdminPortalShell'
import { AdminConvexBridge } from '@/lib/admin/admin-convex-bridge'
import { getActiveAdminPortalSlug, useAdminStore } from '@/lib/admin/admin-store'

export const Route = createFileRoute('/$portalSlug/admin')({
  head: () => ({
    meta: [
      { name: 'robots', content: 'noindex, nofollow' },
      { title: 'Espace de Gestion — Résidence Hôtel Lwili' },
    ],
  }),
  component: DiscreetAdminEntry,
})

function DiscreetAdminEntry() {
  const { portalSlug } = Route.useParams()
  const store = useAdminStore()
  const fallbackSlug = store.adminPortalSlug || getActiveAdminPortalSlug()

  const convexUrl = ((import.meta as any).env?.VITE_CONVEX_URL as string) || ''
  const hasLiveConvex =
    convexUrl.startsWith('https://') &&
    !convexUrl.includes('placeholder') &&
    !convexUrl.includes('lwili.convex.cloud')

  const convexPortal = useQuery(
    api.settings.resolveAdminPortal,
    hasLiveConvex ? { portalSlug } : 'skip',
  )

  const localSlugMatches =
    portalSlug.toLowerCase() === fallbackSlug.toLowerCase()

  if (hasLiveConvex && convexPortal === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] font-sans text-xs uppercase tracking-[0.16em] text-[#57534e]">
        Chargement...
      </div>
    )
  }

  const isValidSlug = hasLiveConvex ? convexPortal !== null : localSlugMatches

  // Toute tentative sur une URL inconnue, expirée ou remplacée renvoie la 404 neutre sans charger Clerk
  if (!isValidSlug) {
    return <AdminPortalNotFound />
  }

  return (
    <AdminClerkConvexProvider portalSlug={portalSlug}>
      <DiscreetAdminAuthGate
        activePortalSlug={convexPortal?.activePortalSlug}
        graceEndsAt={convexPortal?.graceEndsAt ?? null}
        hotelId={convexPortal?.hotelId}
        hotelName={convexPortal?.hotelName || store.hotelName}
        isGracePeriodSlug={Boolean(convexPortal?.isGracePeriodSlug)}
        portalSlug={portalSlug}
      />
    </AdminClerkConvexProvider>
  )
}

const CLERK_LWILI_APPEARANCE = {
  variables: {
    colorPrimary: '#b45309',
    colorText: '#181513',
    colorTextSecondary: '#57534e',
    colorBackground: '#ffffff',
    colorInputBackground: '#faf8f5',
    colorInputText: '#181513',
    borderRadius: '0px',
  },
  elements: {
    rootBox: { width: '100%' },
    cardBox: {
      width: '100%',
      maxWidth: '100%',
      boxShadow: 'none',
      borderRadius: '0px',
      border: 'none',
    },
    card: {
      width: '100%',
      boxShadow: 'none',
      borderRadius: '0px',
      border: 'none',
      padding: '28px 24px',
    },
    // Connexion Email + Mot de passe uniquement (zéro bouton Google / OAuth)
    socialButtonsRoot: { display: 'none' },
    socialButtonsBlockButton: { display: 'none' },
    socialButtonsIconButton: { display: 'none' },
    dividerRow: { display: 'none' },
    footerAction: { display: 'none' },
    formFieldInput: {
      borderRadius: '0px',
      borderColor: '#d6d3d1',
      backgroundColor: '#faf8f5',
      height: '44px',
    },
    formButtonPrimary: {
      borderRadius: '0px',
      backgroundColor: '#b45309',
      boxShadow: 'none',
      textTransform: 'uppercase',
      letterSpacing: '0.12em',
      fontSize: '12px',
      height: '44px',
    },
  },
}

function DiscreetAdminAuthGate({
  portalSlug,
  hotelName,
  hotelId,
  isGracePeriodSlug,
  graceEndsAt,
  activePortalSlug,
}: {
  portalSlug: string
  hotelName: string
  hotelId?: Id<'hotels'>
  isGracePeriodSlug: boolean
  graceEndsAt: number | null
  activePortalSlug?: string
}) {
  const { isLoaded, isSignedIn } = useAuth()
  const [authMode, setAuthMode] = useState<'sign-in' | 'sign-up'>('sign-in')

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] font-sans text-xs uppercase tracking-[0.16em] text-stone-300">
        Vérification de session...
      </div>
    )
  }

  if (!isSignedIn) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#141210] px-4 py-12 font-sans text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-center bg-repeat opacity-10"
          style={{
            backgroundImage: "url('/images/lwili-pattern.webp')",
            backgroundSize: '260px auto',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#141210]/80 via-[#141210]/90 to-[#141210]"
        />

        <div className="relative z-10 w-full max-w-[440px]">
          <div className="mb-7 text-center">
            <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center border border-[#fcd34d]/35 bg-[#fcd34d]/10 text-[#fcd34d]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h1 className="font-serif text-3xl font-normal tracking-[-0.015em] text-white text-balance">
              {hotelName}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-stone-300">
              Espace privé Réception &amp; Direction · Connexion par email et mot
              de passe
            </p>
          </div>

          <div className="border border-white/15 bg-white shadow-[0_20px_25px_-5px_rgba(0,0,0,0.35)]">
            <div className="grid grid-cols-2 divide-x divide-stone-200 border-b border-stone-200 bg-[#faf8f5] text-xs font-medium uppercase tracking-[0.11em]">
              <button
                className={
                  authMode === 'sign-in'
                    ? 'relative min-h-[48px] cursor-pointer bg-white text-[#181513]'
                    : 'min-h-[48px] cursor-pointer text-[#57534e] transition-colors hover:bg-stone-100 hover:text-[#181513]'
                }
                onClick={() => {
                  if (typeof window !== 'undefined' && window.location.hash) {
                    window.history.replaceState(
                      null,
                      '',
                      window.location.pathname + window.location.search,
                    )
                  }
                  setAuthMode('sign-in')
                }}
                type="button"
              >
                <span>Se connecter</span>
                {authMode === 'sign-in' && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b45309]" />
                )}
              </button>
              <button
                className={
                  authMode === 'sign-up'
                    ? 'relative min-h-[48px] cursor-pointer bg-white text-[#181513]'
                    : 'min-h-[48px] cursor-pointer text-[#57534e] transition-colors hover:bg-stone-100 hover:text-[#181513]'
                }
                onClick={() => {
                  if (typeof window !== 'undefined' && window.location.hash) {
                    window.history.replaceState(
                      null,
                      '',
                      window.location.pathname + window.location.search,
                    )
                  }
                  setAuthMode('sign-up')
                }}
                type="button"
              >
                <span>Créer un compte</span>
                {authMode === 'sign-up' && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#b45309]" />
                )}
              </button>
            </div>

            <div className="bg-white">
              {authMode === 'sign-in' ? (
                <SignIn
                  appearance={CLERK_LWILI_APPEARANCE}
                  fallbackRedirectUrl={`/${portalSlug}/admin`}
                  forceRedirectUrl={`/${portalSlug}/admin`}
                  routing="hash"
                />
              ) : (
                <SignUp
                  appearance={CLERK_LWILI_APPEARANCE}
                  fallbackRedirectUrl={`/${portalSlug}/admin`}
                  forceRedirectUrl={`/${portalSlug}/admin`}
                  routing="hash"
                />
              )}
            </div>

            <div className="border-t border-stone-200 bg-[#faf8f5] px-5 py-4 text-xs leading-relaxed text-[#57534e]">
              <div className="flex items-start gap-2.5">
                <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
                <p>
                  {authMode === 'sign-up'
                    ? 'Après la création de votre compte, le code personnel attribué par le propriétaire vous sera obligatoire pour activer votre accès.'
                    : 'Accès direct pour les comptes déjà activés. L’adresse privée du portail est renouvelée tous les 7 jours.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const shell = (
    <AdminPortalShell
      activePortalSlug={activePortalSlug}
      graceEndsAt={graceEndsAt}
      hotelName={hotelName}
      isGracePeriodSlug={isGracePeriodSlug}
      portalSlug={portalSlug}
    >
      <Outlet />
    </AdminPortalShell>
  )

  if (hotelId) {
    return (
      <AdminConvexBridge hotelId={hotelId} portalSlug={portalSlug}>
        {shell}
      </AdminConvexBridge>
    )
  }

  return shell
}
