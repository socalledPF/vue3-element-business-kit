export interface FormatDurationOptions {
  /** Display locale (default: 'zh-cn') */
  locale?: 'zh-cn' | 'en'
  /** Maximum number of non-zero units to display (default: 2) */
  maxUnits?: number
  /** Fallback text on invalid/negative input (default: '-') */
  emptyText?: string
}

export interface FormatRelativeTimeOptions {
  /** Reference timestamp/Date (default: Date.now()) */
  now?: number | Date
  /** Display locale (default: 'zh-cn') */
  locale?: 'zh-cn' | 'en'
  /** Fallback text on invalid input (default: '-') */
  emptyText?: string
}

interface ScaledDecimal {
  int: bigint
  scale: number
}

const TEN = 10n
const MAX_DECIMAL_EXPONENT = 100
const MAX_DECIMAL_DIGITS = 100
const MAX_DECIMAL_INPUT_LENGTH = 128

function pow10(exp: number): bigint {
  return exp <= 0 ? 1n : TEN ** BigInt(exp)
}

function parseDecimal(input: number | string): ScaledDecimal | null {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null
    return parseDecimalString(String(input))
  }
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed || trimmed.length > MAX_DECIMAL_INPUT_LENGTH) return null
    const num = Number(trimmed)
    if (!Number.isFinite(num)) return null
    return parseDecimalString(trimmed)
  }
  return null
}

function parseDecimalString(raw: string): ScaledDecimal | null {
  if (raw.length > MAX_DECIMAL_INPUT_LENGTH) return null
  const match = raw.match(/^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/)
  if (!match) return null

  const sign = match[1] === '-' ? -1n : 1n
  const intPart = match[2]
  const fracPart = match[3] ?? ''
  const exp = match[4] ? Number.parseInt(match[4], 10) : 0
  if (!Number.isFinite(exp) || Math.abs(exp) > MAX_DECIMAL_EXPONENT) return null

  const digits = `${intPart}${fracPart}`
  if (digits.length > MAX_DECIMAL_DIGITS) return null

  const rawScale = fracPart.length - exp
  if (Math.abs(rawScale) > MAX_DECIMAL_EXPONENT) return null

  const magnitude = BigInt(digits)
  if (magnitude === 0n) {
    return { int: 0n, scale: 0 }
  }

  if (rawScale >= 0) {
    return {
      int: sign * magnitude,
      scale: rawScale,
    }
  }
  return {
    int: sign * magnitude * pow10(-rawScale),
    scale: 0,
  }
}

function scaledToNumber(int: bigint, scale: number): number {
  if (scale <= 0) return Number(int)
  const negative = int < 0n
  const absStr = (negative ? -int : int).toString().padStart(scale + 1, '0')
  const splitIdx = absStr.length - scale
  const intStr = absStr.slice(0, splitIdx)
  const fracStr = absStr.slice(splitIdx).replace(/0+$/, '')
  const formatted = fracStr ? `${intStr}.${fracStr}` : intStr
  return Number(negative ? `-${formatted}` : formatted)
}

/**
 * Exact decimal addition without IEEE-754 floating-point drift (e.g., `safeAdd(0.1, 0.2) === 0.3`).
 */
export function safeAdd(a: number | string, b: number | string): number {
  const da = parseDecimal(a)
  const db = parseDecimal(b)
  if (!da || !db) return Number.NaN

  const scale = Math.max(da.scale, db.scale)
  const intA = da.int * pow10(scale - da.scale)
  const intB = db.int * pow10(scale - db.scale)
  return scaledToNumber(intA + intB, scale)
}

/**
 * Exact decimal subtraction without floating-point drift.
 */
export function safeSub(a: number | string, b: number | string): number {
  const da = parseDecimal(a)
  const db = parseDecimal(b)
  if (!da || !db) return Number.NaN

  const scale = Math.max(da.scale, db.scale)
  const intA = da.int * pow10(scale - da.scale)
  const intB = db.int * pow10(scale - db.scale)
  return scaledToNumber(intA - intB, scale)
}

/**
 * Exact decimal multiplication without floating-point drift (e.g., `safeMul(19.9, 100) === 1990`).
 */
export function safeMul(a: number | string, b: number | string): number {
  const da = parseDecimal(a)
  const db = parseDecimal(b)
  if (!da || !db) return Number.NaN

  return scaledToNumber(da.int * db.int, da.scale + db.scale)
}

/**
 * Decimal-safe division with half-away-from-zero rounding. Returns `NaN` if divisor is 0.
 */
