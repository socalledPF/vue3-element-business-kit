import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import {
  ProFilterViews,
  ProImport,
  ProPageLayout,
  ProSelect,
  ProSplitLayout,
  ProStepForm,
  ProTabForm,
} from '../index'

describe('v0.3.0 components: ProSelect, Layouts, FilterViews, Step/TabForm, ProImport', () => {
  afterEach(() => {
    window.localStorage.clear()
  })

  it('ProSelect supports remote pagination, label backfill, fieldNames, and virtual mode', async () => {
    const request = vi.fn(async ({ page }: { keyword: string; page: number; pageSize: number }) => ({
      list:
        page === 1
          ? [
              { id: 1, title: '选项一' },
              { id: 2, title: '选项二' },
            ]
          : [{ id: 3, title: '选项三' }],
      total: 3,
    }))
    const resolveSelected = vi.fn(async (ids: Array<string | number>) =>
      ids.map((id) => ({ id, title: `回显项-${id}` })),
    )

    const wrapper = mount(ProSelect, {
      props: {
        modelValue: 99,
        fieldNames: { label: 'title', value: 'id' },
        pageSize: 2,
        debounceMs: 0,
        request,
        resolveSelected,
      },
    })

    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(resolveSelected).toHaveBeenCalledWith([99]))
    await nextTick()

    const vm = wrapper.vm as any
    expect(vm.options.some((o: any) => o.value === 99 && o.label === '回显项-99')).toBe(true)
    expect(vm.hasMore).toBe(true)

    await vm.loadMore()
    expect(request).toHaveBeenCalledTimes(2)
    expect(vm.options.some((o: any) => o.value === 3)).toBe(true)
    expect(vm.hasMore).toBe(false)

    // Virtual mode renders ElSelectV2 cleanly
    const virtualWrapper = mount(ProSelect, {
      props: {
        virtual: true,
        options: Array.from({ length: 100 }, (_, i) => ({ label: `Item ${i}`, value: i })),
      },
    })
    expect(virtualWrapper.findComponent({ name: 'ElSelectV2' }).exists()).toBe(true)
  })

  it('ProPageLayout and ProSplitLayout render structure, tabs, collapse, and resize', async () => {
    const onCrumb = vi.fn()
    const pageWrapper = mount(ProPageLayout, {
      props: {
        title: '订单中心',
        subtitle: '统一管理企业采购单',
        showBack: true,
        breadcrumbs: [
          { label: '首页', onClick: onCrumb },
          { label: '订单中心' },
        ],
        tabs: [
          { name: 'all', label: '全部', badge: 12 },
          { name: 'pending', label: '待审核' },
        ],
        activeTab: 'all',
      },
      slots: {
        default: '<div class="page-body">Body Content</div>',
        footer: '<button class="save-btn">保存</button>',
      },
    })

    expect(pageWrapper.text()).toContain('订单中心')
    expect(pageWrapper.text()).toContain('Body Content')
    expect(pageWrapper.find('.vebk-pro-page-layout__footer.is-sticky').exists()).toBe(true)

    await pageWrapper.find('.vebk-pro-page-layout__back-btn').trigger('click')
    expect(pageWrapper.emitted('back')).toBeTruthy()
    await pageWrapper.find('.vebk-pro-page-layout__breadcrumb-link').trigger('click')
    expect(onCrumb).toHaveBeenCalledTimes(1)

    const splitWrapper = mount(ProSplitLayout, {
      props: {
        leftTitle: '组织架构',
        leftWidth: 240,
      },
      slots: {
        left: '<div class="tree-slot">研发部</div>',
        default: '<div class="right-slot">右侧列表</div>',
      },
    })

    expect(splitWrapper.text()).toContain('组织架构')
    expect(splitWrapper.text()).toContain('右侧列表')

    // Keyboard resize & ARIA separator semantics
    const divider = splitWrapper.find('[role="separator"]')
    expect(divider.attributes('aria-valuenow')).toBe('240')
    await divider.trigger('keydown', { key: 'ArrowRight' })
    expect(divider.attributes('aria-valuenow')).toBe('256')
    await divider.trigger('keydown', { key: 'ArrowLeft' })
    expect(divider.attributes('aria-valuenow')).toBe('240')
    await divider.trigger('keydown', { key: 'Home' })
    expect(divider.attributes('aria-valuenow')).toBe('180')
    await divider.trigger('keydown', { key: 'End' })
    expect(divider.attributes('aria-valuenow')).toBe('480')

    // Mouse drag resize
    await divider.trigger('mousedown', { clientX: 300 })
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 250 }))
    window.dispatchEvent(new MouseEvent('mouseup'))
    await nextTick()
    expect(splitWrapper.emitted('resize')?.length).toBeGreaterThan(0)

    const toggleBtn = splitWrapper.find('.vebk-pro-split-layout__toggle-btn')
    expect(toggleBtn.attributes('aria-expanded')).toBe('true')
    await toggleBtn.trigger('click')
    expect(toggleBtn.attributes('aria-expanded')).toBe('false')
    expect(splitWrapper.emitted('collapse-change')?.[0]).toEqual([true])
    splitWrapper.unmount()
  })

  it('ProFilterViews selects presets, saves custom views to localStorage, and deletes them', async () => {
    const wrapper = mount(ProFilterViews, {
      props: {
        persistenceKey: 'unit-filter-views',
        presetViews: [
          { id: 'active', name: '在职研发', params: { status: 'active', dept: 'rd' }, count: 8 },
        ],
        currentParams: { status: 'probation' },
      },
    })

    // Select preset view via keyboard Space & check aria-pressed
    const presetPill = wrapper.findAll('.vebk-pro-filter-views__pill').find((p) => p.text().includes('在职研发'))!
    await presetPill.trigger('keydown.space')
    expect(presetPill.attributes('aria-pressed')).toBe('true')
    expect(wrapper.emitted('select')?.[0]?.[0]).toEqual({ status: 'active', dept: 'rd' })

    // Save current filter view
    const vm = wrapper.vm as any
    const saved = await vm.saveCurrentView('试用期员工')
    expect(saved).toBeTruthy()
    expect(saved.name).toBe('试用期员工')
    expect(window.localStorage.getItem('vebk:filter-views:unit-filter-views')).toContain('试用期员工')

    // Delete saved view resets back to All
    await vm.deleteView(saved.id)
    expect(wrapper.emitted('delete')).toBeTruthy()

    // Empty params guard returns null
    await wrapper.setProps({ currentParams: {} })
    expect(await vm.saveCurrentView('空条件')).toBeNull()
  })

  it('ProStepForm validates per step before advancing and merges final values', async () => {
    const onFinish = vi.fn(async (values: Record<string, any>) => values)
    const wrapper = mount(ProStepForm, {
      props: {
        initialValues: { name: '', budget: 10000 },
        onFinish,
        steps: [
          {
            key: 'basic',
            title: '基本信息',
            schemas: [{ prop: 'name', label: '名称', required: true }],
          },
          {
            key: 'budget',
            title: '预算配置',
            schemas: [{ prop: 'budget', label: '预算', valueType: 'number', required: true }],
          },
        ],
      },
    })

    const vm = wrapper.vm as any
    // Step 0 required field empty -> blocks next()
    expect(await vm.next()).toBe(false)
    expect(vm.currentStep).toBe(0)

    // Fill step 0 and advance
    await wrapper.setProps({ modelValue: { name: '新项目', budget: 10000 } })
    await nextTick()
    expect(await vm.next()).toBe(true)
    expect(vm.currentStep).toBe(1)

    // Go back works without validation block
    expect(await vm.prev()).toBe(true)
    expect(vm.currentStep).toBe(0)

    // Advance and finish
    await vm.next()
    expect(await vm.submit()).toBe(true)
    expect(onFinish).toHaveBeenCalledTimes(1)
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ name: '新项目', budget: 10000 }))
  })

  it('ProTabForm validates across tabs, reports per-tab error counts, and switches to error tab', async () => {
    const onSubmit = vi.fn()
    const wrapper = mount(ProTabForm, {
      props: {
        activeTab: 'tab1',
        initialValues: { title: 'OK', ownerEmail: '' },
        onSubmit,
        tabs: [
          {
            name: 'tab1',
            label: '基础信息',
            schemas: [{ prop: 'title', label: '标题', required: true }],
          },
          {
            name: 'tab2',
            label: '责任人配置',
            schemas: [{ prop: 'ownerEmail', label: '邮箱', required: true }],
          },
        ],
      },
    })

    const vm = wrapper.vm as any
    const valid = await vm.validate()
    expect(valid).toBe(false)
    expect(vm.tabErrors.tab1).toBe(0)
    expect(vm.tabErrors.tab2).toBe(1)
    expect(vm.activeTab).toBe('tab2')

    vm.setFieldsValue({ ownerEmail: 'owner@vebk.io' })
    await nextTick()
    expect(await vm.validate()).toBe(true)
    expect(vm.tabErrors.tab2).toBe(0)
    expect(vm.getFieldsValue()).toMatchObject({ title: 'OK', ownerEmail: 'owner@vebk.io' })

    // Submit valid multi-tab form
    const submitBtn = wrapper.findAll('button').find((b) => b.text().includes('提交'))!
    await submitBtn.trigger('click')
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))

    // Reset fields clears error badges
    vm.resetFields()
    await nextTick()
    expect(vm.tabErrors.tab1).toBe(0)
  })

  it('ProImport parses CSV, validates rules & async errors, and submits valid rows', async () => {
    const onImport = vi.fn(async (rows: any[]) => ({ inserted: rows.length }))
    const validateRows = vi.fn(async (rows: any[]) => {
      const errs: Record<number, Record<string, string>> = {}
      rows.forEach((r, idx) => {
        if (r.name === '重复名') errs[idx] = { name: '员工姓名已存在' }
      })
      return errs
    })

    const wrapper = mount(ProImport, {
      props: {
        columns: [
          { prop: 'name', label: '姓名', required: true, example: '张三' },
          { prop: 'phone', label: '手机号', type: 'phone', required: true, example: '13800138000' },
          { prop: 'salary', label: '月薪', type: 'number', example: 20000 },
        ],
        validateRows,
        onImport,
      },
    })

    const vm = wrapper.vm as any
    const csv = [
      '姓名,手机号,月薪',
      '林致远,13810204100,25000',
      '坏数据,12345,notanumber',
      '重复名,13911112222,18000',
    ].join('\n')

    const parsed = await vm.parseText(csv)
    await nextTick()
    expect(parsed).toHaveLength(3)
    expect(vm.step).toBe(1)
    expect(vm.validRows).toHaveLength(1)
    expect(vm.invalidRows).toHaveLength(2)
    expect(parsed[1].errors.phone).toBeTruthy()
    expect(parsed[1].errors.salary).toBeTruthy()
    expect(parsed[2].errors.name).toBe('员工姓名已存在')

    // Confirm import submits only valid rows and advances to Result step
    expect(await vm.confirmImport()).toBe(true)
    await nextTick()
    expect(onImport).toHaveBeenCalledWith([{ name: '林致远', phone: '13810204100', salary: 25000 }])
    expect(vm.step).toBe(2)

    // Reset returns to upload step
    vm.reset()
    expect(vm.step).toBe(0)

    // Dialog mode, custom parseFile adapter, email/pattern/validator rules, allowPartialImport=false, and downloadTemplate
    const parseFile = vi.fn(async () => [
      { name: '合法', email: 'ok@vebk.io', code: 'A01' },
      { name: '非法', email: 'bad-email', code: '999' },
    ])
    const onDownloadTemplate = vi.fn()
    const dialogImport = mount(ProImport, {
      props: {
        mode: 'dialog',
        modelValue: true,
        allowPartialImport: false,
        parseFile,
        onDownloadTemplate,
        columns: [
          {
            prop: 'name',
            label: '名称',
            required: true,
            validator: (val) => (val === '禁用' ? '不可用' : true),
          },
          { prop: 'email', label: '邮箱', type: 'email' },
          { prop: 'code', label: '编码', pattern: /^[A-Z]\d{2}$/, patternMessage: '编码格式错误' },
        ],
      },
    })
    await nextTick()
    const dvm = dialogImport.vm as any
    await dvm.downloadTemplate()
    expect(onDownloadTemplate).toHaveBeenCalledTimes(1)

    const fakeFile = new File(['dummy'], 'staff.xlsx')
    await dvm.processFile(fakeFile)
    await nextTick()
    expect(parseFile).toHaveBeenCalledWith(fakeFile)
    expect(dvm.validRows).toHaveLength(1)
    expect(dvm.invalidRows).toHaveLength(1)
    // Partial import disabled blocks confirm when any row is invalid
    expect(await dvm.confirmImport()).toBe(false)

    // Empty CSV text returns [] without advancing
    dvm.reset()
    expect(await dvm.parseText('名称,邮箱,编码')).toEqual([])
    dialogImport.unmount()
  })
})
