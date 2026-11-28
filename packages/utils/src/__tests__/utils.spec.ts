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
  makeInstaller,
  omitEmpty,
  parseCsvContent,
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

  it('builds RFC-4180 compliant CSV with UTF-8 BOM and triggers download', () => {
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""')
    expect(escapeCsvCell(null)).toBe('')
    const csv = buildCsvContent(['姓名', '备注'], [['张三', '第一行\n第二行']])
    expect(csv.startsWith('\uFEFF姓名,备注\r\n')).toBe(true)
    expect(csv).toContain('"第一行\n第二行"')

    const parsed = parseCsvContent(csv)
    expect(parsed).toEqual([
      ['姓名', '备注'],
      ['张三', '第一行\n第二行'],
    ])
    expect(parseCsvContent('')).toEqual([])

    const createObjSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock')
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    downloadCsv('report', ['A'], [[1]])
    expect(createObjSpy).toHaveBeenCalledTimes(1)
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock')
    createObjSpy.mockRestore()
    revokeSpy.mockRestore()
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
