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
