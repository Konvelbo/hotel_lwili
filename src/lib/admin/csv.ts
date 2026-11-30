/**
 * Export CSV RFC 4180 (avec BOM UTF-8 pour ouverture directe dans Excel).
 */

import type { AdminGuestSummary } from './types'

function escapeCsvField(value: string | number): string {
  const str = String(value)
  if (/[",;\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildGuestsCsv(guests: readonly AdminGuestSummary[]): string {
  const headers = [
    'Nom complet',
    'Téléphone / WhatsApp',
    'Email',
    'Nombre de séjours',
    'Total cumulé (FCFA)',
    'Dernière arrivée',
  ]

  const rows = guests.map((g) =>
    [
      escapeCsvField(g.guestName),
      escapeCsvField(g.guestPhone),
      escapeCsvField(g.guestEmail),
      escapeCsvField(g.staysCount),
      escapeCsvField(g.totalSpentXof),
      escapeCsvField(g.lastCheckIn),
    ].join(';'),
  )

  return `\uFEFF${headers.join(';')}\n${rows.join('\n')}`
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  if (typeof window === 'undefined') return
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
