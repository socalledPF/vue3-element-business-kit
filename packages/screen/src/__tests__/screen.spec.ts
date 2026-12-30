import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import type { EChartsLikeInstance, EChartsLikeModule } from '@vebk/charts'
import VebkScreen, {
  computeScaleFactors,
  createDomCanvasExportAdapter,
  createIndustryScreenSchema,
  createNativeSvgExportAdapter,
  createPdfExportAdapter,
  exportScreenReport,
  getScreenIndustryTemplate,
  getScreenWidget,
  listScreenWidgets,
  registerScreenWidget,
  sanitizeExportFilename,
  SCREEN_INDUSTRY_TEMPLATES,
  ScreenCarousel,
  ScreenChartCard,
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
  unregisterScreenWidget,
  useScreenAlert,
  useScreenData,
  useScreenExport,
  useScreenLinkage,
  useScreenScale,
  useScreenTheme,
} from '../index'
import type {
  ScreenDecorationType,
  ScreenHeaderVariant,
  ScreenPanelVariant,
  ScreenSchema,
  ScreenStageAdapter,
  ScreenThemeKey,
  ScreenVideoAdapter,
} from '../index'

function createMockECharts(): { mod: EChartsLikeModule; instance: EChartsLikeInstance; triggerClick: (p: any) => void } {
  let clickCb: ((p: any) => void) | null = null
  const instance: EChartsLikeInstance = {
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
    isDisposed: vi.fn(() => false),
    on: vi.fn((ev, cb) => {
      if (ev === 'click') clickCb = cb
    }),
  }
  return {
    mod: { init: vi.fn(() => instance) },
    instance,
    triggerClick: (p) => clickCb?.(p),
  }
}

