import { afterEach, describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, getCurrentInstance, h, nextTick, provide, ref } from 'vue'
import type { ComponentInternalInstance, VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ElementPlus, { ElButton, ElDatePicker, ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import { mount } from '@vue/test-utils'
import {
  ProDescriptions,
  ProForm,
  ProSearch,
  ProTable,
  useProDialog,
  useProDrawer,
} from '../index'
import {
  applyScopeIdToVNode,
  renderWithHostScope,
  VEBK_HOST_SCOPE_KEY,
} from '../shared/render-scope'

function createScopedHost(scopeId: string, setup: () => () => any) {
  const Comp = defineComponent({
    name: `ScopedHost_${scopeId}`,
    setup,
  })
  ;(Comp as Record<string, unknown>).__scopeId = scopeId
  return Comp
}

describe('Host scopeId propagation for custom render() and imperative overlays', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('preserves host scopeId on ProSearch custom schema.render (wrapper, inner nodes, and nested ElDatePickers)', async () => {
    const Host = createScopedHost('data-v-vebktest', () => {
      return () =>
        h(ProSearch, {
          defaultCollapsed: false,
          schemas: [
            {
              prop: 'dateRange',
              label: '日期范围',
              render: ({ model }) =>
                h('div', { class: 'custom-dual-date' }, [
                  h('div', { class: 'custom-dual-cell' }, [
                    h(ElDatePicker, {
                      modelValue: model.startDate,
                      type: 'date',
                      placeholder: '开始日期',
                      'onUpdate:modelValue': (val: string) => {
                        model.startDate = val
                      },
                    }),
                  ]),
                  h('span', { class: 'custom-dual-sep' }, '~'),
                  h('div', { class: 'custom-dual-cell' }, [
                    h(ElDatePicker, {
                      modelValue: model.endDate,
                      type: 'date',
                      placeholder: '结束日期',
                      'onUpdate:modelValue': (val: string) => {
                        model.endDate = val
                      },
                    }),
                  ]),
                  h(ElButton, { class: 'custom-dual-btn', size: 'small' }, () =>
                    h('span', { class: 'custom-dual-btn-text' }, '近7天'),
                  ),
                ]),
            },
          ],
        })
    })

    const wrapper = mount(Host)
    await nextTick()

    const dualWrap = wrapper.find('.custom-dual-date')
    expect(dualWrap.exists()).toBe(true)
    expect(dualWrap.attributes('data-v-vebktest')).toBe('')

    const sep = wrapper.find('.custom-dual-sep')
    expect(sep.exists()).toBe(true)
    expect(sep.attributes('data-v-vebktest')).toBe('')

    const cells = wrapper.findAll('.custom-dual-cell')
    expect(cells).toHaveLength(2)
    for (const cell of cells) {
      expect(cell.attributes('data-v-vebktest')).toBe('')
    }

    const dateEditors = wrapper.findAll('.custom-dual-date .el-date-editor')
    expect(dateEditors).toHaveLength(2)

    expect(wrapper.find('.custom-dual-btn').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.custom-dual-btn-text').attributes('data-v-vebktest')).toBe('')

    wrapper.unmount()
  })

  it('preserves host scopeId on ProTable searchSchemas render, normal column render, and virtual column render', async () => {
    const Host = createScopedHost('data-v-vebktest', () => {
      return () =>
        h('div', [
          h(ProTable, {
            rowKey: 'id',
            pagination: false,
            data: [{ id: 1, name: '设备A' }],
            searchSchemas: [
              {
                prop: 'range',
                label: '时段',
                render: () =>
                  h('div', { class: 'table-search-custom' }, [
                    h('span', { class: 'table-search-inner' }, '自定义查询'),
                  ]),
              },
            ],
            columns: [
              {
                prop: 'name',
                label: '名称',
                render: ({ value }) =>
                  h('div', { class: 'table-cell-custom' }, [
                    h('span', { class: 'table-cell-inner' }, String(value)),
                    h(ElButton, { size: 'small' }, () =>
                      h('span', { class: 'table-cell-slot-inner' }, '操作'),
                    ),
                  ]),
              },
            ],
          }),
          h(ProTable, {
            rowKey: 'id',
            pagination: false,
            search: false,
            virtual: true,
            virtualHeight: 240,
            rowHeight: 40,
            data: [{ id: 1, code: 'V-01' }],
            columns: [
              {
                prop: 'code',
                label: '编码',
                width: 180,
                render: ({ value }) =>
                  h('div', { class: 'virtual-cell-custom' }, [
                    h('span', { class: 'virtual-cell-inner' }, String(value)),
                  ]),
              },
            ],
          }),
        ])
    })

    const wrapper = mount(Host)
    await nextTick()
    await nextTick()

    const searchWrap = wrapper.find('.table-search-custom')
    expect(searchWrap.exists()).toBe(true)
    expect(searchWrap.attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.table-search-inner').attributes('data-v-vebktest')).toBe('')

    const cellWrap = wrapper.find('.table-cell-custom')
    expect(cellWrap.exists()).toBe(true)
    expect(cellWrap.attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.table-cell-inner').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.table-cell-slot-inner').attributes('data-v-vebktest')).toBe('')

    const virtualWrap = wrapper.find('.virtual-cell-custom')
    expect(virtualWrap.exists()).toBe(true)
    expect(virtualWrap.attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.virtual-cell-inner').attributes('data-v-vebktest')).toBe('')

    wrapper.unmount()
  })

  it('preserves host scopeId on ProForm (including ProFormList) and ProDescriptions custom render', async () => {
    const Host = createScopedHost('data-v-vebktest', () => {
      return () =>
        h('div', [
          h(ProForm, {
            initialValues: {
              customField: 'hello',
              items: [{ tag: 'A' }],
            },
            schemas: [
              {
                prop: 'customField',
                label: '自定义字段',
                render: ({ value }) =>
                  h('div', { class: 'form-custom-wrap' }, [
                    h('em', { class: 'form-custom-inner' }, String(value)),
                  ]),
              },
              {
                prop: 'items',
                label: '明细列表',
                valueType: 'list',
                itemSchemas: [
                  {
                    prop: 'tag',
                    label: '标签',
                    render: ({ value }) =>
                      h('div', { class: 'list-custom-wrap' }, [
                        h('span', { class: 'list-custom-inner' }, String(value)),
                      ]),
                  },
                ],
              },
            ],
          }),
          h(ProDescriptions, {
            data: { status: 'online' },
            items: [
              {
                prop: 'status',
                label: '状态',
                render: ({ value }) =>
                  h('div', { class: 'desc-custom-wrap' }, [
                    h('strong', { class: 'desc-custom-inner' }, String(value)),
                  ]),
              },
            ],
          }),
        ])
    })

    const wrapper = mount(Host)
    await nextTick()

    expect(wrapper.find('.form-custom-wrap').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.form-custom-inner').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.list-custom-wrap').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.list-custom-inner').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.desc-custom-wrap').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.desc-custom-inner').attributes('data-v-vebktest')).toBe('')

    wrapper.unmount()
  })

  it('preserves host scopeId on useProDialog and useProDrawer (render function, pre-created VNode, and formSchemas render)', async () => {
    let dialogApi!: ReturnType<typeof useProDialog>
    let drawerApi!: ReturnType<typeof useProDrawer>

    const Host = createScopedHost('data-v-vebktest', () => {
      dialogApi = useProDialog()
      drawerApi = useProDrawer()
      return () => h('div', { class: 'host-marker' }, 'Host')
    })

    const wrapper = mount(Host)
    await nextTick()

    // 1. Dialog with render function content
    const p1 = dialogApi.open({
      title: 'Fn Dialog',
      appendToBody: false,
      content: () =>
        h('div', { class: 'dlg-fn-wrap' }, [
          h('span', { class: 'dlg-fn-inner' }, 'Fn Body'),
        ]),
    })
    await nextTick()
    expect(document.body.querySelector('.dlg-fn-wrap')?.hasAttribute('data-v-vebktest')).toBe(true)
    expect(document.body.querySelector('.dlg-fn-inner')?.hasAttribute('data-v-vebktest')).toBe(true)

    // 2. Dialog with pre-created VNode content
    const preDialogVNode = h('div', { class: 'dlg-vnode-wrap' }, [
      h('span', { class: 'dlg-vnode-inner' }, 'Pre VNode'),
    ])
    const p2 = dialogApi.open({
      title: 'VNode Dialog',
      appendToBody: false,
      content: preDialogVNode,
    })
    await nextTick()
    expect(document.body.querySelector('.dlg-vnode-wrap')?.hasAttribute('data-v-vebktest')).toBe(true)
    expect(document.body.querySelector('.dlg-vnode-inner')?.hasAttribute('data-v-vebktest')).toBe(true)

    // 3. Dialog with formSchemas custom render
    const p3 = dialogApi.open({
      title: 'Form Dialog',
      appendToBody: false,
      formSchemas: [
        {
          prop: 'slotField',
          label: '自定义表单项',
          render: () =>
            h('div', { class: 'dlg-form-wrap' }, [
              h('span', { class: 'dlg-form-inner' }, 'Dialog Form Field'),
            ]),
        },
      ],
    })
    await nextTick()
    expect(document.body.querySelector('.dlg-form-wrap')?.hasAttribute('data-v-vebktest')).toBe(true)
    expect(document.body.querySelector('.dlg-form-inner')?.hasAttribute('data-v-vebktest')).toBe(true)

    // 4. Drawer with render function content
    const p4 = drawerApi.open({
      title: 'Fn Drawer',
      appendToBody: false,
      content: () =>
        h('div', { class: 'drw-fn-wrap' }, [
          h('span', { class: 'drw-fn-inner' }, 'Drawer Fn'),
        ]),
    })
    await nextTick()
    expect(document.body.querySelector('.drw-fn-wrap')?.hasAttribute('data-v-vebktest')).toBe(true)
    expect(document.body.querySelector('.drw-fn-inner')?.hasAttribute('data-v-vebktest')).toBe(true)

    // 5. Drawer with pre-created VNode content
    const preDrawerVNode = h('div', { class: 'drw-vnode-wrap' }, [
      h('span', { class: 'drw-vnode-inner' }, 'Drawer VNode'),
    ])
    const p5 = drawerApi.open({
      title: 'VNode Drawer',
      appendToBody: false,
      content: preDrawerVNode,
    })
    await nextTick()
    expect(document.body.querySelector('.drw-vnode-wrap')?.hasAttribute('data-v-vebktest')).toBe(true)
    expect(document.body.querySelector('.drw-vnode-inner')?.hasAttribute('data-v-vebktest')).toBe(true)

    // 6. Drawer with formSchemas custom render
    const p6 = drawerApi.open({
      title: 'Form Drawer',
      appendToBody: false,
      formSchemas: [
        {
          prop: 'drawerField',
          label: '抽屉字段',
          render: () =>
            h('div', { class: 'drw-form-wrap' }, [
              h('span', { class: 'drw-form-inner' }, 'Drawer Form Field'),
            ]),
        },
      ],
    })
    await nextTick()
    expect(document.body.querySelector('.drw-form-wrap')?.hasAttribute('data-v-vebktest')).toBe(true)
    expect(document.body.querySelector('.drw-form-inner')?.hasAttribute('data-v-vebktest')).toBe(true)

    // Unmount host triggers onScopeDispose cleanup for all 6 overlays
    wrapper.unmount()
    await Promise.all([p1, p2, p3, p4, p5, p6])
  })

  it('respects nested component scope boundaries, preserves existing scopeId, and supports scopeId-only fallback', async () => {
    // 1. Nested Child SFC calling useProDialog gets its own scopeId, not Parent's
    let childDialog!: ReturnType<typeof useProDialog>
    const ChildHost = createScopedHost('data-v-childscope', () => {
      childDialog = useProDialog()
      return () => h('div', 'child')
    })
    const ParentHost = createScopedHost('data-v-parentscope', () => {
      return () => h(ChildHost)
    })

    const nestedWrapper = mount(ParentHost)
    await nextTick()

    const dialogPromise = childDialog.open({
      title: 'Child Dialog',
      appendToBody: false,
      content: () => h('div', { class: 'child-owned-box' }, 'Child Own'),
    })
    await nextTick()
    const childBox = document.body.querySelector('.child-owned-box')
    expect(childBox?.hasAttribute('data-v-childscope')).toBe(true)
    expect(childBox?.hasAttribute('data-v-parentscope')).toBe(false)
    nestedWrapper.unmount()
    await dialogPromise

    // 2. Scoped child component mounted inside parent's useProDialog keeps its own ProForm scopeId
    let parentDialog!: ReturnType<typeof useProDialog>
    const ScopedDialogChild = createScopedHost('data-v-dialogchild', () => {
      return () =>
        h(ProForm, {
          schemas: [
            {
              prop: 'x',
              label: 'X',
              render: () => h('div', { class: 'child-form-inside-dialog' }, 'Child Form'),
            },
          ],
        })
    })
    const OuterParent = createScopedHost('data-v-outerparent', () => {
      parentDialog = useProDialog()
      return () => h('div', 'outer')
    })
    const outerWrapper = mount(OuterParent)
    await nextTick()
    const outerPromise = parentDialog.open({
      title: 'Outer Dialog',
      appendToBody: false,
      content: ScopedDialogChild,
    })
    await nextTick()
    const innerFormEl = document.body.querySelector('.child-form-inside-dialog')
    expect(innerFormEl?.hasAttribute('data-v-dialogchild')).toBe(true)
    expect(innerFormEl?.hasAttribute('data-v-outerparent')).toBe(false)
    outerWrapper.unmount()
    await outerPromise

    // 3. applyScopeIdToVNode never overwrites an existing distinct scopeId
    const otherVNode = h('div', { class: 'foreign' }, [h('span', 'child')])
    ;(otherVNode as { scopeId: string | null }).scopeId = 'data-v-existing'
    const untouched = applyScopeIdToVNode(otherVNode, 'data-v-new')
    expect(untouched.scopeId).toBe('data-v-existing')

    // 4. ScopeId-only fallback (instance === null) via VEBK_HOST_SCOPE_KEY
    const FallbackHost = defineComponent({
      setup() {
        provide(VEBK_HOST_SCOPE_KEY, { scopeId: 'data-v-fallback', instance: null })
        return () =>
          h(ProForm, {
            schemas: [
              {
                prop: 'fb',
                label: 'Fallback',
                render: () =>
                  h('div', { class: 'fallback-wrap' }, [
                    h('span', { class: 'fallback-inner' }, 'OK'),
                  ]),
              },
            ],
          })
      },
    })
    const fbWrapper = mount(FallbackHost)
    await nextTick()
    expect(fbWrapper.find('.fallback-wrap').attributes('data-v-fallback')).toBe('')
    expect(fbWrapper.find('.fallback-inner').attributes('data-v-fallback')).toBe('')
    fbWrapper.unmount()
  })

  it('emits host scopeId in SSR renderToString without throwing', async () => {
    const SsrHost = createScopedHost('data-v-ssrtest', () => {
      return () =>
        h('div', [
          h(ProSearch, {
            defaultCollapsed: false,
            schemas: [
              {
                prop: 'kw',
                label: '搜索',
                render: () => h('div', { class: 'ssr-search-custom' }, 'SSR Search'),
              },
            ],
          }),
          h(ProDescriptions, {
            data: { code: 'SSR-1' },
            items: [
              {
                prop: 'code',
                label: '编号',
                render: ({ value }) => h('span', { class: 'ssr-desc-custom' }, String(value)),
              },
            ],
          }),
          h(ProTable, {
            rowKey: 'id',
            pagination: false,
            search: false,
            data: [{ id: 1, label: 'SSR-Row' }],
            columns: [
              {
                prop: 'label',
                label: '名称',
                render: ({ value }) => h('div', { class: 'ssr-table-custom' }, String(value)),
              },
            ],
          }),
        ])
    })

    const app = createSSRApp(SsrHost)
    app.provide(ID_INJECTION_KEY, { prefix: 1024, current: 0 })
    app.provide(ZINDEX_INJECTION_KEY, { current: 2000 })
    app.use(ElementPlus)

    const html = await renderToString(app)
    expect(html).toContain('ssr-search-custom')
    expect(html).toContain('ssr-desc-custom')
    expect(html).toMatch(/<div class="ssr-search-custom"[^>]*data-v-ssrtest/)
    expect(html).toMatch(/<span class="ssr-desc-custom"[^>]*data-v-ssrtest/)
  })

  it('keeps reactivity inside schema.render, handles frozen VNodes safely, and cleans up scopeId on exceptions', async () => {
    // 1. Reactive ref read inside schema.render updates DOM while retaining host scopeId
    const labelRef = ref('初始值')
    let capturedInstance: ComponentInternalInstance | null = null
    const ReactiveHost = createScopedHost('data-v-vebktest', () => {
      capturedInstance = getCurrentInstance()
      return () =>
        h(ProForm, {
          schemas: [
            {
              prop: 'reactiveField',
              label: '响应字段',
              render: () =>
                h('div', { class: 'reactive-custom-wrap' }, [
                  h('span', { class: 'reactive-custom-text' }, labelRef.value),
                ]),
            },
          ],
        })
    })

    const wrapper = mount(ReactiveHost)
    await nextTick()
    expect(wrapper.find('.reactive-custom-text').text()).toBe('初始值')
    expect(wrapper.find('.reactive-custom-wrap').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.reactive-custom-text').attributes('data-v-vebktest')).toBe('')

    labelRef.value = '更新后'
    await nextTick()
    expect(wrapper.find('.reactive-custom-text').text()).toBe('更新后')
    expect(wrapper.find('.reactive-custom-wrap').attributes('data-v-vebktest')).toBe('')
    expect(wrapper.find('.reactive-custom-text').attributes('data-v-vebktest')).toBe('')

    // 2. Frozen VNode with frozen children does not throw or mutate frozen originals
    const frozenChild = Object.freeze(h('span', { class: 'frozen-child' }, 'x'))
    const frozenChildren = Object.freeze([frozenChild])
    const frozenRoot = Object.freeze(h('div', { class: 'frozen-root' }, frozenChildren as any))

    const stamped = applyScopeIdToVNode(frozenRoot, 'data-v-frozen')
    expect(stamped).not.toBe(frozenRoot)
    expect(stamped.scopeId).toBe('data-v-frozen')
    expect(Array.isArray(stamped.children)).toBe(true)
    const stampedChild = (stamped.children as VNode[])[0]
    expect(stampedChild).not.toBe(frozenChild)
    expect(stampedChild.scopeId).toBe('data-v-frozen')
    expect(frozenRoot.scopeId).toBeNull()
    expect(frozenChild.scopeId).toBeNull()

    // 3. Exceptions inside renderWithHostScope do not leak currentScopeId (both withCtx & pushScopeId paths)
    expect(capturedInstance).not.toBeNull()
    expect(() =>
      renderWithHostScope(
        () => {
          throw new Error('withCtx boom')
        },
        { scopeId: 'data-v-vebktest', instance: capturedInstance },
      ),
    ).toThrow('withCtx boom')
    expect(h('div', 'after-withCtx-error').scopeId).toBeNull()

    expect(() =>
      renderWithHostScope(
        () => {
          throw new Error('pushScopeId boom')
        },
        { scopeId: 'data-v-fallback', instance: null },
      ),
    ).toThrow('pushScopeId boom')
    expect(h('div', 'after-pushScopeId-error').scopeId).toBeNull()

    wrapper.unmount()
  })
})
