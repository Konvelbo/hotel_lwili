import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { formatAmountInFrenchWordsXof } from './numberToWordsFr'
import {
  computeBurkinaTaxBreakdown,
  type BurkinaFiscalProfile,
} from './fiscalConfig'

export interface DgiInvoiceLineItem {
  designation: string
  quantity: number
  unitPriceXof: number
  totalXof: number
}

export interface DgiInvoiceInput {
  invoiceNumber: string
  receiptNumber: string
  issuedAt: number
  bookingCode: string
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  roomTypeName: string
  roomNumber: string
  hotelPhone: string
  hotelEmail: string
  fiscal: BurkinaFiscalProfile
  customer: {
    fullName: string
    phone: string
    email?: string
    companyName?: string
    ifu?: string
    rccm?: string
    address?: string
  }
  lines: DgiInvoiceLineItem[]
  discountXof: number
  touristTaxXof: number
  bookingTotalTtcXof: number
  paymentAmountXof: number
  bookingTotalPaidXof: number
  paymentMethodLabel: string
  paymentNote?: string
  recordedByName: string
  stickerNumber?: string
  copyLabel?: 'ORIGINAL' | 'DUPLICATA'
}

/**
 * Convertit les caractères Unicode non supportés par WinAnsi (`pdf-lib` StandardFonts)
 * tout en préservant les accents français standards (`é, è, ê, à, ç, ô, ù, °, É`).
 */