export function safeDiv(a: number | string, b: number | string, decimals = 6): number {
  const da = parseDecimal(a)
  const db = parseDecimal(b)
  if (!da || !db || db.int === 0n) return Number.NaN

  const safeDecimals = Math.max(0, Math.min(12, Math.floor(decimals)))
  const scaleDiff = db.scale - da.scale + safeDecimals

  let numerator = da.int
  let denominator = db.int
  if (scaleDiff >= 0) {
    numerator *= pow10(scaleDiff)
  } else {
    denominator *= pow10(-scaleDiff)
  }

  const negative = (numerator < 0n) !== (denominator < 0n)
  const absNum = numerator < 0n ? -numerator : numerator
  const absDen = denominator < 0n ? -denominator : denominator

  let quotient = absNum / absDen
  const remainder = absNum % absDen
  if (remainder * 2n >= absDen) {
    quotient += 1n
  }

  return scaledToNumber(negative ? -quotient : quotient, safeDecimals)
}

/**
 * Exact decimal summation across an array of numbers/numeric strings, skipping null/undefined/NaN entries.
 */
export function safeSum(values: readonly (number | string | null | undefined)[]): number {
  if (!Array.isArray(values) || values.length === 0) return 0

  const parsed: ScaledDecimal[] = []
  let maxScale = 0

  for (const item of values) {
    if (item === null || item === undefined) continue
    const dec = parseDecimal(item)
    if (!dec) continue
    parsed.push(dec)
    if (dec.scale > maxScale) {
      maxScale = dec.scale
    }
  }

  if (parsed.length === 0) return 0

  let acc = 0n
  for (const dec of parsed) {
    acc += dec.int * pow10(maxScale - dec.scale)
  }
  return scaledToNumber(acc, maxScale)
}

const CN_DIGITS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'] as const
const CN_SMALL_UNITS = ['', '拾', '佰', '仟'] as const
const CN_BIG_UNITS = ['', '万', '亿', '兆'] as const

/**
 * Convert a monetary amount to standard Chinese financial uppercase (人民币大写),
 * rounding to 2 decimal places (`分`) via exact BigInt scaling.
 */
export function moneyToChinese(value: unknown, emptyText = ''): string {
  if (
    value === null ||
    value === undefined ||
    typeof value === 'boolean' ||
    typeof value === 'object'
  ) {
    return emptyText
  }
  const raw = typeof value === 'number' || typeof value === 'string' ? parseDecimal(value) : null
  if (!raw) return emptyText

  // Scale to cents (2 decimal places) with half-away-from-zero rounding
  const negative = raw.int < 0n
  const absInt = negative ? -raw.int : raw.int
  let cents: bigint
  if (raw.scale <= 2) {
    cents = absInt * pow10(2 - raw.scale)
  } else {
    const divisor = pow10(raw.scale - 2)
    cents = absInt / divisor
    const rem = absInt % divisor
    if (rem * 2n >= divisor) {
      cents += 1n
    }
  }

  if (cents === 0n) return '零元整'

  // Guard maximum supported magnitude (< 10^16 yuan / 兆)
  const yuan = cents / 100n
  if (yuan >= 10n ** 16n) return emptyText

  const jiao = Number((cents / 10n) % 10n)
  const fen = Number(cents % 10n)
  const prefix = negative ? '负' : ''

  let intResult = ''
  if (yuan > 0n) {
    const yuanStr = yuan.toString()
    const groupCount = Math.ceil(yuanStr.length / 4)
    let zeroPending = false

    for (let g = 0; g < groupCount; g++) {
      const start = Math.max(0, yuanStr.length - (groupCount - g) * 4)
      const end = yuanStr.length - (groupCount - g - 1) * 4
      const groupStr = yuanStr.slice(start, end)
      const unitIndex = groupCount - g - 1

      let groupText = ''
      let groupHasValue = false
      for (let i = 0; i < groupStr.length; i++) {
        const d = Number(groupStr[i])
        const posFromRight = groupStr.length - 1 - i
        if (d === 0) {
          if (groupHasValue || intResult.length > 0) {
            zeroPending = true
          }
        } else {
          if (zeroPending) {
            groupText += CN_DIGITS[0]
            zeroPending = false
          }
          groupText += `${CN_DIGITS[d]}${CN_SMALL_UNITS[posFromRight]}`
          groupHasValue = true
        }
      }

      if (groupHasValue) {
        intResult += `${groupText}${CN_BIG_UNITS[unitIndex]}`
      } else if (intResult.length > 0) {
        zeroPending = true
      }
    }

    intResult += '元'
  }

  let fracResult = ''
  if (jiao === 0 && fen === 0) {
    fracResult = '整'
  } else {
    if (jiao > 0) {
      fracResult += `${CN_DIGITS[jiao]}角`
    } else if (yuan > 0n) {
      fracResult += CN_DIGITS[0]
    }
    if (fen > 0) {
      fracResult += `${CN_DIGITS[fen]}分`
    }
  }

  return `${prefix}${intResult}${fracResult}`
}

