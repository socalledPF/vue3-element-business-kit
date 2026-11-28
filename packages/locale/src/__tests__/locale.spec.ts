import { describe, expect, it } from 'vitest'
import { createLocale, en, formatMessage, zhCn } from '../index'

describe('@vebk/locale', () => {
  it('formats interpolated messages in zhCn and en', () => {
    expect(formatMessage(zhCn, 'proTable.selectedSummary', { count: 5 })).toBe('已选 5 项')
    expect(formatMessage(en, 'proTable.selectedSummary', { count: 5 })).toBe('5 selected')
    expect(formatMessage(zhCn, 'proForm.requiredInput', { label: '用户名' })).toBe('请输入用户名')
  })

  it('creates custom locale via deep override', () => {
    const custom = createLocale(zhCn, {
      common: { confirm: '立即保存' },
    })
    expect(custom.common.confirm).toBe('立即保存')
    expect(custom.common.cancel).toBe('取消')
    expect(zhCn.common.confirm).toBe('确定')
  })
})
