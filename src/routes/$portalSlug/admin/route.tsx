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

  // En attente de résolution Convex pour récupérer l'identifiant réel `hotelId`
  if (hasLiveConvex && convexPortal === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] font-sans text-xs uppercase tracking-[0.16em] text-stone-300">
        Chargement...
      </div>
    )
  }

  const isValidSlug = hasLiveConvex ? convexPortal !== null : localSlugMatches

  // Toute tentative sur un préfixe inconnu ou révoqué renvoie une 404 neutre sans charger Clerk
  if (!isValidSlug) {
    return <AdminPortalNotFound />
  }

  return (
    <AdminClerkConvexProvider>
      <DiscreetAdminAuthGate
        hotelId={convexPortal?.hotelId}
        hotelName={convexPortal?.hotelName || store.hotelName}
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
      padding: '24px',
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
    },
    formButtonPrimary: {
      borderRadius: '0px',
      backgroundColor: '#b45309',
      boxShadow: 'none',
      textTransform: 'uppercase',
      letterSpacing: '0.12em',
      fontSize: '12px',
      paddingTop: '12px',
      paddingBottom: '12px',
    },
  },
}

function DiscreetAdminAuthGate({
  portalSlug,
  hotelName,
  hotelId,
}: {
  portalSlug: string
  hotelName: string
  hotelId?: Id<'hotels'>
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
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#141210] px-4 py-12 font-sans text-white">
        <div className="mb-6 max-w-md text-center">
          <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center border border-amber-400/35 bg-amber-400/10 text-amber-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-3xl font-normal text-white">
            {hotelName}
          </h1>
          <p className="mt-2 text-xs text-stone-300">
            Portail Réception &amp; Direction · Email + Mot de passe et code de
            sécurité hebdomadaire
          </p>
        </div>

        <div className="w-full max-w-[420px] border border-white/15 bg-white shadow-2xl">
          {/* Bascule claire Se connecter / Créer un compte employé */}
          <div className="grid grid-cols-2 border-b border-stone-200 bg-[#faf8f5] text-[11px] font-medium uppercase tracking-[0.12em]">
            <button
              className={
                authMode === 'sign-in'
                  ? 'cursor-pointer border-b-2 border-[#b45309] bg-white py-3.5 text-[#181513]'
                  : 'cursor-pointer py-3.5 text-stone-500 transition-colors hover:text-[#181513]'
              }
              onClick={() => setAuthMode('sign-in')}
              type="button"
            >
              Se connecter
            </button>
            <button
              className={
                authMode === 'sign-up'
                  ? 'cursor-pointer border-b-2 border-[#b45309] bg-white py-3.5 text-[#181513]'
                  : 'cursor-pointer py-3.5 text-stone-500 transition-colors hover:text-[#181513]'
              }
              onClick={() => setAuthMode('sign-up')}
              type="button"
            >
              Créer un compte
            </button>
          </div>

          <div className="bg-white">
            {authMode === 'sign-in' ? (
              <SignIn appearance={CLERK_LWILI_APPEARANCE} routing="hash" />
            ) : (
              <SignUp appearance={CLERK_LWILI_APPEARANCE} routing="hash" />
            )}
          </div>

          <div className="border-t border-stone-200 bg-[#faf8f5] px-5 py-3.5 text-[11px] text-stone-600">
            <div className="flex items-start gap-2">
              <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b45309]" />
              <p>
                {authMode === 'sign-up'
                  ? 'Après création de votre compte, le code de sécurité remis par la direction vous sera demandé pour activer votre accès.'
                  : 'Un code de sécurité renouvelé tous les 7 jours par la direction protège l’accès à l’administration.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const shell = (
    <AdminPortalShell hotelName={hotelName} portalSlug={portalSlug}>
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
