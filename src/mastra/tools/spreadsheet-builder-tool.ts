import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import ExcelJS from 'exceljs'
import { getSpreadsheet, setSpreadsheet, ensureSpreadsheet } from './spreadsheet-store.ts'
import { SpreadsheetSchema, CellSchema, SheetSchema, type Spreadsheet, type Cell, type Sheet } from './spreadsheet-store.ts'

let workbook: ExcelJS.Workbook | null = null

export function colToLetter(col: number): string {
  let letter = ''
  while (col > 0) {
    const temp = (col - 1) % 26
    letter = String.fromCharCode(temp + 65) + letter
    col = (col - 1) / 26
  }
  return letter
}

export function letterToCol(letter: string): number {
  let col = 0
  for (let i = 0; i < letter.length; i++) {
    col = col * 26 + (letter.charCodeAt(i) - 64)
  }
  return col
}

export function cellToCoords(cellRef: string): { col: number; row: number } {
  const match = cellRef.match(/^([A-Z]+)(\d+)$/)
  if (!match) throw new Error(`Invalid cell reference: ${cellRef}`)
  return { col: letterToCol(match[1].toUpperCase()), row: Number(match[2]) }
}

function getCell(data: (Cell | undefined)[][], col: number, row: number): Cell | undefined {
  const rowData = data[row - 1]
  if (!rowData) return undefined
  return rowData[col - 1]
}

function setCell(data: (Cell | undefined)[][], col: number, row: number, cell: Cell): void {
  while (data.length < row) data.push([])
  const rowData = data[row - 1] || (data[row - 1] = [])
  while (rowData.length < col) rowData.push(undefined)
  rowData[col - 1] = cell
}

export function cellToString(cell: Cell | undefined): string {
  if (!cell) return ''
  if (cell.formula) return `=${cell.formula}`
  if (cell.value === null || cell.value === undefined) return ''
  if (typeof cell.value === 'boolean') return cell.value ? 'TRUE' : 'FALSE'
  return String(cell.value)
}

export function getCellValue(cell: Cell | undefined): string {
  if (!cell) return ''
  if (cell.formula) return `=${cell.formula}`
  if (cell.value === null || cell.value === undefined) return ''
  if (typeof cell.value === 'boolean') return cell.value ? 'TRUE' : 'FALSE'
  if (typeof cell.value === 'number') {
    if (Number.isInteger(cell.value)) return cell.value.toString()
    return cell.value.toLocaleString(undefined, { maximumFractionDigits: 4 })
  }
  return String(cell.value)
}

export const spreadsheetBuilderTool = createTool({
  id: 'create-spreadsheet',
  description:
    'Create, modify, and manage Excel-like spreadsheets in memory. Supports multi-sheet workbooks, cell values, formulas, and styling. Use this to build the spreadsheet structure. After creating/modifying, use the preview tool to see a visual rendering.',
  inputSchema: z.object({
    action: z
      .enum(['create', 'addSheet', 'setCell', 'getCell', 'getSpreadsheet', 'deleteSheet'])
      .describe('Action to perform on the spreadsheet'),
    spreadsheetName: z.string().optional().describe('Name for the new spreadsheet (create only)'),
    sheetName: z.string().optional().describe('Target sheet name, defaults to "Sheet1"'),
    cell: z.string().optional().describe('Cell reference like "A1", "B2" (setCell/getCell only)'),
    value: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
    formula: z.string().optional().describe('Excel formula e.g. "SUM(A1:A10)"'),
    style: z
      .object({
        bold: z.boolean().optional(),
        fillColor: z.string().optional(),
        fontColor: z.string().optional(),
        align: z.enum(['left', 'center', 'right', 'justify']).optional(),
        border: z.boolean().optional(),
      })
      .optional(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
    spreadsheet: SpreadsheetSchema.optional(),
    cell: CellSchema.optional(),
  }),
  execute: async ({ action, spreadsheetName, sheetName, cell, value, formula, style }) => {
    try {
      const targetSheet = sheetName || 'Sheet1'

      if (action === 'create') {
        const newSpreadsheet: Spreadsheet = {
          name: spreadsheetName || 'Spreadsheet',
          sheets: [{ name: 'Sheet1', data: [] }],
        }
        setSpreadsheet(newSpreadsheet)
        workbook = new ExcelJS.Workbook()
        return {
          success: true,
          message: `Created spreadsheet "${spreadsheetName || 'Spreadsheet'}" with Sheet1`,
          spreadsheet: newSpreadsheet,
        }
      }

      let currentSpreadsheet = getSpreadsheet()
      if (!currentSpreadsheet) {
        currentSpreadsheet = ensureSpreadsheet(spreadsheetName || 'Spreadsheet')
        setSpreadsheet(currentSpreadsheet)
        workbook = new ExcelJS.Workbook()
      }

      if (action === 'addSheet') {
        if (currentSpreadsheet.sheets.find((s: Sheet) => s.name === targetSheet)) {
          return { success: false, message: `Sheet "${targetSheet}" already exists`, spreadsheet: currentSpreadsheet }
        }
        currentSpreadsheet.sheets.push({ name: targetSheet, data: [] })
        setSpreadsheet(currentSpreadsheet)
        return {
          success: true,
          message: `Added sheet "${targetSheet}"`,
          spreadsheet: currentSpreadsheet,
        }
      }

      if (action === 'deleteSheet') {
        currentSpreadsheet.sheets = currentSpreadsheet.sheets.filter((s: Sheet) => s.name !== targetSheet)
        setSpreadsheet(currentSpreadsheet)
        return {
          success: true,
          message: `Deleted sheet "${targetSheet}"`,
          spreadsheet: currentSpreadsheet,
        }
      }

      const sheet = currentSpreadsheet.sheets.find((s: Sheet) => s.name === targetSheet)
      if (!sheet && action !== 'getSpreadsheet') {
        return { success: false, message: `Sheet "${targetSheet}" not found` }
      }

      if (action === 'setCell' && sheet && cell) {
        const { col, row } = cellToCoords(cell)
        setCell(sheet.data, col, row, { value, formula, style })
        setSpreadsheet(currentSpreadsheet)
        return {
          success: true,
          message: `Set ${cell} to ${formula ? `=${formula}` : value}`,
          spreadsheet: currentSpreadsheet,
        }
      }

      if (action === 'getCell' && sheet && cell) {
        const { col, row } = cellToCoords(cell)
        const cellData = getCell(sheet.data, col, row)
        return { success: true, message: `Cell ${cell}`, cell: cellData, spreadsheet: currentSpreadsheet }
      }

      if (action === 'getSpreadsheet') {
        return { success: true, message: 'Current spreadsheet state', spreadsheet: currentSpreadsheet }
      }

      return { success: false, message: 'Unknown action' }
    } catch (error) {
      return {
        success: false,
        message: `Error: ${error instanceof Error ? error.message : String(error)}`,
      }
    }
  },
  toModelOutput: (output) => {
    if (output.spreadsheet) {
      return {
        type: 'content',
        value: [
          {
            type: 'text',
            text: `Spreadsheet "${output.spreadsheet.name}" — ${output.spreadsheet.sheets.length} sheet(s): ${output.spreadsheet.sheets.map((s: Sheet) => s.name).join(', ')}`,
          },
        ],
      }
    }
    return { type: 'content', value: [{ type: 'text', text: output.message }] }
  },
})
