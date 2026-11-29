import type { DeepPartial, Recordable } from './types'

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])
const ARRAY_INDEX_RE = /^(0|[1-9]\d*)$/

export function isObject(val: unknown): val is Recordable {
  return val !== null && typeof val === 'object'
}

export function isPlainObject(val: unknown): val is Recordable {
  if (!isObject(val)) return false
  const proto = Object.getPrototypeOf(val)
  return proto === Object.prototype || proto === null
}

export function isEmptyValue(
  val: unknown,
  options: { emptyArrayIsEmpty?: boolean } = {},
): boolean {
  if (val === null || val === undefined || val === '') return true
  if (options.emptyArrayIsEmpty && Array.isArray(val) && val.length === 0) return true
  return false
}

export function getByPath<T = any>(
  obj: unknown,
  path: string,
  defaultValue?: T,
): T | undefined {
  if (!isObject(obj) || !path) return defaultValue
  const segments = path.split('.').filter(Boolean)
  let current: any = obj

  for (const key of segments) {
    if (
      UNSAFE_KEYS.has(key) ||
      current == null ||
      typeof current !== 'object' ||
      !Object.prototype.hasOwnProperty.call(current, key)
    ) {
      return defaultValue
    }
    current = current[key]
  }

  return current === undefined ? defaultValue : (current as T)
}

export function setByPath(obj: Recordable, path: string, value: unknown): void {
  if (!isObject(obj) || !path) return
  const segments = path.split('.').filter(Boolean)
  if (!segments.length) return

  let current: any = obj
  for (let i = 0; i < segments.length - 1; i++) {
    const key = segments[i]
    if (UNSAFE_KEYS.has(key)) return
    const existing = Object.prototype.hasOwnProperty.call(current, key) ? current[key] : undefined
    if (!isPlainObject(existing) && !Array.isArray(existing)) {
      const nextSegment = segments[i + 1]
      current[key] = ARRAY_INDEX_RE.test(nextSegment) ? [] : {}
    }
    current = current[key]
  }

  const lastKey = segments[segments.length - 1]
  if (UNSAFE_KEYS.has(lastKey)) return
  current[lastKey] = value
}

function deepCloneInternal<T>(value: T, visited: WeakMap<object, unknown>): T {
  if (value === null || typeof value !== 'object') {
    return value
  }
  if (value instanceof Date) {
    return new Date(value.getTime()) as unknown as T
  }
  if (value instanceof RegExp) {
    return new RegExp(value.source, value.flags) as unknown as T
  }
  if (typeof File !== 'undefined' && value instanceof File) {
    return value
  }
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return value
  }
  if (visited.has(value as object)) {
    return visited.get(value as object) as T
  }
  if (Array.isArray(value)) {
    const clonedArr: unknown[] = []
    visited.set(value, clonedArr)
    for (let i = 0; i < value.length; i++) {
      clonedArr[i] = deepCloneInternal(value[i], visited)
    }
    return clonedArr as unknown as T
  }
  if (!isPlainObject(value)) {
    return value
  }
  const result: Recordable = {}
  visited.set(value, result)
  for (const [key, val] of Object.entries(value)) {
    if (!UNSAFE_KEYS.has(key)) {
      result[key] = deepCloneInternal(val, visited)
    }
  }
  return result as T
}

export function deepClone<T>(value: T): T {
  return deepCloneInternal(value, new WeakMap<object, unknown>())
}

export function deepMerge<T extends Recordable>(
  target: T,
  ...sources: Array<DeepPartial<T> | undefined | null>
): T {
  const output: Recordable = deepClone(target)

  for (const source of sources) {
    if (!isPlainObject(source)) continue
    for (const [key, val] of Object.entries(source)) {
      if (UNSAFE_KEYS.has(key) || val === undefined) continue
      if (isPlainObject(val) && isPlainObject(output[key])) {
        output[key] = deepMerge(output[key], val)
      } else {
        output[key] = deepClone(val)
      }
    }
  }

  return output as T
}

export function omitEmpty<T extends Recordable>(
  obj: T,
  options: { removeEmptyArray?: boolean } = {},
): Partial<T> {
  const result: Recordable = {}
  for (const [key, value] of Object.entries(obj)) {
    if (isEmptyValue(value, { emptyArrayIsEmpty: options.removeEmptyArray })) {
      continue
    }
    result[key] = value
  }
  return result as Partial<T>
}
