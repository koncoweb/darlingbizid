import ToolCardShell from './ToolCardShell'
import type { ToolPart } from './ToolCardShell'

type GasBundleOutput = {
  success?: boolean
  appName?: string
  manifest?: string
  instructions?: string
  files?: string[]
  message?: string
}

export default function GasBundleCard({ part }: { part: ToolPart }) {
  const output =
    part.state === 'output-available' ? (part.output as GasBundleOutput) : null

  return (
    <ToolCardShell part={part} icon="📦" title="Bundle Deploy">
      {output && (
        <div className="space-y-2">
          <div className="text-sm">{output.message}</div>
          {output.files && output.files.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {output.files.map((f) => (
                <span
                  key={f}
                  className="rounded bg-muted px-2 py-0.5 font-mono text-xs"
                >
                  {f}
                </span>
              ))}
            </div>
          )}
          {output.manifest && (
            <details className="rounded-md border">
              <summary className="cursor-pointer px-3 py-2 text-xs font-medium">
                appsscript.json
              </summary>
              <pre className="overflow-auto border-t bg-muted p-2 text-xs">
                {output.manifest}
              </pre>
            </details>
          )}
          {output.instructions && (
            <details className="rounded-md border" open>
              <summary className="cursor-pointer px-3 py-2 text-xs font-medium">
                Instruksi Deploy
              </summary>
              <pre className="max-h-80 overflow-auto whitespace-pre-wrap border-t bg-muted p-2 text-xs">
                {output.instructions}
              </pre>
            </details>
          )}
        </div>
      )}
    </ToolCardShell>
  )
}
