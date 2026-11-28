export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function buildCsvContent(
  headers: string[],
  rows: unknown[][],
  withBom = true,
): string {
  const lines: string[] = []
  lines.push(headers.map(escapeCsvCell).join(','))
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','))
  }
  const content = lines.join('\r\n')
  return withBom ? `\uFEFF${content}` : content
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: unknown[][],
): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return
  const normalizedName = filename.toLowerCase().endsWith('.csv') ? filename : `${filename}.csv`
  const csv = buildCsvContent(headers, rows, true)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = normalizedName
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function parseCsvContent(text: string): string[][] {
  if (!text) return []
  const cleaned = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  const rows: string[][] = []
  let currentRow: string[] = []
  let currentCell = ''
  let inQuotes = false

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i]
    const next = cleaned[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        currentCell += ch
      }
      continue
    }

    if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      currentRow.push(currentCell)
      currentCell = ''
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentCell)
      rows.push(currentRow)
      currentRow = []
      currentCell = ''
      i += 1
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentCell)
      rows.push(currentRow)
      currentRow = []
      currentCell = ''
    } else {
      currentCell += ch
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell)
    rows.push(currentRow)
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ''))
}
