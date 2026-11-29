import { describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent } from 'vue'
import {
  buildCsvContent,
  copyToClipboard,
  deepClone,
  deepMerge,
  desensitizeValue,
  downloadCsv,
  escapeCsvCell,
  formatDate,
  formatMoney,
  formatPercent,
  getByPath,
  getInstalledAppContext,
  isSafeUrl,
  makeInstaller,
  omitEmpty,
  parseCsvContent,
  sanitizeUrl,
  setByPath,
  toKebabCase,
  toPascalCase,
  withInstall,
  withInstallDirective,
  withInstallFunction,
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

  it('builds RFC-4180 compliant CSV with formula sanitization, UTF-8 BOM, and deferred revoke', () => {
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""')
    expect(escapeCsvCell(null)).toBe('')
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)")
    expect(escapeCsvCell('+1+1')).toBe("'+1+1")
    expect(escapeCsvCell('=1+1', { sanitizeFormula: false })).toBe('=1+1')

    const csv = buildCsvContent(['姓名', '备注'], [['张三', '第一行\n第二行']])
    expect(csv.startsWith('\uFEFF姓名,备注\r\n')).toBe(true)
    expect(csv).toContain('"第一行\n第二行"')

    const parsed = parseCsvContent(csv)
    expect(parsed).toEqual([
      ['姓名', '备注'],
      ['张三', '第一行\n第二行'],
    ])
    expect(parseCsvContent('12" Monitor,100')).toEqual([['12" Monitor', '100']])
    expect(parseCsvContent('')).toEqual([])

    vi.useFakeTimers()
    const createObjSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock')
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    downloadCsv('report', ['A'], [[1]])
    expect(createObjSpy).toHaveBeenCalledTimes(1)
    expect(revokeSpy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock')
    createObjSpy.mockRestore()
    revokeSpy.mockRestore()
    vi.useRealTimers()
  })

  it('sanitizes dangerous URL schemes and preserves safe URLs', () => {
    expect(sanitizeUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1')
    expect(sanitizeUrl('/docs/guide')).toBe('/docs/guide')
    expect(sanitizeUrl('blob:https://example.com/123')).toBe('blob:https://example.com/123')
    expect(sanitizeUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(
      'data:image/png;base64,iVBORw0KGgo=',
    )
    expect(sanitizeUrl('javascript:alert(1)')).toBeUndefined()
    expect(sanitizeUrl('  java\tscript:alert(1)')).toBeUndefined()
    expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined()
    expect(sanitizeUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeUndefined()
    expect(isSafeUrl('mailto:dev@example.com')).toBe(true)
    expect(isSafeUrl('vbscript:msgbox(1)')).toBe(false)
  })

  it('copies text via clipboard API & fallback and installs components/functions/directives', async () => {
    expect(await copyToClipboard('')).toBe(false)

    // Primary navigator.clipboard path
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    expect(await copyToClipboard('modern-copy')).toBe(true)
    expect(writeText).toHaveBeenCalledWith('modern-copy')

    // Rejection falls back to document.execCommand
    writeText.mockRejectedValueOnce(new Error('denied'))
    ;(document as any).execCommand = vi.fn(() => true)
    expect(await copyToClipboard('fallback-copy')).toBe(true)
    expect((document as any).execCommand).toHaveBeenCalledWith('copy')

    // execCommand throws -> returns false cleanly
    writeText.mockRejectedValueOnce(new Error('denied'))
    ;(document as any).execCommand = vi.fn(() => {
      throw new Error('unsupported')
    })
    expect(await copyToClipboard('error-copy')).toBe(false)

    const Dummy = withInstall(defineComponent({ name: 'DummyComp', template: '<div />' }))
    const fn = withInstallFunction(() => 'ok', '$dummy')
    const dir = withInstallDirective({ mounted() {} }, 'dummy')
    const installer = makeInstaller([Dummy, fn], { dummy: dir })

    const app = createApp(defineComponent({ template: '<div />' }))
    app.use(installer)
    app.use(installer) // idempotent
    expect(getInstalledAppContext()).toBe(app._context)
    expect(app.config.globalProperties.$dummy()).toBe('ok')
  })
})
