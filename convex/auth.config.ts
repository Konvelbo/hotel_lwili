import type { AuthConfig } from 'convex/server'

/**
 * Configuration d'authentification Clerk ↔ Convex.
 *
 * Variable d'environnement requise côté Convex (`npx convex env set`) :
 *   CLERK_JWT_ISSUER_DOMAIN="https://<votre-instance>.clerk.accounts.dev"
 *
 * Utilise `customJwt` verrouillé sur l'émetteur Clerk dédié de l'établissement
 * et ses clés publiques JWKS RS256 : fonctionne aussi bien avec le template JWT
 * « convex » qu'avec le jeton de session standard signé par Clerk.
 */
declare const process: { env: Record<string, string | undefined> }

const issuer = (process.env.CLERK_JWT_ISSUER_DOMAIN ?? '').replace(/\/+$/, '')

export default {
  providers: issuer
    ? [
        {
          type: 'customJwt',
          issuer,
          jwks: `${issuer}/.well-known/jwks.json`,
          algorithm: 'RS256',
        },
      ]
    : [],
} satisfies AuthConfig
