/**
 * Convertit un montant entier en francs CFA (XOF) en toutes lettres en français
 * pour la mention comptable d'arrêté de facture (zone UEMOA / OHADA / Burkina Faso).
 */

const UNITS = [
  'zéro',
  'un',
  'deux',
  'trois',
  'quatre',
  'cinq',
  'six',
  'sept',
  'huit',
  'neuf',
  'dix',
  'onze',
  'douze',
  'treize',
  'quatorze',
  'quinze',
  'seize',
  'dix-sept',
  'dix-huit',
  'dix-neuf',
]

const TENS = [
  '',
  'dix',
  'vingt',
  'trente',
  'quarante',
  'cinquante',
  'soixante',
  'soixante',
  'quatre-vingt',
  'quatre-vingt',
]

function underHundred(n: number): string {
  if (n < 20) return UNITS[n]
  const ten = Math.floor(n / 10)
  const unit = n % 10

  if (ten === 7 || ten === 9) {
    const sub = 10 + unit
    const sep = unit === 1 && ten === 7 ? ' et ' : '-'
    return `${TENS[ten]}${sep}${UNITS[sub]}`
  }

  if (ten === 8) {
    if (unit === 0) return 'quatre-vingts'
    return `quatre-vingt-${UNITS[unit]}`
  }

  if (unit === 0) return TENS[ten]
  if (unit === 1) return `${TENS[ten]} et un`
  return `${TENS[ten]}-${UNITS[unit]}`
}

function underThousand(n: number, pluralEnd: boolean): string {
  const hundreds = Math.floor(n / 100)
  const rest = n % 100
  const parts: string[] = []

  if (hundreds > 0) {
    if (hundreds === 1) {
      parts.push('cent')
    } else {
      parts.push(
        rest === 0 && pluralEnd ? `${UNITS[hundreds]} cents` : `${UNITS[hundreds]} cent`,
      )
    }
  }

  if (rest > 0) {
    let tail = underHundred(rest)
    if (!pluralEnd && tail === 'quatre-vingts') {
      tail = 'quatre-vingt'
    }
    parts.push(tail)
  }

  return parts.join(' ')
}

export function numberToFrenchWords(rawValue: number): string {
  const n = Math.max(0, Math.round(rawValue))
  if (n === 0) return 'zéro'

  const parts: string[] = []
  const billions = Math.floor(n / 1_000_000_000)
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000)
  const thousands = Math.floor((n % 1_000_000) / 1_000)
  const remainder = n % 1_000

  if (billions > 0) {
    parts.push(
      `${underThousand(billions, false)} milliard${billions > 1 ? 's' : ''}`,
    )
  }

  if (millions > 0) {
    parts.push(
      `${underThousand(millions, false)} million${millions > 1 ? 's' : ''}`,
    )
  }

  if (thousands > 0) {
    if (thousands === 1) {
      parts.push('mille')
    } else {
      parts.push(`${underThousand(thousands, false)} mille`)
    }
  }

  if (remainder > 0) {
    parts.push(underThousand(remainder, true))
  }

  return parts.join(' ').trim()
}

export function formatAmountInFrenchWordsXof(amountXof: number): string {
  const rounded = Math.max(0, Math.round(amountXof))
  const words = numberToFrenchWords(rounded)
  const unit = rounded > 1 ? 'francs CFA' : 'franc CFA'
  return `${words} ${unit}`
}
