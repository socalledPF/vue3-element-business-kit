import { describe, expect, it } from 'vitest'
import {
  deepClone,
  deepMerge,
  desensitizeValue,
  formatDate,
  formatMoney,
  formatPercent,
  getByPath,
  omitEmpty,
  setByPath,
  toKebabCase,
  toPascalCase,
} from '../index'

describe('@vebk/utils', () => {
  it('formats money and percentages accurately', () => {
    expect(formatMoney(1234567.8)).toBe('¥1,234,567.80')
    expect(formatMoney(88.5, { currency: '$', decimals: 1 })).toBe('$88.5')
    expect(formatMoney(null)).toBe('-')
    expect(formatPercent(0.1234)).toBe('12.34%')
    expect(formatPercent(85, { multiplier: 1, decimals: 0 })).toBe('85%')
  })

  it('formats dates with custom pattern', () => {
    const dt = new Date(2026, 4, 9, 8, 5, 3)
    expect(formatDate(dt, 'YYYY-MM-DD')).toBe('2026-05-09')
    expect(formatDate(dt, 'YYYY-MM-DD HH:mm:ss')).toBe('2026-05-09 08:05:03')
    expect(formatDate('invalid-date')).toBe('-')
  })

  it('desensitizes sensitive values properly', () => {
    expect(desensitizeValue('13812348000', 'phone')).toBe('138****8000')
    expect(desensitizeValue('110101199001011234', 'idCard')).toBe('1101**********1234')
    expect(desensitizeValue('alice@example.com', 'email')).toBe('al***@example.com')
    expect(desensitizeValue('6222020200011234', 'bankCard')).toBe('6222 **** **** 1234')
    expect(desensitizeValue('张三', 'name')).toBe('张*')
    expect(desensitizeValue('欧阳修', 'name')).toBe('欧*修')
    expect(desensitizeValue('secret', (v) => `[${v.length}]`)).toBe('[6]')
  })

  it('reads/writes nested paths safely and guards prototype pollution', () => {
    const obj: Record<string, any> = {}
    setByPath(obj, 'user.profile.name', 'Alice')
    expect(getByPath(obj, 'user.profile.name')).toBe('Alice')
    expect(getByPath(obj, 'user.missing', 'fallback')).toBe('fallback')

    setByPath(obj, '__proto__.polluted', true)
    expect(({} as any).polluted).toBeUndefined()
  })

  it('clones, merges, omits empties, and converts casing', () => {
    const src = { a: 1, nested: { x: 1, y: 2 } }
    const cloned = deepClone(src)
    cloned.nested.x = 99
    expect(src.nested.x).toBe(1)

    const merged = deepMerge(src, { nested: { y: 20 } })
    expect(merged).toEqual({ a: 1, nested: { x: 1, y: 20 } })

    expect(omitEmpty({ a: '', b: null, c: [], d: 0 }, { removeEmptyArray: true })).toEqual({ d: 0 })
    expect(toKebabCase('ProActionBar')).toBe('pro-action-bar')
    expect(toPascalCase('pro-dict-tag')).toBe('ProDictTag')
  })
})
