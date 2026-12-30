import { getByPath, isEmptyValue, isPlainObject, type Recordable } from '@vebk/utils'
import type {
  FlattenQueryOptions,
  ProQueryCombinator,
  ProQueryField,
  ProQueryFieldType,
  ProQueryGroup,
  ProQueryOperator,
  ProQueryRule,
} from './types'

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

const VALID_OPERATORS = new Set<ProQueryOperator>([
  'eq',
  'ne',
  'contains',
  'notContains',
  'startsWith',
  'endsWith',
  'gt',
  'gte',
  'lt',
  'lte',
  'between',
  'in',
  'notIn',
  'isEmpty',
  'isNotEmpty',
])

export const DEFAULT_OPERATORS_BY_TYPE: Record<ProQueryFieldType, ProQueryOperator[]> = {
  text: ['contains', 'eq', 'ne', 'startsWith', 'endsWith', 'notContains', 'isEmpty', 'isNotEmpty'],
  number: ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'between', 'isEmpty', 'isNotEmpty'],
  select: ['eq', 'ne', 'in', 'notIn', 'isEmpty', 'isNotEmpty'],
  dict: ['eq', 'ne', 'in', 'notIn', 'isEmpty', 'isNotEmpty'],
  date: ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'between', 'isEmpty', 'isNotEmpty'],
  datetime: ['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'between', 'isEmpty', 'isNotEmpty'],
  boolean: ['eq', 'ne'],
}

export function isQueryGroup(node: unknown): node is ProQueryGroup {
  return (
    isPlainObject(node) &&
    Array.isArray((node as unknown as ProQueryGroup).rules) &&
    ((node as unknown as ProQueryGroup).combinator === 'and' ||
      (node as unknown as ProQueryGroup).combinator === 'or')
  )
}

export function getOperatorsForField(field?: ProQueryField): ProQueryOperator[] {
  if (field?.operators?.length) return field.operators
  const type: ProQueryFieldType = field?.type ?? 'text'
  return DEFAULT_OPERATORS_BY_TYPE[type] ?? DEFAULT_OPERATORS_BY_TYPE.text
}

export function getDefaultValueForOperator(
  field: ProQueryField | undefined,
  operator: ProQueryOperator,
): any {
  if (operator === 'isEmpty' || operator === 'isNotEmpty') return undefined
  if (operator === 'between') return [undefined, undefined]
  if (operator === 'in' || operator === 'notIn') return []
  if (field?.defaultValue !== undefined) return field.defaultValue
  if (field?.type === 'boolean') return true
  return ''
}

export function createQueryRule(
  field?: ProQueryField,
  id = 'rule-1',
  overrides: Partial<ProQueryRule> = {},
): ProQueryRule {
  const ops = getOperatorsForField(field)
  const operator = overrides.operator ?? field?.defaultOperator ?? ops[0] ?? 'eq'
  return {
    id,
    field: overrides.field ?? field?.prop ?? '',
    operator,
    value:
      overrides.value !== undefined
        ? overrides.value
        : getDefaultValueForOperator(field, operator),
  }
}

export function createQueryGroup(
  combinator: ProQueryCombinator = 'and',
  rules: Array<ProQueryRule | ProQueryGroup> = [],
  id = 'group-root',
  not = false,
): ProQueryGroup {
  return {
    id,
    combinator,
    ...(not ? { not: true } : {}),
    rules,
  }
}

function sanitizeValue(value: unknown, depth = 0): any {
  if (depth > 8 || value === null || value === undefined) return value
  if (typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item, depth + 1))
  if (value instanceof Date) return value.toISOString()
  if (isPlainObject(value)) {
    const out: Recordable = {}
    for (const [k, v] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(k)) continue
      out[k] = sanitizeValue(v, depth + 1)
    }
    return out
  }
  return value
}

export function normalizeQueryGroup(
  input: unknown,
  maxDepth = 3,
  depth = 1,
  idPrefix = 'qb',
  counter = { n: 0 },
): ProQueryGroup {
  const safeMax = Math.max(1, Math.min(8, Math.floor(maxDepth) || 3))
  if (!isPlainObject(input)) {
    return createQueryGroup('and', [], `${idPrefix}-g-${++counter.n}`)
  }

  const combinator: ProQueryCombinator = input.combinator === 'or' ? 'or' : 'and'
  const id = typeof input.id === 'string' && input.id.trim() ? input.id.trim() : `${idPrefix}-g-${++counter.n}`
  const not = input.not === true
  const rawRules = Array.isArray(input.rules) ? input.rules : []
  const normalizedRules: Array<ProQueryRule | ProQueryGroup> = []

  for (const entry of rawRules) {
    if (!isPlainObject(entry)) continue
    if (Array.isArray(entry.rules)) {
      if (depth >= safeMax) continue
      normalizedRules.push(normalizeQueryGroup(entry, safeMax, depth + 1, idPrefix, counter))
    } else if (typeof entry.field === 'string') {
      if (UNSAFE_KEYS.has(entry.field)) continue
      const op: ProQueryOperator = VALID_OPERATORS.has(entry.operator as ProQueryOperator)
        ? (entry.operator as ProQueryOperator)
        : 'eq'
      const ruleId =
        typeof entry.id === 'string' && entry.id.trim()
          ? entry.id.trim()
          : `${idPrefix}-r-${++counter.n}`
      normalizedRules.push({
        id: ruleId,
        field: entry.field,
        operator: op,
        value:
          op === 'isEmpty' || op === 'isNotEmpty'
            ? undefined
            : sanitizeValue(entry.value),
      })
    }
  }

  return createQueryGroup(combinator, normalizedRules, id, not)
}

