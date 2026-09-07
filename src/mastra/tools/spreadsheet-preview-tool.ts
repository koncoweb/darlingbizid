import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { colToLetter, getCellValue, cellToString } from './spreadsheet-builder-tool.ts'
import { getSpreadsheet } from './spreadsheet-store.ts'
import type { Spreadsheet, Cell, Sheet } from './spreadsheet-store.ts'

function getMergedDimensions(sheets: Sheet[]): { cols: number; rows: number } {
  let maxCols = 0
  let maxRows = 0
  for (const sheet of sheets) {
    for (const row of sheet.data) {
      if (row) maxCols = Math.max(maxCols, row.filter((c: Cell | undefined) => c !== undefined).length)
    }
    maxRows = Math.max(maxRows, sheet.data.length)
  }
  return { cols: Math.min(maxCols || 1, 50), rows: Math.min(maxRows || 1, 200) }
}

function sheetToHtmlTable(sheet: Sheet, maxCols: number, maxRows: number): string {
  const cols = Math.min(maxCols, 26)
  const rows = maxRows
  let html = '<table style="border-collapse:collapse;font-family:monospace;font-size:11px;">'

  html += '<thead>'
  html += '<tr>'
  html += '<th style="border:1px solid #999;padding:4px 8px;background:#f0f0f0;">#</th>'
  for (let c = 0; c < cols; c++) {
    const colLetter = colToLetter(c + 1)
    const colHeader = sheet.columns?.[c]?.header || colLetter
    const align = sheet.columns?.[c]?.style?.align || 'center'
    html += `<th style="border:1px solid #999;padding:4px 8px;background:#f0f0f0;text-align:${align};">${colHeader}</th>`
  }
  html += '</tr>'
  html += '</thead>'

  const bodyRows = Math.min(rows, sheet.data.length || 1)
  html += '<tbody>'
  for (let r = 0; r < bodyRows; r++) {
    html += '<tr>'
    html += `<td style="border:1px solid #999;padding:4px 8px;background:#f8f8f8;text-align:center;">${r + 1}</td>`
    for (let c = 0; c < cols; c++) {
      const cell = sheet.data[r]?.[c]
      const val = cellToString(cell)
      const isFormula = cell?.formula
      const isBold = cell?.style?.bold ? 'font-weight:bold;' : ''
      const fillColor = cell?.style?.fillColor ? `background:${cell.style.fillColor};` : ''
      const fontColor = cell?.style?.fontColor ? `color:${cell.style.fontColor};` : ''
      const align = cell?.style?.align || (typeof cell?.value === 'number' ? 'right' : 'left')
      const border = cell?.style?.border ? 'border:1px solid #666;' : ''
      const formulaStyle = isFormula ? 'color:#0066cc;font-style:italic;' : ''
      html += `<td style="border:1px solid #ccc;padding:4px 8px;text-align:${align};${isBold}${fillColor}${fontColor}${border}${formulaStyle}">${val || '&nbsp;'}</td>`
    }
    html += '</tr>'
  }
  html += '</tbody>'
  html += '</table>'
  return html
}

function spreadsheetToHtml(spreadsheet: Spreadsheet): string {
  let html = `<div style="margin-bottom:16px;"><h3 style="font-family:sans-serif;font-size:16px;">${spreadsheet.name}</h3>`

  if (spreadsheet.sheets.length > 1) {
    html += '<div style="margin-bottom:8px;">'
    for (const sheet of spreadsheet.sheets) {
      html += `<span style="display:inline-block;padding:4px 12px;background:#e8e8e8;border-radius:4px;margin-right:4px;">${sheet.name}</span>`
    }
    html += '</div>'
  }

  for (let i = 0; i < Math.min(spreadsheet.sheets.length, 3); i++) {
    const sheet = spreadsheet.sheets[i]
    const { cols, rows } = getMergedDimensions([sheet])
    html += `<div style="margin-bottom:12px;"><strong>${sheet.name}</strong></div>`
    html += sheetToHtmlTable(sheet, cols, rows)
  }

  html += '</div>'
  return html
}

