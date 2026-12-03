/**
 * Génération PDF Direction (A4 Paysage pour tableaux larges, A4 Portrait pour Synthèse)
 * à la charte graphique Résidence Hôtel Lwili (Nuit de Dapoya #141210, Terre Cuite #b45309,
 * Sable Clair #faf8f5, angles droits 0px), 100 % côté client via `pdf-lib`.
 */

import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from 'pdf-lib'
import type { DirectionReportData } from './csv'

const COLOR_DARK = rgb(20 / 255, 18 / 255, 16 / 255) // #141210
const COLOR_INK = rgb(24 / 255, 21 / 255, 19 / 255) // #181513
const COLOR_SLATE = rgb(87 / 255, 83 / 255, 78 / 255) // #57534e
const COLOR_TERRACOTTA = rgb(180 / 255, 83 / 255, 9 / 255) // #b45309
const COLOR_GOLD = rgb(252 / 255, 211 / 255, 77 / 255) // #fcd34d
const COLOR_SAND = rgb(250 / 255, 248 / 255, 245 / 255) // #faf8f5
const COLOR_LIMESTONE = rgb(245 / 255, 242 / 255, 237 / 255)
const COLOR_BORDER = rgb(226 / 255, 222 / 255, 216 / 255)
const COLOR_AMBER_TINT = rgb(254 / 255, 243 / 255, 199 / 255)
const COLOR_WHITE = rgb(1, 1, 1)

/**
 * Préserve les accents français WinAnsi (é, è, ê, à, ç, ô, ù, °, É) et remplace
 * proprement les glyphes Unicode hors WinAnsi pour éviter toute erreur pdf-lib.
 */
