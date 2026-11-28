import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { ProDescriptions, ProForm, ProSearch } from '../index'
import type { ProFormSchema } from '../form/types'

describe('ProForm, ProSearch, and ProDescriptions', () => {
  it('ProForm supports dynamic hidden, validation, dependencies, transform, and readonly', async () => {
    const onDepChange = vi.fn((model: Record<string, any>) => {
      model.city = ''
    })
    const cityLoader = vi.fn(async (model: Record<string, any>) => {
      if (model.province === 'zj') return [{ label: '杭州', value: 'hz' }]
      return [{ label: '北京', value: 'bj' }]
    })

    const schemas: ProFormSchema[] = [
      {
        prop: 'username',
        label: '用户名',
        required: true,
      },
      {
        prop: 'province',
        label: '省份',
        valueType: 'select',
        options: [
          { label: '浙江', value: 'zj' },
          { label: '北京', value: 'bj' },
        ],
      },
      {
        prop: 'city',
        label: '城市',
        valueType: 'select',
        dependencies: ['province'],
        onDependencyChange: onDepChange,
        options: cityLoader,
      },
      {
        prop: 'secretNote',
        label: '备注',
        hidden: (m) => m.province !== 'zj',
      },
      {
        prop: 'dateRange',
        label: '时间',
        valueType: 'daterange',
        transform: (val: string[]) =>
          Array.isArray(val) ? { startDate: val[0], endDate: val[1] } : {},
      },
    ]

    const wrapper = mount(ProForm, {
      props: {
        schemas,
        initialValues: {
          username: '',
          province: 'bj',
          city: 'bj',
          dateRange: ['2026-01-01', '2026-01-31'],
        },
      },
    })

    const vm = wrapper.vm as any
    // Validation fails when required username is empty
    const invalid = await vm.validate()
    expect(invalid).toBe(false)
    expect(wrapper.text()).not.toContain('备注')

    // Update fields and trigger dependency change
    vm.setFieldsValue({ username: 'alice', province: 'zj' })
    await nextTick()
    await nextTick()

    expect(wrapper.text()).toContain('备注')
    expect(onDepChange).toHaveBeenCalled()
    expect(cityLoader).toHaveBeenCalledTimes(2)

    const valid = await vm.validate()
    expect(valid).toBe(true)

    const transformed = vm.getFieldsValue(true)
    expect(transformed.username).toBe('alice')
    expect(transformed.startDate).toBe('2026-01-01')
    expect(transformed.endDate).toBe('2026-01-31')

    // Readonly preview mode
    await wrapper.setProps({ readonly: true })
    expect(wrapper.text()).toContain('alice')
    expect(wrapper.text()).toContain('浙江')
  })

  it('ProSearch collapses overflow fields and emits search/reset', async () => {
    const schemas: ProFormSchema[] = [
      { prop: 'a', label: '字段A', defaultValue: 'initA' },
      { prop: 'b', label: '字段B' },
      { prop: 'c', label: '字段C' },
      { prop: 'd', label: '字段D' },
    ]

    const wrapper = mount(ProSearch, {
      props: {
        schemas,
        defaultVisibleCount: 2,
      },
    })

    expect(wrapper.text()).toContain('字段A')
    expect(wrapper.text()).toContain('字段B')
    expect(wrapper.text()).not.toContain('字段C')
    expect(wrapper.text()).toContain('展开')

    const toggleBtn = wrapper.findAll('button').find((b) => b.text().includes('展开'))!
    await toggleBtn.trigger('click')
    expect(wrapper.text()).toContain('字段D')
    expect(wrapper.text()).toContain('收起')

    const searchBtn = wrapper.findAll('button').find((b) => b.text().includes('查询'))!
    await searchBtn.trigger('click')
    expect(wrapper.emitted('search')?.[0]?.[0]).toEqual({ a: 'initA' })

    const resetBtn = wrapper.findAll('button').find((b) => b.text().includes('重置'))!
    await resetBtn.trigger('click')
    expect(wrapper.emitted('reset')).toBeTruthy()
  })

  it('ProSearch adapts columns to container width and wraps actions cleanly', async () => {
    const schemas: ProFormSchema[] = [
      { prop: 'a', label: '字段A' },
      { prop: 'b', label: '字段B' },
      { prop: 'c', label: '字段C' },
      { prop: 'd', label: '字段D' },
    ]

    const wrapper = mount(ProSearch, {
      props: {
        schemas,
        columns: 2,
        responsive: false,
      },
    })

    // 2 columns + collapsedRows=1 + inline action -> shows 1 field + actions on same row
    expect(wrapper.text()).toContain('字段A')
    expect(wrapper.text()).not.toContain('字段B')
    const actionCell = wrapper.find('.vebk-pro-search__actions-cell')
    expect(actionCell.attributes('style')).toContain('grid-column: 2 / -1')

    // Expand all 4 items (2 full rows of 2) -> actions wrap to dedicated row right-aligned
    const toggleBtn = wrapper.findAll('button').find((b) => b.text().includes('展开'))!
    await toggleBtn.trigger('click')
    await nextTick()
    expect(wrapper.text()).toContain('字段D')
    expect(actionCell.attributes('style')).toContain('grid-column: 1 / -1')

    // Explicit new-line mode always spans full row
    await wrapper.setProps({ actionPosition: 'new-line' })
    expect(actionCell.attributes('style')).toContain('grid-column: 1 / -1')
  })

  it('ProDescriptions formats money, date, dict, and toggles desensitized text', async () => {
    const wrapper = mount(ProDescriptions, {
      props: {
        title: '订单详情',
        data: {
          phone: '13812348000',
          amount: 2599.5,
          status: 'paid',
          secret: 'hidden-val',
        },
        items: [
          { prop: 'phone', label: '手机号', desensitize: 'phone', copyable: true },
          { prop: 'amount', label: '金额', valueType: 'money' },
          {
            prop: 'status',
            label: '状态',
            valueType: 'dict',
            dictOptions: [{ label: '已支付', value: 'paid', tagType: 'success' }],
          },
          { prop: 'secret', label: '隐藏项', hidden: true },
        ],
      },
    })

    expect(wrapper.text()).toContain('订单详情')
    expect(wrapper.text()).toContain('138****8000')
    expect(wrapper.text()).toContain('¥2,599.50')
    expect(wrapper.text()).toContain('已支付')
    expect(wrapper.text()).not.toContain('隐藏项')

    const eyeBtn = wrapper.find('button[aria-label="查看明文"]')
    await eyeBtn.trigger('click')
    expect(wrapper.text()).toContain('13812348000')
  })
})
