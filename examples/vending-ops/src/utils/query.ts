const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/

export interface QueryBuildOptions {
  /**
   * `/vending/*` range filters require BOTH `params[beginX]` and `params[endX]`;
   * single-sided bounds are ignored by the backend mapper and are dropped when true.
   * `/system/*` and `/monitor/*` `params[beginTime]`/`params[endTime]` allow single bounds.
   */
  requireBothRangeBounds?: boolean
}

export interface RangeNormalizeOptions {
  appendDayTime?: boolean
}

function isEmptyValue(value: unknown): boolean {
  return value === undefined || value === null || value === ''
}

function normalizeBoundValue(
  value: unknown,
  bound: 'begin' | 'end',
  appendDayTime = false,
): string {
  if (isEmptyValue(value)) return ''
  const str = String(value).trim()
  if (!str) return ''
  if (appendDayTime && DATE_ONLY_RE.test(str)) {
    return bound === 'begin' ? `${str} 00:00:00` : `${str} 23:59:59`
  }
  return str
}

/**
 * Builds a `/vending/*` range filter map for `params[begin<Suffix>]` + `params[end<Suffix>]`.
 * Returns `{}` unless BOTH bounds are provided, matching backend range semantics.
 */
export function buildVendingRangeParams(
  suffix: string,
  range?: [unknown, unknown] | { begin?: unknown; end?: unknown } | null,
  options?: RangeNormalizeOptions,
): Record<string, string> {
  if (!range) return {}
  const rawBegin = Array.isArray(range) ? range[0] : range.begin
  const rawEnd = Array.isArray(range) ? range[1] : range.end
  const begin = normalizeBoundValue(rawBegin, 'begin', options?.appendDayTime)
  const end = normalizeBoundValue(rawEnd, 'end', options?.appendDayTime)
  if (!begin || !end) return {}
  return {
    [`begin${suffix}`]: begin,
    [`end${suffix}`]: end,
  }
}

/**
 * Builds a `/system/*` or `/monitor/*` date/datetime range map (`beginTime` / `endTime`),
 * allowing either a single bound or both bounds.
 */
export function buildSystemTimeRange(
  range?: [unknown, unknown] | { begin?: unknown; end?: unknown } | null,
  options?: RangeNormalizeOptions,
): Record<string, string> {
  if (!range) return {}
  const rawBegin = Array.isArray(range) ? range[0] : range.begin
  const rawEnd = Array.isArray(range) ? range[1] : range.end
  const begin = normalizeBoundValue(rawBegin, 'begin', options?.appendDayTime)
  const end = normalizeBoundValue(rawEnd, 'end', options?.appendDayTime)
  const result: Record<string, string> = {}
  if (begin) result.beginTime = begin
  if (end) result.endTime = end
  return result
}

function sanitizeNestedParams(
  nested: Record<string, unknown>,
  requireBothRangeBounds: boolean,
): Record<string, string> {
  const entries: Record<string, string> = {}
  for (const [k, v] of Object.entries(nested)) {
    if (!isEmptyValue(v)) {
      entries[k] = String(v).trim()
    }
  }

  if (!requireBothRangeBounds) {
    return entries
  }

  const filtered: Record<string, string> = {}
  for (const [k, v] of Object.entries(entries)) {
    if (k.startsWith('begin') && k.length > 5) {
      const endKey = `end${k.slice(5)}`
      if (entries[endKey]) {
        filtered[k] = v
      }
      continue
    }
    if (k.startsWith('end') && k.length > 3) {
      const beginKey = `begin${k.slice(3)}`
      if (entries[beginKey]) {
        filtered[k] = v
      }
      continue
    }
    filtered[k] = v
  }
  return filtered
}

/**
 * Serializes query filters into a `URLSearchParams` instance where nested `params` entries
 * become `params[key]` (automatically URL-encoded as `params%5Bkey%5D` by `URLSearchParams`).
 */
export function buildQueryParams(
  raw?: Record<string, unknown>,
  options: QueryBuildOptions = {},
): URLSearchParams {
  const search = new URLSearchParams()
  if (!raw) return search

  const requireBoth = Boolean(options.requireBothRangeBounds)

  for (const [key, value] of Object.entries(raw)) {
    if (isEmptyValue(value)) continue

    if (key === 'params' && typeof value === 'object' && !Array.isArray(value)) {
      const cleanNested = sanitizeNestedParams(value as Record<string, unknown>, requireBoth)
      for (const [subKey, subVal] of Object.entries(cleanNested)) {
        search.append(`params[${subKey}]`, subVal)
      }
      continue
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        if (!isEmptyValue(item)) {
          search.append(key, String(item))
        }
      }
      continue
    }

    if (typeof value === 'object') {
      continue
    }

    search.append(key, String(value))
  }

  return search
}

export function toQueryString(
  raw?: Record<string, unknown>,
  options: QueryBuildOptions = {},
): string {
  return buildQueryParams(raw, options).toString()
}

export function toFormUrlEncoded(
  raw?: Record<string, unknown>,
  options: QueryBuildOptions = {},
): string {
  return buildQueryParams(raw, options).toString()
}
