import ToolCardShell from './ToolCardShell'
import type { ToolPart } from './ToolCardShell'

type GasPreviewOutput = {
  success?: boolean
  title?: string
  html?: string
  fileCount?: number
  files?: string[]
  message?: string
}

export default function GasPreviewCard({ part }: { part: ToolPart }) {
  const output =
    part.state === 'output-available' ? (part.output as GasPreviewOutput) : null

  return (
    <ToolCardShell part={part} icon="👁️" title="Preview Aplikasi">
      {output && output.success && output.html && (
        <div className="space-y-2">
          <div className="overflow-hidden rounded-md border">
            <iframe
              title={output.title || 'Preview'}
              srcDoc={output.html}
              sandbox="allow-scripts"
              className="h-96 w-full bg-white"
            />
          </div>
          {output.files && (
            <div className="text-xs text-muted-foreground">
              {output.files.length} file di workspace · {output.message}
            </div>
          )}
        </div>
      )}
      {output && !output.success && (
        <div className="text-sm text-muted-foreground">{output.message}</div>
      )}
    </ToolCardShell>
  )
}
