import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import type { EChartsLikeInstance, EChartsLikeModule } from '@vebk/charts'
import VebkScreen, {
  computeScaleFactors,
  getScreenWidget,
  listScreenWidgets,
  registerScreenWidget,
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
  ScreenVideoWall,
  unregisterScreenWidget,
  useScreenData,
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
})
