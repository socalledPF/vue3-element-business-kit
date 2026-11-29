const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'blob:', 'mailto:', 'tel:'])
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpe?g|gif|webp|bmp|avif|x-icon);base64,[a-z0-9+/=\s]+$/i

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

/**
 * Validate and sanitize a URL before binding it to `href`, `src`, or `window.open`.
 * Blocks `javascript:`, `vbscript:`, `data:text/html`, and SVG data URIs to prevent XSS.
 */
export function sanitizeUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined
  const trimmed = raw.trim()
  if (!trimmed) return undefined

  const normalized = stripControlChars(trimmed)
  if (!normalized) return undefined

  if (
    (normalized.startsWith('/') && !normalized.startsWith('//')) ||
    normalized.startsWith('./') ||
    normalized.startsWith('../') ||
    normalized.startsWith('#') ||
    normalized.startsWith('?')
  ) {
    return normalized
  }

  if (normalized.toLowerCase().startsWith('data:')) {
    return SAFE_DATA_IMAGE_RE.test(normalized) ? normalized : undefined
  }

  try {
    const parsed = new URL(normalized)
    if (SAFE_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return normalized
    }
    return undefined
  } catch {
    return undefined
  }
}

export function isSafeUrl(raw?: string | null): boolean {
  return sanitizeUrl(raw) !== undefined
}
