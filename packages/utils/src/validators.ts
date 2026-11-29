export type ValidatorTrigger = 'blur' | 'change' | Array<'blur' | 'change'>

export interface BusinessFormRule {
  required?: boolean
  message?: string
  trigger?: ValidatorTrigger
  validator?: (
    rule: BusinessFormRule,
    value: unknown,
    callback: (error?: Error | string) => void,
  ) => void
}

export interface RuleFactoryOptions {
  required?: boolean
  message?: string
  requiredMessage?: string
  trigger?: ValidatorTrigger
}

export interface MoneyRangeRuleOptions extends RuleFactoryOptions {
  min?: number
  max?: number
  maxDecimals?: number
}

export interface PasswordStrengthOptions {
  /** Minimum length (default: 8) */
  minLength?: number
  /** Maximum length (default: 64) */
  maxLength?: number
  /** Minimum number of character categories among lower/upper/digit/symbol (default: 3) */
  minCategories?: number
}

export type PasswordStrengthRuleOptions = RuleFactoryOptions & PasswordStrengthOptions

export interface PasswordStrengthResult {
  valid: boolean
  score: number
  level: 'weak' | 'medium' | 'strong'
  missing: Array<'length' | 'lower' | 'upper' | 'digit' | 'symbol'>
}

const CN_PHONE_RE = /^1[3-9]\d{9}$/
const ID_CARD_18_RE = /^[1-9]\d{5}(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/
const ID_CARD_WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2] as const
const ID_CARD_CHECK_CHARS = '10X98765432'

const CREDIT_CODE_RE = /^[0-9A-HJ-NPQRTUWXY]{2}\d{6}[0-9A-HJ-NPQRTUWXY]{10}$/
const CREDIT_CODE_CHARS = '0123456789ABCDEFGHJKLMNPQRTUWXY'
const CREDIT_CODE_WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28] as const

const BANK_CARD_DIGITS_RE = /^\d{12,19}$/
const EMAIL_LOCAL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/
const EMAIL_DOMAIN_LABEL_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/
const MONEY_RE = /^-?(?:\d+)(?:\.(\d+))?$/

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '')
}

/**
 * Validate Mainland China 11-digit mobile phone number.
 */
export function isChinesePhone(value: unknown): boolean {
  if (typeof value !== 'string' && typeof value !== 'number') return false
  return CN_PHONE_RE.test(String(value).trim())
}

/**
 * Strictly validate an 18-digit Chinese Resident Identity Card (GB 11643-1999),
 * verifying birth calendar validity (including leap years) and ISO 7064 MOD 11-2 checksum.
 */
export function isChineseIdCard(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const id = value.trim().toUpperCase()
  if (!ID_CARD_18_RE.test(id)) return false

  const year = Number(id.slice(6, 10))
  const month = Number(id.slice(10, 12))
  const day = Number(id.slice(12, 14))
  const birth = new Date(year, month - 1, day)
  if (
    birth.getFullYear() !== year ||
    birth.getMonth() !== month - 1 ||
    birth.getDate() !== day
  ) {
    return false
  }

  let sum = 0
  for (let i = 0; i < 17; i++) {
    sum += Number(id[i]) * ID_CARD_WEIGHTS[i]
  }
  const expected = ID_CARD_CHECK_CHARS[sum % 11]
  return id[17] === expected
}

/**
 * Strictly validate an 18-character Unified Social Credit Code (GB 32100-2015) with MOD 31 checksum.
 */
export function isUnifiedSocialCreditCode(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const code = value.trim().toUpperCase()
  if (!CREDIT_CODE_RE.test(code)) return false

  let sum = 0
  for (let i = 0; i < 17; i++) {
    const idx = CREDIT_CODE_CHARS.indexOf(code[i])
    if (idx < 0) return false
    sum += idx * CREDIT_CODE_WEIGHTS[i]
  }
  const checkIndex = (31 - (sum % 31)) % 31
  return code[17] === CREDIT_CODE_CHARS[checkIndex]
}

/**
 * Validate bank card number (12-19 digits, ignoring spaces/hyphens) using the Luhn checksum algorithm.
 */
export function isBankCardLuhn(value: unknown): boolean {
  if (typeof value !== 'string' && typeof value !== 'number') return false
  const digits = String(value).replace(/[\s-]+/g, '')
  if (!BANK_CARD_DIGITS_RE.test(digits)) return false

  let sum = 0
  let doubleDigit = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i])
    if (doubleDigit) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    doubleDigit = !doubleDigit
  }
  return sum % 10 === 0
}

/**
 * Linear-time (ReDoS-safe) practical email address validator.
 */
export function isEmail(value: unknown): boolean {
  if (typeof value !== 'string') return false
  const str = value.trim()
  if (str.length < 5 || str.length > 254) return false

  const atIndex = str.indexOf('@')
  if (atIndex <= 0 || atIndex !== str.lastIndexOf('@')) return false

  const local = str.slice(0, atIndex)
  const domain = str.slice(atIndex + 1)
  if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return false
  }
  if (!EMAIL_LOCAL_RE.test(local)) return false

  const labels = domain.split('.')
  if (labels.length < 2) return false
  const tld = labels[labels.length - 1]
  if (tld.length < 2 || !/^[a-zA-Z]{2,}$/.test(tld)) return false
  return labels.every((label) => EMAIL_DOMAIN_LABEL_RE.test(label))
}

/**
 * Evaluate enterprise password strength (length + character categories).
 */
