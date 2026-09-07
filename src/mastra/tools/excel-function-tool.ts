import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { getSpreadsheet, setSpreadsheet } from './spreadsheet-store.ts'
import { cellToCoords } from './spreadsheet-builder-tool.ts'

const ExcelFunctions = z.object({
  sum: z.string().describe('SUM(range) — adds all numbers in range'),
  average: z.string().describe('AVERAGE(range) — arithmetic mean'),
  count: z.string().describe('COUNT(range) — counts numbers'),
  countA: z.string().describe('COUNTA(range) — counts non-empty cells'),
  max: z.string().describe('MAX(range) — largest value'),
  min: z.string().describe('MIN(range) — smallest value'),
  if: z.string().describe('IF(logical_test, value_if_true, value_if_false)'),
  vlookup: z.string().describe('VLOOKUP(lookup_value, table_array, col_index, range_lookup)'),
  hlookup: z.string().describe('HLOOKUP(lookup_value, table_array, row_index, range_lookup)'),
  index: z.string().describe('INDEX(array, row_num, col_num)'),
  match: z.string().describe('MATCH(lookup_value, lookup_array, match_type)'),
  sumIf: z.string().describe('SUMIF(range, criteria, sum_range)'),
  sumIfs: z.string().describe('SUMIFS(sum_range, criteria_range1, criteria1, ...)'),
  countIf: z.string().describe('COUNTIF(range, criteria)'),
  countIfs: z.string().describe('COUNTIFS(range1, criteria1, ...)'),
  concat: z.string().describe('CONCAT(text1, text2, ...)'),
  left: z.string().describe('LEFT(text, num_chars)'),
  right: z.string().describe('RIGHT(text, num_chars)'),
  mid: z.string().describe('MID(text, start_num, num_chars)'),
  len: z.string().describe('LEN(text)'),
  trim: z.string().describe('TRIM(text)'),
  text: z.string().describe('TEXT(value, format_text)'),
  date: z.string().describe('DATE(year, month, day)'),
  today: z.string().describe('TODAY()'),
  now: z.string().describe('NOW()'),
  eomonth: z.string().describe('EOMONTH(start_date, months)'),
  datedif: z.string().describe('DATEDIF(start, end, "Y"/"M"/"D")'),
  round: z.string().describe('ROUND(number, num_digits)'),
  roundup: z.string().describe('ROUNDUP(number, num_digits)'),
  rounddown: z.string().describe('ROUNDDOWN(number, num_digits)'),
  and: z.string().describe('AND(condition1, condition2, ...)'),
  or: z.string().describe('OR(condition1, condition2, ...)'),
  not: z.string().describe('NOT(logical_value)'),
  pv: z.string().describe('PV(rate, nper, pmt, [fv], [type]) — present value'),
  fv: z.string().describe('FV(rate, nper, pmt, [pv], [type]) — future value'),
  npv: z.string().describe('NPV(rate, value1, value2, ...) — net present value'),
  irr: z.string().describe('IRR(values, [guess]) — internal rate of return'),
  filter: z.string().describe('FILTER(array, include, [if_empty]) — dynamic array'),
  sort: z.string().describe('SORT(array, [sort_index], [sort_order], [by_col]) — dynamic array'),
  unique: z.string().describe('UNIQUE(array, [by_col], [exactly_once]) — dynamic array'),
  transpose: z.string().describe('TRANSPOSE(array)'),
  indirect: z.string().describe('INDIRECT(ref_text, [a1])'),
  offset: z.string().describe('OFFSET(reference, rows, cols, [height], [width])'),
  choose: z.string().describe('CHOOSE(index_num, value1, value2, ...)'),
  nestedIf: z.string().describe('Nested IF formula e.g. IF(A1>90,"A",IF(A1>80,"B","C"))'),
  customFormula: z.string().describe('Any custom Excel formula the user specifies'),
})

const FormulaRequestSchema = z.object({
  description: z.string().describe('Natural language description of what the formula should do'),
  dataRange: z.string().optional().describe('Data range like "A1:A10" or "SalesData"'),
  conditions: z.array(z.string()).optional().describe('Additional conditions or criteria'),
})

