import { useCallback, useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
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
 * - isolé dans son propre module pour que `@clerk/tanstack-react-start` ne soit JAMAIS
 *   inclus dans le bundle JS des pages publiques ;
 * - force toutes les redirections Clerk (création de compte, connexion, vérification email,
 *   déconnexion) à rester sur `/${portalSlug}/admin` au lieu de retomber sur `/` ;
 * - corrige le bug `@clerk/tanstack-react-start` qui résolvait les URLs relatives `#/...`
 *   contre `window.location.origin` (redirigeant vers `/` dès le clic sur « Créer un compte »).
 */
export function AdminClerkConvexProvider({
  portalSlug,
  children,
}: {
  portalSlug: string
  children: React.ReactNode
}) {
  const navigate = useNavigate()
  const portalPath = `/${portalSlug}/admin`

  const navigateSafely = useCallback(
    (to: string, replace: boolean) => {
      if (typeof window === 'undefined') return
      const trimmed = to.trim()

      // Les routes internes hash de Clerk (`#/verify-email-address`, `#/factor-one`, etc.)
      // doivent rester sur le chemin actuel (`/${portalSlug}/admin`) et déclencher `hashchange`
      // nativement sans jamais sauter sur `/`.
      if (trimmed.startsWith('#')) {
        if (replace) {
          window.location.replace(
            `${window.location.pathname}${window.location.search}${trimmed}`,
          )
        } else {
          window.location.hash = trimmed
        }
        return
      }

      try {
        const parsed = new URL(trimmed, window.location.href)
        if (parsed.origin !== window.location.origin) {
          if (replace) {
            window.location.replace(parsed.href)
          } else {
            window.location.assign(parsed.href)
          }
          return
        }

        // Si Clerk tente sa redirection par défaut vers `/` (ou `/#/verify-email-address`),
        // on maintient l'utilisateur dans son espace portail privé.
        const targetPathname =
          parsed.pathname === '/' || parsed.pathname === ''
            ? portalPath
            : parsed.pathname

        // Si seul le hash change sur la même route admin, on met à jour le hash nativement
        if (
          targetPathname === window.location.pathname &&
          parsed.search === window.location.search &&
          parsed.hash
        ) {
          if (replace) {
            window.location.replace(
              `${window.location.pathname}${window.location.search}${parsed.hash}`,
            )
          } else {
            window.location.hash = parsed.hash
          }
          return
        }

        const searchParams = Object.fromEntries(parsed.searchParams)
        void navigate({
          to: targetPathname as never,
          search:
            Object.keys(searchParams).length > 0
              ? (searchParams as never)
              : undefined,
          hash: parsed.hash ? parsed.hash.slice(1) : undefined,
          replace,
        })
      } catch {
        void navigate({
          to: portalPath as never,
          replace,
        })
      }
    },
    [navigate, portalPath],
  )

  const routerPush = useCallback(
    (to: string) => navigateSafely(to, false),
    [navigateSafely],
  )
  const routerReplace = useCallback(
    (to: string) => navigateSafely(to, true),
    [navigateSafely],
  )

  return (
    <ClerkProvider
      afterSignOutUrl={portalPath}
      publishableKey={CLERK_PUBLISHABLE_KEY}
      routerPush={routerPush}
      routerReplace={routerReplace}
      signInFallbackRedirectUrl={portalPath}
      signInForceRedirectUrl={portalPath}
      signUpFallbackRedirectUrl={portalPath}
      signUpForceRedirectUrl={portalPath}
    >
      <ConvexProviderWithAuth
        client={convexQueryClient.convexClient}
        useAuth={useClerkAuthForConvex}
      >
        {children}
      </ConvexProviderWithAuth>
    </ClerkProvider>
  )
}