export function checkPasswordStrength(
  value: unknown,
  options: PasswordStrengthOptions = {},
): PasswordStrengthResult {
  const { minLength = 8, maxLength = 64, minCategories = 3 } = options
  const pwd = typeof value === 'string' ? value : ''
  const missing: PasswordStrengthResult['missing'] = []

  const lengthOk = pwd.length >= minLength && pwd.length <= maxLength
  if (!lengthOk) missing.push('length')

  const hasLower = /[a-z]/.test(pwd)
  const hasUpper = /[A-Z]/.test(pwd)
  const hasDigit = /\d/.test(pwd)
  const hasSymbol = /[^a-zA-Z0-9\s]/.test(pwd)

  if (!hasLower) missing.push('lower')
  if (!hasUpper) missing.push('upper')
  if (!hasDigit) missing.push('digit')
  if (!hasSymbol) missing.push('symbol')

  const categories = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length
  const valid = lengthOk && categories >= minCategories
  const score = (lengthOk ? 1 : 0) + categories
  const level: PasswordStrengthResult['level'] =
    valid && (categories >= 4 || pwd.length >= Math.max(12, minLength + 4))
      ? 'strong'
      : valid
        ? 'medium'
        : 'weak'

  return { valid, score, level, missing }
}

function buildRule(
  check: (val: unknown) => boolean,
  defaultMessage: string,
  options: RuleFactoryOptions = {},
): BusinessFormRule {
  const { required = false, message = defaultMessage, requiredMessage, trigger = 'blur' } = options

  return {
    required,
    trigger,
    validator: (_rule, value, callback) => {
      if (isBlank(value)) {
        if (required) {
          callback(new Error(requiredMessage ?? message))
        } else {
          callback()
        }
        return
      }
      if (check(value)) {
        callback()
      } else {
        callback(new Error(message))
      }
    },
  }
}

export function createPhoneRule(options: RuleFactoryOptions = {}): BusinessFormRule {
  return buildRule(isChinesePhone, '请输入正确的 11 位手机号码', options)
}

export function createIdCardRule(options: RuleFactoryOptions = {}): BusinessFormRule {
  return buildRule(isChineseIdCard, '请输入有效的 18 位身份证号码', options)
}

export function createCreditCodeRule(options: RuleFactoryOptions = {}): BusinessFormRule {
  return buildRule(isUnifiedSocialCreditCode, '请输入有效的 18 位统一社会信用代码', options)
}

export function createBankCardRule(options: RuleFactoryOptions = {}): BusinessFormRule {
  return buildRule(isBankCardLuhn, '请输入有效的银行卡号', options)
}

export function createEmailRule(options: RuleFactoryOptions = {}): BusinessFormRule {
  return buildRule(isEmail, '请输入正确的电子邮箱地址', options)
}

export function createMoneyRangeRule(options: MoneyRangeRuleOptions = {}): BusinessFormRule {
  const {
    required = false,
    min = 0,
    max = Number.MAX_SAFE_INTEGER,
    maxDecimals = 2,
    message,
    requiredMessage,
    trigger = 'blur',
  } = options

  const defaultMsg =
    max < Number.MAX_SAFE_INTEGER
      ? `请输入 ${min} 至 ${max} 之间的金额（最多 ${maxDecimals} 位小数）`
      : `请输入不小于 ${min} 的有效金额（最多 ${maxDecimals} 位小数）`

  return {
    required,
    trigger,
    validator: (_rule, value, callback) => {
      if (isBlank(value)) {
        if (required) {
          callback(new Error(requiredMessage ?? message ?? '请输入金额'))
        } else {
          callback()
        }
        return
      }

      const raw = typeof value === 'number' ? String(value) : String(value).trim()
      const match = raw.match(MONEY_RE)
      if (!match) {
        callback(new Error(message ?? defaultMsg))
        return
      }
      const decimals = match[1]?.length ?? 0
      const num = Number(raw)
      if (!Number.isFinite(num) || decimals > maxDecimals || num < min || num > max) {
        callback(new Error(message ?? defaultMsg))
        return
      }
      callback()
    },
  }
}

export function createPasswordStrengthRule(
  options: PasswordStrengthRuleOptions = {},
): BusinessFormRule {
  const { minLength = 8, maxLength = 64, minCategories = 3 } = options
  const defaultMsg = `密码长度需为 ${minLength}-${maxLength} 位，且至少包含大小写字母、数字、特殊字符中的 ${minCategories} 类`
  return buildRule(
    (val) => checkPasswordStrength(val, { minLength, maxLength, minCategories }).valid,
    defaultMsg,
    options,
  )
}

/**
 * Convenience factory returning all Element Plus compatible business rule builders
 * sharing optional default trigger settings.
 */
export function createBusinessValidators(defaults: { trigger?: ValidatorTrigger } = {}) {
  const mergeTrigger = <T extends RuleFactoryOptions>(opts?: T): T =>
    ({ trigger: defaults.trigger ?? 'blur', ...opts }) as T

  return {
    phone: (opts?: RuleFactoryOptions) => createPhoneRule(mergeTrigger(opts)),
    idCard: (opts?: RuleFactoryOptions) => createIdCardRule(mergeTrigger(opts)),
    creditCode: (opts?: RuleFactoryOptions) => createCreditCodeRule(mergeTrigger(opts)),
    bankCard: (opts?: RuleFactoryOptions) => createBankCardRule(mergeTrigger(opts)),
    email: (opts?: RuleFactoryOptions) => createEmailRule(mergeTrigger(opts)),
    moneyRange: (opts?: MoneyRangeRuleOptions) => createMoneyRangeRule(mergeTrigger(opts)),
    passwordStrength: (opts?: PasswordStrengthRuleOptions) =>
      createPasswordStrengthRule(mergeTrigger(opts)),
  }
}
