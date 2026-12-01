/**
 * Générateurs d'identifiants lisibles (codes de réservation, préfixes admin secrets, tokens iCal).
 * Évite les caractères visuellement ambigus (0/O, 1/I/L).
 */

const SAFE_DIGITS_AND_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const SAFE_SLUG_CHARS = '23456789abcdefghjkmnpqrstuvwxyz'

function randomFromAlphabet(alphabet: string, length: number): string {
  const result: string[] = []
  const cryptoObj = globalThis.crypto

  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(length)
    cryptoObj.getRandomValues(bytes)
    for (let i = 0; i < length; i += 1) {
      result.push(alphabet[bytes[i] % alphabet.length])
    }
  } else {
    for (let i = 0; i < length; i += 1) {
      result.push(alphabet[Math.floor(Math.random() * alphabet.length)])
    }
  }

  return result.join('')
}

/** Génère un code de réservation unique et facile à dicter au téléphone (ex. `LWL-4829`). */
export function generateBookingCode(prefix: string = 'LWL'): string {
  const cleanPrefix = prefix
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || 'HTL'
  const numericSuffix = randomFromAlphabet('0123456789', 4)
  return `${cleanPrefix}-${numericSuffix}`
}

/** Génère un préfixe discret pour la route `/$portalSlug/admin` (ex. `lwili-94x7k2m8`). */
export function generateAdminPortalSlug(hotelSlug: string = 'lwili'): string {
  const cleanBase = hotelSlug
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8) || 'portal'
  const token = randomFromAlphabet(SAFE_SLUG_CHARS, 8)
  return `${cleanBase}-${token}`
}

/** Génère un jeton opaque pour les flux iCal exportés par chambre. */
export function generateIcalExportToken(): string {
  return randomFromAlphabet(SAFE_SLUG_CHARS, 24)
}

/** Génère un numéro de code alphanumérique sûr (fallback en cas de collision). */
export function generateFallbackBookingCode(prefix: string = 'LWL'): string {
  const cleanPrefix = prefix
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || 'HTL'
  return `${cleanPrefix}-${randomFromAlphabet(SAFE_DIGITS_AND_CHARS, 5)}`
}

/**
 * Génère un code de sécurité admin lisible et résistant au brute-force (ex. `LWL-8K4P-92XQ`).
 * 8 caractères dans un alphabet de 31 symboles sans ambiguïté (0/O, 1/I/L exclus) → > 850 milliards de combinaisons.
 */
export function generateStaffAccessCode(prefix: string = 'LWL'): string {
  const cleanPrefix =
    prefix
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4) || 'LWL'
  const block1 = randomFromAlphabet(SAFE_DIGITS_AND_CHARS, 4)
  const block2 = randomFromAlphabet(SAFE_DIGITS_AND_CHARS, 4)
  return `${cleanPrefix}-${block1}-${block2}`
}

/** Normalise un code saisi par un employé (insensible à la casse, aux espaces et aux tirets). */
export function normalizeStaffAccessCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

/** Produit une référence masquée sûre pour l'affichage dans Équipe & Accès (ex. `LWL-8K4P-••••`). */
export function formatStaffAccessCodeHint(formattedCode: string): string {
  const parts = formattedCode.trim().toUpperCase().split('-')
  if (parts.length >= 3) {
    return `${parts[0]}-${parts[1]}-••••`
  }
  const clean = normalizeStaffAccessCode(formattedCode)
  return `${clean.slice(0, 7)}-••••`
}

/** Calcule le hash SHA-256 hexadécimal d'un code normalisé via Web Crypto (natif Convex). */
export async function hashStaffAccessCode(rawCode: string): Promise<string> {
  const normalized = normalizeStaffAccessCode(rawCode)
  const data = new TextEncoder().encode(`lwili-staff-code-v1:${normalized}`)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data)
  const bytes = new Uint8Array(digest)
  let hex = ''
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0')
  }
  return hex
}

/** Masque partiellement un email pour l'écran de verrouillage (ex. `di***@hotellwili.bf`). */
export function maskEmailAddress(email: string): string {
  const trimmed = email.trim()
  const atIdx = trimmed.indexOf('@')
  if (atIdx <= 1) return '***'
  const local = trimmed.slice(0, atIdx)
  const domain = trimmed.slice(atIdx)
  const visible = local.slice(0, Math.min(2, local.length))
  return `${visible}***${domain}`
}
