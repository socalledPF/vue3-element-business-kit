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
