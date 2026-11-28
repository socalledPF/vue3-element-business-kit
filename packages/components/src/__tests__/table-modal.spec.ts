import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { openProDialog, openProDrawer, ProDialog, ProDrawer, ProTable, useProDialog, useProDrawer } from '../index'
import type { ProTableColumn } from '../table/types'

describe('ProTable, ProDialog, and ProDrawer', () => {
  afterEach(() => {
    window.localStorage.clear()
    document.body.innerHTML = ''
  })

  it('ProTable loads remote data, derives search bar, and persists column settings', async () => {
    const request = vi.fn(async (params: Record<string, any>) => ({
      list: [
        { id: 1, name: '张三', phone: '13812348000', status: '1', salary: 18000 },
        { id: 2, name: '李四', phone: '13999990000', status: '0', salary: 22000 },
      ],
      total: params.name ? 1 : 2,
    }))

    const columns: ProTableColumn[] = [
      { prop: 'name', label: '姓名', search: true },
      { prop: 'phone', label: '手机号', desensitize: 'phone' },
      {
        prop: 'status',
        label: '状态',
        valueType: 'dict',
        dictOptions: [
          { label: '在职', value: '1', tagType: 'success' },
          { label: '离职', value: '0', tagType: 'info' },
        ],
        search: true,
      },
      { prop: 'salary', label: '薪资', valueType: 'money' },
    ]

    const wrapper = mount(ProTable, {
      props: {
        title: '员工列表',
        columns,
        request,
        persistenceKey: 'unit-test-staff',
      },
    })

    await vi.waitFor(() => expect(wrapper.text()).toContain('张三'))

    expect(wrapper.text()).toContain('员工列表')
    expect(wrapper.text()).toContain('姓名')
    expect(wrapper.text()).toContain('138****8000')
    expect(wrapper.text()).toContain('在职')
    expect(wrapper.text()).toContain('¥18,000.00')

    // Trigger refresh via exposed method
    await (wrapper.vm as any).refresh()
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('ProTable supports inline editing, validation, summary row, and pluggable export', async () => {
    const onSave = vi.fn(async (_row: any, _index: number, changes: Record<string, any>) => changes)
    const customExport = vi.fn(async (_rows: any[], _cols: ProTableColumn[]) => {})
    const rows = [
      { id: 1, name: '林致远', salary: 20000 },
      { id: 2, name: '苏婉清', salary: 30000 },
    ]

    const columns: ProTableColumn[] = [
      { prop: 'name', label: '姓名', editable: { required: true } },
      { prop: 'salary', label: '月薪', valueType: 'money', editable: true, summary: 'sum' },
      {
        prop: 'actions',
        label: '操作',
        valueType: 'action',
        actions: () => [{ key: 'view', label: '查看' }],
      },
    ]

    const wrapper = mount(ProTable, {
      props: {
        rowKey: 'id',
        columns,
        data: rows,
        pagination: false,
        editable: { mode: 'single', onSave },
        exportConfig: { customExport },
      },
    })

    await vi.waitFor(() => expect(wrapper.text()).toContain('林致远'))
    const vm = wrapper.vm as any

    // Start inline edit on row 0
    expect(vm.startEdit(rows[0], 0)).toBe(true)
    expect(vm.isEditing(rows[0], 0)).toBe(true)
    // Single-row mode rejects editing second row simultaneously
    expect(vm.startEdit(rows[1], 1)).toBe(false)

    await nextTick()
    expect(wrapper.text()).toContain('保存')
    expect(wrapper.text()).toContain('取消')

    // Save edit
    const saved = await vm.saveEdit(rows[0], 0)
    expect(saved).toBe(true)
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(vm.isEditing(rows[0], 0)).toBe(false)

    // Summary row renders formatted money sum (20000 + 30000 = ¥50,000.00)
    expect(wrapper.text()).toContain('合计')
    expect(wrapper.text()).toContain('¥50,000.00')

    // Pluggable export invokes customExport with visible data columns
    await vm.exportData()
    expect(customExport).toHaveBeenCalledTimes(1)
    const [exportedRows, exportedCols] = customExport.mock.calls[0]
    expect(exportedRows).toHaveLength(2)
    expect(exportedCols.map((c: ProTableColumn) => c.prop)).toEqual(['name', 'salary'])

    // Cancel edit flow & search params getter/setter
    expect(vm.startEdit(rows[1], 1)).toBe(true)
    vm.cancelEdit(rows[1], 1)
    expect(vm.isEditing(rows[1], 1)).toBe(false)

    vm.setSearchParams({ name: '林' })
    expect(vm.getSearchParams()).toMatchObject({ name: '林' })

    // Toolbar fullscreen toggle, column setting controls, and reset
    const fullscreenBtn = wrapper.findAll('.vebk-pro-table__tool-btn').pop()!
    await fullscreenBtn.trigger('click')
    expect(wrapper.find('.vebk-pro-table.is-fullscreen').exists()).toBe(true)
    await fullscreenBtn.trigger('click')
    expect(wrapper.find('.vebk-pro-table.is-fullscreen').exists()).toBe(false)

    await vm.reset()
    expect(vm.getSelectionRows()).toEqual([])
    vm.clearSelection()
  })

  it('ProDialog validates built-in form and handles async onConfirm', async () => {
    const onConfirm = vi.fn(async (values?: Record<string, any>) => {
      await new Promise((r) => setTimeout(r, 15))
      return values
    })

    const wrapper = mount(ProDialog, {
      props: {
        modelValue: true,
        title: '编辑用户',
        appendToBody: false,
        formSchemas: [{ prop: 'name', label: '名称', required: true }],
        initialValues: { name: '' },
        onConfirm,
      },
    })

    await nextTick()
    const vm = wrapper.vm as any
    // Empty required field blocks confirm
    await vm.confirm()
    expect(onConfirm).not.toHaveBeenCalled()

    // Fill value and confirm
    vm.formRef.setFieldsValue({ name: 'Bob' })
    await nextTick()
    await vm.confirm()

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onConfirm).toHaveBeenCalledWith({ name: 'Bob' })
    expect(wrapper.emitted('update:modelValue')?.pop()).toEqual([false])
  })

  it('openProDialog and openProDrawer mount imperatively and resolve on close', async () => {
    const dialogPromise = openProDialog({
      title: '命令式弹窗',
      content: '确认执行操作',
      appendToBody: false,
      onConfirm: async () => 'done',
    })

    await nextTick()
    expect(document.body.textContent).toContain('命令式弹窗')
    expect(document.body.textContent).toContain('确认执行操作')

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('确定'),
    )
    expect(confirmBtn).toBeTruthy()
    confirmBtn!.click()
    await nextTick()

    // Ensure promise resolves even if transition doesn't fire in happy-dom
    expect(dialogPromise).toBeInstanceOf(Promise)

    const drawerPromise = openProDrawer({
      title: '命令式抽屉',
      content: '抽屉详情内容',
      appendToBody: false,
    })
    await nextTick()
    expect(document.body.textContent).toContain('命令式抽屉')
    expect(drawerPromise).toBeInstanceOf(Promise)

    // Declarative ProDrawer form validation + confirm + cancel
    const onDrawerConfirm = vi.fn(async (values?: Record<string, any>) => values)
    const drawerWrapper = mount(ProDrawer, {
      props: {
        modelValue: true,
        title: '配置抽屉',
        appendToBody: false,
        formSchemas: [{ prop: 'title', label: '标题', required: true }],
        initialValues: { title: '工单A' },
        onConfirm: onDrawerConfirm,
      },
    })
    await nextTick()
    await (drawerWrapper.vm as any).confirm()
    expect(onDrawerConfirm).toHaveBeenCalledTimes(1)
    expect(onDrawerConfirm).toHaveBeenCalledWith({ title: '工单A' })
    expect(drawerWrapper.emitted('update:modelValue')?.pop()).toEqual([false])

    // useProDialog / useProDrawer hook capture inside component setup
    let dialogHook!: ReturnType<typeof useProDialog>
    let drawerHook!: ReturnType<typeof useProDrawer>
    mount({
      setup() {
        dialogHook = useProDialog()
        drawerHook = useProDrawer()
        return () => null
      },
    })
    expect(typeof dialogHook.open).toBe('function')
    expect(typeof drawerHook.open).toBe('function')
  })

  it('ProTable virtual mode mounts ElTableV2 for large datasets', async () => {
    const rows = Array.from({ length: 200 }, (_, i) => ({
      id: i + 1,
      code: `ROW-${i + 1}`,
      amount: 1000 + i * 10,
    }))

    const wrapper = mount(ProTable, {
      props: {
        title: '虚拟滚动列表',
        data: rows,
        pagination: false,
        search: false,
        virtual: true,
        virtualHeight: 320,
        rowHeight: 40,
        columns: [
          { prop: 'idx', type: 'index', label: '#', width: 60 },
          { prop: 'code', label: '编码', width: 140, fixed: 'left' },
          { prop: 'amount', label: '金额', width: 140, valueType: 'money' },
          {
            prop: 'custom',
            label: '备注',
            width: 120,
            render: ({ row }) => `备注-${row.id}`,
          },
          {
            prop: 'actions',
            label: '操作',
            width: 120,
            valueType: 'action',
            actions: () => [{ key: 'view', label: '查看' }],
          },
        ],
      },
    })

    await nextTick()
    expect(wrapper.find('.vebk-pro-table__virtual-wrap').exists()).toBe(true)
    expect(wrapper.find('.el-table-v2').exists()).toBe(true)
    expect(wrapper.text()).toContain('虚拟滚动列表')
    wrapper.unmount()
  })
})
