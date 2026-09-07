import { useState } from 'react'
import { getToolOrDynamicToolName } from 'ai'
import type { ToolUIPart, DynamicToolUIPart } from 'ai'

type ToolPart = ToolUIPart | DynamicToolUIPart

const STATUS_LABELS: Record<string, string> = {
  'input-streaming': 'Mengambil input…',
  'input-available': 'Menjalankan…',
  'output-available': 'Selesai',
  'output-error': 'Gagal',
}

function formatValue(value: unknown): string {
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export default function ToolCall({ part }: { part: ToolPart }) {
  const [open, setOpen] = useState(true)
  const name = getToolOrDynamicToolName(part)
  const state = part.state
  const isRunning = state === 'input-streaming' || state === 'input-available'
  const hasError = state === 'output-error'
  const statusLabel = STATUS_LABELS[state] ?? state
  const icon = isRunning ? '⚙️' : hasError ? '❌' : '🔧'

  return (
    <div className={`tool-card${hasError ? ' tool-card-error' : ''}${isRunning ? ' tool-card-running' : ''}`}>
      <button type="button" className="tool-card-header" onClick={() => setOpen((v) => !v)}>
        <span className="tool-card-icon">{icon}</span>
        <span className="tool-card-name">{name}</span>
        <span className={`tool-card-status tool-card-status-${state}`}>{statusLabel}</span>
        <span className="tool-card-chevron">{open ? '▾' : '▸'}</span>
      </button>

      {open && (
        <div className="tool-card-body">
          {part.input !== undefined && (
            <div className="tool-card-section">
              <div className="tool-card-label">Input</div>
              <pre className="tool-card-pre">{formatValue(part.input)}</pre>
            </div>
          )}
          {part.output !== undefined && (
            <div className="tool-card-section">
              <div className="tool-card-label">Output</div>
              <pre className="tool-card-pre">{formatValue(part.output)}</pre>
            </div>
          )}
          {part.errorText && (
            <div className="tool-card-section tool-card-section-error">
              <div className="tool-card-label">Error</div>
              <pre className="tool-card-pre">{part.errorText}</pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
