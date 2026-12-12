import { createApp, defineComponent, h, nextTick } from 'vue'
import ElementPlus from 'element-plus'
import { afterEach, describe, expect, it, vi } from 'vitest'
import VebkUI, {
  applyTheme,
  ProConfigProvider,
  useProDialog,
  useProDrawer,
  useTheme,
} from '@vebk/ui'
import VebkCharts, { ProChart } from '@vebk/charts'

afterEach(() => {
  window.localStorage.clear()
  document.documentElement.classList.remove('dark')
  document.documentElement.removeAttribute('style')
  document.body.innerHTML = ''
})

describe('Micro-frontend (qiankun / Wujie / Shadow DOM) sandbox compatibility', () => {
  it('isolates theme tokens and imperative overlays strictly inside a qiankun sub-app container without polluting host', async () => {
    const subRoot = document.createElement('div')
    subRoot.id = 'qiankun-subapp'
    subRoot.setAttribute('data-qiankun', 'cloud-ops')
    subRoot.setAttribute('data-vebk-scope', '')
    document.body.appendChild(subRoot)

    let triggerDialog!: () => void
    let triggerDrawer!: () => void

    const Child = defineComponent({
      setup() {
        useTheme({
          initialPreset: 'emerald',
          initialDark: true,
          initialDensity: 'compact',
          target: '#qiankun-subapp',
        })
        const { open: openDialog } = useProDialog()
        const { open: openDrawer } = useProDrawer()

        triggerDialog = () => {
          void openDialog({ title: 'Qiankun 隔离弹窗', content: '位于子应用容器内部' })
        }
        triggerDrawer = () => {
          void openDrawer({ title: 'Qiankun 隔离抽屉', content: '抽屉也不逃逸到宿主 body' })
        }
        return () => h('div', { class: 'sub-content' }, 'SubApp Mounted')
      },
    })

    const app = createApp({
      render: () =>
        h(
          ProConfigProvider,
          { overlay: { appendTo: '#qiankun-subapp' } },
          () => h(Child),
        ),
    })
    app.use(ElementPlus)
    app.use(VebkUI)
    app.mount(subRoot)
    await nextTick()

    // 1. Theme tokens & dark mode live strictly on #qiankun-subapp, NOT host documentElement
    expect(subRoot.classList.contains('dark')).toBe(true)
    expect(subRoot.style.getPropertyValue('--el-color-primary')).toBe('#0f9d58')
    expect(subRoot.style.getPropertyValue('--vebk-spacing-md')).toBe('8px')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--el-color-primary')).toBe('')

    // 2. Imperative dialog & drawer mount strictly inside #qiankun-subapp, never escaping to document.body
    triggerDialog()
    triggerDrawer()
    await nextTick()

    const dialogHosts = subRoot.querySelectorAll('[data-vebk-overlay-host="dialog"]')
    const drawerHosts = subRoot.querySelectorAll('[data-vebk-overlay-host="drawer"]')
    expect(dialogHosts.length).toBe(1)
    expect(drawerHosts.length).toBe(1)
    expect(subRoot.textContent).toContain('Qiankun 隔离弹窗')
    expect(subRoot.textContent).toContain('Qiankun 隔离抽屉')
    expect(document.body.querySelectorAll(':scope > [data-vebk-overlay-host]').length).toBe(0)

    // 3. Unmounting sub-app disposes ALL imperative overlays cleanly with zero DOM leaks
    app.unmount()
    await nextTick()
    expect(subRoot.querySelectorAll('[data-vebk-overlay-host]').length).toBe(0)
  })

  it('auto-detects Wujie-style Shadow DOM boundary for useTheme and useProDialog without leaking to host body', async () => {
    const shadowHost = document.createElement('div')
    shadowHost.id = 'wujie-shadow-host'
    document.body.appendChild(shadowHost)
    const shadowRoot = shadowHost.attachShadow({ mode: 'open' })
    const mountPoint = document.createElement('div')
    shadowRoot.appendChild(mountPoint)

    let triggerDialog!: () => void

    const ShadowChild = defineComponent({
      setup() {
        useTheme({
          initialPreset: 'crimson',
          initialDark: true,
          target: shadowRoot,
        })
        const { open } = useProDialog()
        triggerDialog = () => {
          void open({ title: 'ShadowDOM 弹窗', content: '自动挂载于 ShadowRoot 内' })
        }
        return () => h('div', { class: 'shadow-child' }, 'Inside Shadow DOM')
      },
    })

    const app = createApp(ShadowChild)
    app.use(ElementPlus)
    app.use(VebkUI)
    app.mount(mountPoint)
    await nextTick()

    // Theme applies to ShadowRoot host (:host(.dark)) while leaving document.documentElement untouched
    expect(shadowHost.classList.contains('dark')).toBe(true)
    expect(shadowHost.style.getPropertyValue('--el-color-primary')).toBe('#dc2626')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    // Imperative dialog auto-detects caller's ShadowRoot and stays inside shadowRoot
    triggerDialog()
    await nextTick()

    expect(shadowRoot.querySelector('[data-vebk-overlay-host="dialog"]')).not.toBeNull()
    expect(shadowRoot.textContent).toContain('ShadowDOM 弹窗')
    expect(document.body.querySelector('[data-vebk-overlay-host]')).toBeNull()

    app.unmount()
    await nextTick()
    expect(shadowRoot.querySelector('[data-vebk-overlay-host]')).toBeNull()
  })

  it('supports multiple concurrent micro-apps with independent brand themes and dark/light states', () => {
    const subA = document.createElement('div')
    const subB = document.createElement('div')
    document.body.append(subA, subB)

    applyTheme({ preset: 'emerald', dark: true, radius: 4 }, { target: subA })
    applyTheme({ preset: 'crimson', dark: false, radius: 10 }, { target: subB })

    expect(subA.style.getPropertyValue('--el-color-primary')).toBe('#0f9d58')
    expect(subA.classList.contains('dark')).toBe(true)
    expect(subA.style.getPropertyValue('--vebk-radius-base')).toBe('4px')

    expect(subB.style.getPropertyValue('--el-color-primary')).toBe('#dc2626')
    expect(subB.classList.contains('dark')).toBe(false)
    expect(subB.style.getPropertyValue('--vebk-radius-base')).toBe('10px')

    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--el-color-primary')).toBe('')
  })

  it('syncs ProChart dark theme with scoped micro-frontend container mutations', async () => {
    const scopeEl = document.createElement('div')
    scopeEl.setAttribute('data-vebk-scope', '')
    document.body.appendChild(scopeEl)

    const initSpy = vi.fn((_el: HTMLElement, _theme?: string) => ({
      setOption: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn(),
      on: vi.fn(),
      off: vi.fn(),
      getDataURL: vi.fn(() => 'data:image/png;base64,'),
    }))
    const mockECharts = { init: initSpy }

    const app = createApp({
      render: () =>
        h(ProChart, {
          title: '微前端图表',
          echarts: mockECharts as any,
          option: { xAxis: { type: 'category', data: ['A'] }, yAxis: {}, series: [] },
        }),
    })
    app.use(ElementPlus)
    app.use(VebkUI)
    app.use(VebkCharts)
    app.mount(scopeEl)
    await nextTick()
    await new Promise((r) => setTimeout(r, 20))

    expect(initSpy).toHaveBeenCalled()
    expect(initSpy.mock.calls[0][1]).toBeUndefined()

    // Toggle dark ONLY on scoped micro-app container (host documentElement remains light)
    scopeEl.classList.add('dark')
    await new Promise((r) => setTimeout(r, 30))
    await nextTick()

    const latestThemeArg = initSpy.mock.calls[initSpy.mock.calls.length - 1][1]
    expect(latestThemeArg).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    app.unmount()
  })
})
