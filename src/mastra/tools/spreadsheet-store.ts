import { z } from 'zod'

export const CellSchema = z.object({
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
  formula: z.string().optional(),
  style: z
    .object({
      bold: z.boolean().optional(),
      fillColor: z.string().optional(),
      fontColor: z.string().optional(),
      align: z.enum(['left', 'center', 'right', 'justify']).optional(),
      border: z.boolean().optional(),
    })
    .optional(),
})

export const ColumnSchema = z.object({
  key: z.string(),
  width: z.number().optional(),
  header: z.string().optional(),
  style: z
    .object({
      fillColor: z.string().optional(),
      align: z.enum(['left', 'center', 'right']).optional(),
    })
    .optional(),
})

export const SheetSchema = z.object({
  name: z.string(),
  data: z.array(z.array(CellSchema.optional())),
  columns: z.array(ColumnSchema).optional(),
})

export const SpreadsheetSchema = z.object({
  name: z.string().default('Spreadsheet'),
  sheets: z.array(SheetSchema),
})

export type Cell = z.infer<typeof CellSchema>
export type Sheet = z.infer<typeof SheetSchema>
export type Spreadsheet = z.infer<typeof SpreadsheetSchema>

let spreadsheet: Spreadsheet | null = null

export function getSpreadsheet(): Spreadsheet | null {
  return spreadsheet
}

export function setSpreadsheet(value: Spreadsheet | null): void {
  spreadsheet = value
}

export function ensureSpreadsheet(name: string = 'Spreadsheet'): Spreadsheet {
  if (!spreadsheet) {
    spreadsheet = {
      name,
      sheets: [{ name: 'Sheet1', data: [] }],
    }
  }
  return spreadsheet
}
