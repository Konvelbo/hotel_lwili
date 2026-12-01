import { ConvexError } from 'convex/values'

/**
 * Transforme toute erreur Convex / réseau / JS en un message court, clair et
 * compréhensible en français, sans jamais exposer les préfixes techniques
 * `[CONVEX M(...)]`, `[Request ID: ...]`, `Server Error`, ou les traces de pile
 * (`at handler (../convex/...ts:385:8) Called by client`).
 */
export function formatUserError(err: unknown, fallback: string): string {
  if (!err) return fallback

  // 1) ConvexError structurée (envoyée proprement par le backend Convex)
  if (err instanceof ConvexError) {
    if (typeof err.data === 'string' && err.data.trim()) {
      return err.data.trim()
    }
    if (
      err.data &&
      typeof err.data === 'object' &&
      'message' in err.data &&
      typeof (err.data as { message?: unknown }).message === 'string'
    ) {
      return (err.data as { message: string }).message.trim() || fallback
    }
  }

  // Fallback si l'instance ConvexError vient d'un bundle séparé (ex. SSR/client)
  if (
    typeof err === 'object' &&
    err !== null &&
    'data' in err &&
    typeof (err as { data?: unknown }).data === 'string' &&
    (err as { data: string }).data.trim()
  ) {
    return (err as { data: string }).data.trim()
  }

  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : ''

  if (!raw.trim()) return fallback

  let cleaned = raw
    // Retire les préfixes `[CONVEX M(...)]`, `[CONVEX Q(...)]`, `[Request ID: ...]`
    .replace(/\[CONVEX[^\]]*\]\s*/gi, '')
    .replace(/\[Request ID:[^\]]*\]\s*/gi, '')
    // Retire `Server Error`, `Uncaught ConvexError:`, `Uncaught Error:`, `Error:`
    .replace(/^Server Error\s*/i, '')
    .replace(/^Uncaught\s+(ConvexError|Error):\s*/i, '')
    .replace(/^(ConvexError|Error):\s*/i, '')
    // Retire la stack trace finale `at handler (../convex/...) Called by client`
    .replace(/\s+at\s+\S+\s*\([^)]*\).*$/s, '')
    .replace(/\s*Called by client\s*$/i, '')
    .trim()

  // Retire les guillemets entourant une ConvexError sérialisée en texte brut
  if (
    cleaned.length >= 2 &&
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'")))
  ) {
    cleaned = cleaned.slice(1, -1).trim()
  }

  // Remplace les messages techniques réseau/serveur génériques
  if (
    !cleaned ||
    /^server error$/i.test(cleaned) ||
    /^internal server error$/i.test(cleaned)
  ) {
    return fallback
  }

  if (/failed to fetch|networkerror|load failed/i.test(cleaned)) {
    return 'Connexion au serveur interrompue. Vérifiez votre accès internet puis réessayez.'
  }

  return cleaned
}