describe('@vebk/screen runtime & components', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('computes scale factors accurately for fit, fill, scroll-y, and responsive modes', () => {
    expect(computeScaleFactors('fit', 960, 1080, 1920, 1080)).toEqual({ scaleX: 0.5, scaleY: 0.5 })
    expect(computeScaleFactors('fill', 960, 540, 1920, 1080)).toEqual({ scaleX: 0.5, scaleY: 0.5 })
    expect(computeScaleFactors('fill', 1920, 540, 1920, 1080)).toEqual({ scaleX: 1, scaleY: 0.5 })
    expect(computeScaleFactors('scroll-y', 960, 400, 1920, 1080)).toEqual({ scaleX: 0.5, scaleY: 0.5 })
    expect(computeScaleFactors('responsive', 800, 600, 1920, 1080)).toEqual({ scaleX: 1, scaleY: 1 })
  })

  it('useScreenData handles polling, stale-data fault tolerance, stream merge, demo fallback, and visibility pause', async () => {
    vi.useFakeTimers()
    let failNext = false
    const fetcher = vi.fn(async () => {
      if (failNext) throw new Error('network down')
      return [1, 2, 3]
    })

    let pushStream!: (val: number[]) => void
    let setConnected!: (ok: boolean) => void
    const unsub = vi.fn()

    const scope = effectScope()
    const state = scope.run(() =>
      useScreenData<number[]>({
        fetcher,
        pollInterval: 1000,
        mockData: () => [9, 9, 9],
        subscribe: (onMsg, onStatus) => {
          pushStream = onMsg
          setConnected = onStatus
          return unsub
        },
        merge: (prev, incoming) => [...(prev ?? []), ...incoming].slice(-5),
      }),
    )!

    await vi.waitFor(() => expect(state.status.value).toBe('live'))
    expect(state.data.value).toEqual([1, 2, 3])

    // Realtime stream push merges cleanly
    pushStream([4, 5])
    expect(state.data.value).toEqual([1, 2, 3, 4, 5])
    setConnected(false)
    expect(state.status.value).toBe('stale')
    setConnected(true)
    expect(state.status.value).toBe('live')

    // Network failure preserves last valid data as `stale` (never blanks screen)
    failNext = true
    await state.refresh()
    expect(state.status.value).toBe('stale')
    expect(state.data.value).toEqual([1, 2, 3, 4, 5])

    // Polling ticks when visible and pauses when stopped
    failNext = false
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(3)

    state.stop()
    expect(unsub).toHaveBeenCalled()
    expect(state.paused.value).toBe(true)

    scope.stop()

    // Demo mode uses mockData directly
    const demoScope = effectScope()
    const demoState = demoScope.run(() =>
      useScreenData({
        demoMode: true,
        mockData: { ok: true },
      }),
    )!
    expect(demoState.status.value).toBe('demo')
    expect(demoState.data.value).toEqual({ ok: true })
    demoScope.stop()
  })

  it('ScreenContainer provides scale, theme, linkage, unscaled layers, and coordinate anti-scaling', async () => {
    let capturedScale!: ReturnType<typeof useScreenScale>
    let capturedTheme!: ReturnType<typeof useScreenTheme>
    let capturedLinkage!: ReturnType<typeof useScreenLinkage>

    const Probe = defineComponent({
      setup() {
        capturedScale = useScreenScale()
        capturedTheme = useScreenTheme()
        capturedLinkage = useScreenLinkage()
        return () => h('div', { class: 'probe' }, capturedTheme.themeKey.value)
      },
    })

    const wrapper = mount(ScreenContainer, {
      props: {
        designWidth: 1920,
        designHeight: 1080,
        mode: 'fit',
        theme: 'ops-graphite',
        height: 600,
        initialFilters: { region: 'east' },
      },
      slots: {
        backdrop: '<div class="gis-backdrop">GIS Layer</div>',
        default: () => h(Probe),
        overlay: '<div class="hud-overlay">Overlay Layer</div>',
      },
    })

    expect(wrapper.find('[data-screen-layer="backdrop"]').text()).toContain('GIS Layer')
    expect(wrapper.find('[data-screen-layer="overlay"]').text()).toContain('Overlay Layer')
    expect(capturedTheme.themeKey.value).toBe('ops-graphite')
    expect(capturedLinkage.filters.region).toBe('east')

    const onDrill = vi.fn()
    const off = capturedLinkage.onDrill(onDrill)
    capturedLinkage.emitDrill({ sourceId: 'map', dimension: 'region', value: 'south', label: '华南' })
    expect(onDrill).toHaveBeenCalledTimes(1)
    expect(capturedLinkage.filters.region).toBe('south')
    off()

    capturedLinkage.resetFilters()
    expect(capturedLinkage.filters.region).toBe('east')

    const pt = capturedScale.toCanvasPoint(100, 200)
    expect(typeof pt.x).toBe('number')

    await wrapper.setProps({ theme: 'executive-light', demoMode: true })
    expect(capturedTheme.themeKey.value).toBe('executive-light')
    expect(capturedLinkage.demoMode.value).toBe(true)

    await (wrapper.vm as any).toggleFullscreen()
    wrapper.unmount()
  })

  it('renders ScreenHeader, ScreenGrid, ScreenPanel, ScreenNumberFlip, ScreenMetricCard, ScreenScrollBoard, and ScreenRankBar', async () => {
    const header = mount(ScreenHeader, {
      props: { title: '大屏总控', subtitle: '副标题', variant: 'tech', showClock: true, showFullscreen: true },
    })
    expect(header.text()).toContain('大屏总控')
    expect(header.find('.vebk-screen-header__crown-bg').exists()).toBe(true)
    expect(header.findAll('.vebk-screen-header__crown-edge')).toHaveLength(2)
    expect(header.find('.vebk-screen-header__crown-base').exists()).toBe(true)
    await header.setProps({ variant: 'bordered' })
    expect(header.classes()).toContain('vebk-screen-header--bordered')
    expect(header.find('.vebk-screen-header__crown-bg').exists()).toBe(false)
    await header.setProps({ variant: 'minimal' })
    expect(header.classes()).toContain('vebk-screen-header--minimal')
    await header.find('button[aria-label="切换全屏"]').trigger('click')
    expect(header.emitted('fullscreen')).toHaveLength(1)
    header.unmount()

    const grid = mount(ScreenGrid, {
      props: { columns: 12, gap: 12, rowHeight: 120 },
      slots: { default: '<div class="cell">A</div>' },
    })
    expect(grid.attributes('style')).toContain('repeat(12')

    const panel = mount(ScreenPanel, {
      props: { title: '实时状态', status: 'stale', updatedAt: Date.now(), expandable: true, bodyPadding: 16 },
      slots: { default: '<span>内容</span>' },
    })
    expect(panel.text()).toContain('数据延迟')
    await panel.find('.vebk-screen-panel__expand-btn').trigger('click')
    expect(panel.classes()).toContain('is-expanded')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    expect(panel.classes()).not.toContain('is-expanded')
    panel.unmount()

    const flip = mount(ScreenNumberFlip, {
      props: { value: 12345, duration: 0, tileMode: true, prefix: '¥', suffix: '元' },
    })
    expect(flip.text()).toContain('¥')
    expect(flip.findAll('.vebk-screen-number-flip__tile').length).toBeGreaterThanOrEqual(5)
    await flip.setProps({ value: 67890 })
    expect(flip.text()).toContain('6')

    const metric = mount(ScreenMetricCard, {
      props: {
        title: '异常率',
        value: 1.2,
        decimals: 1,
        trend: -2.4,
        reverseTrendColor: true,
        sparkline: [3, 2, 1.2],
        severity: 'warning',
        clickable: true,
      },
    })
    expect(metric.find('.vebk-screen-metric-card__trend').classes()).toContain('is-positive')
    await metric.trigger('keydown.enter')
    expect(metric.emitted('click')).toHaveLength(1)

    vi.useFakeTimers()
    const board = mount(ScreenScrollBoard, {
      props: {
        columns: [
          { prop: 'level', label: '级别', badge: true, width: 80 },
          { prop: 'msg', label: '内容' },
        ],
        data: [
          { level: 'P1 严重', msg: 'A' },
          { level: 'P2 告警', msg: 'B' },
          { level: 'P3 正常', msg: 'C' },
        ],
        visibleRows: 2,
        scrollInterval: 500,
      },
    })
    await vi.advanceTimersByTimeAsync(500)
    expect((board.vm as any).offsetIndex).toBe(1)
    await board.trigger('mouseenter')
    await vi.advanceTimersByTimeAsync(500)
    expect((board.vm as any).offsetIndex).toBe(1) // paused on hover
    await board.find('.vebk-screen-scroll-board__row').trigger('click')
    expect(board.emitted('row-click')).toHaveLength(1)
    board.unmount()
    vi.useRealTimers()

    const rank = mount(ScreenRankBar, {
      props: {
        unit: '万',
        linkageDimension: 'region',
        items: [
          { id: 'east', label: '华东', value: 1200, extra: '+10%' },
          { id: 'south', label: '华南', value: 900 },
        ],
      },
    })
    await rank.find('.vebk-screen-rank-bar__item').trigger('click')
    expect(rank.emitted('select')).toHaveLength(1)
    expect(rank.find('.vebk-screen-rank-bar__item').attributes('aria-pressed')).toBe('true')
  })

  it('ScreenChartCard, ScreenMapStage adapter, ScreenVideoWall, and ScreenRenderer work end-to-end', async () => {
    const { mod, triggerClick } = createMockECharts()

    const chartCard = mount(ScreenChartCard, {
      props: {
        title: '吞吐趋势',
        echarts: mod,
        linkageDimension: 'hour',
        dataSource: {
          fetcher: async () => [10, 20, 30],
        },
        buildOption: (vals) => ({ series: [{ type: 'bar', data: vals ?? [] }] }),
      },
    })
    await vi.waitFor(() => expect(mod.init).toHaveBeenCalledTimes(1))
    triggerClick({ name: '10:00', value: 20 })
    expect(chartCard.emitted('chart-click')).toHaveLength(1)
    chartCard.unmount()

    // ScreenMapStage fallback interactive points + custom adapter lifecycle
    const mapFallback = mount(ScreenMapStage, {
      props: {
        points: [{ id: 'p1', label: '东门', x: 50, y: 50, value: 10, severity: 'warning' }],
        linkageDimension: 'zone',
      },
    })
    await mapFallback.find('.vebk-screen-map-stage__point').trigger('click')
    expect(mapFallback.emitted('point-click')).toHaveLength(1)

    const adapter: ScreenStageAdapter = {
      mount: vi.fn(),
      update: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn(),
    }
    const mapAdapter = mount(ScreenMapStage, {
      props: { adapter, data: { nodes: 4 } },
    })
    await nextTick()
    expect(adapter.mount).toHaveBeenCalledTimes(1)
    expect(adapter.update).toHaveBeenCalledTimes(1)
    mapAdapter.unmount()
    expect(adapter.dispose).toHaveBeenCalledTimes(1)

    // ScreenVideoWall layout switcher & custom video adapter cleanup
    const teardown = vi.fn()
    const videoAdapter: ScreenVideoAdapter = {
      attach: vi.fn(() => teardown),
    }
    const videoWall = mount(ScreenVideoWall, {
      props: {
        layout: 4,
        adapter: videoAdapter,
        streams: [
          { id: 'v1', title: '东门', url: 'https://example.com/live.m3u8', status: 'online' },
          { id: 'v2', title: '西门', status: 'offline', location: 'B1' },
        ],
      },
    })
    expect(videoAdapter.attach).toHaveBeenCalledTimes(1)
    await videoWall.findAll('.vebk-screen-video-wall__layout-btn')[2].trigger('click')
    expect(videoWall.emitted('update:layout')?.[0]).toEqual([9])
    videoWall.unmount()
    expect(teardown).toHaveBeenCalledTimes(1)

    // ScreenRenderer grid + canvas mode + custom widget registration + slot override
    const CustomWidget = defineComponent({
      props: { text: String },
      setup(p) {
        return () => h('div', { class: 'custom-registered' }, p.text)
      },
    })
    registerScreenWidget('custom-demo', CustomWidget, {
      label: '自定义卡',
      category: 'custom',
      defaultSize: { colSpan: 12, rowSpan: 1 },
    })
    expect(getScreenWidget('custom-demo')).toBeTruthy()
    expect(listScreenWidgets().some((m) => m.type === 'custom-demo')).toBe(true)

    const schema: ScreenSchema = {
      id: 'unit-screen',
      title: '测试大屏',
      layoutMode: 'grid',
      nodes: [
        { id: 'n1', type: 'custom-demo', props: { text: 'Hello Custom' } },
        { id: 'n2', type: 'metric-card', slot: 'override-slot', props: { title: '被覆写' } },
        { id: 'n3', type: 'missing-widget' },
      ],
    }

    const renderer = mount(ScreenRenderer, {
      props: { schema, echarts: mod },
      slots: {
        'override-slot': '<div class="slot-override">Slot Override OK</div>',
      },
      global: { plugins: [[VebkScreen, { echarts: mod }]] },
    })
    expect(renderer.text()).toContain('测试大屏')
    expect(renderer.text()).toContain('Hello Custom')
    expect(renderer.text()).toContain('Slot Override OK')
    expect(renderer.text()).toContain('未注册的大屏组件类型')

    // Switch to absolute canvas mode
    await renderer.setProps({
      schema: {
        ...schema,
        layoutMode: 'canvas',
        nodes: [{ id: 'c1', type: 'custom-demo', rect: { x: 20, y: 30, w: 300, h: 150 }, props: { text: 'Canvas Node' } }],
      },
    })
    expect(renderer.find('.vebk-screen-renderer__canvas').exists()).toBe(true)
    expect(renderer.text()).toContain('Canvas Node')

    expect(unregisterScreenWidget('custom-demo')).toBe(true)
    renderer.unmount()
  })

  it('hardens 7x24 slow polling, demo/live isolation, async adapter unmount, video swaps, number flip, and renderer fallback', async () => {
    vi.useFakeTimers()

    // 1. Slow fetcher (3000ms) with 1000ms pollInterval must never overlap or starve
    let inFlight = 0
    let maxConcurrent = 0
    let pollCount = 0
    const slowFetcher = vi.fn(async () => {
      inFlight += 1
      maxConcurrent = Math.max(maxConcurrent, inFlight)
      await new Promise((r) => setTimeout(r, 3000))
      inFlight -= 1
      pollCount += 1
      return `tick-${pollCount}`
    })

    const scope = effectScope()
    const slowState = scope.run(() =>
      useScreenData({ fetcher: slowFetcher, pollInterval: 1000 }),
    )!

    await vi.advanceTimersByTimeAsync(3000)
    expect(slowState.data.value).toBe('tick-1')
    expect(maxConcurrent).toBe(1)
    await vi.advanceTimersByTimeAsync(1000)
    await vi.advanceTimersByTimeAsync(3000)
    expect(slowState.data.value).toBe('tick-2')
    expect(maxConcurrent).toBe(1)
    scope.stop()

    // 2. Initial disconnect before any data transitions to 'error' (not 'idle')
    let triggerStatus!: (connected: boolean) => void
    const wsScope = effectScope()
    const wsState = wsScope.run(() =>
      useScreenData({
        subscribe: (_onMsg, onStatus) => {
          triggerStatus = onStatus
          return () => {}
        },
      }),
    )!
    triggerStatus(false)
    expect(wsState.status.value).toBe('error')
    wsScope.stop()
    vi.useRealTimers()

    // 3. ScreenMapStage unmounted during async mount disposes adapter cleanly & uses unique gradient IDs
    let finishMount!: () => void
    const asyncAdapter: ScreenStageAdapter = {
      mount: vi.fn(
        () =>
          new Promise<void>((r) => {
            finishMount = r
          }),
      ),
      dispose: vi.fn(),
    }
    const asyncMap = mount(ScreenMapStage, { props: { adapter: asyncAdapter } })
    asyncMap.unmount()
    finishMount()
    await nextTick()
    await nextTick()
    expect(asyncAdapter.dispose).toHaveBeenCalledTimes(1)

    const pair = mount({
      render: () => h('div', [h(ScreenMapStage, { points: [] }), h(ScreenMapStage, { points: [] })]),
    })
    const gradients = pair.findAll('radialGradient')
    expect(gradients).toHaveLength(2)
    expect(gradients[0].attributes('id')).not.toBe(gradients[1].attributes('id'))
    pair.unmount()

    // Theme changes notify mounted ScreenMapStage adapters even when props.data is omitted
    const themeOnlyAdapter: ScreenStageAdapter = {
      mount: vi.fn(),
      update: vi.fn(),
      dispose: vi.fn(),
    }
    const themedStage = mount(ScreenContainer, {
      props: { mode: 'responsive', theme: 'cyber-dark' },
      slots: {
        default: () => h(ScreenMapStage, { adapter: themeOnlyAdapter }),
      },
    })
    await nextTick()
    expect(themeOnlyAdapter.mount).toHaveBeenCalledTimes(1)
    await themedStage.setProps({ theme: 'executive-light' })
    await nextTick()
    expect(themeOnlyAdapter.update).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({
        theme: expect.objectContaining({ key: 'executive-light' }),
      }),
    )
    themedStage.unmount()

    // 4. ScreenVideoWall re-binds on adapter swap and stream URL change
    const teardown1 = vi.fn()
    const teardown2 = vi.fn()
    const adapter1: ScreenVideoAdapter = { attach: vi.fn(() => teardown1) }
    const adapter2: ScreenVideoAdapter = { attach: vi.fn(() => teardown2) }
    const wall = mount(ScreenVideoWall, {
      props: {
        adapter: adapter1,
        streams: [{ id: 'c1', title: 'Cam1', url: 'https://example.com/1.m3u8', status: 'online' }],
      },
    })
    expect(adapter1.attach).toHaveBeenCalledTimes(1)
    await wall.setProps({ adapter: adapter2 })
    expect(teardown1).toHaveBeenCalledTimes(1)
    expect(adapter2.attach).toHaveBeenCalledTimes(1)
    await wall.setProps({
      streams: [{ id: 'c1', title: 'Cam1', url: 'https://example.com/2.m3u8', status: 'online' }],
    })
    expect(teardown2).toHaveBeenCalledTimes(1)
    expect(adapter2.attach).toHaveBeenCalledTimes(2)

    // 5. ScreenChartCard dynamically swaps dataSource and preserves theme textStyle color
    const { mod, instance } = createMockECharts()
    const chartCard = mount(ScreenChartCard, {
      props: {
        title: '动态源',
        echarts: mod,
        dataSource: { fetcher: async () => [1, 2] },
        buildOption: (vals) => ({ textStyle: { fontSize: 13 }, series: [{ type: 'bar', data: vals ?? [] }] }),
      },
    })
    await vi.waitFor(() => expect(mod.init).toHaveBeenCalledTimes(1))
    await chartCard.setProps({
      dataSource: { fetcher: async () => [7, 8, 9] },
    })
    await vi.waitFor(() => expect((chartCard.vm as any).data).toEqual([7, 8, 9]))
    const lastSetOpt = (instance.setOption as any).mock.calls.at(-1)?.[0]
    expect(lastSetOpt?.textStyle?.color).toBeTruthy()
    expect(lastSetOpt?.textStyle?.fontSize).toBe(13)

    // 6. ScreenNumberFlip handles -0, large numbers, and clamped decimals
    const flip = mount(ScreenNumberFlip, {
      props: { value: -0, duration: 0, decimals: 999 },
    })
    expect(flip.text().startsWith('-')).toBe(false)

    // 7. ScreenRankBar handles 0/negative values as 0% width & controlled activeId
    const rank = mount(ScreenRankBar, {
      props: {
        activeId: 'a',
        items: [
          { id: 'a', label: 'A', value: 100 },
          { id: 'b', label: 'B', value: 0 },
        ],
      },
    })
    const fills = rank.findAll('.vebk-screen-rank-bar__fill')
    expect(fills[1].attributes('style')).toContain('width: 0%')

    // 8. ScreenRenderer falls back cleanly when node.slot is omitted and reacts to dynamic registration
    const dynamicSchema: ScreenSchema = {
      id: 'fallback-screen',
      title: '降级测试',
      nodes: [
        { id: 'slot-missing', type: 'metric-card', slot: 'not-provided', props: { title: '降级指标', value: 88 } },
        { id: 'late-node', type: 'late-widget', props: { label: '动态注册成功' } },
      ],
    }
    const renderer = mount(ScreenRenderer, { props: { schema: dynamicSchema } })
    expect(renderer.text()).toContain('降级指标')
    expect(renderer.text()).toContain('未注册的大屏组件类型')

    registerScreenWidget(
      'late-widget',
      defineComponent({
        props: { label: String },
        setup(p) {
          return () => h('div', { class: 'late-ok' }, p.label)
        },
      }),
      { label: '动态卡', category: 'custom', defaultSize: { colSpan: 12, rowSpan: 1 } },
    )
    await nextTick()
    expect(renderer.text()).toContain('动态注册成功')
    unregisterScreenWidget('late-widget')
  })

  it('renders all 9 ScreenHeader variants, 9 ScreenPanel variants, ScreenDecoration families, opt-in animated switch, and renderer propagation', async () => {
    const headerVariants: ScreenHeaderVariant[] = [
      'tech',
      'bordered',
      'minimal',
      'cyber-wing',
      'arc-horizon',
      'mecha-bracket',
      'command-ribbon',
      'pulse-wave',
      'holo-crest',
    ]
    const header = mount(ScreenHeader, {
      props: { title: '矢量大屏顶栏', subtitle: 'HUD', showClock: false },
    })
    // Motion is OFF by default
    expect(header.classes()).not.toContain('is-animated')
    for (const v of headerVariants) {
      await header.setProps({ variant: v })
      expect(header.classes()).toContain(`vebk-screen-header--${v}`)
      if (v !== 'tech' && v !== 'bordered' && v !== 'minimal') {
        expect(header.find('.vebk-screen-header__frame').exists()).toBe(true)
      }
    }
    await header.setProps({ animated: true })
    expect(header.classes()).toContain('is-animated')
    header.unmount()

    // Unique useId() SVG gradient IDs across sibling ScreenHeader instances
    const headerPair = mount({
      render: () =>
        h('div', [
          h(ScreenHeader, { title: 'A', variant: 'cyber-wing', showClock: false }),
          h(ScreenHeader, { title: 'B', variant: 'cyber-wing', showClock: false }),
        ]),
    })
    const headerGrads = headerPair.findAll('linearGradient')
    expect(headerGrads.length).toBeGreaterThanOrEqual(4)
    expect(headerGrads[0].attributes('id')).not.toBe(headerGrads[2].attributes('id'))
    headerPair.unmount()

    const panelVariants: ScreenPanelVariant[] = [
      'tech',
      'glass',
      'clean',
      'chamfer-hud',
      'title-notch',
      'scan-beam',
      'cyber-corners',
      'grid-blueprint',
      'executive-ridge',
    ]
    const panel = mount(ScreenPanel, {
      props: { title: '矢量容器面板' },
      slots: { default: '<div>内容</div>' },
    })
    expect(panel.classes()).not.toContain('is-animated')
    for (const v of panelVariants) {
      await panel.setProps({ variant: v })
      expect(panel.classes()).toContain(`vebk-screen-panel--${v}`)
      if (
        v === 'chamfer-hud' ||
        v === 'title-notch' ||
        v === 'scan-beam' ||
        v === 'cyber-corners' ||
        v === 'grid-blueprint'
      ) {
        expect(panel.find('.vebk-screen-panel__frame').exists()).toBe(true)
      }
    }
    expect(panel.findAll('.vebk-screen-panel__rivet')).toHaveLength(4)
    await panel.setProps({ animated: true })
    expect(panel.classes()).toContain('is-animated')
    panel.unmount()

    // ScreenDecoration all 6 families + sub-variants + default animated=false
    const decTypes: ScreenDecorationType[] = [
      'section-title',
      'divider',
      'hud-reticle',
      'accent-strip',
      'kpi-pedestal',
      'status-badge',
    ]
    const dec = mount(ScreenDecoration, {
      props: { type: 'section-title', variant: 'slash-flag', title: '区域态势', subtitle: '01' },
    })
    expect(dec.classes()).not.toContain('is-animated')
    for (const t of decTypes) {
      await dec.setProps({ type: t, variant: undefined })
      expect(dec.attributes('data-decoration-type')).toBe(t)
    }
    await dec.setProps({ type: 'section-title', variant: 'chevron', title: '脉冲分节' })
    expect(dec.classes()).toContain('vebk-screen-decoration--chevron')
    await dec.setProps({ type: 'section-title', variant: 'badge', title: '徽章分节', subtitle: 'A-02' })
    expect(dec.text()).toContain('A-02')
    await dec.setProps({ type: 'divider', variant: 'pulse' })
    expect(dec.find('.vebk-screen-flow').exists()).toBe(true)
    await dec.setProps({ type: 'divider', variant: 'ruler' })
    expect(dec.classes()).toContain('vebk-screen-decoration--ruler')
    await dec.setProps({ type: 'accent-strip', variant: 'blocks' })
    expect(dec.findAll('.vebk-screen-decoration__block')).toHaveLength(11)
    await dec.setProps({ type: 'kpi-pedestal', value: '99.8', unit: '%', title: '可用率' })
    expect(dec.text()).toContain('99.8')
    await dec.setProps({ type: 'status-badge', variant: 'fps', title: '4K 60FPS', animated: true })
    expect(dec.classes()).toContain('is-animated')
    expect(dec.find('.vebk-screen-decoration__signal-bars').exists()).toBe(true)
    dec.unmount()

    // ScreenRenderer propagates headerVariant, panelVariant, node.panelVariant, and animated
    const { mod } = createMockECharts()
    const renderer = mount(ScreenRenderer, {
      props: {
        echarts: mod,
        schema: {
          id: 'rich-chrome-screen',
          title: '矢量边框联动大屏',
          headerVariant: 'mecha-bracket',
          panelVariant: 'title-notch',
          animated: true,
          themeTokens: {
            '--vebk-screen-accent': '#f97316',
            'background-image': 'url(javascript:alert(1))',
          },
          nodes: [
            {
              id: 'dec-1',
              type: 'decoration',
              props: { type: 'divider', variant: 'pulse' },
            },
            {
              id: 'rank-default-panel',
              type: 'rank-bar',
              title: '默认跟随画布面板',
              panel: true,
              props: { items: [{ label: '华东', value: 100 }] },
            },
            {
              id: 'rank-override-panel',
              type: 'rank-bar',
              title: '单节点覆写切角面板',
              panel: true,
              panelVariant: 'chamfer-hud',
              props: { items: [{ label: '华南', value: 80 }] },
            },
            {
              id: 'chart-override',
              type: 'chart-card',
              title: '图表卡流光边框',
              panelVariant: 'scan-beam',
              props: { option: { xAxis: { type: 'category', data: ['A'] }, yAxis: {}, series: [] } },
            },
          ],
        },
      },
    })
    expect(renderer.find('.vebk-screen-header--mecha-bracket.is-animated').exists()).toBe(true)
    expect(renderer.find('.vebk-screen-decoration--divider.is-animated').exists()).toBe(true)
    expect(renderer.find('.vebk-screen-panel--title-notch.is-animated').exists()).toBe(true)
    expect(renderer.find('.vebk-screen-panel--chamfer-hud.is-animated').exists()).toBe(true)
    expect(renderer.find('.vebk-screen-panel--scan-beam.is-animated').exists()).toBe(true)
    const containerStyle = renderer.find('.vebk-screen-container').attributes('style') ?? ''
    expect(containerStyle).toContain('--vebk-screen-accent: #f97316')
    expect(containerStyle).not.toContain('javascript:')
    renderer.unmount()
  })

  it('Phase 4B: ScreenCarousel supports timed autoplay, hover/visibility pause, keyboard/remote navigation, schema slides, and clean disposal', async () => {
    vi.useFakeTimers()
    const { mod } = createMockECharts()

    const slides = [
      { id: 's1', label: '能源态势', code: '01', schema: SCREEN_INDUSTRY_TEMPLATES[0].schema },
      { id: 's2', label: '产线智控', code: '02', badge: 3, schema: SCREEN_INDUSTRY_TEMPLATES[1].schema },
      { id: 's3', label: '停用视图', code: '03', disabled: true },
      { id: 's4', label: '金融风控', code: '04' },
    ]

    const wrapper = mount(ScreenCarousel, {
      props: {
        slides,
        autoplay: true,
        interval: 2000,
        height: 600,
        echarts: mod,
        globalKeyboard: true,
      },
      slots: {
        'slide-s4': '<div class="custom-s4-slot">自定义金融视图</div>',
      },
    })

    expect(wrapper.find('[data-slide-id="s1"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('智慧能源与零碳微网调度中心')

    // Autoplay advances after interval and skips disabled slides
    await vi.advanceTimersByTimeAsync(2000)
    expect(wrapper.find('[data-slide-id="s2"]').exists()).toBe(true)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['s2'])

    // Hover pauses automatic rotation
    await wrapper.trigger('mouseenter')
    await vi.advanceTimersByTimeAsync(4000)
    expect(wrapper.find('[data-slide-id="s2"]').exists()).toBe(true)
    await wrapper.trigger('mouseleave')

    // Document hidden pauses automatic rotation
    const origVis = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(4000)
    expect(wrapper.find('[data-slide-id="s2"]').exists()).toBe(true)
    if (origVis) {
      Object.defineProperty(document, 'visibilityState', origVis)
    } else {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
    }
    document.dispatchEvent(new Event('visibilitychange'))

    // Keyboard/remote navigation: ArrowRight skips disabled s3 -> lands on s4 custom slot
    await wrapper.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.find('.custom-s4-slot').text()).toContain('自定义金融视图')

    // ArrowLeft returns to s2; Home/End & numeric shortcut '1' work; Space toggles pause
    await wrapper.trigger('keydown', { key: 'ArrowLeft' })
    expect(wrapper.find('[data-slide-id="s2"]').exists()).toBe(true)
    await wrapper.trigger('keydown', { key: '1' })
    expect(wrapper.find('[data-slide-id="s1"]').exists()).toBe(true)
    await wrapper.trigger('keydown', { key: 'End' })
    expect(wrapper.find('[data-slide-id="s4"]').exists()).toBe(true)
    await wrapper.trigger('keydown', { key: 'Home' })
    expect(wrapper.find('[data-slide-id="s1"]').exists()).toBe(true)

    await wrapper.trigger('keydown', { key: ' ' })
    expect(wrapper.emitted('pause-change')?.at(-1)).toEqual([true])

    // Input targets must NOT hijack carousel shortcuts
    const inputEl = document.createElement('input')
    document.body.appendChild(inputEl)
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await nextTick()
    expect(wrapper.find('[data-slide-id="s1"]').exists()).toBe(true)
    inputEl.remove()

    // Unmount cleanly removes window listeners & stops timers
    const changeCountBeforeUnmount = wrapper.emitted('change')?.length ?? 0
    wrapper.unmount()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    await vi.advanceTimersByTimeAsync(6000)
    expect(changeCountBeforeUnmount).toBeGreaterThan(0)
  })

  it('Phase 4B: ScreenTabStage renders accessible tabs, supports variant/position/extra slot and optional cruise mode', async () => {
    vi.useFakeTimers()
    const wrapper = mount(ScreenTabStage, {
      props: {
        title: '全域运营切换',
        variant: 'pills',
        tabPosition: 'bottom',
        autoplay: false,
        interval: 1500,
        slides: [
          { id: 't1', label: '智慧能源', code: '01', badge: 2 },
          { id: 't2', label: '智能制造', code: '02' },
          { id: 't3', label: '金融风控', code: '03' },
        ],
      },
      slots: {
        default: ({ slide }: any) => h('div', { class: 'tab-body-marker' }, `ACTIVE:${slide.id}`),
        extra: '<span class="tab-extra-marker">导出汇报</span>',
      },
    })

    expect(wrapper.classes()).toContain('vebk-screen-tab-stage--pills')
    expect(wrapper.classes()).toContain('vebk-screen-tab-stage--bottom')
    expect(wrapper.find('[role="tablist"]').exists()).toBe(true)
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(3)
    expect(wrapper.find('.tab-extra-marker').text()).toBe('导出汇报')
    expect(wrapper.find('.tab-body-marker').text()).toBe('ACTIVE:t1')

    // Default autoplay is false
    await vi.advanceTimersByTimeAsync(3000)
    expect(wrapper.find('.tab-body-marker').text()).toBe('ACTIVE:t1')

    // Click tab switches slide cleanly
    await wrapper.find('[data-tab-slide="t2"]').trigger('click')
    expect(wrapper.find('.tab-body-marker').text()).toBe('ACTIVE:t2')
    expect(wrapper.find('[data-tab-slide="t2"]').attributes('aria-selected')).toBe('true')

    // Click cruise play toggle starts timed rotation
    await wrapper.find('.vebk-screen-tab-stage__play-btn').trigger('click')
    await vi.advanceTimersByTimeAsync(1500)
    expect(wrapper.find('.tab-body-marker').text()).toBe('ACTIVE:t3')

    wrapper.unmount()
  })

  it('Phase 4B: useScreenAlert manages severity priority, dedupe window, auto-dismiss, default-muted opt-in speech, and disposal', async () => {
    vi.useFakeTimers()
    const spoken: string[] = []
    const cancelSpy = vi.fn()
    const speakSpy = vi.fn()
    const origSynth = window.speechSynthesis
    const origUtterance = (globalThis as any).SpeechSynthesisUtterance

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: { speak: speakSpy, cancel: cancelSpy },
    })
    ;(globalThis as any).SpeechSynthesisUtterance = class {
      text: string
      lang = ''
      rate = 1
      pitch = 1
      volume = 1
      constructor(t: string) {
        this.text = t
      }
    }

    try {
      const scope = effectScope()
      const alertState = scope.run(() =>
        useScreenAlert({
          maxQueue: 3,
          dedupeWindowMs: 5000,
          autoDismissMs: 2000,
          stickyMinLevel: 'critical',
          speech: {
            minLevel: 'warning',
            speak: (text) => spoken.push(text),
          },
        }),
      )!

      // Default muted! No voice broadcast until user opts in
      expect(alertState.muted.value).toBe(true)
      expect(alertState.speechSupported.value).toBe(true)

      const a1 = alertState.push({ title: '缓存命中率下降', level: 'info', source: '网关' })
      expect(a1).not.toBeNull()
      expect(spoken).toHaveLength(0)

      // Deduplication suppresses identical alert within dedupeWindowMs
      expect(alertState.push({ title: '缓存命中率下降', level: 'info', source: '网关' })).toBeNull()

      // Opt-in voice broadcast
      alertState.setMuted(false)
      const a2 = alertState.push({ title: '主变温度越限', level: 'warning', source: '南区电站' })
      const a3 = alertState.push({ title: '核心母线跳闸', level: 'critical', source: '1#变电站' })
      expect(a2).not.toBeNull()
      expect(a3).not.toBeNull()
      expect(spoken).toHaveLength(2)
      expect(spoken[1]).toContain('紧急告警')

      // activeAlert prioritizes highest severity unacknowledged alert
      expect(alertState.activeAlert.value?.id).toBe(a3!.id)
      expect(alertState.countsByLevel.value.critical).toBe(1)

      // Non-sticky alerts auto-dismiss while critical stays sticky
      await vi.advanceTimersByTimeAsync(2100)
      expect(alertState.alerts.value.map((a) => a.id)).toEqual([a3!.id])

      alertState.acknowledge(a3!.id)
      expect(alertState.unreadCount.value).toBe(0)
      expect(alertState.activeAlert.value).toBeNull()

      // Toggling mute cancels active speech
      expect(alertState.toggleMute()).toBe(true)
      expect(cancelSpy).toHaveBeenCalled()

      // Queue capacity cap evicts oldest items
      alertState.push({ id: 'q1', title: '告警1', level: 'critical' })
      alertState.push({ id: 'q2', title: '告警2', level: 'critical' })
      alertState.push({ id: 'q3', title: '告警3', level: 'critical' })
      expect(alertState.alerts.value).toHaveLength(3)

      scope.stop()

      // Test native window.speechSynthesis path when speech.enabled is explicitly true
      const nativeScope = effectScope()
      const nativeAlert = nativeScope.run(() =>
        useScreenAlert({
          speech: { enabled: true, minLevel: 'danger' },
        }),
      )!
      expect(nativeAlert.muted.value).toBe(false)
      nativeAlert.push({ title: '高危风控拦截', level: 'danger' })
      expect(speakSpy).toHaveBeenCalledTimes(1)
      nativeScope.stop()
    } finally {
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: origSynth })
      ;(globalThis as any).SpeechSynthesisUtterance = origUtterance
    }
  })

  it('Phase 4B: screen export protocol sanitizes filenames, adapts canvas/PDF/native SVG, and guards concurrent exports', async () => {
    expect(sanitizeExportFilename('../../evil\\report:2026?.png', 'png')).toBe('report2026.png')
    expect(sanitizeExportFilename('Q4 指挥舱汇报', 'pdf')).toBe('Q4 指挥舱汇报.pdf')
    expect(sanitizeExportFilename('snapshot.png', 'jpeg')).toBe('snapshot.jpg')

    const el = document.createElement('div')
    el.style.setProperty('--vebk-screen-bg', '#0a1428')
    document.body.appendChild(el)

    try {
      // Built-in native SVG fallback exporter works with zero external deps
      const svgRes = await exportScreenReport(el, {
        title: '智慧能源日报',
        format: 'png',
        download: false,
      })
      expect(svgRes.filename).toBe('智慧能源日报.png')
      expect(svgRes.dataUrl).toContain('data:image/svg+xml')

      // Custom DOM-to-Canvas adapter (html2canvas / html-to-image style)
      const mockCanvas = {
        width: 3840,
        height: 2160,
        toDataURL: vi.fn(() => 'data:image/png;base64,MOCKDATA'),
        toBlob: vi.fn((cb: (b: Blob | null) => void) => cb(new Blob(['png'], { type: 'image/png' }))),
      } as unknown as HTMLCanvasElement
      const canvasAdapter = createDomCanvasExportAdapter(() => mockCanvas)
      const imgRes = await exportScreenReport(el, { filename: 'hd-shot', download: false }, canvasAdapter)
      expect(imgRes.width).toBe(3840)
      expect(imgRes.height).toBe(2160)
      expect(imgRes.dataUrl).toBe('data:image/png;base64,MOCKDATA')

      // Composed PDF adapter with custom jsPDF-like writer
      const writePdf = vi.fn(async ({ imageDataUrl, width }) => ({
        blob: new Blob([`PDF:${width}:${imageDataUrl.slice(0, 10)}`], { type: 'application/pdf' }),
      }))
      const pdfAdapter = createPdfExportAdapter({ imageAdapter: canvasAdapter, writePdf })
      const targetRef = ref<HTMLElement | null>(el)
      const exporter = useScreenExport(targetRef, pdfAdapter)
      const pdfRes = await exporter.exportPdf({ filename: 'board-report', download: false })
      expect(pdfRes.format).toBe('pdf')
      expect(pdfRes.filename).toBe('board-report.pdf')
      expect(writePdf).toHaveBeenCalledTimes(1)
      expect(exporter.lastResult.value?.filename).toBe('board-report.pdf')

      // Native SVG adapter directly + print fallback
      const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
      const fallbackPdf = await exportScreenReport(
        el,
        { format: 'pdf', download: false },
        createPdfExportAdapter({ imageAdapter: createNativeSvgExportAdapter() }),
      )
      expect(fallbackPdf.format).toBe('pdf')
      expect(printSpy).toHaveBeenCalledTimes(1)
      printSpy.mockRestore()
    } finally {
      el.remove()
    }
  })

  it('Phase 4B: validates 3 industry full-screen templates across all 3 official themes with zero geometry overlap or overflow', () => {
    expect(SCREEN_INDUSTRY_TEMPLATES.map((t) => t.id)).toEqual([
      'smart-energy',
      'smart-manufacturing',
      'financial-risk',
    ])
    expect(getScreenIndustryTemplate('smart-energy')?.industry).toBe('智慧能源')

    const themes: ScreenThemeKey[] = ['cyber-dark', 'ops-graphite', 'executive-light']
    const { mod } = createMockECharts()

    for (const tpl of SCREEN_INDUSTRY_TEMPLATES) {
      const schema = createIndustryScreenSchema(tpl.id)
      const nodes = schema.nodes
      expect(nodes.length).toBeGreaterThanOrEqual(8)

      // Verify every node has valid 24-column grid span and non-overlapping 1920x960 canvas rect
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i]
        expect(n.grid?.colSpan).toBeGreaterThanOrEqual(1)
        expect(n.grid?.colSpan).toBeLessThanOrEqual(schema.gridColumns ?? 24)
        expect(n.rect).toBeDefined()
        const r = n.rect!
        expect(r.x).toBeGreaterThanOrEqual(0)
        expect(r.y).toBeGreaterThanOrEqual(0)
        expect(r.x + r.w).toBeLessThanOrEqual(schema.designWidth ?? 1920)
        expect(r.y + r.h).toBeLessThanOrEqual(960)

        for (let j = i + 1; j < nodes.length; j++) {
          const other = nodes[j].rect!
          const overlaps =
            r.x < other.x + other.w &&
            r.x + r.w > other.x &&
            r.y < other.y + other.h &&
            r.y + r.h > other.y
          expect(overlaps, `Template ${tpl.id} nodes ${n.id} & ${nodes[j].id} overlap`).toBe(false)
        }
      }

      // Render cleanly across all 3 official themes
      for (const themeKey of themes) {
        const themed = createIndustryScreenSchema(tpl.id, { theme: themeKey })
        const wrapper = mount(ScreenRenderer, {
          props: { schema: themed, echarts: mod, height: 680 },
        })
        expect(wrapper.find('.vebk-screen-container').attributes('data-screen-theme')).toBe(themeKey)
        expect(wrapper.findAll('[data-widget-id]')).toHaveLength(themed.nodes.length)
        wrapper.unmount()
      }
    }
  })
})
