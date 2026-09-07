import type { ReactNode } from 'react'
import type { ToolUIPart, DynamicToolUIPart } from 'ai'

export type ToolPart = ToolUIPart | DynamicToolUIPart

const STATUS_LABELS: Record<string, string> = {
  'input-streaming': 'Mengambil input…',
  'input-available': 'Menjalankan…',
  'output-available': 'Selesai',
  'output-error': 'Gagal',
}

export default function ToolCardShell({
  part,
  icon,
  title,
  children,
}: {
  part: ToolPart
  icon: string
  title: string
  children?: ReactNode
}) {
  const state = part.state
  const isRunning = state === 'input-streaming' || state === 'input-available'
  const hasError = state === 'output-error'

  return (
    <div
      className={`tool-card${hasError ? ' tool-card-error' : ''}${isRunning ? ' tool-card-running' : ''}`}
    >
      <div className="tool-card-header tool-card-header-static">
        <span className="tool-card-icon">{icon}</span>
        <span className="tool-card-name">{title}</span>
        <span className={`tool-card-status tool-card-status-${state}`}>
          {STATUS_LABELS[state] ?? state}
        </span>
      </div>
      <div className="tool-card-body">
        {isRunning && (
          <div className="tool-loading">
            <span className="spinner" />
            <span>Memproses…</span>
          </div>
        )}
        {hasError && (
          <div className="tool-error-text">
            {part.errorText || 'Terjadi kesalahan saat menjalankan tool.'}
          </div>
        )}
        {state === 'output-available' && children}
      </div>
    </div>
  )
}
