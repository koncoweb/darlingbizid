import ToolCardShell from './ToolCardShell'
import type { ToolPart } from './ToolCardShell'

type Output = { iso: string; unix: number; timezone: string }

function formatDateTime(iso: string, timezone: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      timeZone: timezone,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return iso
  }
}

export default function DateTimeCard({ part }: { part: ToolPart }) {
  const output = part.state === 'output-available' ? (part.output as Output) : null

  return (
    <ToolCardShell part={part} icon="🕒" title="Waktu & Zona Waktu">
      {output && (
        <>
          <div className="datetime-display">{formatDateTime(output.iso, output.timezone)}</div>
          <div className="datetime-meta">
            <span className="datetime-badge">{output.timezone}</span>
            <span className="datetime-code">{output.iso}</span>
            <span className="datetime-code">Unix: {output.unix}</span>
          </div>
        </>
      )}
    </ToolCardShell>
  )
}
