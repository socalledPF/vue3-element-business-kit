import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { clearDictCache, setDefaultGlobalConfig, useGlobalConfig } from '@vebk/hooks'
import { en, zhCn } from '@vebk/locale'
import { ElMessageBox } from 'element-plus'
import {
  ProActionBar,
  ProConfigProvider,
  ProDictTag,
  ProUpload,
  ProValueDisplay,
  vPermission,
} from '../index'

describe('Basic components & v-permission', () => {
  afterEach(() => {
    clearDictCache()
    setDefaultGlobalConfig(undefined)
  })

  it('ProConfigProvider supports nested inheritance and partial override', () => {
    const Consumer = defineComponent({
      setup() {
        const cfg = useGlobalConfig()
        return () => h('div', `${cfg.value.locale.name}|${cfg.value.emptyText}|${cfg.value.size}`)
      },
    })

    const wrapper = mount({
      render() {
        return h(
          ProConfigProvider,
          { locale: en, emptyText: 'N/A', size: 'small', useElConfigProvider: false },
          {
            default: () =>
              h(
                ProConfigProvider,
                { emptyText: '--', useElConfigProvider: false },
                { default: () => h(Consumer) },
              ),
          },
        )
      },
    })

    expect(wrapper.text()).toBe('en|--|small')
  })

  it('ProDictTag renders single, multi-value, dot mode, and empty fallback', async () => {
    const options = [
      { label: '启用', value: 'active', tagType: 'success' as const },
      { label: '停用', value: 'disabled', tagType: 'danger' as const },
    ]

    const wrapper = mount(ProDictTag, {
      props: {
        value: 'active,disabled',
        options,
        mode: 'dot',
      },
    })
    expect(wrapper.text()).toContain('启用')
    expect(wrapper.text()).toContain('停用')
    expect(wrapper.findAll('.vebk-pro-dict-tag__dot')).toHaveLength(2)

    await wrapper.setProps({ value: '', emptyText: '暂无' })
    expect(wrapper.text()).toBe('暂无')
  })

  it('ProActionBar filters by permission, folds overflow actions, and locks async click', async () => {
    const allowed = new Set(['view', 'edit', 'reset', 'export'])
    const onEdit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 25)
        }),
    )

    const wrapper = mount({
      render() {
        return h(
          ProConfigProvider,
          {
            locale: zhCn,
            useElConfigProvider: false,
            permission: {
              hasPermission: (code) => {
                const list = Array.isArray(code) ? code : [code]
                return list.some((c) => allowed.has(c))
              },
            },
          },
          {
            default: () =>
              h(ProActionBar, {
                maxVisible: 2,
                row: { id: 1 },
                actions: [
                  { key: 'view', label: '查看', permission: 'view' },
                  { key: 'delete', label: '删除', permission: 'delete' },
                  { key: 'edit', label: '编辑', permission: 'edit', onClick: onEdit },
                  { key: 'reset', label: '重置密码', permission: 'reset' },
                  { key: 'export', label: '导出', permission: 'export' },
                ],
              }),
          },
        )
      },
    })

    expect(wrapper.text()).toContain('查看')
    expect(wrapper.text()).toContain('编辑')
    expect(wrapper.text()).not.toContain('删除')
    expect(wrapper.text()).toContain('更多')

    const editBtn = wrapper.findAll('button').find((b) => b.text().includes('编辑'))!
    await editBtn.trigger('click')
    await editBtn.trigger('click')
    expect(onEdit).toHaveBeenCalledTimes(1)

    // Popconfirm, tooltip, messagebox confirm, button mode, and overflow dropdown trigger
    const confirmSpy = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as any)
    const onDelete = vi.fn()
    const onOverflow = vi.fn()
    const bar2 = mount(ProActionBar, {
      props: {
        mode: 'button',
        maxVisible: 3,
        row: { id: 2 },
        actions: [
          { key: 'pop', label: '快捷删除', confirm: true, onClick: vi.fn() },
          { key: 'tip', label: '提示操作', tooltip: '说明文案', onClick: vi.fn() },
          {
            key: 'msg',
            label: '危险删除',
            type: 'danger',
            confirm: { mode: 'messagebox', message: '确认移除？' },
            onClick: onDelete,
          },
          { key: 'extra', label: '归档', confirm: '确认归档？', onClick: onOverflow },
        ],
      },
    })

    const msgBtn = bar2.findAll('button').find((b) => b.text().includes('危险删除'))!
    await msgBtn.trigger('click')
    await nextTick()
    expect(confirmSpy).toHaveBeenCalled()
    expect(onDelete).toHaveBeenCalledTimes(1)

    const dropdown = bar2.findComponent({ name: 'ElDropdown' })
    dropdown.vm.$emit('command', 'extra')
    await nextTick()
    expect(onOverflow).toHaveBeenCalledTimes(1)
    confirmSpy.mockRestore()
  })

  it('ProValueDisplay handles formatting, desensitize reveal aria-pressed, copy, and link clicks', async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const phoneWrap = mount(ProValueDisplay, {
      props: {
        value: '13812348000',
        desensitize: 'phone',
        copyable: true,
      },
    })
    expect(phoneWrap.text()).toContain('138****8000')
    const toggleBtn = phoneWrap.find('button[aria-pressed]')
    expect(toggleBtn.attributes('aria-pressed')).toBe('false')
    await toggleBtn.trigger('click')
    expect(toggleBtn.attributes('aria-pressed')).toBe('true')
    expect(phoneWrap.text()).toContain('13812348000')

    const copyBtn = phoneWrap.findAll('button.vebk-icon-trigger')[1]
    await copyBtn.trigger('click')
    expect(writeText).toHaveBeenCalledWith('13812348000')

    const onLinkClick = vi.fn()
    const linkWrap = mount(ProValueDisplay, {
      props: { value: '查看详情', valueType: 'link', onLinkClick },
    })
    await linkWrap.find('a').trigger('click')
    expect(onLinkClick).toHaveBeenCalledTimes(1)

    const tagWrap = mount(ProValueDisplay, {
      props: { value: 'VIP', valueType: 'tag', tagType: 'success' },
    })
    expect(tagWrap.text()).toContain('VIP')

    const dateWrap = mount(ProValueDisplay, {
      props: { value: new Date(2026, 4, 1, 9, 30, 0), valueType: 'date' },
    })
    expect(dateWrap.text()).toContain('2026-05-01')

    const dtWrap = mount(ProValueDisplay, {
      props: { value: new Date(2026, 4, 1, 9, 30, 0), valueType: 'datetime' },
    })
    expect(dtWrap.text()).toContain('2026-05-01 09:30:00')

    const pctWrap = mount(ProValueDisplay, {
      props: { value: 0.75, valueType: 'percent' },
    })
    expect(pctWrap.text()).toContain('75.00%')
  })

  it('ProUpload validates file type & size, handles custom upload, and supports multiple modes', async () => {
    const wrapper = mount(ProUpload, {
      props: {
        modelValue: ['https://example.com/a.png', 'https://example.com/doc.pdf'],
        valueFormat: 'urls',
        readonly: true,
      },
    })

    expect(wrapper.find('img.vebk-pro-upload__readonly-thumb').exists()).toBe(true)
    expect(wrapper.find('a.vebk-pro-upload__readonly-link').text()).toBe('doc.pdf')

    const customReq = vi.fn(async ({ file, onProgress }) => {
      onProgress?.(100)
      return { url: `https://cdn.example.com/${file.name}`, name: file.name }
    })

    const dragWrapper = mount(ProUpload, {
      props: {
        modelValue: 'https://example.com/init.png',
        valueFormat: 'string',
        listType: 'drag',
        accept: '.png,image/*',
        maxSize: 1,
        limit: 2,
        request: customReq,
      },
    })

    const elUpload = dragWrapper.findComponent({ name: 'ElUpload' })
    const beforeUpload = elUpload.props('beforeUpload') as (f: File) => boolean
    const onExceed = elUpload.props('onExceed') as (files: File[]) => void
    const httpRequest = elUpload.props('httpRequest') as (opt: any) => Promise<void>
    const onSuccess = elUpload.props('onSuccess') as (res: any, file: any, list: any[]) => void

    const badTypeFile = new File(['abc'], 'bad.exe', { type: 'application/octet-stream' })
    expect(beforeUpload(badTypeFile)).toBe(false)
    expect(dragWrapper.emitted('validation-error')?.[0]?.[0]).toMatchObject({ reason: 'type' })

    const bigFile = new File([new Uint8Array(2 * 1024 * 1024)], 'huge.png', { type: 'image/png' })
    expect(beforeUpload(bigFile)).toBe(false)
    expect(dragWrapper.emitted('validation-error')?.[1]?.[0]).toMatchObject({ reason: 'size' })

    const goodFile = new File(['ok'], 'good.png', { type: 'image/png' })
    expect(beforeUpload(goodFile)).toBe(true)

    onExceed([goodFile])
    expect(dragWrapper.emitted('validation-error')?.[2]?.[0]).toMatchObject({ reason: 'limit' })

    let uploadedRes: any
    await httpRequest({
      file: goodFile,
      onProgress: vi.fn(),
      onSuccess: (res: any) => {
        uploadedRes = res
      },
      onError: vi.fn(),
    })
    expect(customReq).toHaveBeenCalledTimes(1)
    expect(uploadedRes.url).toBe('https://cdn.example.com/good.png')

    const uploadedFile = { uid: 99, name: 'good.png', url: '' }
    onSuccess(uploadedRes, uploadedFile, [uploadedFile])
    expect(dragWrapper.emitted('update:modelValue')?.pop()).toEqual([
      'https://cdn.example.com/good.png',
    ])

    // Avatar mode rendering
    const avatarWrapper = mount(ProUpload, {
      props: {
        modelValue: 'https://example.com/avatar.png',
        valueFormat: 'string',
        listType: 'avatar',
      },
    })
    expect(avatarWrapper.find('img.vebk-pro-upload__avatar-img').exists()).toBe(true)
  })

  it('v-permission hides and restores DOM element reactively', async () => {
    const canDelete = ref(false)
    setDefaultGlobalConfig({
      permission: {
        hasPermission: (code) => (code === 'item:delete' ? canDelete.value : true),
      },
    })

    const Host = defineComponent({
      directives: { permission: vPermission },
      setup() {
        return { canDelete }
      },
      template: `<div><button class="del-btn" v-permission="'item:delete'">Delete</button><span>{{ canDelete }}</span></div>`,
    })

    const wrapper = mount(Host)
    const delBtn = wrapper.find('.del-btn')
    expect(delBtn.exists()).toBe(true)
    expect((delBtn.element as HTMLElement).style.display).toBe('none')
    expect(delBtn.attributes('aria-hidden')).toBe('true')

    canDelete.value = true
    await nextTick()
    expect((delBtn.element as HTMLElement).style.display).toBe('')
    expect(delBtn.attributes('aria-hidden')).toBeUndefined()
  })

  it('ProValueDisplay blocks dangerous javascript URLs, guards masked PII copy, and resets revealed on change', async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const xssLink = mount(ProValueDisplay, {
      props: { value: 'Click', valueType: 'link', href: 'javascript:alert(1)' },
    })
    expect(xssLink.find('a').attributes('href')).toBeUndefined()

    const pii = mount(ProValueDisplay, {
      props: { value: '13812348000', desensitize: 'phone', copyable: true },
    })
    // While masked, clicking copy copies masked text instead of plaintext PII
    const copyBtn = pii.findAll('button.vebk-icon-trigger')[1]
    await copyBtn.trigger('click')
    expect(writeText).toHaveBeenCalledWith('138****8000')

    // Reveal plaintext, then switch record value -> revealed resets automatically
    await pii.find('button[aria-pressed]').trigger('click')
    expect(pii.text()).toContain('13812348000')
    await pii.setProps({ value: '13998765432' })
    await nextTick()
    expect(pii.text()).toContain('139****5432')
    expect(pii.find('button[aria-pressed]').attributes('aria-pressed')).toBe('false')
  })

  it('ProUpload preserves in-flight concurrent uploads when first file completes', async () => {
    const wrapper = mount(ProUpload, {
      props: {
        modelValue: [],
        valueFormat: 'urls',
        multiple: true,
        'onUpdate:modelValue': (val: any) => {
          void wrapper.setProps({ modelValue: val })
        },
      },
    })

    const elUpload = wrapper.findComponent({ name: 'ElUpload' })
    const onSuccess = elUpload.props('onSuccess') as (res: any, file: any, list: any[]) => void

    const fileA: any = { uid: 1, name: 'a.png', status: 'success', url: '' }
    const fileB: any = { uid: 2, name: 'b.png', status: 'uploading', percentage: 50, url: '' }
    onSuccess({ url: 'https://cdn.example.com/a.png', name: 'a.png' }, fileA, [fileA, fileB])
    await nextTick()
    await nextTick()

    // In-flight fileB must still exist in ElUpload fileList
    const listAfterFirst = elUpload.props('fileList') as any[]
    expect(listAfterFirst.some((f) => f.name === 'a.png')).toBe(true)
    expect(listAfterFirst.some((f) => f.name === 'b.png' && f.status === 'uploading')).toBe(true)
  })
})