export function sanitizePdfText(raw: string): string {
  return raw
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/[’‘]/g, "'")
    .replace(/[“”«»]/g, '"')
    .replace(/[–—−]/g, '-')
    .replace(/→/g, '->')
    .replace(/…/g, '...')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/€/g, 'EUR')
    .replace(/≈/g, '~')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatXofPdf(amount: number): string {
  const n = Math.round(amount)
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(n).toString()
  const grouped = abs.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${grouped} FCFA`
}

function formatFrDateShort(ts: number): string {
  try {
    return sanitizePdfText(
      new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Africa/Ouagadougou',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(ts)),
    )
  } catch {
    return new Date(ts).toISOString().slice(0, 10)
  }
}

function formatIsoToFr(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!m) return sanitizePdfText(iso)
  return `${m[3]}/${m[2]}/${m[1]}`
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const clean = sanitizePdfText(text)
  if (!clean) return []
  const words = clean.split(' ')
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

function drawRightText(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>,
) {
  const clean = sanitizePdfText(text)
  const width = font.widthOfTextAtSize(clean, size)
  page.drawText(clean, { x: rightX - width, y, size, font, color })
}

/**
 * Génère un document PDF A4 conforme à l'Instruction Administrative N°2020-0957/MINEFID/SG/DGI/DLC
 * (CGI art. 562 & 564, Arrêté N°2018-207) du Burkina Faso.
 */
export async function buildDgiInvoicePdf(
  input: DgiInvoiceInput,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  pdfDoc.setTitle(
    sanitizePdfText(
      `Facture Normalisée ${input.invoiceNumber} - ${input.fiscal.legalName}`,
    ),
  )
  pdfDoc.setAuthor(sanitizePdfText(input.fiscal.legalName))
  pdfDoc.setSubject(
    sanitizePdfText(
      `Facture séjour ${input.bookingCode} - ${input.customer.fullName}`,
    ),
  )

  const page = pdfDoc.addPage([595.28, 841.89]) // Format A4 portrait
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRoman)
  const fontSerifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold)

  const colorDark = rgb(0.078, 0.071, 0.063) // #141210
  const colorInk = rgb(0.094, 0.082, 0.075) // #181513
  const colorTerracotta = rgb(0.706, 0.325, 0.035) // #b45309
  const colorGold = rgb(0.988, 0.827, 0.302) // #fcd34d
  const colorSlate = rgb(0.341, 0.325, 0.306) // #57534e
  const colorSand = rgb(0.98, 0.973, 0.961) // #faf8f5
  const colorBorder = rgb(0.84, 0.827, 0.816) // #d6d3d1
  const colorWhite = rgb(1, 1, 1)
  const colorEmerald = rgb(0.016, 0.471, 0.341) // #047857

  const margin = 38
  const pageWidth = 595.28
  const contentWidth = pageWidth - margin * 2
  const rightEdge = pageWidth - margin

  // 1. BANDEAU D'EN-TÊTE SOMBRE (#141210) + EMPLACEMENT STICKER DGI EN HAUT À DROITE
  const headerHeight = 112
  const headerBottomY = 841.89 - headerHeight
  page.drawRectangle({
    x: 0,
    y: headerBottomY,
    width: pageWidth,
    height: headerHeight,
    color: colorDark,
  })
  page.drawRectangle({
    x: 0,
    y: headerBottomY,
    width: pageWidth,
    height: 3,
    color: colorTerracotta,
  })

  // Cadre dédié EMPLACEMENT STICKER DGI en partie supérieure droite (Section IV — p. 6)
  const stickerW = 152
  const stickerH = 60
  const stickerX = rightEdge - stickerW
  const stickerY = 841.89 - 84
  const headerLeftMaxW = contentWidth - stickerW - 18

  // Identité visuelle hôtel à gauche (strictement contenue à gauche du sticker)
  page.drawText(sanitizePdfText(input.fiscal.legalName), {
    x: margin,
    y: 841.89 - 32,
    size: 18.5,
    font: fontSerifBold,
    color: colorWhite,
  })
  page.drawText(
    sanitizePdfText(
      `${input.fiscal.legalForm}  |  ${input.fiscal.taxRegime}  |  ${input.fiscal.taxOffice}`,
    ),
    {
      x: margin,
      y: 841.89 - 49,
      size: 8.5,
      font: fontBold,
      color: colorGold,
    },
  )

  const geoLines = wrapText(
    `${input.fiscal.geoAddress} - ${input.fiscal.postalAddress}`,
    fontRegular,
    8,
    headerLeftMaxW,
  )
  let hy = 841.89 - 65
  for (const ln of geoLines.slice(0, 2)) {
    page.drawText(ln, {
      x: margin,
      y: hy,
      size: 8,
      font: fontRegular,
      color: rgb(0.88, 0.87, 0.85),
    })
    hy -= 12
  }
  const contactLines = wrapText(
    `Tél : ${input.hotelPhone}  |  Email : ${input.hotelEmail}`,
    fontRegular,
    8,
    headerLeftMaxW,
  )
  page.drawText(contactLines[0] ?? '', {
    x: margin,
    y: Math.min(hy, 841.89 - 91),
    size: 8,
    font: fontRegular,
    color: rgb(0.78, 0.76, 0.74),
  })

  // Dessin du cadre Sticker DGI
  page.drawRectangle({
    x: stickerX,
    y: stickerY,
    width: stickerW,
    height: stickerH,
    color: rgb(0.12, 0.11, 0.1),
    borderColor: colorGold,
    borderWidth: 1,
  })
  page.drawText('EMPLACEMENT STICKER DGI', {
    x: stickerX + 10,
    y: stickerY + stickerH - 17,
    size: 7.5,
    font: fontBold,
    color: colorGold,
  })
  if (input.stickerNumber && input.stickerNumber.trim().length > 0) {
    const stickerValLines = wrapText(
      `N° : ${input.stickerNumber.trim()}`,
      fontBold,
      8.5,
      stickerW - 20,
    )
    page.drawText(stickerValLines[0] ?? '', {
      x: stickerX + 10,
      y: stickerY + 26,
      size: 8.5,
      font: fontBold,
      color: colorWhite,
    })
    page.drawText(sanitizePdfText(input.copyLabel ?? 'COPIE / DUPLICATA'), {
      x: stickerX + 10,
      y: stickerY + 12,
      size: 7.2,
      font: fontRegular,
      color: rgb(0.82, 0.8, 0.78),
    })
  } else {
    page.drawText(sanitizePdfText("À apposer sur l'original"), {
      x: stickerX + 10,
      y: stickerY + 26,
      size: 7.6,
      font: fontRegular,
      color: rgb(0.82, 0.8, 0.78),
    })
    page.drawText('Art. 564 CGI - Burkina Faso', {
      x: stickerX + 10,
      y: stickerY + 12,
      size: 7,
      font: fontRegular,
      color: rgb(0.72, 0.7, 0.68),
    })
  }

  // 2. BARRE TITRE & NUMÉROTATION ININTERROMPUE
  let cursorY = headerBottomY - 26
  const balanceRemainingXof = Math.max(
    0,
    input.bookingTotalTtcXof - input.bookingTotalPaidXof,
  )
  const paymentStatusLabel =
    balanceRemainingXof === 0
      ? 'FACTURE PAYÉE INTÉGRALEMENT'
      : 'ACOMPTE ENCAISSÉ - SOLDE RESTANT'

  page.drawText(
    sanitizePdfText(`FACTURE NORMALISÉE N° ${input.invoiceNumber}`),
    {
      x: margin,
      y: cursorY,
      size: 14,
      font: fontSerifBold,
      color: colorInk,
    },
  )
  drawRightText(
    page,
    paymentStatusLabel,
    rightEdge,
    cursorY + 2,
    fontBold,
    8.5,
    balanceRemainingXof === 0 ? colorEmerald : colorTerracotta,
  )

  cursorY -= 16
  page.drawText(
    sanitizePdfText(
      `Date d'établissement : ${formatFrDateShort(input.issuedAt)}   |   Reçu caisse : ${input.receiptNumber}   |   Dossier : ${input.bookingCode}`,
    ),
    {
      x: margin,
      y: cursorY,
      size: 8.5,
      font: fontRegular,
      color: colorSlate,
    },
  )

  cursorY -= 13
  page.drawLine({
    start: { x: margin, y: cursorY },
    end: { x: rightEdge, y: cursorY },
    thickness: 1,
    color: colorBorder,
  })

  // 3. DEUX COLONNES D'IDENTIFICATION LÉGALE (ÉMETTEUR / CLIENT — Art. 564 CGI)
  cursorY -= 14
  const colGap = 14
  const colW = (contentWidth - colGap) / 2
  const boxH = 128
  const boxBottomY = cursorY - boxH

  // Colonne Gauche : Identification du redevable (Émetteur)
  page.drawRectangle({
    x: margin,
    y: boxBottomY,
    width: colW,
    height: boxH,
    color: colorSand,
    borderColor: colorBorder,
    borderWidth: 0.8,
  })
  page.drawText(sanitizePdfText('IDENTIFICATION DU REDEVABLE (ÉMETTEUR)'), {
    x: margin + 10,
    y: cursorY - 14,
    size: 7.5,
    font: fontBold,
    color: colorTerracotta,
  })

  const emitterLines: Array<[string, string, number?]> = [
    ['Raison sociale :', `${input.fiscal.legalName} (${input.fiscal.legalForm})`, 1],
    ['N° IFU :', input.fiscal.ifu, 1],
    ['N° RCCM :', input.fiscal.rccm, 1],
    ['Régime / Impôts :', `${input.fiscal.taxRegime} - ${input.fiscal.taxOffice}`, 1],
    ['Cadastre :', input.fiscal.cadastralAddress, 2],
    ['Banque / RIB :', input.fiscal.bankDetails, 2],
  ]

  let emY = cursorY - 28
  for (const [k, v, maxLines = 1] of emitterLines) {
    const valWrapped = wrapText(v, fontRegular, 7.6, colW - 88)
    page.drawText(sanitizePdfText(k), {
      x: margin + 10,
      y: emY,
      size: 7.6,
      font: fontBold,
      color: colorSlate,
    })
    const drawn = valWrapped.slice(0, maxLines)
    for (let li = 0; li < drawn.length; li += 1) {
      page.drawText(drawn[li], {
        x: margin + 84,
        y: emY - li * 10,
        size: 7.6,
        font: fontRegular,
        color: colorInk,
      })
    }
    emY -= drawn.length > 1 ? 22 : 13
  }

  // Colonne Droite : Identification du client
  const clientX = margin + colW + colGap
  page.drawRectangle({
    x: clientX,
    y: boxBottomY,
    width: colW,
    height: boxH,
    color: colorWhite,
    borderColor: colorBorder,
    borderWidth: 0.8,
  })
  page.drawText('IDENTIFICATION DU CLIENT', {
    x: clientX + 10,
    y: cursorY - 14,
    size: 7.5,
    font: fontBold,
    color: colorTerracotta,
  })

  const clientRows: Array<[string, string, number?]> = [
    [
      input.customer.companyName ? 'Raison sociale :' : 'Nom & prénom :',
      input.customer.companyName
        ? `${input.customer.companyName} (${input.customer.fullName})`
        : input.customer.fullName,
      2,
    ],
    ['Téléphone :', input.customer.phone || '-', 1],
    ['Email :', input.customer.email || '-', 1],
    ['Adresse / BP :', input.customer.address || 'Ouagadougou, Burkina Faso', 2],
  ]
  if (input.customer.ifu) {
    clientRows.push(['N° IFU client :', input.customer.ifu, 1])
  }
  if (input.customer.rccm) {
    clientRows.push(['N° RCCM client :', input.customer.rccm, 1])
  }

  let clY = cursorY - 28
  for (const [k, v, maxLines = 1] of clientRows.slice(0, 6)) {
    const valWrapped = wrapText(v, fontRegular, 7.6, colW - 86)
    page.drawText(sanitizePdfText(k), {
      x: clientX + 10,
      y: clY,
      size: 7.6,
      font: fontBold,
      color: colorSlate,
    })
    const drawn = valWrapped.slice(0, maxLines)
    for (let li = 0; li < drawn.length; li += 1) {
      page.drawText(drawn[li], {
        x: clientX + 82,
        y: clY - li * 10,
        size: 7.6,
        font: fontRegular,
        color: colorInk,
      })
    }
    clY -= drawn.length > 1 ? 22 : 13
  }

  // 4. OBJET DE LA TRANSACTION (retour à la ligne automatique — zéro débordement)
  cursorY = boxBottomY - 16
  const objetRaw = `OBJET : Prestation d'hébergement hôtelier - ${input.roomTypeName} (Chambre ${input.roomNumber}) du ${formatIsoToFr(input.checkIn)} au ${formatIsoToFr(input.checkOut)} (${input.nights} nuit${input.nights > 1 ? 's' : ''}, ${input.adults} adulte${input.adults > 1 ? 's' : ''}${input.children > 0 ? `, ${input.children} enfant${input.children > 1 ? 's' : ''}` : ''}).`
  const objetLines = wrapText(objetRaw, fontBold, 8.3, contentWidth)
  for (const ln of objetLines) {
    page.drawText(ln, {
      x: margin,
      y: cursorY,
      size: 8.3,
      font: fontBold,
      color: colorInk,
    })
    cursorY -= 12
  }

  // 5. TABLEAU DÉTAILLÉ DES PRESTATIONS
  cursorY -= 6
  const tableHeaderH = 22
  page.drawRectangle({
    x: margin,
    y: cursorY - tableHeaderH,
    width: contentWidth,
    height: tableHeaderH,
    color: colorDark,
  })

  const colDesX = margin + 8
  const colQtyRightX = margin + 322
  const colPuRightX = margin + 416
  const colTotRightX = rightEdge - 8

  page.drawText(sanitizePdfText('DÉSIGNATION DE LA PRESTATION'), {
    x: colDesX,
    y: cursorY - 14,
    size: 7.8,
    font: fontBold,
    color: colorGold,
  })
  drawRightText(page, 'QTÉ', colQtyRightX, cursorY - 14, fontBold, 7.8, colorGold)
  drawRightText(page, 'P.U. (FCFA)', colPuRightX, cursorY - 14, fontBold, 7.8, colorGold)
  drawRightText(page, 'MONTANT (FCFA)', colTotRightX, cursorY - 14, fontBold, 7.8, colorGold)

  cursorY -= tableHeaderH

  const allLines: DgiInvoiceLineItem[] = [...input.lines]
  if (input.discountXof > 0) {
    allLines.push({
      designation: 'Remise commerciale / long séjour',
      quantity: 1,
      unitPriceXof: -input.discountXof,
      totalXof: -input.discountXof,
    })
  }
  if (input.touristTaxXof > 0) {
    allLines.push({
      designation: `Taxe de séjour (${input.nights} nuit${input.nights > 1 ? 's' : ''})`,
      quantity: input.nights,
      unitPriceXof: Math.round(input.touristTaxXof / Math.max(1, input.nights)),
      totalXof: input.touristTaxXof,
    })
  }

  for (let i = 0; i < allLines.length; i += 1) {
    const item = allLines[i]
    const wrapped = wrapText(item.designation, fontRegular, 8.4, 275)
    const rowH = Math.max(22, wrapped.length * 11 + 10)

    if (i % 2 === 1) {
      page.drawRectangle({
        x: margin,
        y: cursorY - rowH,
        width: contentWidth,
        height: rowH,
        color: colorSand,
      })
    }

    let lineY = cursorY - 14
    for (const ln of wrapped) {
      page.drawText(ln, {
        x: colDesX,
        y: lineY,
        size: 8.4,
        font: fontRegular,
        color: colorInk,
      })
      lineY -= 11
    }

    drawRightText(
      page,
      String(item.quantity),
      colQtyRightX,
      cursorY - 14,
      fontRegular,
      8.4,
      colorInk,
    )
    drawRightText(
      page,
      formatXofPdf(item.unitPriceXof),
      colPuRightX,
      cursorY - 14,
      fontRegular,
      8.4,
      colorSlate,
    )
    drawRightText(
      page,
      formatXofPdf(item.totalXof),
      colTotRightX,
      cursorY - 14,
      fontBold,
      8.4,
      item.totalXof < 0 ? colorEmerald : colorInk,
    )

    cursorY -= rowH
    page.drawLine({
      start: { x: margin, y: cursorY },
      end: { x: rightEdge, y: cursorY },
      thickness: 0.6,
      color: colorBorder,
    })
  }

  // 6. DÉCOMPOSITION FISCALE (HT / TVA / TTC) + RÉCAPITULATIF DE RÈGLEMENT
  const tax = computeBurkinaTaxBreakdown({
    totalTtcXof: input.bookingTotalTtcXof,
    touristTaxXof: input.touristTaxXof,
    vatEnabled: input.fiscal.vatEnabled,
    vatRatePct: input.fiscal.vatRatePct,
  })

  cursorY -= 18
  const summaryBoxW = 248
  const summaryX = rightEdge - summaryBoxW
  const leftNoteW = contentWidth - summaryBoxW - 18

  let leftY = cursorY
  page.drawText(sanitizePdfText('MODALITÉS & CONFIRMATION DE RÈGLEMENT'), {
    x: margin,
    y: leftY,
    size: 8,
    font: fontBold,
    color: colorTerracotta,
  })
  leftY -= 15
  const payMeta = [
    `Moyen de règlement : ${input.paymentMethodLabel}`,
    `Encaissé par : ${input.recordedByName}`,
    `Référence reçu : ${input.receiptNumber}`,
  ]
  if (input.paymentNote && input.paymentNote.trim()) {
    payMeta.push(`Note caisse : ${input.paymentNote.trim()}`)
  }
  for (const m of payMeta) {
    for (const ln of wrapText(m, fontRegular, 8, leftNoteW)) {
      page.drawText(ln, {
        x: margin,
        y: leftY,
        size: 8,
        font: fontRegular,
        color: colorSlate,
      })
      leftY -= 12
    }
  }

  const summaryRows: Array<{
    label: string
    value: string
    bold?: boolean
    accent?: 'terracotta' | 'emerald'
    dividerAbove?: boolean
  }> = []

  if (input.fiscal.vatEnabled && input.fiscal.vatRatePct > 0) {
    summaryRows.push({
      label: 'Montant Hors TVA (HT)',
      value: formatXofPdf(tax.amountHtXof),
    })
    summaryRows.push({
      label: `TVA (${input.fiscal.vatRatePct} %)`,
      value: formatXofPdf(tax.vatAmountXof),
    })
    if (tax.touristTaxXof > 0) {
      summaryRows.push({
        label: 'Taxe de séjour (hors TVA)',
        value: formatXofPdf(tax.touristTaxXof),
      })
    }
    summaryRows.push({
      label: 'TOTAL TTC DÛ',
      value: formatXofPdf(tax.totalTtcXof),
      bold: true,
      accent: 'terracotta',
      dividerAbove: true,
    })
  } else {
    summaryRows.push({
      label: input.fiscal.vatExemptReason || 'Régime non assujetti TVA',
      value: 'Exonéré / 0 FCFA',
    })
    summaryRows.push({
      label: 'MONTANT TOTAL NET DÛ',
      value: formatXofPdf(tax.totalTtcXof),
      bold: true,
      accent: 'terracotta',
      dividerAbove: true,
    })
  }

  summaryRows.push({
    label: 'Montant encaissé (ce reçu)',
    value: formatXofPdf(input.paymentAmountXof),
    bold: true,
    accent: 'emerald',
    dividerAbove: true,
  })
  summaryRows.push({
    label: 'Total cumulé encaissé',
    value: formatXofPdf(input.bookingTotalPaidXof),
  })
  summaryRows.push({
    label: 'Solde restant à régler',
    value: formatXofPdf(balanceRemainingXof),
    bold: balanceRemainingXof > 0,
    accent: balanceRemainingXof > 0 ? 'terracotta' : 'emerald',
  })

  const summaryRowH = 17
  const summaryTotalH = summaryRows.length * summaryRowH + 14
  page.drawRectangle({
    x: summaryX,
    y: cursorY - summaryTotalH + 10,
    width: summaryBoxW,
    height: summaryTotalH,
    color: colorSand,
    borderColor: colorBorder,
    borderWidth: 0.8,
  })

  let sy = cursorY - 4
  for (const row of summaryRows) {
    if (row.dividerAbove) {
      page.drawLine({
        start: { x: summaryX + 8, y: sy + 11 },
        end: { x: rightEdge - 8, y: sy + 11 },
        thickness: 0.7,
        color: colorBorder,
      })
    }
    const font = row.bold ? fontBold : fontRegular
    const valColor =
      row.accent === 'terracotta'
        ? colorTerracotta
        : row.accent === 'emerald'
          ? colorEmerald
          : colorInk

    page.drawText(sanitizePdfText(row.label), {
      x: summaryX + 10,
      y: sy,
      size: row.bold ? 8.5 : 8,
      font,
      color: row.bold ? colorInk : colorSlate,
    })
    drawRightText(
      page,
      row.value,
      rightEdge - 10,
      sy,
      font,
      row.bold ? 9 : 8.2,
      valColor,
    )
    sy -= summaryRowH
  }

  // 7. ARRÊTÉ DE FACTURE EN TOUTES LETTRES (OHADA / UEMOA)
  cursorY = Math.min(leftY, cursorY - summaryTotalH) - 18
  const amountWords = formatAmountInFrenchWordsXof(input.bookingTotalTtcXof)
  const eurApprox = Math.round(input.bookingTotalTtcXof / 655.957)
  const arreteText = `Arrêtée la présente facture à la somme de : ${amountWords} (${formatXofPdf(input.bookingTotalTtcXof)}, soit environ ${eurApprox} EUR à titre indicatif).`
  const arreteLines = wrapText(arreteText, fontSerif, 9.5, contentWidth - 20)
  const arreteBoxH = arreteLines.length * 13 + 16

  page.drawRectangle({
    x: margin,
    y: cursorY - arreteBoxH + 10,
    width: contentWidth,
    height: arreteBoxH,
    color: colorWhite,
    borderColor: colorInk,
    borderWidth: 0.8,
  })

  let ay = cursorY - 6
  for (const ln of arreteLines) {
    page.drawText(ln, {
      x: margin + 10,
      y: ay,
      size: 9.5,
      font: fontSerif,
      color: colorInk,
    })
    ay -= 13
  }

  // 8. PIED DE PAGE LÉGAL DGI BURKINA FASO
  const footerY = 48
  page.drawLine({
    start: { x: margin, y: footerY + 18 },
    end: { x: rightEdge, y: footerY + 18 },
    thickness: 0.8,
    color: colorBorder,
  })
  page.drawText(
    sanitizePdfText(
      `${input.fiscal.legalName} (${input.fiscal.legalForm}) - IFU : ${input.fiscal.ifu} - RCCM : ${input.fiscal.rccm} - ${input.fiscal.taxRegime}`,
    ),
    {
      x: margin,
      y: footerY + 4,
      size: 7.5,
      font: fontBold,
      color: colorSlate,
    },
  )
  page.drawText(
    sanitizePdfText(
      "Facture établie selon les mentions obligatoires de l'article 564 du CGI (Burkina Faso). Document comptable à conserver 5 exercices (Art. 563 CGI).",
    ),
    {
      x: margin,
      y: footerY - 8,
      size: 7.2,
      font: fontRegular,
      color: colorSlate,
    },
  )

  return await pdfDoc.save()
}
