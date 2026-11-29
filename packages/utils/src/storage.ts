import type { Recordable } from './types'

export interface CreateStorageOptions {
  /** Key prefix namespace so `clear()` and `keys()` only touch owned keys (default: 'vebk:') */
  prefix?: string
  /** Target Web Storage backend or custom Storage implementation (default: 'local') */
  storage?: 'local' | 'session' | Storage
  /** Optional default TTL in milliseconds */
  defaultTtl?: number
}

export interface NamespacedStorage {
  get<T = unknown>(key: string, defaultValue?: T): T | undefined
  set<T = unknown>(key: string, value: T, ttlMs?: number): void
  remove(key: string): void
  has(key: string): boolean
  keys(): string[]
  clear(): void
}

export interface ParseQueryOptions {
  /** Parse `'true'` / `'false'` strings into booleans (default: false) */
  parseBooleans?: boolean
  /** Parse finite numeric strings into numbers (default: false) */
  parseNumbers?: boolean
  /** Array decoding format: repeated keys (`a=1&a=2`) or comma-separated (`a=1,2`) (default: 'repeat') */
  arrayFormat?: 'repeat' | 'comma'
}

export interface StringifyQueryOptions {
  /** Skip undefined, null, empty string, and empty array entries (default: true) */
  skipEmpty?: boolean
  /** Array encoding format (default: 'repeat') */
  arrayFormat?: 'repeat' | 'comma'
  /** Prepend `?` when output is non-empty (default: false) */
  addPrefix?: boolean
  /** Sort keys alphabetically for deterministic URLs (default: false) */
  sortKeys?: boolean
}

interface StoredEnvelope<T = unknown> {
  v: T
  e: number | null
}

const UNSAFE_QUERY_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function resolveWebStorage(backend: 'local' | 'session' | Storage): Storage | null {
  if (typeof backend !== 'string') return backend
  if (typeof window === 'undefined') return null
  try {
    const target = backend === 'session' ? window.sessionStorage : window.localStorage
    const probeKey = '__vebk_storage_probe__'
    target.setItem(probeKey, '1')
    target.removeItem(probeKey)
    return target
  } catch {
    return null
  }
}

/**
 * Create a namespaced browser storage wrapper with TTL expiration, JSON safety,
 * and automatic in-memory fallback for SSR or restricted private browsing modes.
 */
export function createStorage(options: CreateStorageOptions = {}): NamespacedStorage {
  const { prefix = 'vebk:', storage = 'local', defaultTtl } = options
  const memoryFallback = new Map<string, string>()

  const getBackend = (): Storage | null => resolveWebStorage(storage)
  const fullKey = (key: string) => `${prefix}${key}`

  const readRaw = (key: string): string | null => {
    const fk = fullKey(key)
    const backend = getBackend()
    if (backend) {
      try {
        return backend.getItem(fk)
      } catch {
        // Fallback to memory map
      }
    }
    return memoryFallback.has(fk) ? memoryFallback.get(fk)! : null
  }

  const writeRaw = (key: string, serialized: string): void => {
    const fk = fullKey(key)
    const backend = getBackend()
    if (backend) {
      try {
        backend.setItem(fk, serialized)
        return
      } catch {
        // QuotaExceededError or SecurityError -> degrade to memory
      }
    }
    memoryFallback.set(fk, serialized)
  }

  const deleteRaw = (key: string): void => {
    const fk = fullKey(key)
    const backend = getBackend()
    if (backend) {
      try {
        backend.removeItem(fk)
      } catch {
        // Ignore storage errors
      }
    }
    memoryFallback.delete(fk)
  }

  const get = <T = unknown>(key: string, defaultValue?: T): T | undefined => {
    const raw = readRaw(key)
    if (raw === null) return defaultValue
    try {
      const parsed = JSON.parse(raw) as Partial<StoredEnvelope<T>>
      if (!parsed || typeof parsed !== 'object' || !('v' in parsed)) {
        return defaultValue
      }
      if (typeof parsed.e === 'number' && Date.now() > parsed.e) {
        deleteRaw(key)
        return defaultValue
      }
      return parsed.v as T
    } catch {
      deleteRaw(key)
      return defaultValue
    }
  }

  const set = <T = unknown>(key: string, value: T, ttlMs?: number): void => {
    if (value === undefined) {
      deleteRaw(key)
      return
    }
    const effectiveTtl = ttlMs ?? defaultTtl
    const expiresAt =
      typeof effectiveTtl === 'number' && Number.isFinite(effectiveTtl) && effectiveTtl > 0
        ? Date.now() + effectiveTtl
        : null
    const envelope: StoredEnvelope<T> = { v: value, e: expiresAt }
    try {
      writeRaw(key, JSON.stringify(envelope))
    } catch {
      // Ignore non-serializable values
    }
  }

  const remove = (key: string): void => {
    deleteRaw(key)
  }

  const has = (key: string): boolean => {
    const sentinel = Symbol('missing')
    return get<unknown>(key, sentinel as unknown) !== sentinel
  }

  const keys = (): string[] => {
    const owned = new Set<string>()
    const backend = getBackend()
    if (backend) {
      try {
        for (let i = 0; i < backend.length; i++) {
          const k = backend.key(i)
          if (k && k.startsWith(prefix)) {
            owned.add(k.slice(prefix.length))
          }
        }
      } catch {
        // Ignore storage read errors
      }
    }
    for (const k of memoryFallback.keys()) {
      if (k.startsWith(prefix)) {
        owned.add(k.slice(prefix.length))
      }
    }
    return Array.from(owned).filter((k) => has(k))
  }

  const clear = (): void => {
    for (const key of keys()) {
      deleteRaw(key)
    }
  }

  return { get, set, remove, has, keys, clear }
}

