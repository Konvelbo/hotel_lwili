import { useCallback, useMemo } from 'react'
import { ConvexProviderWithAuth } from 'convex/react'
import { ClerkProvider, useAuth } from '@clerk/tanstack-react-start'
import { convexQueryClient } from './provider'

const CLERK_PUBLISHABLE_KEY =
  ((import.meta as any).env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined) ||
  undefined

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
 * isolé dans son propre module pour que `@clerk/tanstack-react-start` ne soit JAMAIS
 * inclus dans le bundle JS des pages publiques.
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
