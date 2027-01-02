const ABSOLUTE_URL_RE = /^(https?:\/\/|data:|blob:)/i

export function getApiBase(): string {
  const raw = (import.meta.env.VITE_API_BASE || '/dev-api').trim()
  return raw.replace(/\/+$/, '')
}

/**
 * Resolves a backend `/profile/**` path (shelf SVGs, inspector photos, user avatars)
 * into a browser-loadable URL using `VITE_API_BASE`.
 */
export function resolveAssetUrl(path?: string | null): string {
  if (!path) return ''
  const trimmed = path.trim()
  if (!trimmed) return ''
  if (ABSOLUTE_URL_RE.test(trimmed)) return trimmed
  const base = getApiBase()
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  if (base && normalizedPath.startsWith(`${base}/`)) {
    return normalizedPath
  }
  return `${base}${normalizedPath}`
}

/**
 * Converts a resolved browser asset URL back into the backend `/profile/...` relative path
 * before submitting mutations (e.g. `photoImage`, `avatar`).
 */
export function toBackendAssetPath(url?: string | null): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (!trimmed) return ''
  const base = getApiBase()
  if (base && trimmed.startsWith(base)) {
    const rest = trimmed.slice(base.length)
    return rest.startsWith('/') ? rest : `/${rest}`
  }
  const profileIdx = trimmed.indexOf('/profile/')
  if (profileIdx >= 0) {
    return trimmed.slice(profileIdx)
  }
  return trimmed
}
