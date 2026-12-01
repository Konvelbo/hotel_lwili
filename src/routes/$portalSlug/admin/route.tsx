import { Outlet, createFileRoute } from '@tanstack/react-router'
import { SignIn, useAuth } from '@clerk/tanstack-react-start'
import { useQuery } from 'convex/react'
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
        <div className="mb-8 text-center">
          <h1 className="font-serif text-3xl font-normal text-white">
            {hotelName}
          </h1>
          <p className="mt-2 text-xs text-stone-300">
            Accès Réception &amp; Gérance · Compte Clerk sur invitation uniquement
          </p>
        </div>
        <div className="rounded-none border border-white/10 bg-white p-2 shadow-2xl">
          <SignIn
            appearance={{
              elements: {
                rootBox: 'rounded-none',
                card: 'rounded-none shadow-none',
                formButtonPrimary:
                  'rounded-none bg-[#b45309] hover:bg-[#92400e]',
                footer: 'hidden',
              },
            }}
            routing="hash"
          />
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
