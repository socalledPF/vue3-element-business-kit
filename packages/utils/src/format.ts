import type { DesensitizeRule } from './types'

export interface FormatMoneyOptions {
  currency?: string
  decimals?: number
  thousands?: boolean
  emptyText?: string
}

export interface FormatPercentOptions {
  decimals?: number
  multiplier?: number
  emptyText?: string
}

function parseFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'object') {
    return null
  }
  if (typeof value === 'string' && value.trim() === '') {
    return null
  }
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

export function formatMoney(
  value: unknown,
  options: FormatMoneyOptions = {},
): string {
  const { currency = '¥', decimals = 2, thousands = true, emptyText = '-' } = options
  const num = parseFiniteNumber(value)
  if (num === null) return emptyText

  const safeDecimals = Math.max(0, Math.min(20, Math.floor(Number.isFinite(decimals) ? decimals : 2)))
  const fixed = num.toFixed(safeDecimals)
  if (!thousands) {
    return `${currency}${fixed}`
  }
  const [intPart, decPart] = fixed.split('.')
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return decPart !== undefined ? `${currency}${formattedInt}.${decPart}` : `${currency}${formattedInt}`
}

export function formatPercent(
  value: unknown,
  options: FormatPercentOptions = {},
): string {
  const { decimals = 2, multiplier = 100, emptyText = '-' } = options
  const num = parseFiniteNumber(value)
  if (num === null) return emptyText
  const safeDecimals = Math.max(0, Math.min(20, Math.floor(Number.isFinite(decimals) ? decimals : 2)))
  return `${(num * multiplier).toFixed(safeDecimals)}%`
}

function padZero(num: number, len = 2): string {
  return String(num).padStart(len, '0')
}

const DATE_ONLY_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export function formatDate(
  value: unknown,
  pattern = 'YYYY-MM-DD',
  emptyText = '-',
): string {
  if (value === null || value === undefined || value === '') return emptyText
  let date: Date
  if (value instanceof Date) {
    date = value
  } else if (typeof value === 'number') {
    date = new Date(value)
  } else if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return emptyText
    const dateOnlyMatch = trimmed.match(DATE_ONLY_ISO_RE)
    if (dateOnlyMatch) {
      date = new Date(Number(dateOnlyMatch[1]), Number(dateOnlyMatch[2]) - 1, Number(dateOnlyMatch[3]))
    } else if (/^\d{10}$/.test(trimmed)) {
      date = new Date(Number(trimmed) * 1000)
    } else if (/^\d{13}$/.test(trimmed)) {
      date = new Date(Number(trimmed))
    } else {
      date = new Date(trimmed)
    }
  } else {
    return emptyText
  }

  if (Number.isNaN(date.getTime())) return emptyText

  const tokens: Record<string, string> = {
    YYYY: String(date.getFullYear()),
    MM: padZero(date.getMonth() + 1),
    DD: padZero(date.getDate()),
    HH: padZero(date.getHours()),
    mm: padZero(date.getMinutes()),
    ss: padZero(date.getSeconds()),
  }

  return pattern.replace(/YYYY|MM|DD|HH|mm|ss/g, (token) => tokens[token] ?? token)
}

export function desensitizeValue(value: unknown, rule: DesensitizeRule): string {
  if (value === null || value === undefined || value === '') return ''
  const str = String(value)

  if (typeof rule === 'function') {
    return rule(str)
  }

  switch (rule) {
    case 'phone': {
      if (str.length >= 7) {
        return `${str.slice(0, 3)}****${str.slice(-4)}`
      }
      return str
    }
    case 'idCard': {
      if (str.length >= 10) {
        return `${str.slice(0, 4)}${'*'.repeat(Math.max(4, str.length - 8))}${str.slice(-4)}`
      }
      return str
    }
    case 'email': {
      const atIndex = str.indexOf('@')
      if (atIndex < 1) return str
      const name = str.slice(0, atIndex)
      const domain = str.slice(atIndex)
      if (name.length === 1) return `*${domain}`
      const visiblePrefix = name.length <= 2 ? name.slice(0, 1) : name.slice(0, 2)
      return `${visiblePrefix}***${domain}`
    }
    case 'bankCard': {
      const clean = str.replace(/\s+/g, '')
      if (clean.length >= 8) {
        return `${clean.slice(0, 4)} **** **** ${clean.slice(-4)}`
      }
      return str
    }
    case 'name': {
      if (str.length <= 1) return str
      if (str.length === 2) return `${str[0]}*`
      return `${str[0]}${'*'.repeat(str.length - 2)}${str[str.length - 1]}`
    }
    default:
      return str
  }
}

export function toKebabCase(str: string): string {
  return str
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase()
}

export function toPascalCase(str: string): string {
  return str
    .replace(/(^|[-_\s]+)([a-zA-Z0-9])/g, (_, __, char: string) => char.toUpperCase())
}
