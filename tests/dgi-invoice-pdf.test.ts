import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import {
  formatAmountInFrenchWordsXof,
  numberToFrenchWords,
} from '../convex/lib/invoice/numberToWordsFr'
import {
  computeBurkinaTaxBreakdown,
  type BurkinaFiscalProfile,
} from '../convex/lib/invoice/fiscalConfig'
import {
  buildDgiInvoicePdf,
  sanitizePdfText,
} from '../convex/lib/invoice/buildDgiInvoicePdf'

const SAMPLE_FISCAL: BurkinaFiscalProfile = {
  legalForm: 'SARL',
  legalName: 'Résidence Hôtel Lwili',
  ifu: '00123456A',
  rccm: 'BF OUA 2024 B 1234',
  taxRegime: 'RNI',
  taxOffice: 'DCI Ouaga I',
  vatEnabled: true,
  vatRatePct: 18,
  vatExemptReason: '',
  geoAddress: '12-63 Avenue Sacré-Cœur de Dapoya, Ouagadougou',
  cadastralAddress: 'Secteur 03, Section AB, Lot 12, Parcelle 04',
  postalAddress: '01 BP 1234 Ouagadougou 01, Burkina Faso',
  bankDetails: 'Coris Bank International — BF001 01001 012345678901 12',
  invoicePrefix: 'FAC',
}

describe('Facture Normalisée DGI Burkina Faso (Art. 564 CGI)', () => {
  it('convertit les montants FCFA en toutes lettres françaises', () => {
    expect(numberToFrenchWords(0)).toBe('zéro')
    expect(numberToFrenchWords(80)).toBe('quatre-vingts')
    expect(numberToFrenchWords(1000)).toBe('mille')
    expect(formatAmountInFrenchWordsXof(319600)).toBe(
      'trois cent dix-neuf mille six cents francs CFA',
    )
    expect(formatAmountInFrenchWordsXof(1250000)).toBe(
      'un million deux cent cinquante mille francs CFA',
    )
  })

  it('calcule exactement HT + TVA = TTC (18 % et non-assujetti)', () => {
    const withVat = computeBurkinaTaxBreakdown({
      totalTtcXof: 319600,
      touristTaxXof: 0,
      vatEnabled: true,
      vatRatePct: 18,
    })
    expect(withVat.amountHtXof + withVat.vatAmountXof).toBe(319600)
    expect(withVat.vatAmountXof).toBeGreaterThan(48000)

    const withoutVat = computeBurkinaTaxBreakdown({
      totalTtcXof: 319600,
      touristTaxXof: 0,
      vatEnabled: false,
      vatRatePct: 0,
    })
    expect(withoutVat.vatAmountXof).toBe(0)
    expect(withoutVat.amountHtXof).toBe(319600)
  })

  it('nettoie les glyphes non WinAnsi sans perdre le sens', () => {
    expect(sanitizePdfText('Sacré-Cœur · 319\u202f600 FCFA → ≈ 487 €')).toBe(
      'Sacré-Coeur · 319 600 FCFA -> ~ 487 EUR',
    )
  })

  it('génère un fichier PDF A4 valide conforme DGI (avec TVA, sticker et client pro IFU)', async () => {
    const bytes = await buildDgiInvoicePdf({
      invoiceNumber: 'FAC-2026-00001',
      receiptNumber: 'REC-LWL-2739-001',
      issuedAt: Date.UTC(2026, 11, 1, 18, 0, 0),
      bookingCode: 'LWL-2739',
      checkIn: '2026-12-02',
      checkOut: '2026-12-10',
      nights: 8,
      adults: 2,
      children: 0,
      roomTypeName: 'Bungalow Rond Toit de Chaume',
      roomNumber: 'B01',
      hotelPhone: '+226 70 00 00 00',
      hotelEmail: 'fiatechnologiecam@gmail.com',
      fiscal: SAMPLE_FISCAL,
      customer: {
        fullName: 'KONVELBO Samuel',
        phone: '+226 66 60 74 50',
        email: 'samuel@example.bf',
        companyName: 'Faso Tech SARL',
        ifu: '00987654B',
        rccm: 'BF OUA 2023 B 9988',
        address: '01 BP 4512 Ouagadougou 01',
      },
      lines: [
        {
          designation: 'Hébergement : Bungalow Rond Toit de Chaume (B01)',
          quantity: 8,
          unitPriceXof: 44000,
          totalXof: 352000,
        },
      ],
      discountXof: 32400,
      touristTaxXof: 0,
      bookingTotalTtcXof: 319600,
      paymentAmountXof: 319600,
      bookingTotalPaidXof: 319600,
      paymentMethodLabel: 'Espèces (guichet)',
      paymentNote: 'Caisse réception matin',
      recordedByName: 'Propriétaire Hôtel Lwili',
      stickerNumber: 'BF-DGI-2026-000142',
      copyLabel: 'DUPLICATA',
    })

    expect(bytes.byteLength).toBeGreaterThan(2000)
    const header = new TextDecoder('ascii').decode(bytes.slice(0, 5))
    expect(header).toBe('%PDF-')

    const parsed = await PDFDocument.load(bytes)
    expect(parsed.getPageCount()).toBe(1)
    const { width, height } = parsed.getPage(0).getSize()
    expect(Math.round(width)).toBe(595)
    expect(Math.round(height)).toBe(842)

    if (process.env.WRITE_SAMPLE_PDF_PATH) {
      fs.writeFileSync(process.env.WRITE_SAMPLE_PDF_PATH, bytes)
    }
  })
})