/**
 * Format a duration in milliseconds into concise human-readable text (e.g., `1小时24分` / `1h 24m`).
 */
export function formatDuration(ms: unknown, options: FormatDurationOptions = {}): string {
  const { locale = 'zh-cn', maxUnits = 2, emptyText = '-' } = options
  if (
    ms === null ||
    ms === undefined ||
    typeof ms === 'boolean' ||
    typeof ms === 'object' ||
    (typeof ms === 'string' && ms.trim() === '')
  ) {
    return emptyText
  }

  const num = Number(ms)
  if (!Number.isFinite(num) || num < 0) return emptyText

  const isEn = locale === 'en'
  if (num === 0) return isEn ? '0s' : '0秒'
  if (num < 1000) {
    const rounded = Math.round(num)
    return isEn ? `${rounded}ms` : `${rounded}毫秒`
  }

  const totalSec = Math.floor(num / 1000)
  const units = [
    { value: Math.floor(totalSec / 86400), zh: '天', en: 'd' },
    { value: Math.floor((totalSec % 86400) / 3600), zh: '小时', en: 'h' },
    { value: Math.floor((totalSec % 3600) / 60), zh: '分', en: 'm' },
    { value: totalSec % 60, zh: '秒', en: 's' },
  ]

  const parts: string[] = []
  const limit = Math.max(1, Math.floor(maxUnits))
  for (const unit of units) {
    if (unit.value > 0) {
      parts.push(`${unit.value}${isEn ? unit.en : unit.zh}`)
      if (parts.length >= limit) break
    }
  }
  return parts.join(isEn ? ' ' : '')
}

function parseTimestamp(input: unknown): number | null {
  if (input === null || input === undefined || input === '') return null
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input.getTime()
  }
  if (typeof input === 'number') {
    return Number.isFinite(input) ? input : null
  }
  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return null
    if (/^\d{10}$/.test(trimmed)) return Number(trimmed) * 1000
    if (/^\d{13}$/.test(trimmed)) return Number(trimmed)
    const parsed = Date.parse(trimmed)
    return Number.isNaN(parsed) ? null : parsed
  }
  return null
}

/**
 * Format a date/timestamp as relative time (e.g., `3 分钟前`, `2 小时后`, `5 minutes ago`).
 */
export function formatRelativeTime(target: unknown, options: FormatRelativeTimeOptions = {}): string {
  const { now = Date.now(), locale = 'zh-cn', emptyText = '-' } = options
  const targetMs = parseTimestamp(target)
  const nowMs = now instanceof Date ? now.getTime() : now
  if (targetMs === null || !Number.isFinite(nowMs)) return emptyText

  const diffSec = Math.round((targetMs - nowMs) / 1000)
  const absSec = Math.abs(diffSec)
  const isFuture = diffSec > 0
  const isEn = locale === 'en'

  if (absSec < 45) {
    return isEn ? 'just now' : '刚刚'
  }

  const formatUnit = (count: number, zh: string, enSingular: string, enPlural: string) => {
    if (isEn) {
      const unit = count === 1 ? enSingular : enPlural
      return isFuture ? `in ${count} ${unit}` : `${count} ${unit} ago`
    }
    return isFuture ? `${count} ${zh}后` : `${count} ${zh}前`
  }

  if (absSec < 3600) {
    return formatUnit(Math.max(1, Math.round(absSec / 60)), '分钟', 'minute', 'minutes')
  }
  if (absSec < 86400) {
    return formatUnit(Math.max(1, Math.round(absSec / 3600)), '小时', 'hour', 'hours')
  }
  if (absSec < 86400 * 30) {
    return formatUnit(Math.max(1, Math.round(absSec / 86400)), '天', 'day', 'days')
  }
  if (absSec < 86400 * 365) {
    return formatUnit(Math.max(1, Math.round(absSec / (86400 * 30))), '个月', 'month', 'months')
  }
  return formatUnit(Math.max(1, Math.round(absSec / (86400 * 365))), '年', 'year', 'years')
}
