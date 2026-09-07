import ToolCardShell from './ToolCardShell'
import type { ToolPart } from './ToolCardShell'

type Output = {
  action: string
  formula?: string
  explanation?: string
  isValid?: boolean
  errors?: string[]
  applied?: boolean
  message: string
}

export default function FormulaCard({ part }: { part: ToolPart }) {
  const output = part.state === 'output-available' ? (part.output as Output) : null

  return (
    <ToolCardShell part={part} icon="ƒ" title="Formula Excel">
      {output && (
        <>
          {output.formula && (
            <div className="formula-box">
              <code className="formula-code">{output.formula}</code>
            </div>
          )}
          {output.explanation && (
            <div className="formula-explanation">{output.explanation}</div>
          )}
          {output.isValid !== undefined && (
            <div className={`formula-valid ${output.isValid ? 'ok' : 'bad'}`}>
              {output.isValid ? '✓ Formula valid' : '✗ Formula tidak valid'}
            </div>
          )}
          {output.errors?.map((error, i) => (
            <div key={i} className="formula-errors">
              • {error}
            </div>
          ))}
          {output.message && <div className="ss-message">{output.message}</div>}
        </>
      )}
    </ToolCardShell>
  )
}