export const excelFunctionTool = createTool({
  id: 'excel-functions',
  description:
    'Convert natural language descriptions into Excel formulas. Supports all major functions: SUM, AVERAGE, COUNT, IF, VLOOKUP, INDEX/MATCH, SUMIFS, financial functions (PV, FV, NPV, IRR), and dynamic arrays (FILTER, SORT, UNIQUE). Also helps build nested formulas.',
  inputSchema: z.object({
    action: z.enum(['generateFormula', 'explainFormula', 'validateFormula', 'applyFormula']).describe(
      'generateFormula: convert natural language to Excel formula | explainFormula: explain what a formula does | validateFormula: check formula syntax | applyFormula: write formula to a cell in the spreadsheet'
    ),
    description: z.string().optional().describe('Natural language description of desired calculation'),
    formula: z.string().optional().describe('Excel formula to explain/validate (for explainFormula/validateFormula)'),
    cellRef: z.string().optional().describe('Cell reference to apply formula to (e.g. "B2") required for applyFormula'),
    sheetName: z.string().optional().describe('Sheet name for applyFormula, defaults to Sheet1'),
    dataRange: z.string().optional().describe('Data range reference'),
    conditions: z.array(z.string()).optional(),
  }),
  outputSchema: z.object({
    action: z.string(),
    formula: z.string().optional(),
    explanation: z.string().optional(),
    isValid: z.boolean().optional(),
    errors: z.array(z.string()).optional(),
    applied: z.boolean().optional(),
    message: z.string(),
  }),
  execute: async ({ action, description, formula, cellRef, sheetName, dataRange, conditions }) => {
    switch (action) {
      case 'generateFormula': {
        const desc = description || ''
        const lowerDesc = desc.toLowerCase()

        let generatedFormula = ''
        let explanation = ''

        if (lowerDesc.includes('sum') || lowerDesc.includes('total')) {
          generatedFormula = `SUM(${dataRange || 'A1:A10'})`
          explanation = 'Sums all numeric values in the specified range.'
        } else if (lowerDesc.includes('averag') || lowerDesc.includes('mean')) {
          generatedFormula = `AVERAGE(${dataRange || 'A1:A10'})`
          explanation = 'Calculates the arithmetic mean of values in the range.'
        } else if (lowerDesc.includes('count')) {
          if (lowerDesc.includes('condition') || lowerDesc.includes('if')) {
            generatedFormula = `COUNTIF(${dataRange || 'A1:A10'}, "${conditions?.[0] || '>0'}")`
            explanation = 'Counts cells that meet a single condition.'
          } else {
            generatedFormula = `COUNT(${dataRange || 'A1:A10'})`
            explanation = 'Counts numeric values in the range.'
          }
        } else if (lowerDesc.includes('vlookup') || lowerDesc.includes('lookup')) {
          generatedFormula = `VLOOKUP(${conditions?.[0] || 'lookup_value'}, ${dataRange || 'Table1'}, ${conditions?.[1] || '2'}, FALSE)`
          explanation = 'Looks up a value in a table vertically.'
        } else if (lowerDesc.includes('index') && lowerDesc.includes('match')) {
          generatedFormula = `INDEX(${dataRange || 'A1:Z100'}, MATCH(${conditions?.[0] || 'lookup_value'}, ${conditions?.[1] || 'A1:A100'}, 0), ${conditions?.[2] || '2'})`
          explanation = 'Combines INDEX and MATCH for flexible two-way lookup.'
        } else if (lowerDesc.includes('if')) {
          const conds = conditions || []
          const testPart = conds[0] || 'A1>0'
          const truePart = conds[1] || '"Yes"'
          const falsePart = conds[2] || '"No"'
          generatedFormula = `IF(${testPart}, ${truePart}, ${falsePart})`
          explanation = 'Conditional logic: returns one value if true, another if false.'
        } else if (lowerDesc.includes('sumif') || lowerDesc.includes('conditional sum')) {
          generatedFormula = `SUMIF(${dataRange || 'A1:A10'}, "${conditions?.[0] || '>0'}", ${conditions?.[1] || 'B1:B10'})`
          explanation = 'Sums values based on a single condition.'
        } else if (lowerDesc.includes('sumifs') || lowerDesc.includes('multiple condition')) {
          generatedFormula = `SUMIFS(${conditions?.[0] || 'B1:B10'}, ${conditions?.[1] || 'A1:A10'}, "${conditions?.[2] || '>=100'}", ${conditions?.[3] || 'C1:C10'}, "${conditions?.[4] || '"Yes"'}")`
          explanation = 'Sums values based on multiple conditions.'
        } else if (lowerDesc.includes('financial') || lowerDesc.includes('pv') || lowerDesc.includes('present value')) {
          generatedFormula = `PV(${conditions?.[0] || '0.05'}, ${conditions?.[1] || '12'}, ${conditions?.[2] || '-1000'}, ${conditions?.[3] || '0'}, ${conditions?.[4] || '0'})`
          explanation = 'Calculates present value of an investment.'
        } else if (lowerDesc.includes('fv') || lowerDesc.includes('future value')) {
          generatedFormula = `FV(${conditions?.[0] || '0.05'}, ${conditions?.[1] || '12'}, ${conditions?.[2] || '-1000'}, ${conditions?.[3] || '0'}, ${conditions?.[4] || '0'})`
          explanation = 'Calculates future value of an investment.'
        } else if (lowerDesc.includes('npv') || lowerDesc.includes('net present')) {
          generatedFormula = `NPV(${conditions?.[0] || '0.1'}, ${conditions?.[1] || '100'}, ${conditions?.[2] || '200'}, ${conditions?.[3] || '300'})`
          explanation = 'Calculates net present value of cash flows.'
        } else if (lowerDesc.includes('date') || lowerDesc.includes('today')) {
          if (lowerDesc.includes('today')) {
            generatedFormula = 'TODAY()'
            explanation = 'Returns the current date.'
          } else {
            generatedFormula = `DATE(${conditions?.[0] || '2024'}, ${conditions?.[1] || '1'}, ${conditions?.[2] || '1'})`
            explanation = 'Creates a date from year, month, and day components.'
          }
        } else if (lowerDesc.includes('filter')) {
          generatedFormula = `FILTER(${dataRange || 'A1:D100'}, ${conditions?.[0] || 'B1:B100="Yes"'})`
          explanation = 'Filters data based on a condition (Excel 365/2021).'
        } else if (lowerDesc.includes('sort')) {
          generatedFormula = `SORT(${dataRange || 'A1:D100'}, ${conditions?.[0] || '1'}, ${conditions?.[1] || '1'})`
          explanation = 'Sorts data by specified columns (Excel 365/2021).'
        } else if (lowerDesc.includes('unique')) {
          generatedFormula = `UNIQUE(${dataRange || 'A1:A100'})`
          explanation = 'Returns unique values from a range (Excel 365/2021).'
        } else if (lowerDesc.includes('concat') || lowerDesc.includes('join') || lowerDesc.includes('combine text')) {
          generatedFormula = `CONCAT(${conditions?.[0] || 'A1'}, " ", ${conditions?.[1] || 'B1'})`
          explanation = 'Joins text from multiple cells.'
        } else if (lowerDesc.includes('round')) {
          generatedFormula = `ROUND(${conditions?.[0] || 'A1/B1'}, 2)`
          explanation = 'Rounds a number to specified decimal places.'
        } else if (lowerDesc.includes('nested if') || lowerDesc.includes('grading') || lowerDesc.includes('grade')) {
          generatedFormula = `IF(${conditions?.[0] || 'A1>=90'}, "A", IF(${conditions?.[1] || 'A1>=80'}, "B", IF(${conditions?.[2] || 'A1>=70'}, "C", "F")))`
          explanation = 'Nested IF for letter grades or multi-tier logic.'
        } else {
          generatedFormula = `=${desc}`
          explanation = 'Custom formula based on your description. Refine with more specific terms.'
        }

        return {
          action,
          formula: generatedFormula,
          explanation,
          message: `Generated formula: ${generatedFormula}`,
        }
      }

      case 'explainFormula': {
        if (!formula) return { action, message: 'No formula provided' }
        const parts = formula.replace(/^=/, '').split(/,/g)
        const funcName = parts[0].split(/[\(\s]/)[0].toUpperCase()

        const explanations: Record<string, string> = {
          SUM: 'Adds all numbers in a range of cells.',
          AVERAGE: 'Calculates the arithmetic mean of a range.',
          COUNT: 'Counts the number of cells that contain numbers.',
          COUNTA: 'Counts the number of non-empty cells.',
          COUNTIF: 'Counts cells based on a single condition.',
          COUNTIFS: 'Counts cells based on multiple conditions.',
          MAX: 'Returns the largest value in a range.',
          MIN: 'Returns the smallest value in a range.',
          IF: 'Checks a condition and returns one value if true, another if false.',
          VLOOKUP: 'Searches for a value vertically in a table.',
          HLOOKUP: 'Searches for a value horizontally in a table.',
          INDEX: 'Returns the value at a given position in a range.',
          MATCH: 'Returns the relative position of an item in an array.',
          SUMIF: 'Adds values based on a single condition.',
          SUMIFS: 'Adds values based on multiple conditions.',
          CONCAT: 'Joins multiple text strings into one.',
          LEFT: 'Extracts a given number of characters from the left.',
          RIGHT: 'Extracts a given number of characters from the right.',
          MID: 'Extracts characters from the middle of a text string.',
          LEN: 'Returns the number of characters in a text string.',
          TRIM: 'Removes extra spaces from text.',
          TEXT: 'Formats a value based on a custom format.',
          DATE: 'Creates a date from year, month, and day components.',
          TODAY: 'Returns the current date.',
          NOW: 'Returns the current date and time.',
          EOMONTH: 'Returns the last day of the month, offset by months.',
          ROUND: 'Rounds a number to a specified number of decimal places.',
          ROUNDUP: 'Rounds a number up.',
          ROUNDDOWN: 'Rounds a number down.',
          AND: 'Returns true if all conditions are true.',
          OR: 'Returns true if any condition is true.',
          NOT: 'Reverses the logic of a value.',
          PV: 'Calculates the present value of an investment.',
          FV: 'Calculates the future value of an investment.',
          NPV: 'Calculates the net present value of cash flows.',
          IRR: 'Calculates the internal rate of return.',
          FILTER: 'Filters a range based on conditions (Excel 365+ only).',
          SORT: 'Sorts a range (Excel 365+ only).',
          UNIQUE: 'Returns unique values from a range (Excel 365+ only).',
          TRANSPOSE: 'Flips a range across rows and columns.',
          CHOOSE: 'Returns a value from a list of values based on position.',
          INDIRECT: 'Returns a reference from text.',
          OFFSET: 'Returns a reference offset from a starting point.',
        }

        const explanation = explanations[funcName] || `Excel function "${funcName}" — performs a calculation based on the provided arguments.`
        const argCount = parts.length - 1

        return {
          action,
          formula,
          explanation: `${explanation} This formula has ${argCount} argument(s).`,
          message: `Formula: ${formula}\nExplanation: ${explanation}`,
        }
      }

      case 'validateFormula': {
        if (!formula) return { action, message: 'No formula provided' }
        const errors: string[] = []
        const cleanFormula = formula.replace(/^=/, '')

        if (!cleanFormula.includes('(')) {
          errors.push('Formula must include parentheses for function calls.')
        }

        const openCount = (cleanFormula.match(/\(/g) || []).length
        const closeCount = (cleanFormula.match(/\)/g) || []).length
        if (openCount !== closeCount) {
          errors.push(`Mismatched parentheses: ${openCount} opening, ${closeCount} closing.`)
        }

        if (cleanFormula.includes('"') && (cleanFormula.match(/"/g) || []).length % 2 !== 0) {
          errors.push('Unmatched quotation marks in string arguments.')
        }

        if (cleanFormula.includes('[') && !cleanFormula.includes('])')) {
          errors.push('Missing closing bracket for structured reference.')
        }

        const isValid = errors.length === 0
        return {
          action,
          formula,
          isValid,
          errors: isValid ? [] : errors,
          message: isValid ? 'Formula looks valid!' : `Validation errors: ${errors.join('; ')}`,
        }
      }

      case 'applyFormula': {
        if (!cellRef) return { action, message: 'Cell reference is required for applyFormula' }
        if (!formula) return { action, message: 'Formula is required for applyFormula' }
        const spreadsheet = getSpreadsheet()
        if (!spreadsheet) {
          return { action, formula, applied: false, message: 'No spreadsheet found. Create one first.' }
        }
        const targetSheet = sheetName || 'Sheet1'
        const sheet = spreadsheet.sheets.find((s) => s.name === targetSheet)
        if (!sheet) {
          return { action, formula, applied: false, message: `Sheet "${targetSheet}" not found` }
        }
        const { col, row } = cellToCoords(cellRef)
        while (sheet.data.length < row) sheet.data.push([])
        const rowData = sheet.data[row - 1] || (sheet.data[row - 1] = [])
        while (rowData.length < col) rowData.push(undefined)
        rowData[col - 1] = { formula: formula.replace(/^=/, ''), value: undefined }
        setSpreadsheet(spreadsheet)
        return {
          action,
          formula,
          applied: true,
          message: `Applied formula =${formula.replace(/^=/, '')} to ${targetSheet}!${cellRef}`,
        }
      }

      default:
        return { action, message: 'Unknown action' }
    }
  },
  toModelOutput: (output) => {
    let text = output.message
    if (output.formula) {
      text += `\n**Formula:** \`${output.formula}\``
    }
    if (output.explanation) {
      text += `\n**Explanation:** ${output.explanation}`
    }
    if (output.isValid !== undefined) {
      text += `\n**Valid:** ${output.isValid ? '✅ Yes' : '❌ No'}`
    }
    if (output.errors && output.errors.length > 0) {
      text += `\n**Errors:** ${output.errors.join(', ')}`
    }
    return {
      type: 'content',
      value: [{ type: 'text', text }],
    }
  },
})

export { ExcelFunctions, FormulaRequestSchema }
