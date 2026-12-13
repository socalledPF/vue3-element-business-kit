import { describe, expect, it, vi } from 'vitest'
import { h, nextTick, reactive } from 'vue'
import { mount } from '@vue/test-utils'
import { ProConfigProvider, ProDescriptions, ProForm, ProFormList, ProSearch } from '../index'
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

  it('ProFormList supports add, copy, reorder, remove, min/max and integrates with ProForm', async () => {
    window.localStorage.clear()
    const wrapper = mount(ProFormList, {
      props: {
        modelValue: [{ name: '阶段一', owner: 'Alice' }],
        min: 1,
        max: 2,
        schemas: [
          { prop: 'name', label: '名称', required: true },
          { prop: 'owner', label: '负责人' },
        ],
      },
    })

    // Cannot remove when at min=1
    const vm = wrapper.vm as any
    vm.remove(0)
    expect(wrapper.emitted('update:modelValue')).toBeFalsy()

    // Add item -> reaches max=2
    vm.add()
    const afterAdd = wrapper.emitted('update:modelValue')?.[0]?.[0] as any[]
    expect(afterAdd).toHaveLength(2)
    await wrapper.setProps({ modelValue: afterAdd })

    // Move item down -> swaps order
    vm.move(0, 1)
    const afterMove = wrapper.emitted('update:modelValue')?.[1]?.[0] as any[]
    expect(afterMove[1].name).toBe('阶段一')
    wrapper.unmount()

    // ProForm field-level permission + readonly desensitize + draft restore
    window.localStorage.setItem(
      'vebk:form-draft:test-v02-draft',
      JSON.stringify({
        data: { phone: '13987654321' },
        updatedAt: Date.now(),
        expiresAt: Date.now() + 60000,
      }),
    )

    const formWrapper = mount({
      render() {
        return h(
          ProConfigProvider,
          {
            useElConfigProvider: false,
            permission: {
              hasPermission: (code) => code !== 'secret:field',
            },
          },
          {
            default: () =>
              h(ProForm, {
                draftKey: 'test-v02-draft',
                readonly: false,
                initialValues: { phone: '13800001111', secretBudget: '99999' },
                schemas: [
                  { prop: 'phone', label: '联系电话', desensitize: 'phone' },
                  { prop: 'secretBudget', label: '机密预算', permission: 'secret:field' },
                ],
              }),
          },
        )
      },
    })

    expect(formWrapper.text()).toContain('检测到本地暂存草稿')
    expect(formWrapper.text()).not.toContain('机密预算')
    const restoreBtn = formWrapper.findAll('button').find((b) => b.text().includes('恢复草稿'))!
    await restoreBtn.trigger('click')
    await nextTick()
    expect(formWrapper.text()).not.toContain('检测到本地暂存草稿')
    formWrapper.unmount()

    // Render broad field valueTypes (textarea, number, radio, checkbox, switch, date, slider, rate, group, divider)
    const kitchenSink = mount(ProForm, {
      props: {
        showFooter: true,
        initialValues: {
          bio: 'hello',
          age: 28,
          gender: 'm',
          tags: ['a'],
          enabled: true,
          birth: '2026-01-01',
          score: 50,
          rating: 4,
        },
        schemas: [
          { prop: 'g1', label: '分组一', valueType: 'group' },
          { prop: 'bio', label: '简介', valueType: 'textarea' },
          { prop: 'age', label: '年龄', valueType: 'number' },
          { prop: 'gender', label: '性别', valueType: 'radio', options: [{ label: '男', value: 'm' }] },
          { prop: 'tags', label: '标签', valueType: 'checkbox', options: [{ label: 'A', value: 'a' }] },
          { prop: 'enabled', label: '启用', valueType: 'switch' },
          { prop: 'birth', label: '生日', valueType: 'date' },
          { prop: 'score', label: '评分', valueType: 'slider' },
          { prop: 'rating', label: '星级', valueType: 'rate' },
          { prop: 'd1', label: '分割线', valueType: 'divider' },
        ],
      },
    })
    expect(kitchenSink.text()).toContain('分组一')
    expect(kitchenSink.text()).toContain('分割线')
    await kitchenSink.setProps({ readonly: true })
    expect(kitchenSink.text()).toContain('是')
    expect(kitchenSink.text()).toContain('男')
    kitchenSink.unmount()

    // ProForm labelOverflow ('wrap' default, 'ellipsis', per-field override, and overflow detection)
    const overflowForm = mount(ProForm, {
      props: {
        labelOverflow: 'wrap',
        schemas: [
          { prop: 'longWrap', label: '企业内部跨部门财务审批预算上限', tooltip: '说明' },
          { prop: 'singleEllipsis', label: '强制单行省略超长字段', labelOverflow: 'ellipsis' },
        ],
      },
    })
    const labelTexts = overflowForm.findAll('.vebk-pro-form__label-text')
    expect(labelTexts[0].classes()).toContain('is-wrap')
    expect(labelTexts[1].classes()).toContain('is-ellipsis')

    // Simulate real overflow on mouseenter -> enables ElTooltip without error
    Object.defineProperty(labelTexts[0].element, 'scrollHeight', { value: 60, configurable: true })
    Object.defineProperty(labelTexts[0].element, 'clientHeight', { value: 38, configurable: true })
    await labelTexts[0].trigger('mouseenter')

    Object.defineProperty(labelTexts[1].element, 'scrollWidth', { value: 180, configurable: true })
    Object.defineProperty(labelTexts[1].element, 'clientWidth', { value: 70, configurable: true })
    await labelTexts[1].trigger('mouseenter')

    await overflowForm.setProps({ labelOverflow: 'ellipsis' })
    expect(overflowForm.findAll('.vebk-pro-form__label-text')[0].classes()).toContain('is-ellipsis')
    overflowForm.unmount()
  })

  it('ProForm resetFields restores initial baseline snapshot cleanly in v-model mode', async () => {
    const model = { name: 'InitialName', role: 'member' }
    const wrapper = mount(ProForm, {
      props: {
        modelValue: { ...model },
        'onUpdate:modelValue': (val: Record<string, any>) => {
          void wrapper.setProps({ modelValue: val })
        },
        schemas: [
          { prop: 'name', label: '姓名' },
          { prop: 'role', label: '角色', defaultValue: 'member' },
        ],
      },
    })

    const vm = wrapper.vm as any
    vm.setFieldsValue({ name: 'DirtyName', role: 'admin' })
    await nextTick()
    expect(vm.getFieldsValue().name).toBe('DirtyName')

    vm.resetFields()
    await nextTick()
    expect(vm.getFieldsValue()).toMatchObject({ name: 'InitialName', role: 'member' })
  })

  it('ProForm preserves schema defaultValue & array defaults when external partial v-model mutates (P2-03)', async () => {
    const externalModel = reactive<Record<string, any>>({})
    const wrapper = mount(ProForm, {
      props: {
        modelValue: externalModel,
        schemas: [
          { prop: 'name', label: '姓名' },
          { prop: 'role', label: '角色', defaultValue: 'member' },
          { prop: 'tags', label: '标签', valueType: 'checkbox', options: [{ label: 'A', value: 'a' }] },
        ],
      },
    })

    const vm = wrapper.vm as any
    expect(vm.getFieldsValue()).toMatchObject({ role: 'member', tags: [] })
    const initialTagsRef = vm.model.tags

    // External partial mutation must NOT wipe schema defaults or re-clone unchanged array defaults
    externalModel.name = 'Alice'
    await nextTick()
    expect(vm.getFieldsValue()).toMatchObject({ name: 'Alice', role: 'member', tags: [] })
    expect(vm.model.tags).toBe(initialTagsRef)

    // External deletion of a non-default field still removes it from formModel
    delete externalModel.name
    await nextTick()
    expect(vm.getFieldsValue().name).toBeUndefined()
    expect(vm.getFieldsValue().role).toBe('member')
    wrapper.unmount()
  })
})