function coerceQueryScalar(raw: string, options: ParseQueryOptions): unknown {
  if (options.parseBooleans) {
    if (raw === 'true') return true
    if (raw === 'false') return false
  }
  if (options.parseNumbers && raw.trim() !== '') {
    const num = Number(raw)
    if (Number.isFinite(num) && String(num) === raw.trim()) {
      return num
    }
  }
  return raw
}

/**
 * Parse a URL query string (or full URL/hash containing `?`) into a plain filter object,
 * blocking prototype-pollution keys.
 */
export function parseQuery(search: string, options: ParseQueryOptions = {}): Recordable {
  const result: Recordable = {}
  if (!search || typeof search !== 'string') return result

  const qIndex = search.indexOf('?')
  let queryStr = qIndex >= 0 ? search.slice(qIndex + 1) : search
  const hashIndex = queryStr.indexOf('#')
  if (hashIndex >= 0) {
    queryStr = queryStr.slice(0, hashIndex)
  }
  if (!queryStr) return result

  const params = new URLSearchParams(queryStr)
  const { arrayFormat = 'repeat' } = options

  for (const [key, rawVal] of params.entries()) {
    if (!key || UNSAFE_QUERY_KEYS.has(key)) continue

    if (arrayFormat === 'comma' && rawVal.includes(',')) {
      result[key] = rawVal.split(',').map((item) => coerceQueryScalar(item, options))
      continue
    }

    const decoded = coerceQueryScalar(rawVal, options)
    if (Object.prototype.hasOwnProperty.call(result, key)) {
      const existing = result[key]
      result[key] = Array.isArray(existing) ? [...existing, decoded] : [existing, decoded]
    } else {
      result[key] = decoded
    }
  }

  return result
}

function serializeScalar(value: unknown): string {
  if (value instanceof Date) return value.toISOString()
  return String(value)
}

/**
 * Serialize a filter/search params object into a URL query string.
 */
export function stringifyQuery(params: Recordable, options: StringifyQueryOptions = {}): string {
  if (!params || typeof params !== 'object') return ''

  const {
    skipEmpty = true,
    arrayFormat = 'repeat',
    addPrefix = false,
    sortKeys = false,
  } = options

  const keys = Object.keys(params).filter((k) => !UNSAFE_QUERY_KEYS.has(k))
  if (sortKeys) {
    keys.sort()
  }

  const searchParams = new URLSearchParams()

  for (const key of keys) {
    const val = params[key]
    if (val === undefined || val === null) {
      if (!skipEmpty) searchParams.append(key, '')
      continue
    }
    if (typeof val === 'string' && val === '') {
      if (!skipEmpty) searchParams.append(key, '')
      continue
    }
    if (Array.isArray(val)) {
      const filtered = skipEmpty
        ? val.filter((item) => item !== undefined && item !== null && item !== '')
        : val
      if (filtered.length === 0) continue

      if (arrayFormat === 'comma') {
        searchParams.append(key, filtered.map(serializeScalar).join(','))
      } else {
        for (const item of filtered) {
          searchParams.append(key, serializeScalar(item))
        }
      }
      continue
    }
    searchParams.append(key, serializeScalar(val))
  }

  const encoded = searchParams.toString()
  if (!encoded) return ''
  return addPrefix ? `?${encoded}` : encoded
}
