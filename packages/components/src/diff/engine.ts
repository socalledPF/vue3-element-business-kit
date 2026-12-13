import { toRaw } from 'vue'
import {
  desensitizeValue,
  formatDate,
  formatMoney,
  formatPercent,
  getByPath,
  isPlainObject,
} from '@vebk/utils'
import type {
  ComputeStructuredDiffOptions,
  ProDiffEntry,
  ProDiffField,
  ProDiffStats,
  ProDiffStatus,
} from './types'

function isMissing(val: unknown): boolean {
  return val === undefined
}

export function deepEqual(
  a: unknown,
  b: unknown,
  activePairs = new WeakMap<object, Set<object>>(),
): boolean {
  const rawA = a && typeof a === 'object' ? toRaw(a) : a
  const rawB = b && typeof b === 'object' ? toRaw(b) : b
  if (Object.is(rawA, rawB)) return true
  if (rawA === null || rawB === null || typeof rawA !== 'object' || typeof rawB !== 'object') return false
  if (rawA instanceof Date || rawB instanceof Date) {
    return rawA instanceof Date && rawB instanceof Date && Object.is(rawA.getTime(), rawB.getTime())
  }
  if (rawA instanceof RegExp || rawB instanceof RegExp) {
    return (
      rawA instanceof RegExp &&
      rawB instanceof RegExp &&
      rawA.source === rawB.source &&
      rawA.flags === rawB.flags
    )
  }
  if (Array.isArray(rawA) !== Array.isArray(rawB)) return false
  if (!Array.isArray(rawA) && (!isPlainObject(rawA) || !isPlainObject(rawB))) return false

  let paired = activePairs.get(rawA)
  if (paired?.has(rawB)) return true
  if (!paired) {
    paired = new Set<object>()
    activePairs.set(rawA, paired)
  }
  paired.add(rawB)

  try {
    if (Array.isArray(rawA) && Array.isArray(rawB)) {
      if (rawA.length !== rawB.length) return false
      for (let i = 0; i < rawA.length; i++) {
        if (!deepEqual(rawA[i], rawB[i], activePairs)) return false
      }
      return true
    }

    const keysA = Object.keys(rawA as Record<string, unknown>)
    const keysB = Object.keys(rawB as Record<string, unknown>)
    if (keysA.length !== keysB.length) return false
    for (const key of keysA) {
      if (!Object.prototype.hasOwnProperty.call(rawB, key)) return false
      if (
        !deepEqual(
          (rawA as Record<string, unknown>)[key],
          (rawB as Record<string, unknown>)[key],
          activePairs,
        )
      ) {
        return false
      }
    }
    return true
  } finally {
    paired.delete(rawB)
  }
}

function resolveStatus(beforeVal: unknown, afterVal: unknown): ProDiffStatus {
  const missingBefore = isMissing(beforeVal)
  const missingAfter = isMissing(afterVal)
  if (missingBefore && missingAfter) return 'unchanged'
  if (missingBefore) return 'added'
  if (missingAfter) return 'removed'
  return deepEqual(beforeVal, afterVal) ? 'unchanged' : 'changed'
}

function formatDiffValue(
  value: unknown,
  field: ProDiffField | undefined,
  side: 'before' | 'after',
  source: unknown,
  emptyText: string,
): string {
  if (value === undefined || value === null || value === '') return emptyText
  if (field?.formatter) return field.formatter(value, side, source)

  let text: string
  const type = field?.valueType
  if (type === 'money') {
    text = formatMoney(value as any, field?.moneyOptions)
  } else if (type === 'percent') {
    text = formatPercent(value as any, field?.percentOptions)
  } else if (type === 'date') {
    text = formatDate(value as any, field?.dateFormat ?? 'YYYY-MM-DD', emptyText)
  } else if (type === 'datetime') {
    text = formatDate(value as any, field?.dateFormat ?? 'YYYY-MM-DD HH:mm:ss', emptyText)
  } else if (type === 'dict' && field?.dictOptions?.length) {
    const found = field.dictOptions.find((d) => String(d.value) === String(value))
    text = found ? found.label : String(value)
  } else if (typeof value === 'object') {
    try {
      text = JSON.stringify(value)
    } catch {
      text = String(value)
    }
  } else {
    text = String(value)
  }

  return field?.desensitize ? desensitizeValue(text, field.desensitize) : text
}

