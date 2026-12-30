// @vitest-environment node
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ElementPlus, { ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import { describe, expect, it, vi } from 'vitest'
import VebkUI, {
  applyTheme,
  openProDialog,
  openProDrawer,
  ProActionBar,
  ProConfigProvider,
  ProDescriptions,
  ProDialog,
  ProDictTag,
  ProDiff,
  ProDrawer,
  ProFilterViews,
  ProForm,
  ProFormList,
  ProImport,
  ProPageLayout,
  ProQueryBuilder,
  ProSearch,
  ProSelect,
  ProSplitLayout,
  ProStepForm,
  ProTabForm,
  ProTable,
  ProTimeline,
  ProUpload,
  resolveMountTarget,
  useTheme,
} from '@vebk/ui'
import {
  createBusinessValidators,
  createStorage,
  listToTree,
  moneyToChinese,
  parseQuery,
  safeSum,
} from '@vebk/ui/utils'
import VebkCharts, { ProChart, ProStatCard } from '@vebk/charts'
import VebkScreen, {
  SCREEN_INDUSTRY_TEMPLATES,
  ScreenCarousel,
  ScreenContainer,
  ScreenDecoration,
  ScreenGrid,
  ScreenHeader,
  ScreenMapStage,
  ScreenMetricCard,
  ScreenNumberFlip,
  ScreenPanel,
  ScreenRankBar,
  ScreenRenderer,
  ScreenScrollBoard,
  ScreenTabStage,
  ScreenVideoWall,
  useScreenAlert,
  useScreenData,
  useScreenExport,
} from '@vebk/screen'
import {
  createStreamDebugger,
  createThreeStageAdapter,
  detectWebGLSupport,
  project3dHotspots,
} from '@vebk/screen-3d'

describe('True Node.js SSR safety (no window / no document)', () => {
  it('verifies running in genuine Node environment without DOM globals', () => {
    expect(typeof window).toBe('undefined')
    expect(typeof document).toBe('undefined')
  })

  it('renders @vebk/ui, @vebk/charts, and @vebk/screen components via renderToString without throwing', async () => {
    const remoteRequest = vi.fn().mockResolvedValue({ list: [], total: 0 })
    const screenFetcher = vi.fn().mockResolvedValue({ value: 42 })

    const App = defineComponent({
      setup() {
        const theme = useTheme({
          initialPreset: 'enterprise-indigo',
          persistenceKey: 'node-ssr-test',
          ssrSafe: true,
        })
        const screenData = useScreenData({
          fetcher: screenFetcher,
          pollInterval: 1000,
          immediate: true,
        })
        const screenAlert = useScreenAlert({
          dedupeWindowMs: 3000,
          autoDismissMs: 5000,
        })
        screenAlert.push({ title: 'SSR 告警队列验证', level: 'warning' })
        const screenExport = useScreenExport({ value: null } as any)

        return () =>
          h(
            ProConfigProvider,
            {
              dict: {
                request: async () => [{ label: '正常', value: 'active', tagType: 'success' as const }],
              },
            },
            () => [
              h(
                ProPageLayout,
                { title: 'SSR 业务总览', subtitle: `Theme: ${theme.preset.value}` },
                () => [
                  h(ProDictTag, {
                    value: 'active',
                    options: [{ label: '正常', value: 'active', tagType: 'success' }],
                  }),
                  h(ProActionBar, {
                    actions: [{ key: 'add', label: '新建' }],
                  }),
                  h(ProDescriptions, {
                    data: { name: '星辰云', amount: 12800 },
                    items: [
                      { prop: 'name', label: '客户' },
                      { prop: 'amount', label: '金额', valueType: 'money' },
                    ],
                  }),
                  h(ProSearch, {
                    schemas: [{ prop: 'keyword', label: '关键词' }],
                  }),
                  h(ProFilterViews, {
                    persistenceKey: 'node-ssr-views',
                    presetViews: [{ id: 'v1', name: '在职', params: { status: 'active' } }],
                  }),
                  h(ProForm, {
                    schemas: [{ prop: 'title', label: '标题', required: true }],
                  }),
                  h(ProFormList, {
                    modelValue: [{ stage: 'Phase 1' }],
                    schemas: [{ prop: 'stage', label: '阶段' }],
                  }),
                  h(ProSelect, {
                    options: [{ label: '选项A', value: 'a' }],
                  }),
                  h(ProStepForm, {
                    steps: [{ key: 's1', title: '步骤一', schemas: [{ prop: 'a', label: 'A' }] }],
                  }),
                  h(ProTabForm, {
                    tabs: [{ name: 't1', label: '基础', schemas: [{ prop: 'b', label: 'B' }] }],
                  }),
                  h(ProImport, {
                    columns: [{ prop: 'name', label: '姓名', required: true }],
                  }),
                  h(ProUpload, { modelValue: [] }),
                  h(ProSplitLayout, { leftTitle: '组织' }, {
                    left: () => h('div', 'Tree'),
                    default: () =>
                      h(ProTable, {
                        rowKey: 'id',
                        persistenceKey: 'node-ssr-table',
                        columns: [
                          { prop: 'name', label: '姓名', search: true },
                          { prop: 'amount', label: '金额', valueType: 'money' },
                        ],
                        data: [{ id: 1, name: '陈知行', amount: 9600 }],
                      }),
                  }),
                  // Remote request table with syncUrl must NOT fire unawaited fetches or touch window on SSR
                  h(ProTable, {
                    rowKey: 'id',
                    syncUrl: true,
                    columnResizable: true,
                    columns: [{ prop: 'name', label: '远程列' }],
                    request: remoteRequest,
                  }),
                  h(ProTimeline, {
                    items: [{ id: 1, title: 'SSR 审批通过', status: 'approved' }],
                  }),
                  h(ProDiff, {
                    title: 'SSR 差异对比',
                    before: { quota: 10 },
                    after: { quota: 20 },
                  }),
                  h(ProQueryBuilder, {
                    fields: [
                      { prop: 'name', label: '客户', type: 'text' },
                      { prop: 'amount', label: '金额', type: 'number' },
                    ],
                    modelValue: {
                      id: 'ssr-qb-root',
                      combinator: 'and',
                      rules: [{ id: 'ssr-r1', field: 'name', operator: 'contains', value: '星辰' }],
                    },
                  }),
                  h(ProDialog, { modelValue: false, title: 'SSR 弹窗' }),
                  h(ProDrawer, { modelValue: false, title: 'SSR 抽屉' }),
                  h(ProStatCard, { title: '订阅营收', value: 128000, prefix: '¥', trend: 12.5 }),
                  h(ProChart, {
                    title: '趋势图',
                    option: { xAxis: { type: 'category', data: ['A'] }, yAxis: {}, series: [] },
                  }),
                  h(ScreenContainer, { width: 1920, height: 1080, mode: 'fit' }, () => [
                    h(ScreenHeader, { title: 'SSR 指挥大屏', variant: 'cyber-wing', showClock: true }),
                    h(ScreenGrid, { columns: 24 }, () => [
                      h(ScreenPanel, { title: '核心指标', variant: 'title-notch' }, () => [
                        h(ScreenDecoration, {
                          type: 'section-title',
                          variant: 'slash-flag',
                          title: 'SSR 装饰分节',
                          subtitle: '01',
                        }),
                        h(ScreenMetricCard, { title: '实时营收', value: 528000 }),
                        h(ScreenNumberFlip, { value: 1024 }),
                        h(ScreenRankBar, { items: [{ label: '华东', value: 100 }] }),
                        h(ScreenScrollBoard, {
                          columns: [{ prop: 'name', label: '节点' }],
                          data: [{ name: 'Node-1' }],
                        }),
                        h(ScreenMapStage, { points: [{ id: 'sh', label: '上海', x: 50, y: 50, value: 10 }] }),
                        h(ScreenVideoWall, { streams: [{ id: 'c1', title: 'CAM-1' }] }),
                      ]),
                    ]),
                  ]),
                  h(ScreenRenderer, {
                    schema: {
                      id: 'ssr-schema',
                      title: 'Schema SSR',
                      nodes: [
                        {
                          id: 'n1',
                          type: 'metric-card',
                          grid: { colSpan: 12 },
                          props: { title: '节点数', value: 64 },
                        },
                      ],
                    },
                  }),
                  h(ScreenCarousel, {
                    autoplay: true,
                    slides: [
                      {
                        id: 'ssr-energy',
                        label: '智慧能源',
                        code: '01',
                        schema: SCREEN_INDUSTRY_TEMPLATES[0].schema,
                      },
                      {
                        id: 'ssr-mfg',
                        label: '智能制造',
                        code: '02',
                        schema: SCREEN_INDUSTRY_TEMPLATES[1].schema,
                      },
                    ],
                  }),
                  h(ScreenTabStage, {
                    title: 'SSR 多屏切换',
                    slides: [
                      {
                        id: 'ssr-fin',
                        label: '金融风控',
                        code: '03',
                        badge: 2,
                        schema: SCREEN_INDUSTRY_TEMPLATES[2].schema,
                      },
                    ],
                  }),
                  h(
                    'span',
                    { class: 'ssr-screen-status' },
                    `${screenData.status.value}:${screenAlert.unreadCount.value}:${String(screenExport.exporting.value)}`,
                  ),
                ],
              ),
            ],
          )
      },
    })

    const app = createSSRApp(App)
    app.provide(ID_INJECTION_KEY, { prefix: 1024, current: 0 })
    app.provide(ZINDEX_INJECTION_KEY, { current: 2000 })
    app.use(ElementPlus)
    app.use(VebkUI)
    app.use(VebkCharts)
    app.use(VebkScreen)

    const html = await renderToString(app)
    expect(html).toContain('SSR 业务总览')
    expect(html).toContain('星辰云')
    expect(html).toContain('vebk-pro-table')
    expect(html).toContain('SSR 审批通过')
    expect(html).toContain('SSR 差异对比')
    expect(html).toContain('订阅营收')
    expect(html).toContain('SSR 指挥大屏')
    expect(html).toContain('Schema SSR')

    // No background server fetches or polling timers leaked on SSR!
    expect(remoteRequest).not.toHaveBeenCalled()
    expect(screenFetcher).not.toHaveBeenCalled()
  })

  it('safely handles imperative APIs, theme helpers, and @vebk/ui/utils in Node SSR', async () => {
    expect(resolveMountTarget('#app')).toBeNull()
    expect(() => applyTheme({ preset: 'emerald', dark: true })).not.toThrow()

    const dialogRes = await openProDialog({ title: 'SSR Noop' })
    const drawerRes = await openProDrawer({ title: 'SSR Noop' })
    expect(dialogRes).toEqual({ confirmed: false })
    expect(drawerRes).toEqual({ confirmed: false })

    // @vebk/ui/utils SSR safety
    expect(safeSum([0.1, 0.2])).toBe(0.3)
    expect(moneyToChinese(128.5)).toBe('壹佰贰拾捌元伍角')
    expect(listToTree([{ id: '1', parentId: null, name: 'Root' }])).toHaveLength(1)

    // @vebk/screen-3d Node SSR safety (no window / no document / no WebGL)
    expect(detectWebGLSupport()).toBe(false)
    const threeAdapter = createThreeStageAdapter()
    expect(typeof threeAdapter.mount).toBe('function')
    expect(project3dHotspots([{ id: 'n1', label: 'Node', position: [0, 0, 0] }], { viewportWidth: 800, viewportHeight: 450 })[0].visible).toBe(true)
    const dbg = createStreamDebugger()
    expect(dbg.getStats().frameCount).toBe(0)
    dbg.dispose()
    expect(parseQuery('?page=2&tag=ssr')).toEqual({ page: '2', tag: 'ssr' })

    const v = createBusinessValidators()
    expect(v.phone({ required: true }).required).toBe(true)

    const store = createStorage({ prefix: 'ssr-mem:' })
    store.set('token', 'abc')
    expect(store.get('token')).toBe('abc')
  })
})