export function sanitizeReportPdfText(raw: string): string {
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

function fitTextToWidth(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string {
  const clean = sanitizeReportPdfText(text)
  if (!clean) return ''
  if (font.widthOfTextAtSize(clean, fontSize) <= maxWidth) return clean

  const ellipsis = '...'
  const ellipsisW = font.widthOfTextAtSize(ellipsis, fontSize)
  let low = 0
  let high = clean.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    const candidate = clean.slice(0, mid)
    if (font.widthOfTextAtSize(candidate, fontSize) + ellipsisW <= maxWidth) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  return `${clean.slice(0, Math.max(0, low)).trimEnd()}${ellipsis}`
}

export async function buildDirectionReportPdf(
  report: DirectionReportData,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  pdfDoc.setTitle(sanitizeReportPdfText(`${report.hotelName} - ${report.title}`))
  pdfDoc.setAuthor(sanitizeReportPdfText(report.hotelName))
  pdfDoc.setSubject(
    sanitizeReportPdfText(
      `Rapport Direction - ${report.periodLabel} (${report.periodRangeText})`,
    ),
  )

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)
  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRoman)

  const isLandscape = report.pdfOrientation === 'landscape'
  const pageWidth = isLandscape ? 841.89 : 595.28
  const pageHeight = isLandscape ? 595.28 : 841.89
  const marginX = 34
  const contentWidth = pageWidth - marginX * 2
  const footerHeight = 34
  const bottomLimit = footerHeight + 14

  // Calcul des largeurs proportionnelles généreuses des colonnes
  const totalWeight = report.columns.reduce(
    (sum, col) => sum + Math.max(0.5, col.pdfWeight),
    0,
  )
  const colWidths = report.columns.map(
    (col) => (Math.max(0.5, col.pdfWeight) / totalWeight) * contentWidth,
  )

  const pages: PDFPage[] = []

  const drawHeaderBanner = (page: PDFPage, isFirstPage: boolean): number => {
    const bannerHeight = isFirstPage ? 74 : 46
    const bannerBottom = pageHeight - bannerHeight

    page.drawRectangle({
      x: 0,
      y: bannerBottom,
      width: pageWidth,
      height: bannerHeight,
      color: COLOR_DARK,
    })

    // Filet terre cuite signature en bas du bandeau
    page.drawRectangle({
      x: 0,
      y: bannerBottom,
      width: pageWidth,
      height: 2.5,
      color: COLOR_TERRACOTTA,
    })

    if (isFirstPage) {
      page.drawText(sanitizeReportPdfText(report.hotelName.toUpperCase()), {
        x: marginX,
        y: pageHeight - 23,
        size: 8.5,
        font: fontBold,
        color: COLOR_GOLD,
      })

      page.drawText(
        fitTextToWidth(report.title, fontSerif, 19, contentWidth - 190),
        {
          x: marginX,
          y: pageHeight - 46,
          size: 19,
          font: fontSerif,
          color: COLOR_WHITE,
        },
      )

      page.drawText(
        fitTextToWidth(report.subtitle, fontRegular, 8.5, contentWidth - 190),
        {
          x: marginX,
          y: pageHeight - 62,
          size: 8.5,
          font: fontRegular,
          color: rgb(214 / 255, 211 / 255, 209 / 255),
        },
      )

      // Bloc métadonnées période à droite
      const meta1 = sanitizeReportPdfText(`Periode : ${report.periodLabel}`)
      const meta2 = sanitizeReportPdfText(report.periodRangeText)
      const meta3 = sanitizeReportPdfText(`Genere le ${report.generatedAtLabel}`)
      const meta4 = 'CONFIDENTIEL - DIRECTION'

      const drawRight = (txt: string, y: number, size: number, bold: boolean, color: ReturnType<typeof rgb>) => {
        const f = bold ? fontBold : fontRegular
        const w = f.widthOfTextAtSize(txt, size)
        page.drawText(txt, {
          x: pageWidth - marginX - w,
          y,
          size,
          font: f,
          color,
        })
      }

      drawRight(meta4, pageHeight - 22, 7.5, true, COLOR_GOLD)
      drawRight(meta1, pageHeight - 36, 8.5, true, COLOR_WHITE)
      drawRight(meta2, pageHeight - 48, 8, false, rgb(214 / 255, 211 / 255, 209 / 255))
      drawRight(meta3, pageHeight - 61, 7.5, false, rgb(168 / 255, 162 / 255, 158 / 255))
    } else {
      page.drawText(
        fitTextToWidth(
          `${report.hotelName} - ${report.title} (suite)`,
          fontBold,
          10.5,
          contentWidth - 170,
        ),
        {
          x: marginX,
          y: pageHeight - 28,
          size: 10.5,
          font: fontBold,
          color: COLOR_WHITE,
        },
      )
      const periodRight = sanitizeReportPdfText(
        `${report.periodLabel} · ${report.periodRangeText}`,
      )
      const prW = fontRegular.widthOfTextAtSize(periodRight, 8)
      page.drawText(periodRight, {
        x: pageWidth - marginX - prW,
        y: pageHeight - 28,
        size: 8,
        font: fontRegular,
        color: COLOR_GOLD,
      })
    }

    return bannerBottom - 18
  }

  const drawHighlightsStrip = (page: PDFPage, startY: number): number => {
    if (report.highlights.length === 0) return startY
    const boxH = 44
    const yBottom = startY - boxH
    const count = report.highlights.length
    const cellW = contentWidth / count

    page.drawRectangle({
      x: marginX,
      y: yBottom,
      width: contentWidth,
      height: boxH,
      color: COLOR_SAND,
      borderColor: COLOR_BORDER,
      borderWidth: 0.75,
    })

    report.highlights.forEach((hl, i) => {
      const cellX = marginX + i * cellW
      if (i > 0) {
        page.drawLine({
          start: { x: cellX, y: yBottom },
          end: { x: cellX, y: yBottom + boxH },
          thickness: 0.75,
          color: COLOR_BORDER,
        })
      }

      page.drawText(
        fitTextToWidth(hl.label.toUpperCase(), fontBold, 7.2, cellW - 18),
        {
          x: cellX + 10,
          y: yBottom + boxH - 15,
          size: 7.2,
          font: fontBold,
          color: COLOR_SLATE,
        },
      )

      page.drawText(fitTextToWidth(hl.value, fontBold, 12, cellW - 18), {
        x: cellX + 10,
        y: yBottom + 10,
        size: 12,
        font: fontBold,
        color: i === 2 ? COLOR_TERRACOTTA : COLOR_INK,
      })
    })

    return yBottom - 16
  }

  const tableHeaderH = 26
  const rowH = 22
  const fontSizeHeader = isLandscape ? 8 : 8.5
  const fontSizeCell = isLandscape ? 8.2 : 8.8
  const cellPadX = 8

  const drawTableHeader = (page: PDFPage, yTop: number): number => {
    const yBottom = yTop - tableHeaderH
    page.drawRectangle({
      x: marginX,
      y: yBottom,
      width: contentWidth,
      height: tableHeaderH,
      color: COLOR_INK,
    })

    let cursorX = marginX
    report.columns.forEach((col, idx) => {
      const w = colWidths[idx]
      const text = fitTextToWidth(
        col.label.toUpperCase(),
        fontBold,
        fontSizeHeader,
        w - cellPadX * 2,
      )
      const textW = fontBold.widthOfTextAtSize(text, fontSizeHeader)
      const x =
        col.align === 'right'
          ? cursorX + w - cellPadX - textW
          : cursorX + cellPadX

      page.drawText(text, {
        x,
        y: yBottom + (tableHeaderH - fontSizeHeader) / 2 + 1.5,
        size: fontSizeHeader,
        font: fontBold,
        color: COLOR_WHITE,
      })
      cursorX += w
    })

    return yBottom
  }

  const drawRow = (
    page: PDFPage,
    yTop: number,
    row: Record<string, string>,
    rowIndex: number,
    isTotals: boolean,
  ): number => {
    const h = isTotals ? 25 : rowH
    const yBottom = yTop - h

    page.drawRectangle({
      x: marginX,
      y: yBottom,
      width: contentWidth,
      height: h,
      color: isTotals
        ? COLOR_AMBER_TINT
        : rowIndex % 2 === 1
          ? COLOR_SAND
          : COLOR_WHITE,
    })

    // Filets verticaux subtils entre colonnes pour bien délimiter les largeurs
    let cursorX = marginX
    report.columns.forEach((col, idx) => {
      const w = colWidths[idx]
      if (idx > 0) {
        page.drawLine({
          start: { x: cursorX, y: yBottom },
          end: { x: cursorX, y: yTop },
          thickness: 0.4,
          color: COLOR_LIMESTONE,
        })
      }

      const rawValue = row[col.key] ?? ''
      const useBold = isTotals || idx === 0 || col.align === 'right'
      const font = useBold ? fontBold : fontRegular
      const text = fitTextToWidth(rawValue, font, fontSizeCell, w - cellPadX * 2)
      const textW = font.widthOfTextAtSize(text, fontSizeCell)
      const x =
        col.align === 'right'
          ? cursorX + w - cellPadX - textW
          : cursorX + cellPadX

      page.drawText(text, {
        x,
        y: yBottom + (h - fontSizeCell) / 2 + 1.5,
        size: fontSizeCell,
        font,
        color: isTotals
          ? COLOR_INK
          : idx === 0
            ? COLOR_INK
            : col.align === 'right'
              ? COLOR_INK
              : COLOR_SLATE,
      })
      cursorX += w
    })

    // Bordure inférieure & latérales du tableau
    page.drawLine({
      start: { x: marginX, y: yBottom },
      end: { x: marginX + contentWidth, y: yBottom },
      thickness: isTotals ? 1 : 0.6,
      color: isTotals ? COLOR_TERRACOTTA : COLOR_BORDER,
    })
    page.drawLine({
      start: { x: marginX, y: yBottom },
      end: { x: marginX, y: yTop },
      thickness: 0.6,
      color: COLOR_BORDER,
    })
    page.drawLine({
      start: { x: marginX + contentWidth, y: yBottom },
      end: { x: marginX + contentWidth, y: yTop },
      thickness: 0.6,
      color: COLOR_BORDER,
    })

    return yBottom
  }

  const createNewPage = (isFirst: boolean): { page: PDFPage; cursorY: number } => {
    const page = pdfDoc.addPage([pageWidth, pageHeight])
    pages.push(page)
    let y = drawHeaderBanner(page, isFirst)
    if (isFirst) {
      y = drawHighlightsStrip(page, y)
    }
    y = drawTableHeader(page, y)
    return { page, cursorY: y }
  }

  let { page, cursorY } = createNewPage(true)

  if (report.rows.length === 0) {
    const emptyY = cursorY - 36
    page.drawRectangle({
      x: marginX,
      y: emptyY,
      width: contentWidth,
      height: 36,
      color: COLOR_SAND,
      borderColor: COLOR_BORDER,
      borderWidth: 0.6,
    })
    page.drawText(
      'Aucune donnee enregistree sur la periode selectionnee.',
      {
        x: marginX + 12,
        y: emptyY + 14,
        size: 9,
        font: fontRegular,
        color: COLOR_SLATE,
      },
    )
  } else {
    report.rows.forEach((row, idx) => {
      if (cursorY - rowH < bottomLimit) {
        const next = createNewPage(false)
        page = next.page
        cursorY = next.cursorY
      }
      cursorY = drawRow(page, cursorY, row, idx, false)
    })

    if (report.totalsRow) {
      if (cursorY - 26 < bottomLimit) {
        const next = createNewPage(false)
        page = next.page
        cursorY = next.cursorY
      }
      cursorY = drawRow(page, cursorY, report.totalsRow, 0, true)
    }
  }

  // Pied de page paginé sur toutes les pages
  const totalPages = pages.length
  pages.forEach((p, idx) => {
    p.drawLine({
      start: { x: marginX, y: footerHeight },
      end: { x: pageWidth - marginX, y: footerHeight },
      thickness: 0.6,
      color: COLOR_BORDER,
    })
    p.drawText(
      sanitizeReportPdfText(
        `${report.hotelName} · Rapport Direction (${report.periodLabel}) · Document interne confidentiel`,
      ),
      {
        x: marginX,
        y: 16,
        size: 7.5,
        font: fontRegular,
        color: COLOR_SLATE,
      },
    )
    const pageLabel = `Page ${idx + 1} / ${totalPages}`
    const pw = fontBold.widthOfTextAtSize(pageLabel, 7.5)
    p.drawText(pageLabel, {
      x: pageWidth - marginX - pw,
      y: 16,
      size: 7.5,
      font: fontBold,
      color: COLOR_INK,
    })
  })

  return pdfDoc.save()
}

export function downloadPdfFile(filename: string, bytes: Uint8Array): void {
  if (typeof window === 'undefined') return
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer
  const blob = new Blob([buffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
