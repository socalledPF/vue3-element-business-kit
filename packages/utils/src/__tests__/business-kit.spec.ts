import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  checkPasswordStrength,
  createBankCardRule,
  createBusinessValidators,
  createCreditCodeRule,
  createEmailRule,
  createIdCardRule,
  createMoneyRangeRule,
  createPasswordStrengthRule,
  createPhoneRule,
  createStorage,
  downloadBlob,
  downloadByUrl,
  filterTree,
  findTreePath,
  formatDuration,
  formatFileSize,
  formatRelativeTime,
  isBankCardLuhn,
  isChineseIdCard,
  isChinesePhone,
  isEmail,
  isUnifiedSocialCreditCode,
  listToTree,
  mapTree,
  moneyToChinese,
  parseContentDisposition,
  parseQuery,
  safeAdd,
  safeDiv,
  safeMul,
  safeSub,
  safeSum,
  stringifyQuery,
  treeToList,
} from '@vebk/ui/utils'
import type { BusinessFormRule } from '@vebk/ui/utils'

function runRule(rule: BusinessFormRule, value: unknown): string | null {
  let errMsg: string | null = null
  rule.validator?.(rule, value, (err) => {
    if (err instanceof Error) errMsg = err.message
    else if (typeof err === 'string') errMsg = err
  })
  return errMsg
}

