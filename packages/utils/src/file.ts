import { sanitizeUrl } from './url'

export interface FormatFileSizeOptions {
  /** Decimal digits for KB and above (default: 2) */
  decimals?: number
  /** Use 1024 binary base vs 1000 decimal base (default: true) */
  binary?: boolean
  /** Fallback text when value is invalid or negative (default: '-') */
  emptyText?: string
}

export interface DownloadByUrlOptions {
  /** Anchor target attribute (optional) */
  target?: '_self' | '_blank'
}

const SIZE_UNITS = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'] as const

function stripControlChars(input: string): string {
  let out = ''
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i)
    if (code >= 0x20 && code !== 0x7f) {
      out += input[i]
    }
  }
  return out
}

function sanitizeFilename(raw: string, fallback = 'download'): string {
  const base = stripControlChars(raw)
    .split(/[\\/]+/)
    .filter(Boolean)
    .pop() ?? ''
  const cleaned = base
    .replace(/[:*?"<>|]+/g, '_')
    .replace(/^\.+/, '')
    .trim()
  return cleaned || fallback
}

/**
 * Format a byte count into a human-readable file size string (e.g., `1.50 MB`).
 */
export function formatFileSize(bytes: unknown, options: FormatFileSizeOptions = {}): string {
  const { decimals = 2, binary = true, emptyText = '-' } = options
  if (
    bytes === null ||
    bytes === undefined ||
    typeof bytes === 'boolean' ||
    typeof bytes === 'object' ||
    (typeof bytes === 'string' && bytes.trim() === '')
  ) {
    return emptyText
  }

  const num = Number(bytes)
  if (!Number.isFinite(num) || num < 0) return emptyText
  if (num === 0) return '0 B'

  const base = binary ? 1024 : 1000
  const unitIndex = Math.min(
    SIZE_UNITS.length - 1,
    Math.floor(Math.log(num) / Math.log(base)),
  )
  const scaled = num / base ** unitIndex
  const safeDecimals = Math.max(0, Math.min(6, Math.floor(decimals)))

  if (unitIndex === 0) {
    return `${Math.round(scaled)} ${SIZE_UNITS[0]}`
  }
  return `${scaled.toFixed(safeDecimals)} ${SIZE_UNITS[unitIndex]}`
}

/**
 * Safely parse a download filename from an HTTP `Content-Disposition` response header.
 * Supports RFC 5987 `filename*=UTF-8''...` and quoted/unquoted `filename=...`,
 * sanitizing path traversal and control characters.
 */
export function parseContentDisposition(header?: string | null, fallback = ''): string {
  if (!header || typeof header !== 'string') return fallback

  // RFC 5987 filename*=charset'lang'encoded-value takes precedence
  const extMatch = header.match(/filename\*\s*=\s*(?:[^']*')?[^']*'([^;\r\n]+)/i)
  if (extMatch?.[1]) {
    const rawValue = extMatch[1].trim().replace(/^"(.*)"$/, '$1')
    try {
      return sanitizeFilename(decodeURIComponent(rawValue), fallback)
    } catch {
      return sanitizeFilename(rawValue, fallback)
    }
  }

  const quotedMatch = header.match(/filename\s*=\s*"((?:\\.|[^"\\])*)"/i)
  if (quotedMatch?.[1]) {
    const unescaped = quotedMatch[1].replace(/\\(.)/g, '$1')
    return sanitizeFilename(unescaped, fallback)
  }

  const plainMatch = header.match(/filename\s*=\s*([^;\r\n]+)/i)
  if (plainMatch?.[1]) {
    return sanitizeFilename(plainMatch[1].trim(), fallback)
  }

  return fallback
}

/**
 * Trigger a browser file download from a Blob or BlobPart payload with automatic object URL cleanup.
 */
export function downloadBlob(
  data: Blob | BlobPart,
  filename: string,
  mimeType?: string,
): boolean {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false
  }
  const blob =
    data instanceof Blob
      ? data
      : new Blob([data], mimeType ? { type: mimeType } : undefined)
  const objectUrl = URL.createObjectURL(blob)

  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = sanitizeFilename(filename)
  anchor.style.display = 'none'
  document.body.appendChild(anchor)

  try {
    anchor.click()
    return true
  } finally {
    if (anchor.parentNode) {
      anchor.parentNode.removeChild(anchor)
    }
    if (typeof setTimeout !== 'undefined') {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } else {
      URL.revokeObjectURL(objectUrl)
    }
  }
}

/**
 * Safely trigger a download for a remote/blob URL after XSS protocol sanitization (`sanitizeUrl`).
 */
export function downloadByUrl(
  url: string,
  filename?: string,
  options: DownloadByUrlOptions = {},
): boolean {
  if (typeof document === 'undefined') return false
  const safe = sanitizeUrl(url)
  if (!safe) return false

  const anchor = document.createElement('a')
  anchor.href = safe
  anchor.rel = 'noopener noreferrer'
  if (filename) {
    anchor.download = sanitizeFilename(filename)
  } else {
    anchor.setAttribute('download', '')
  }
  if (options.target) {
    anchor.target = options.target
  }
  anchor.style.display = 'none'
  document.body.appendChild(anchor)

  try {
    anchor.click()
    return true
  } finally {
    if (anchor.parentNode) {
      anchor.parentNode.removeChild(anchor)
    }
  }
}
