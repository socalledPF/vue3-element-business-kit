import { createSSRApp, defineComponent, h, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ElementPlus, { ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import { afterEach, describe, expect, it, vi } from 'vitest'
import VebkUI, {
  ProConfigProvider,
  ProDescriptions,
  ProDictTag,
  ProFilterViews,
  ProForm,
  ProPageLayout,
  ProQueryBuilder,
  ProTable,
  useTheme,
} from '@vebk/ui'
import VebkCharts, { ProStatCard } from '@vebk/charts'
import VebkScreen, {
  SCREEN_INDUSTRY_TEMPLATES,
  ScreenCarousel,
  ScreenDecoration,
  ScreenHeader,
  ScreenMapStage,
  ScreenPanel,
  ScreenTabStage,
  useScreenAlert,
} from '@vebk/screen'

afterEach(() => {
  window.localStorage.clear()
  document.documentElement.classList.remove('dark')
  document.documentElement.removeAttribute('style')
  document.body.innerHTML = ''
})

describe('SSR -> Client Hydration zero-mismatch verification', () => {
  it('hydrates ProTable, ProFilterViews, ProForm, ProStatCard, ScreenHeader, and useTheme(ssrSafe) with zero hydration warnings even when localStorage has persisted state', async () => {
    // Seed persisted browser state BEFORE hydration (classic real-world hydration mismatch trigger)
    window.localStorage.setItem(
      'vebk:pro-table:cols:hydration-table',
      JSON.stringify([
        { key: 'amount', visible: true, fixed: false },
        { key: 'name', visible: false, fixed: false },
      ]),
    )
    window.localStorage.setItem(
      'vebk:filter-views:hydration-views',
      JSON.stringify([{ id: 'saved-1', name: '我的持久化视图', params: { status: 'active' } }]),
    )
    window.localStorage.setItem(
      'vebk:theme:hydration-theme',
      JSON.stringify({
        preset: 'emerald',
        primaryColor: '#0f9d58',
        density: 'compact',
        dark: true,
        radius: 6,
      }),
    )

    const createAppTree = () => {
      const Root = defineComponent({
        setup() {
          const theme = useTheme({
            initialPreset: 'default',
            persistenceKey: 'hydration-theme',
            ssrSafe: true,
          })
          const alertState = useScreenAlert({ dedupeWindowMs: 1000 })
          alertState.push({ id: 'h-1', title: '水合告警', level: 'warning', timestamp: 1700000000000 })

          return () =>
            h(ProConfigProvider, {}, () =>
              h(
                ProPageLayout,
                { title: '水合验证页', subtitle: `preset:${theme.preset.value}` },
                () => [
                  h(ProDictTag, {
                    value: 'active',
                    options: [{ label: '启用', value: 'active', tagType: 'success' }],
                  }),
                  h(ProFilterViews, {
                    persistenceKey: 'hydration-views',
                    presetViews: [{ id: 'p1', name: '预设视图', params: {} }],
                  }),
                  h(ProForm, {
                    schemas: [{ prop: 'name', label: '姓名', required: true }],
                  }),
                  h(ProDescriptions, {
                    data: { code: 'A01' },
                    items: [{ prop: 'code', label: '编号' }],
                  }),
                  h(ProTable, {
                    rowKey: 'id',
                    persistenceKey: 'hydration-table',
                    columnDraggable: true,
                    columns: [
                      { prop: 'name', label: '姓名' },
                      { prop: 'amount', label: '金额', valueType: 'money' },
                    ],
                    data: [{ id: 1, name: '林婉清', amount: 8800 }],
                  }),
                  h(ProQueryBuilder, {
                    fields: [
                      { prop: 'name', label: '姓名', type: 'text' },
                      { prop: 'amount', label: '金额', type: 'number' },
                    ],
                    modelValue: {
                      id: 'hyd-qb-root',
                      combinator: 'and',
                      rules: [{ id: 'hyd-r1', field: 'name', operator: 'eq', value: '林婉清' }],
                    },
                  }),
                  h(ProStatCard, { title: '水合 KPI', value: 1200 }),
                  h(ScreenHeader, { title: '水合大屏顶栏', variant: 'cyber-wing', showClock: true }),
                  h(
                    ScreenPanel,
                    { title: '水合流光面板', variant: 'scan-beam' },
                    () =>
                      h(ScreenDecoration, {
                        type: 'kpi-pedestal',
                        title: '在线率',
                        value: '99.4',
                        unit: '%',
                      }),
                  ),
                  h(ScreenMapStage, {
                    title: '水合地理舞台',
                    points: [{ id: 'p1', label: '华东节点', x: 52, y: 48 }],
                  }),
                  h(ScreenCarousel, {
                    autoplay: true,
                    slides: [
                      {
                        id: 'hyd-energy',
                        label: '能源大屏',
                        code: '01',
                        schema: SCREEN_INDUSTRY_TEMPLATES[0].schema,
                      },
                      {
                        id: 'hyd-mfg',
                        label: '制造大屏',
                        code: '02',
                        schema: SCREEN_INDUSTRY_TEMPLATES[1].schema,
                      },
                    ],
                  }),
                  h(ScreenTabStage, {
                    title: '水合页签舞台',
                    slides: [
                      {
                        id: 'hyd-fin',
                        label: '金融风控',
                        badge: alertState.unreadCount.value,
                        schema: SCREEN_INDUSTRY_TEMPLATES[2].schema,
                      },
                    ],
                  }),
                ],
              ),
            )
        },
      })

      const app = createSSRApp(Root)
      app.provide(ID_INJECTION_KEY, { prefix: 1024, current: 0 })
      app.provide(ZINDEX_INJECTION_KEY, { current: 2000 })
      app.use(ElementPlus)
      app.use(VebkUI)
      app.use(VebkCharts)
      app.use(VebkScreen)
      return app
    }

    // 1. Render on "server" (no window/localStorage during SSR string render)
    const savedWindow = globalThis.window
    const ssrContext: { teleports?: Record<string, string> } = {}
    let ssrHtml = ''
    try {
      vi.stubGlobal('window', undefined)
      const serverApp = createAppTree()
      ssrHtml = await renderToString(serverApp, ssrContext)
    } finally {
      vi.stubGlobal('window', savedWindow)
    }

    expect(ssrHtml).toContain('水合验证页')
    expect(ssrHtml).toContain('预设视图')
    // Persisted custom view must NOT appear in server HTML
    expect(ssrHtml).not.toContain('我的持久化视图')

    // 2. Mount & hydrate on client (including SSR teleport targets, matching Nuxt 3 / Nitro)
    if (ssrContext.teleports) {
      for (const [selector, content] of Object.entries(ssrContext.teleports)) {
        if (selector.startsWith('#')) {
          const teleportEl = document.createElement('div')
          teleportEl.id = selector.slice(1)
          teleportEl.innerHTML = content
          document.body.appendChild(teleportEl)
        }
      }
    }
    const host = document.createElement('div')
    host.innerHTML = ssrHtml
    document.body.appendChild(host)

    const vueWarnings: string[] = []
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation((...args) => {
      vueWarnings.push(args.map(String).join(' '))
    })

    const clientApp = createAppTree()
    clientApp.config.warnHandler = (msg) => {
      vueWarnings.push(msg)
    }

    try {
      clientApp.mount(host)
      await nextTick()
      await nextTick()

      const hydrationWarnings = vueWarnings.filter((w) => /hydrat/i.test(w))
      expect(hydrationWarnings, `Unexpected hydration warnings: ${hydrationWarnings.join('\n')}`).toEqual([])

      // 3. After mount, persisted client state hydrates cleanly!
      expect(host.textContent).toContain('我的持久化视图')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      expect(document.documentElement.style.getPropertyValue('--el-color-primary')).toBe('#0f9d58')
    } finally {
      clientApp.unmount()
      warnSpy.mockRestore()
    }
  })
})
