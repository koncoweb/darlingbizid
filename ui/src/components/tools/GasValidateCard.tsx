import ToolCardShell from './ToolCardShell'
import type { ToolPart } from './ToolCardShell'

type GasValidateOutput = {
  success?: boolean
  valid?: boolean
  fileCount?: number
  issues?: { file: string; severity: 'error' | 'warning'; message: string }[]
  summary?: string
}

export default function GasValidateCard({ part }: { part: ToolPart }) {
  const output =
    part.state === 'output-available' ? (part.output as GasValidateOutput) : null

  return (
    <ToolCardShell part={part} icon="🔍" title="Validasi Kode">
      {output && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                output.valid
                  ? 'bg-emerald-500/15 text-emerald-600'
                  : 'bg-amber-500/15 text-amber-600'
              }`}
            >
              {output.valid ? 'Lolos' : 'Ada masalah'}
            </span>
            <span className="text-xs text-muted-foreground">
              {output.fileCount} file
            </span>
          </div>
          {output.issues && output.issues.length > 0 && (
            <ul className="space-y-1">
              {output.issues.map((issue, i) => (
                <li key={i} className="flex gap-2 text-xs">
                  <span
                    className={
                      issue.severity === 'error'
                        ? 'font-semibold text-destructive'
                        : 'font-semibold text-amber-600'
                    }
                  >
                    [{issue.severity}]
                  </span>
                  <span className="text-muted-foreground">
                    <span className="font-mono">{issue.file}</span>: {issue.message}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </ToolCardShell>
  )
}
