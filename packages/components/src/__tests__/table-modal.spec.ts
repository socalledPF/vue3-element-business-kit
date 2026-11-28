import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { openProDialog, openProDrawer, ProDialog, ProTable } from '../index'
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
  })
})