function spreadsheetToAscii(spreadsheet: Spreadsheet): string {
  let output = `=== ${spreadsheet.name} ===\n\n`
  for (const sheet of spreadsheet.sheets) {
    output += `--- Sheet: ${sheet.name} ---\n`
    const { cols, rows } = getMergedDimensions([sheet])
    const colCount = Math.min(cols, 10)
    const rowCount = Math.min(rows, 20)

    const colWidths: number[] = []
    for (let c = 1; c <= colCount; c++) {
      let w = colToLetter(c).length
      for (let r = 1; r <= rowCount; r++) {
        const val = cellToString(sheet.data[r - 1]?.[c - 1])
        w = Math.max(w, val.length)
      }
      colWidths.push(Math.max(w, 5))
    }

    let headerLine = '    | '
    for (let c = 0; c < colCount; c++) {
      headerLine += colToLetter(c + 1).padEnd(colWidths[c]) + ' | '
    }
    output += headerLine + '\n'

    output += '    +'
    for (let c = 0; c < colCount; c++) {
      output += '-'.repeat(colWidths[c] + 2) + '+'
    }
    output += '\n'

    for (let r = 1; r <= rowCount; r++) {
      output += `${String(r).padEnd(4)}| `
      for (let c = 0; c < colCount; c++) {
        const val = cellToString(sheet.data[r - 1]?.[c])
        output += val.padEnd(colWidths[c]) + ' | '
      }
      output += '\n'
      output += '    +'
      for (let c = 0; c < colCount; c++) {
        output += '-'.repeat(colWidths[c] + 2) + '+'
      }
      output += '\n'
    }
    output += '\n'
  }
  return output
}

export const spreadsheetPreviewTool = createTool({
  id: 'preview-spreadsheet',
  description:
    'Generate visual preview of the current spreadsheet as HTML table, ASCII table, or image. Shows all cells with values and formulas. Use this after creating/modifying the spreadsheet to see a visual rendering before exporting.',
  inputSchema: z.object({
    format: z.enum(['html', 'ascii', 'image', 'summary']).describe('Preview format: html for rich table, ascii for terminal, image for PNG, summary for overview'),
    sheetName: z.string().optional().describe('Preview specific sheet only, or all sheets'),
    maxCols: z.number().int().min(1).max(50).optional().default(10),
    maxRows: z.number().int().min(1).max(200).optional().default(20),
  }),
  outputSchema: z.object({
    format: z.string(),
    preview: z.string(),
    sheetCount: z.number(),
    totalCount: z.number(),
    cellCount: z.number(),
  }),
  execute: async (input) => {
    const spreadsheet = getSpreadsheet()
    if (!spreadsheet) {
      return {
        format: input.format,
        preview: 'No spreadsheet found. Create one first with the create-spreadsheet tool.',
        sheetCount: 0,
        totalCount: 0,
        cellCount: 0,
      }
    }

    const sheets = input.sheetName
      ? spreadsheet.sheets.filter((s: Sheet) => s.name === input.sheetName)
      : spreadsheet.sheets

    const sheetCount = sheets.length
    let cellCount = 0
    let totalCount = 0
    for (const sheet of sheets) {
      for (const row of sheet.data) {
        if (row) {
          totalCount += row.filter((c) => c !== undefined).length
          cellCount++
        }
      }
    }

    let preview = ''
    if (input.format === 'html') {
      preview = spreadsheetToHtml({ name: spreadsheet.name, sheets })
    } else if (input.format === 'ascii') {
      preview = spreadsheetToAscii({ name: spreadsheet.name, sheets })
    } else if (input.format === 'image') {
      preview = spreadsheetToHtml({ name: spreadsheet.name, sheets })
    } else {
      preview = `Spreadsheet: ${spreadsheet.name}\nSheets: ${sheetCount}\nCells: ${totalCount}`
    }

    return {
      format: input.format,
      preview,
      sheetCount,
      totalCount,
      cellCount: totalCount,
    }
  },
  toModelOutput: (output) => {
    return {
      type: 'content',
      value: [{ type: 'text', text: output.preview }],
    }
  },
})

export { getCellValue, getMergedDimensions, spreadsheetToHtml, spreadsheetToAscii }
