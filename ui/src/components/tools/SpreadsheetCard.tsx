import { getToolOrDynamicToolName } from 'ai'
import ToolCardShell from './ToolCardShell'
import type { ToolPart } from './ToolCardShell'

type SpreadsheetOutput = {
  message?: string
  format?: string
  preview?: string
  sheetCount?: number
  cellCount?: number
  formulas?: { cell: string; formula: string; sheet: string }[]
}

export default function SpreadsheetCard({ part }: { part: ToolPart }) {
  const name = getToolOrDynamicToolName(part)
  const output = part.state === 'output-available' ? (part.output as SpreadsheetOutput) : null

  if (name === 'preview-spreadsheet' || name === 'spreadsheetPreviewTool') {
    return (
      <ToolCardShell part={part} icon="👁️" title="Preview Spreadsheet">
        {output && (
          <>
            <div className="ss-stats">
              <span>{output.sheetCount} sheet</span>
              <span>{output.cellCount} sel</span>
            </div>
            {output.format !== 'html' && output.format !== 'image' && (
              <pre className="tool-card-pre">{output.preview}</pre>
            )}
          </>
        )}
      </ToolCardShell>
    )
  }

  return (
    <ToolCardShell part={part} icon="📥" title="Export Excel">
      {output && (
        <>
          {output.message && <div className="ss-message">{output.message}</div>}
          {output.formulas && output.formulas.length > 0 && (
            <div className="formula-list">
              {output.formulas.map((f, i) => (
                <div key={i} className="formula-item">
                  <span className="formula-cell">
                    {f.sheet}!{f.cell}
                  </span>
                  <code className="formula-code">={f.formula}</code>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </ToolCardShell>
  )
}