describe('@vebk/ui/utils v1.1 business utility kit', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
    window.sessionStorage.clear()
  })

  describe('tree utilities', () => {
    const flat = [
      { id: 3, parentId: 1, name: 'Frontend' },
      { id: 1, parentId: 0, name: 'Engineering' },
      { id: 4, parentId: 3, name: 'Design System' },
      { id: 2, parentId: null, name: 'Operations' },
      { id: 5, parentId: 999, name: 'Orphan Root' },
      { id: 6, parentId: 6, name: 'Self Ref' },
    ]

    it('builds trees out-of-order with missing-parent fallback and cycle guard', () => {
      const tree = listToTree(flat)
      expect(tree.map((n) => n.id)).toEqual([1, 2, 5, 6])
      expect(tree[0].children[0].id).toBe(3)
      expect(tree[0].children[0].children[0].id).toBe(4)

      const pruned = listToTree(flat, { pruneEmptyChildren: true })
      expect('children' in pruned[1]).toBe(false)
      expect(listToTree([])).toEqual([])
    })

    it('flattens trees in preorder and bfs modes with cycle safety', () => {
      const tree = listToTree(flat)
      const pre = treeToList(tree)
      expect(pre.map((n) => n.id)).toEqual([1, 3, 4, 2, 5, 6])
      expect('children' in pre[0]).toBe(false)

      const bfs = treeToList(tree, { mode: 'bfs', includeChildren: true })
      expect(bfs.map((n) => n.id)).toEqual([1, 2, 5, 6, 3, 4])
      expect(Array.isArray(bfs[0].children)).toBe(true)

      const cyclic: any = { id: 10, children: [] }
      cyclic.children.push(cyclic)
      expect(treeToList([cyclic]).map((n: any) => n.id)).toEqual([10])
    })

    it('filters, finds path, and maps trees immutably', () => {
      const tree = listToTree(flat)
      const filtered = filterTree(tree, (n) => n.name === 'Design System')
      expect(filtered).toHaveLength(1)
      expect(filtered[0].id).toBe(1)
      expect(filtered[0].children[0].id).toBe(3)
      expect(filtered[0].children[0].children[0].id).toBe(4)

      const path = findTreePath(tree, (n) => n.id === 4)
      expect(path.map((n) => n.id)).toEqual([1, 3, 4])
      expect(findTreePath(tree, (n) => n.id === 404)).toEqual([])

      const mapped = mapTree(
        tree,
        (n, depth) => ({ value: n.id, label: `${depth}:${n.name}` }),
        { targetChildrenKey: 'items' },
      )
      expect(mapped[0].label).toBe('0:Engineering')
      expect(mapped[0].items?.[0].label).toBe('1:Frontend')
      expect(mapped[0].items?.[0].items?.[0].label).toBe('2:Design System')
    })
  })

  describe('validators & Element Plus FormItemRule factories', () => {
    it('validates Chinese phone, strict GB ID card, unified credit code, Luhn bank card, and email', () => {
      expect(isChinesePhone('13800138000')).toBe(true)
      expect(isChinesePhone(18612345678)).toBe(true)
      expect(isChinesePhone('12800138000')).toBe(false)
      expect(isChinesePhone('1380013800')).toBe(false)

      expect(isChineseIdCard('11010519491231002X')).toBe(true)
      expect(isChineseIdCard('11010519491231002x')).toBe(true)
      expect(isChineseIdCard('110101200002290018')).toBe(true) // leap year
      expect(isChineseIdCard('110101199902290010')).toBe(false) // invalid Feb 29
      expect(isChineseIdCard('110105194912310021')).toBe(false) // wrong check digit

      expect(isUnifiedSocialCreditCode('91110108MA01C6K83J')).toBe(true)
      expect(isUnifiedSocialCreditCode('91110108MA01C6K830')).toBe(false)
      expect(isUnifiedSocialCreditCode('91110108IO01C6K83J')).toBe(false)

      expect(isBankCardLuhn('6222 0202 0000 0000 006')).toBe(true)
      expect(isBankCardLuhn('6222-0202-0000-0000-005')).toBe(false)
      expect(isBankCardLuhn('12345')).toBe(false)

      expect(isEmail('ops.admin+prod@cloudpulse.io')).toBe(true)
      expect(isEmail('bad..name@cloudpulse.io')).toBe(false)
      expect(isEmail('no-tld@localhost')).toBe(false)
    })

    it('evaluates password strength and runs all rule factories accurately', () => {
      expect(checkPasswordStrength('abc').level).toBe('weak')
      expect(checkPasswordStrength('Abcdef12').level).toBe('medium')
      expect(checkPasswordStrength('CloudPulse@2026').level).toBe('strong')

      const v = createBusinessValidators({ trigger: 'change' })
      expect(v.phone().trigger).toBe('change')

      // Optional rules allow blank
      expect(runRule(createPhoneRule(), '')).toBeNull()
      expect(runRule(createPhoneRule({ required: true }), '')).toContain('手机')
      expect(runRule(createPhoneRule(), '13900139000')).toBeNull()
      expect(runRule(createPhoneRule(), '999')).toContain('手机')

      expect(runRule(createIdCardRule(), '11010519491231002X')).toBeNull()
      expect(runRule(createIdCardRule(), '110105194912310020')).toContain('身份证')

      expect(runRule(createCreditCodeRule(), '91110108MA01C6K83J')).toBeNull()
      expect(runRule(createCreditCodeRule(), 'INVALID')).toContain('统一社会信用代码')

      expect(runRule(createBankCardRule(), '6222020200000000006')).toBeNull()
      expect(runRule(createBankCardRule(), '6222020200000000001')).toContain('银行卡')

      expect(runRule(createEmailRule(), 'dev@vebk.dev')).toBeNull()
      expect(runRule(createEmailRule(), 'invalid@')).toContain('邮箱')

      const moneyRule = createMoneyRangeRule({ required: true, min: 10, max: 1000, maxDecimals: 2 })
      expect(runRule(moneyRule, '')).toBeTruthy()
      expect(runRule(moneyRule, 99.95)).toBeNull()
      expect(runRule(moneyRule, '99.999')).toBeTruthy()
      expect(runRule(moneyRule, 5)).toBeTruthy()
      expect(runRule(moneyRule, 1500)).toBeTruthy()

      const pwdRule = createPasswordStrengthRule({ required: true })
      expect(runRule(pwdRule, 'CloudPulse@2026')).toBeNull()
      expect(runRule(pwdRule, '12345678')).toContain('密码')
    })
  })

  describe('file & download utilities', () => {
    it('formats file sizes and safely parses Content-Disposition headers', () => {
      expect(formatFileSize(0)).toBe('0 B')
      expect(formatFileSize(512)).toBe('512 B')
      expect(formatFileSize(1536)).toBe('1.50 KB')
      expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.50 MB')
      expect(formatFileSize(1500, { binary: false, decimals: 1 })).toBe('1.5 KB')
      expect(formatFileSize(-10)).toBe('-')
      expect(formatFileSize(null)).toBe('-')

      expect(
        parseContentDisposition(
          "attachment; filename=\"fallback.csv\"; filename*=UTF-8''%E8%B4%A2%E5%8A%A1%E6%B5%81%E6%B0%B4.csv",
        ),
      ).toBe('财务流水.csv')
      expect(parseContentDisposition('attachment; filename="report_2026.xlsx"')).toBe(
        'report_2026.xlsx',
      )
      expect(parseContentDisposition('attachment; filename=../../etc/passwd')).toBe('passwd')
      expect(parseContentDisposition('', 'default.txt')).toBe('default.txt')
    })

    it('triggers safe blob and URL downloads while blocking unsafe protocols', () => {
      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
      const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-1')
      const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
      vi.useFakeTimers()

      expect(downloadBlob('hello', 'export.txt', 'text/plain')).toBe(true)
      expect(createUrlSpy).toHaveBeenCalledTimes(1)
      expect(clickSpy).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(1100)
      expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-1')
      vi.useRealTimers()

      expect(downloadByUrl('https://cdn.example.com/report.pdf', 'report.pdf')).toBe(true)
      expect(downloadByUrl('javascript:alert(1)', 'evil.html')).toBe(false)
      expect(downloadByUrl('data:text/html,<script>alert(1)</script>')).toBe(false)
    })
  })

  describe('financial precision & enterprise formatters', () => {
    it('eliminates IEEE-754 floating-point drift in arithmetic and sums', () => {
      expect(safeAdd(0.1, 0.2)).toBe(0.3)
      expect(safeAdd('1e-7', '2e-7')).toBe(3e-7)
      expect(safeSub(0.3, 0.1)).toBe(0.2)
      expect(safeMul(19.9, 100)).toBe(1990)
      expect(safeDiv(1, 3, 4)).toBe(0.3333)
      expect(Number.isNaN(safeDiv(10, 0))).toBe(true)
      expect(safeSum([0.1, 0.2, null, undefined, '0.3', 100.05])).toBe(100.65)
      expect(safeSum([])).toBe(0)

      // Bounded scientific notation / DoS guard (P0-01)
      expect(safeAdd('0e-10', 1)).toBe(1)
      expect(safeAdd('0e+10', 2.5)).toBe(2.5)
      expect(Number.isNaN(safeAdd('0e+50000000', 1))).toBe(true)
      expect(Number.isNaN(safeAdd('0e-50000000', 1))).toBe(true)
      expect(Number.isNaN(safeSub('1e-50000000', 1))).toBe(true)
      expect(Number.isNaN(safeMul('1e-320', 2))).toBe(true)
      expect(Number.isNaN(safeDiv('1e+308', 2))).toBe(true)
      expect(Number.isNaN(safeAdd(`0.${'0'.repeat(200)}1`, 1))).toBe(true)
      expect(safeSum(['0e-50000000', '0e+50000000', 1.2, 2.3])).toBe(3.5)
    })

    it('converts currency to standard Chinese financial uppercase', () => {
      expect(moneyToChinese(0)).toBe('零元整')
      expect(moneyToChinese('0e-10')).toBe('零元整')
      expect(moneyToChinese('0e+50000000', '-')).toBe('-')
      expect(moneyToChinese('0e-50000000', '-')).toBe('-')
      expect(moneyToChinese('1e-320', '-')).toBe('-')
      expect(moneyToChinese(12000)).toBe('壹万贰仟元整')
      expect(moneyToChinese(10050.5)).toBe('壹万零伍拾元伍角')
      expect(moneyToChinese(100000.05)).toBe('壹拾万元零伍分')
      expect(moneyToChinese(123456.78)).toBe('壹拾贰万叁仟肆佰伍拾陆元柒角捌分')
      expect(moneyToChinese(100000001)).toBe('壹亿零壹元整')
      expect(moneyToChinese(-88.5)).toBe('负捌拾捌元伍角')
      expect(moneyToChinese(0.05)).toBe('伍分')
      expect(moneyToChinese('not-a-number', '-')).toBe('-')
    })

    it('formats durations and relative time in zh-cn and en', () => {
      expect(formatDuration(0)).toBe('0秒')
      expect(formatDuration(450)).toBe('450毫秒')
      expect(formatDuration(92_000)).toBe('1分32秒')
      expect(formatDuration(5_040_000)).toBe('1小时24分')
      expect(formatDuration(93_780_000, { locale: 'en' })).toBe('1d 2h')
      expect(formatDuration(-5)).toBe('-')

      const base = new Date('2026-11-29T12:00:00Z').getTime()
      expect(formatRelativeTime(base - 10_000, { now: base })).toBe('刚刚')
      expect(formatRelativeTime(base - 3 * 60_000, { now: base })).toBe('3 分钟前')
      expect(formatRelativeTime(base + 2 * 3600_000, { now: base })).toBe('2 小时后')
      expect(formatRelativeTime(base - 5 * 86400_000, { now: base, locale: 'en' })).toBe(
        '5 days ago',
      )
      expect(formatRelativeTime(base + 1 * 3600_000, { now: base, locale: 'en' })).toBe(
        'in 1 hour',
      )
      expect(formatRelativeTime('invalid', { now: base })).toBe('-')
    })
  })

  describe('namespaced TTL storage & URL query helpers', () => {
    it('isolates prefixes, honors TTL expiration, and degrades gracefully when WebStorage throws', () => {
      window.localStorage.setItem('foreign:key', 'keep-me')
      const store = createStorage({ prefix: 'cp:' })

      store.set('filters', { status: 'active' }, 500)
      expect(store.has('filters')).toBe(true)
      expect(store.get('filters')).toEqual({ status: 'active' })
      expect(store.keys()).toEqual(['filters'])

      const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000)
      expect(store.get('filters', 'expired')).toBe('expired')
      expect(store.has('filters')).toBe(false)
      nowSpy.mockRestore()

      store.set('theme', 'dark')
      store.clear()
      expect(store.keys()).toEqual([])
      expect(window.localStorage.getItem('foreign:key')).toBe('keep-me')

      // Fallback when storage backend throws SecurityError / QuotaExceededError
      const brokenStorage = {
        length: 0,
        clear: () => {
          throw new Error('blocked')
        },
        getItem: () => {
          throw new Error('blocked')
        },
        key: () => null,
        removeItem: () => {
          throw new Error('blocked')
        },
        setItem: () => {
          throw new Error('blocked')
        },
      } as Storage

      const fallbackStore = createStorage({ prefix: 'mem:', storage: brokenStorage })
      fallbackStore.set('draft', { title: 'offline' })
      expect(fallbackStore.get('draft')).toEqual({ title: 'offline' })
      fallbackStore.remove('draft')
      expect(fallbackStore.get('draft')).toBeUndefined()
    })

    it('parses and stringifies URL query params safely', () => {
      const qs = stringifyQuery(
        {
          page: 2,
          active: true,
          tags: ['cloud', 'ops'],
          empty: '',
          undef: undefined,
          since: new Date('2026-11-29T00:00:00.000Z'),
        },
        { addPrefix: true, sortKeys: true },
      )
      expect(qs).toContain('active=true')
      expect(qs).toContain('page=2')
      expect(qs).toContain('tags=cloud&tags=ops')
      expect(qs).not.toContain('empty=')

      const parsed = parseQuery(`${qs}&__proto__=polluted`, {
        parseBooleans: true,
        parseNumbers: true,
      })
      expect(parsed.page).toBe(2)
      expect(parsed.active).toBe(true)
      expect(parsed.tags).toEqual(['cloud', 'ops'])
      expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(false)

      const commaQs = stringifyQuery({ ids: [1, 2, 3] }, { arrayFormat: 'comma' })
      expect(commaQs).toBe('ids=1%2C2%2C3')
      expect(
        parseQuery(`https://example.com/list?${commaQs}#section`, {
          arrayFormat: 'comma',
          parseNumbers: true,
        }),
      ).toEqual({ ids: [1, 2, 3] })
    })
  })
})
