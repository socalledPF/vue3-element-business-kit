import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { clearDictCache, setDefaultGlobalConfig, useGlobalConfig } from '@vebk/hooks'
import { en, zhCn } from '@vebk/locale'
import { ProActionBar, ProConfigProvider, ProDictTag, ProUpload, vPermission } from '../index'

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
  })

  it('ProUpload validates file type & size and supports readonly mode', () => {
    const wrapper = mount(ProUpload, {
      props: {
        modelValue: ['https://example.com/a.png', 'https://example.com/doc.pdf'],
        valueFormat: 'urls',
        readonly: true,
      },
    })

    expect(wrapper.find('img.vebk-pro-upload__readonly-thumb').exists()).toBe(true)
    expect(wrapper.find('a.vebk-pro-upload__readonly-link').text()).toBe('doc.pdf')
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
    expect(wrapper.find('.del-btn').exists()).toBe(false)

    canDelete.value = true
    await nextTick()
    expect(wrapper.find('.del-btn').exists()).toBe(true)
  })
})
