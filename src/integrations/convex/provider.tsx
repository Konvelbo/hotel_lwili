import { useCallback, useMemo } from 'react'
import { ConvexProvider, ConvexProviderWithAuth } from 'convex/react'
import { ConvexQueryClient } from '@convex-dev/react-query'
import { ClerkProvider, useAuth } from '@clerk/tanstack-react-start'

const CONVEX_URL =
  (import.meta as any).env.VITE_CONVEX_URL || 'https://placeholder.convex.cloud'

const CLERK_PUBLISHABLE_KEY =
  ((import.meta as any).env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined) ||
  undefined

export const convexQueryClient = new ConvexQueryClient(CONVEX_URL)

/**
 * Provider léger pour le site public (vitrine, chambres, calendrier, réservation) :
 * ne charge AUCUN script Clerk → chargement ultra rapide sur 3G et zéro trace admin.
 */
export default function AppConvexProvider({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ConvexProvider client={convexQueryClient.convexClient}>
      {children}
    </ConvexProvider>
  )
}

/**
 * Adaptateur Clerk ↔ Convex résilient :
 * tente d'abord le template JWT dédié « convex » s'il existe dans Clerk,
 * puis bascule automatiquement sur le jeton de session RS256 signé par Clerk
 * (vérifié côté serveur Convex via les clés JWKS de l'instance Clerk).
 */
function useClerkAuthForConvex() {
  const { isLoaded, isSignedIn, getToken, orgId, orgRole, sessionId } =
    useAuth()

  const fetchAccessToken = useCallback(
    async ({ forceRefreshToken }: { forceRefreshToken: boolean }) => {
      try {
        return (await getToken({ skipCache: forceRefreshToken })) ?? null
      } catch {
        return null
      }
    },
    [getToken, orgId, orgRole, sessionId],
  )

  return useMemo(
    () => ({
      isLoading: !isLoaded,
      isAuthenticated: isSignedIn ?? false,
      fetchAccessToken,
    }),
    [isLoaded, isSignedIn, fetchAccessToken],
  )
}

/**
 * Provider authentifié monté UNIQUEMENT sur la route discrète `/$portalSlug/admin/*` :
 * injecte automatiquement le JWT Clerk vérifié côté serveur Convex.
 */
export function AdminClerkConvexProvider({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
      <ConvexProviderWithAuth
        client={convexQueryClient.convexClient}
        useAuth={useClerkAuthForConvex}
      >
        {children}
      </ConvexProviderWithAuth>
    </ClerkProvider>
  )
}