function collectRecursive(
  before: unknown,
  after: unknown,
  path: string,
  depth: number,
  maxDepth: number,
  ignoreSet: Set<string>,
  emptyText: string,
  entries: ProDiffEntry[],
  beforeAncestors: WeakSet<object>,
  afterAncestors: WeakSet<object>,
) {
  if (depth >= maxDepth) {
    const status = resolveStatus(before, after)
    entries.push({
      path: path || '$',
      label: path || '$',
      status,
      before,
      after,
      beforeText: formatDiffValue(before, undefined, 'before', before, emptyText),
      afterText: formatDiffValue(after, undefined, 'after', after, emptyText),
    })
    return
  }

  const beforeObj = isPlainObject(before) ? (before as Record<string, unknown>) : null
  const afterObj = isPlainObject(after) ? (after as Record<string, unknown>) : null

  if (beforeObj || afterObj) {
    const beforeCyclic = beforeObj ? beforeAncestors.has(beforeObj) : false
    const afterCyclic = afterObj ? afterAncestors.has(afterObj) : false
    if (beforeCyclic || afterCyclic) return

    if (beforeObj) beforeAncestors.add(beforeObj)
    if (afterObj) afterAncestors.add(afterObj)

    try {
      const keys = Array.from(
        new Set([...(beforeObj ? Object.keys(beforeObj) : []), ...(afterObj ? Object.keys(afterObj) : [])]),
      )
      for (const key of keys) {
        const nextPath = path ? `${path}.${key}` : key
        if (ignoreSet.has(key) || ignoreSet.has(nextPath)) continue
        const bVal = beforeObj ? beforeObj[key] : undefined
        const aVal = afterObj ? afterObj[key] : undefined

        if (isPlainObject(bVal) || isPlainObject(aVal)) {
          collectRecursive(
            bVal,
            aVal,
            nextPath,
            depth + 1,
            maxDepth,
            ignoreSet,
            emptyText,
            entries,
            beforeAncestors,
            afterAncestors,
          )
        } else {
          const status = resolveStatus(bVal, aVal)
          entries.push({
            path: nextPath,
            label: nextPath,
            status,
            before: bVal,
            after: aVal,
            beforeText: formatDiffValue(bVal, undefined, 'before', before, emptyText),
            afterText: formatDiffValue(aVal, undefined, 'after', after, emptyText),
          })
        }
      }
    } finally {
      if (beforeObj) beforeAncestors.delete(beforeObj)
      if (afterObj) afterAncestors.delete(afterObj)
    }
    return
  }

  const status = resolveStatus(before, after)
  entries.push({
    path: path || '$',
    label: path || '$',
    status,
    before,
    after,
    beforeText: formatDiffValue(before, undefined, 'before', before, emptyText),
    afterText: formatDiffValue(after, undefined, 'after', after, emptyText),
  })
}

export function computeStructuredDiff(
  before: unknown,
  after: unknown,
  options: ComputeStructuredDiffOptions = {},
): { entries: ProDiffEntry[]; stats: ProDiffStats } {
  const emptyText = options.emptyText ?? '-'
  const ignoreSet = new Set(options.ignoreKeys ?? [])
  const entries: ProDiffEntry[] = []

  if (options.fields && options.fields.length > 0) {
    for (const field of options.fields) {
      if (ignoreSet.has(field.prop)) continue
      const beforeVal =
        before && typeof before === 'object' ? getByPath(before as Record<string, any>, field.prop) : undefined
      const afterVal =
        after && typeof after === 'object' ? getByPath(after as Record<string, any>, field.prop) : undefined
      const status = resolveStatus(beforeVal, afterVal)
      if (field.hideIfUnchanged && status === 'unchanged') continue
      entries.push({
        path: field.prop,
        label: field.label ?? field.prop,
        status,
        before: beforeVal,
        after: afterVal,
        beforeText: formatDiffValue(beforeVal, field, 'before', before, emptyText),
        afterText: formatDiffValue(afterVal, field, 'after', after, emptyText),
        ...(field.desensitize ? { desensitized: true } : {}),
      })
    }
  } else {
    collectRecursive(
      before,
      after,
      '',
      0,
      options.maxDepth ?? 6,
      ignoreSet,
      emptyText,
      entries,
      new WeakSet<object>(),
      new WeakSet<object>(),
    )
  }

  const stats: ProDiffStats = {
    total: entries.length,
    added: 0,
    removed: 0,
    changed: 0,
    unchanged: 0,
  }
  for (const entry of entries) {
    stats[entry.status] += 1
  }

  return { entries, stats }
}