export function countQueryRules(group: ProQueryGroup | null | undefined): number {
  if (!group?.rules?.length) return 0
  let total = 0
  for (const item of group.rules) {
    total += isQueryGroup(item) ? countQueryRules(item) : 1
  }
  return total
}

export function serializeQueryGroup(group: ProQueryGroup, maxDepth = 3): ProQueryGroup {
  return normalizeQueryGroup(group, maxDepth)
}

export function flattenQueryGroupToParams(
  group: ProQueryGroup,
  options: FlattenQueryOptions = {},
): Recordable {
  const astKey = options.astKey ?? 'queryAst'
  const hoistSimpleEq = options.hoistSimpleEq !== false
  const clean = serializeQueryGroup(group)
  if (countQueryRules(clean) === 0) return {}

  const params: Recordable = {}
  if (hoistSimpleEq && clean.combinator === 'and' && !clean.not) {
    for (const item of clean.rules) {
      if (!isQueryGroup(item) && item.operator === 'eq' && item.field && !UNSAFE_KEYS.has(item.field)) {
        if (!isEmptyValue(item.value, { emptyArrayIsEmpty: true })) {
          params[item.field] = item.value
        }
      }
    }
  }
  params[astKey] = options.stringifyAst ? JSON.stringify(clean) : clean
  return params
}

function toComparable(val: unknown): number | string | null {
  if (val === null || val === undefined || val === '') return null
  if (typeof val === 'number') return Number.isFinite(val) ? val : null
  if (val instanceof Date) return val.getTime()
  const str = String(val).trim()
  if (!str) return null
  const num = Number(str)
  if (Number.isFinite(num) && !str.includes('-')) return num
  const dateMs = Date.parse(str)
  if (!Number.isNaN(dateMs) && /^\d{4}-\d{2}-\d{2}/.test(str)) return dateMs
  return str
}

function evaluateRule(rule: ProQueryRule, record: Recordable): boolean {
  if (!rule.field) return true
  const raw = getByPath(record, rule.field)
  const expected = rule.value

  switch (rule.operator) {
    case 'isEmpty':
      return isEmptyValue(raw, { emptyArrayIsEmpty: true })
    case 'isNotEmpty':
      return !isEmptyValue(raw, { emptyArrayIsEmpty: true })
    case 'eq':
      return raw === expected || (raw != null && expected != null && String(raw) === String(expected))
    case 'ne':
      return !(raw === expected || (raw != null && expected != null && String(raw) === String(expected)))
    case 'contains':
      return raw != null && String(raw).toLowerCase().includes(String(expected ?? '').toLowerCase())
    case 'notContains':
      return raw == null || !String(raw).toLowerCase().includes(String(expected ?? '').toLowerCase())
    case 'startsWith':
      return raw != null && String(raw).toLowerCase().startsWith(String(expected ?? '').toLowerCase())
    case 'endsWith':
      return raw != null && String(raw).toLowerCase().endsWith(String(expected ?? '').toLowerCase())
    case 'in': {
      const arr = Array.isArray(expected) ? expected : [expected]
      return arr.some((v) => v === raw || String(v) === String(raw))
    }
    case 'notIn': {
      const arr = Array.isArray(expected) ? expected : [expected]
      return !arr.some((v) => v === raw || String(v) === String(raw))
    }
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const a = toComparable(raw)
      const b = toComparable(expected)
      if (a === null || b === null) return false
      if (rule.operator === 'gt') return a > b
      if (rule.operator === 'gte') return a >= b
      if (rule.operator === 'lt') return a < b
      return a <= b
    }
    case 'between': {
      const [start, end] = Array.isArray(expected) ? expected : [undefined, undefined]
      const a = toComparable(raw)
      const lo = toComparable(start)
      const hi = toComparable(end)
      if (a === null) return false
      if (lo !== null && a < lo) return false
      if (hi !== null && a > hi) return false
      return lo !== null || hi !== null
    }
    default:
      return true
  }
}

export function evaluateQueryGroup(group: ProQueryGroup | null | undefined, record: Recordable): boolean {
  if (!group || !group.rules.length) return true
  const results = group.rules.map((item) =>
    isQueryGroup(item) ? evaluateQueryGroup(item, record) : evaluateRule(item, record),
  )
  const matched =
    group.combinator === 'or' ? results.some(Boolean) : results.every(Boolean)
  return group.not ? !matched : matched
}
