export type Cell = { value?: string | number | boolean | null; formula?: string }
export type Sheet = { name: string; data: (Cell | undefined)[][] }
export type Spreadsheet = { name: string; sheets: Sheet[] }

export function cellText(cell?: Cell): string {
  if (!cell) return ''
  if (cell.formula) return `=${cell.formula}`
  if (cell.value === null || cell.value === undefined) return ''
  if (typeof cell.value === 'boolean') return cell.value ? 'TRUE' : 'FALSE'
  return String(cell.value)
}

export function colLetter(n: number): string {
  let s = ''
  while (n > 0) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

export function Grid({ sheet }: { sheet: Sheet }) {
  if (sheet.data.length === 0) {
    return (
      <div className="ss-block">
        <div className="ss-sheet-name">{sheet.name}</div>
        <div className="ss-empty">(sheet kosong)</div>
      </div>
    )
  }

  let maxCols = 0
  for (const row of sheet.data) maxCols = Math.max(maxCols, row.length)
  maxCols = Math.min(maxCols || 1, 26)
  const maxRows = Math.min(sheet.data.length, 30)

  return (
    <div className="ss-block">
      <div className="ss-sheet-name">{sheet.name}</div>
      <div className="ss-scroll">
        <table className="ss-grid">
          <thead>
            <tr>
              <th className="ss-corner">#</th>
              {Array.from({ length: maxCols }, (_, c) => (
                <th key={c}>{colLetter(c + 1)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: maxRows }, (_, r) => (
              <tr key={r}>
                <td className="ss-corner">{r + 1}</td>
                {Array.from({ length: maxCols }, (_, c) => {
                  const cell = sheet.data[r]?.[c]
                  return (
                    <td key={c} className={cell?.formula ? 'ss-formula' : ''}>
                      {cellText(cell) || '\u00A0'}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
