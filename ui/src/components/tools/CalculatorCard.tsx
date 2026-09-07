import ToolCardShell from './ToolCardShell'
import type { ToolPart } from './ToolCardShell'

type Output = { expression: string; result: number }

export default function CalculatorCard({ part }: { part: ToolPart }) {
  const output = part.state === 'output-available' ? (part.output as Output) : null

  return (
    <ToolCardShell part={part} icon="🧮" title="Kalkulator">
      {output && (
        <>
          <div className="calculator-expression">{output.expression}</div>
          <div className="calculator-result">= {output.result.toLocaleString('id-ID')}</div>
        </>
      )}
    </ToolCardShell>
  )
}
