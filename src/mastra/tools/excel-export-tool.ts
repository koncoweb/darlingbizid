import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import ExcelJS from 'exceljs'
import * as fs from 'fs'
import * as path from 'path'
import { getSpreadsheet } from './spreadsheet-store.ts'
import { colToLetter } from './spreadsheet-builder-tool.ts'
import type { Cell, Spreadsheet } from './spreadsheet-store.ts'

function cellToExcelValue(cell: Cell | undefined): ExcelJS.CellValue {
  if (!cell) return null
  if (cell.formula) {
    return { formula: cell.formula, result: null as any }
  }
  if (cell.value === null || cell.value === undefined) return null
  return cell.value
}

function applyCellStyle(cell: ExcelJS.Cell, style?: Cell['style']): void {
  if (!style) return
  if (style.bold !== undefined) cell.font = cell.font || { bold: style.bold }
  if (style.fillColor) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: style.fillColor.startsWith('FF') ? style.fillColor : 'FF' + style.fillColor } }
  if (style.fontColor) {
    cell.font = cell.font || {}
    cell.font.color = { argb: style.fontColor.startsWith('FF') ? style.fontColor : 'FF' + style.fontColor }
  }
  if (style.align) {
    cell.alignment = { horizontal: style.align as any }
  }
  if (style.border) {
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    }
  }
}

export const excelExportTool = createTool({
  id: 'export-excel',
  description:
    'Export the current spreadsheet to a .xlsx file. Generates a downloadable Excel file with all sheets, values, formulas, and styling. Returns the file path and base64 content for download.',
  inputSchema: z.object({
    fileName: z.string().optional().describe('Output filename (without extension), defaults to spreadsheet name'),
    outputPath: z.string().optional().describe('Directory to save the file, defaults to ./output'),
    includeSummary: z.boolean().optional().default(true).describe('Include a summary sheet with formula list and statistics'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    filePath: z.string().optional(),
    fileName: z.string().optional(),
    fileSize: z.number().optional(),
    sheetCount: z.number(),
    cellCount: z.number(),
    formulaCount: z.number(),
    formulas: z.array(z.object({ cell: z.string(), formula: z.string(), sheet: z.string() })),
    message: z.string(),
  }),
  execute: async ({ fileName, outputPath, includeSummary }) => {
    const spreadsheet = getSpreadsheet()
    if (!spreadsheet) {
      return {
        success: false,
        message: 'No spreadsheet found. Create one first with the create-spreadsheet tool.',
        sheetCount: 0,
        cellCount: 0,
        formulaCount: 0,
        formulas: [],
      }
    }
    const workbook = new ExcelJS.Workbook()
    const outDir = outputPath || path.join(process.cwd(), 'output')

    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true })
    }

    const exportFileName = fileName || spreadsheet.name
    const filePath = path.join(outDir, `${exportFileName}.xlsx`)

    let totalCells = 0
    let formulaCount = 0
    const formulas: { cell: string; formula: string; sheet: string }[] = []

    for (const sheet of spreadsheet.sheets) {
      const worksheet = workbook.addWorksheet(sheet.name)

      if (sheet.columns && sheet.columns.length > 0) {
        worksheet.columns = sheet.columns.map((col: { key: string; width?: number; header?: string }) => ({
          key: col.key,
          width: col.width,
          header: col.header,
        }))
      }

      for (let r = 0; r < sheet.data.length; r++) {
        const row = sheet.data[r]
        if (!row || row.length === 0) continue
        const excelRow = worksheet.getRow(r + 1)
        for (let c = 0; c < row.length; c++) {
          const cellData = row[c]
          if (!cellData) continue
          const colLetter = colToLetter(c + 1)
          const cellRef = `${colLetter}${r + 1}`
          totalCells++

          if (cellData.formula) {
            const excelCell = excelRow.getCell(c + 1)
            excelCell.value = { formula: cellData.formula, result: null as any }
            formulaCount++
            formulas.push({ cell: cellRef, formula: cellData.formula, sheet: sheet.name })
            applyCellStyle(excelCell, cellData.style)
          } else {
            const excelCell = excelRow.getCell(c + 1)
            excelCell.value = cellToExcelValue(cellData)
            applyCellStyle(excelCell, cellData.style)
          }
        }
      }
    }

    if (includeSummary) {
      const summarySheet = workbook.addWorksheet('Spreadsheet Summary')
      summarySheet.addRow(['Spreadsheet Name', spreadsheet.name])
      summarySheet.addRow(['Total Sheets', spreadsheet.sheets.length])
      summarySheet.addRow(['Total Cells with Data', totalCells])
      summarySheet.addRow(['Total Formulas', formulaCount])
      summarySheet.addRow([''])
      summarySheet.addRow(['Sheet Names'])
      for (const sheet of spreadsheet.sheets) {
        summarySheet.addRow([sheet.name])
      }

      if (formulas.length > 0) {
        summarySheet.addRow([''])
        summarySheet.addRow(['Formula List'])
        summarySheet.addRow(['Cell', 'Sheet', 'Formula'])
        for (const f of formulas) {
          summarySheet.addRow([f.cell, f.sheet, `=${f.formula}`])
        }
      }

      const headerRow = summarySheet.getRow(1)
      headerRow.font = { bold: true }
    }

    await workbook.xlsx.writeFile(filePath)
    const fileSize = fs.statSync(filePath).size

    return {
      success: true,
      filePath,
      fileName: `${exportFileName}.xlsx`,
      fileSize,
      sheetCount: spreadsheet.sheets.length,
      cellCount: totalCells,
      formulaCount,
      formulas,
      message: `Exported spreadsheet to ${filePath} (${(fileSize / 1024).toFixed(1)} KB, ${spreadsheet.sheets.length} sheets, ${formulaCount} formulas)`,
    }
  },
  toModelOutput: (output) => {
    let text = output.message
    if (output.formulas && output.formulas.length > 0) {
      text += `\n\n**Formulas used (${output.formulaCount}):**\n`
      for (const f of output.formulas) {
        text += `- ${f.sheet}!${f.cell}: =${f.formula}\n`
      }
    }
    return {
      type: 'content',
      value: [{ type: 'text', text }],
    }
  },
})

export { cellToExcelValue, applyCellStyle }
