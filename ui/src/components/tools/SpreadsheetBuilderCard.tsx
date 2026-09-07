import type { ToolPart } from './ToolCardShell'
import { Grid } from './spreadsheet-ui'
import type { Spreadsheet } from './spreadsheet-ui'

type Output = { message?: string; spreadsheet?: Spreadsheet }
type Input = {
  action?: string
  cell?: string
  value?: unknown
  formula?: string
  sheetName?: string
}

function describeAction(input?: Input): string {
  if (!input) return 'Menyusun spreadsheet…'
  switch (input.action) {
    case 'create':
      return 'Membuat spreadsheet…'
    case 'addSheet':
      return input.sheetName ? `Menambah sheet "${input.sheetName}"` : 'Menambah sheet…'
    case 'deleteSheet':
      return input.sheetName ? `Menghapus sheet "${input.sheetName}"` : 'Menghapus sheet…'
    case 'setCell':
      if (input.formula) return `Set ${input.cell} to =${input.formula}`
      return `Set ${input.cell} to ${input.value ?? ''}`
    case 'getCell':
      return `Membaca ${input.cell}`
    case 'getSpreadsheet':
      return 'Membaca state spreadsheet…'
    default:
      return 'Menyusun spreadsheet…'
  }
}

export default function SpreadsheetBuilderCard({
  parts,
  streaming,
}: {
  parts: ToolPart[]
  streaming?: boolean
}) {
  const latest = parts[parts.length - 1]
  const running =
    streaming ?? (latest.state === 'input-streaming' || latest.state === 'input-available')
  const output = latest.state === 'output-available' ? (latest.output as Output) : null
  const spreadsheet = output?.spreadsheet
  const message = output?.message
  const lastAction = message || describeAction(latest.input as Input | undefined)

  return (
    <div className={`tool-card${running ? ' tool-card-running' : ''}`}>
      <div className="tool-card-header tool-card-header-static">
        <span className="tool-card-icon">📊</span>
        <span className="tool-card-name">Spreadsheet</span>
        <span
          className={`tool-card-status ${
            running ? 'tool-card-status-input-available' : 'tool-card-status-output-available'
          }`}
        >
          {running ? 'Menyusun…' : 'Selesai'}
        </span>
      </div>
      <div className="tool-card-body">
        <div className="ss-activity">
          {running ? <span className="spinner" /> : <span className="ss-activity-done">✓</span>}
          <span className="ss-activity-text">{lastAction}</span>
          {parts.length > 1 && <span className="ss-activity-count">{parts.length} langkah</span>}
        </div>
        {!running && spreadsheet && (
          <div className="ss-result">
            {spreadsheet.sheets.map((sheet, i) => (
              <Grid key={i} sheet={sheet} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
