/**
 * Lit les informations fiscales DGI Burkina Faso (Art. 562 & 564 CGI) depuis les variables
 * d'environnement Convex (`HOTEL_*`), afin de pouvoir tout mettre à jour facilement à la livraison
 * via `.env.local` + `pnpm run sync:fiscal-env`.
 */

declare const process: { env?: Record<string, string | undefined> }

export interface BurkinaFiscalProfile {
  legalForm: string
  legalName: string
  ifu: string
  rccm: string
  taxRegime: string
  taxOffice: string
  vatEnabled: boolean
  vatRatePct: number
  vatExemptReason: string
  geoAddress: string
  cadastralAddress: string
  postalAddress: string
  bankDetails: string
  invoicePrefix: string
}

function readEnv(key: string, fallback: string): string {
  const val = process.env?.[key]?.trim()
  return val && val.length > 0 ? val : fallback
}

export function loadBurkinaFiscalProfile(hotelFallback: {
  name: string
  address: string
  city: string
  country: string
}): BurkinaFiscalProfile {
  const vatEnabledRaw = (process.env?.HOTEL_VAT_ENABLED ?? 'true')
    .trim()
    .toLowerCase()
  const vatEnabled =
    vatEnabledRaw !== 'false' && vatEnabledRaw !== '0' && vatEnabledRaw !== 'non'

  const parsedRate = Number(process.env?.HOTEL_VAT_RATE_PCT ?? '18')
  const vatRatePct =
    vatEnabled && Number.isFinite(parsedRate) && parsedRate > 0 ? parsedRate : 0

  return {
    legalForm: readEnv('HOTEL_LEGAL_FORM', 'SARL'),
    legalName: readEnv('HOTEL_LEGAL_NAME', hotelFallback.name),
    ifu: readEnv('HOTEL_IFU', 'À renseigner (IFU DGI)'),
    rccm: readEnv('HOTEL_RCCM', 'À renseigner (RCCM)'),
    taxRegime: readEnv('HOTEL_TAX_REGIME', 'RNI'),
    taxOffice: readEnv('HOTEL_TAX_OFFICE', 'DCI Ouaga I'),
    vatEnabled,
    vatRatePct,
    vatExemptReason: readEnv(
      'HOTEL_VAT_EXEMPT_REASON',
      vatEnabled ? '' : 'TVA non applicable (non assujetti)',
    ),
    geoAddress: readEnv(
      'HOTEL_GEO_ADDRESS',
      `${hotelFallback.address}, ${hotelFallback.city}, ${hotelFallback.country}`,
    ),
    cadastralAddress: readEnv(
      'HOTEL_CADASTRAL_ADDRESS',
      'Secteur / Section / Lot / Parcelle à renseigner',
    ),
    postalAddress: readEnv(
      'HOTEL_POSTAL_ADDRESS',
      '01 BP 0000 Ouagadougou 01, Burkina Faso',
    ),
    bankDetails: readEnv(
      'HOTEL_BANK_DETAILS',
      'Coordonnées bancaires à renseigner (.env)',
    ),
    invoicePrefix: readEnv('HOTEL_INVOICE_PREFIX', 'FAC')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'FAC',
  }
}

/**
 * Calcule la décomposition fiscale exacte en entiers XOF (HT + TVA = TTC taxable sans écart d'arrondi).
 */
export function computeBurkinaTaxBreakdown(params: {
  totalTtcXof: number
  touristTaxXof: number
  vatEnabled: boolean
  vatRatePct: number
}): {
  taxableTtcXof: number
  amountHtXof: number
  vatAmountXof: number
  touristTaxXof: number
  totalTtcXof: number
} {
  const totalTtcXof = Math.max(0, Math.round(params.totalTtcXof))
  const touristTaxXof = Math.max(
    0,
    Math.min(totalTtcXof, Math.round(params.touristTaxXof)),
  )
  const taxableTtcXof = Math.max(0, totalTtcXof - touristTaxXof)

  if (!params.vatEnabled || params.vatRatePct <= 0) {
    return {
      taxableTtcXof,
      amountHtXof: taxableTtcXof,
      vatAmountXof: 0,
      touristTaxXof,
      totalTtcXof,
    }
  }

  const amountHtXof = Math.round(taxableTtcXof / (1 + params.vatRatePct / 100))
  const vatAmountXof = taxableTtcXof - amountHtXof

  return {
    taxableTtcXof,
    amountHtXof,
    vatAmountXof,
    touristTaxXof,
    totalTtcXof,
  }
}
