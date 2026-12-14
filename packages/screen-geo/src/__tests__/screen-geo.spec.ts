import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { ScreenContainer, ScreenMapStage, VEBK_SCREEN_THEMES } from '@vebk/screen'
import {
  computeGeoBounds,
  createAMapAdapter,
  createAntiScaleCoordinatePicker,
  createEChartsGeoAdapter,
  createMapLibreAdapter,
  createOfflineGeoAdapter,
  projectGeoToLocal,
  resolveGeoThemeTokens,
  unprojectLocalToGeo,
} from '../index'
import type { GeoMarkerPoint, GeoStageContext, GeoStageData } from '../index'

const SAMPLE_POINTS: GeoMarkerPoint[] = [
  { id: 'sh', label: '上海节点', coord: [121.4737, 31.2304], value: 98, severity: 'normal' },
  { id: 'bj', label: '北京节点', coord: [116.4074, 39.9042], value: 76, severity: 'warning' },
  { id: 'sz', label: '深圳节点', coord: [114.0579, 22.5431], value: 12, severity: 'critical' },
]

const SAMPLE_DATA: GeoStageData = {
  points: SAMPLE_POINTS,
  lines: [{ from: [121.4737, 31.2304], to: [116.4074, 39.9042], fromName: '上海', toName: '北京' }],
  center: [118.5, 32.0],
  zoom: 4,
}

function createMockContext(themeKey = 'cyber-dark'): {
  ctx: GeoStageContext
  emitDrill: ReturnType<typeof vi.fn>
} {
  const emitDrill = vi.fn()
  const ctx: GeoStageContext = {
    scale: {
      scaleX: ref(0.5),
      scaleY: ref(0.5),
      toCanvasPoint: (cx, cy) => ({ x: cx * 2, y: cy * 2 }),
    },
    theme: {
      key: themeKey,
      accent: '#38bdf8',
      border: 'rgba(56,189,248,0.3)',
      panelBg: '#0f172a',
      textPrimary: '#f8fafc',
      textSecondary: '#94a3b8',
    },
    linkage: {
      demoMode: ref(false),
      emitDrill,
    },
  }
  return { ctx, emitDrill }
}

describe('@vebk/screen-geo', () => {
  it('normalizes anti-scale coordinates accurately under CSS-scaled ScreenContainer', () => {
    const el = document.createElement('div')
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      top: 50,
      width: 400,
      height: 200,
      right: 500,
      bottom: 250,
      x: 100,
      y: 50,
      toJSON: () => ({}),
    })

    const { ctx } = createMockContext()
    const picker = createAntiScaleCoordinatePicker(el, ctx.scale)
    const picked = picker.pickFromClientPoint(200, 100)

    // (200 - 100) / 0.5 = 200, (100 - 50) / 0.5 = 100
    expect(picked.localX).toBe(200)
    expect(picked.localY).toBe(100)
    expect(picked.canvasX).toBe(400)
    expect(picked.canvasY).toBe(200)
    expect(picked.scaleX).toBe(0.5)

    // Bounds projection round-trip
    const bounds = computeGeoBounds(SAMPLE_POINTS)
    const pt = projectGeoToLocal(SAMPLE_POINTS[0].coord, bounds, 640, 360)
    const restored = unprojectLocalToGeo(pt.x, pt.y, bounds, 640, 360)
    expect(Math.abs(restored[0] - SAMPLE_POINTS[0].coord[0])).toBeLessThan(0.05)
    expect(Math.abs(restored[1] - SAMPLE_POINTS[0].coord[1])).toBeLessThan(0.05)
  })

  it('mounts createOfflineGeoAdapter inside ScreenMapStage with click drill linkage and anti-scale picking', async () => {
    const clicked: string[] = []
    const mapPicks: Array<[number, number] | undefined> = []

    const adapter = createOfflineGeoAdapter({
      initialData: SAMPLE_DATA,
      linkageDimension: 'region',
      sourceId: 'ioc-geo',
      onPointClick: (pt) => clicked.push(pt.id),
      onMapPick: (pick) => mapPicks.push(pick.coord),
    })

    const wrapper = mount(ScreenContainer, {
      props: { mode: 'responsive', theme: 'cyber-dark' },
      slots: {
        default: () =>
          mount(ScreenMapStage, {
            props: { title: '离线态势图', adapter, data: SAMPLE_DATA, height: 320 },
          }).element,
      },
    })
    wrapper.unmount()

    // Direct ScreenMapStage integration with ScreenContainer provider
    const stageWrapper = mount({
      components: { ScreenContainer, ScreenMapStage },
      setup() {
        return { adapter, data: SAMPLE_DATA }
      },
      template: `
        <ScreenContainer mode="responsive" theme="cyber-dark">
          <ScreenMapStage title="园区地图" :adapter="adapter" :data="data" :height="320" />
        </ScreenContainer>
      `,
    })

    await nextTick()
    await vi.waitFor(() => {
      expect(stageWrapper.find('[data-vebk-geo-mode="offline-svg"]').exists()).toBe(true)
    })

    expect(stageWrapper.findAll('[data-geo-point-id]')).toHaveLength(3)

    // Click Shanghai marker -> triggers onPointClick & linkage drill
    const shNode = stageWrapper.find('[data-geo-point-id="sh"]')
    await shNode.trigger('click')
    expect(clicked).toEqual(['sh'])

    // Click map background -> triggers anti-scale onMapPick with projected lng/lat
    await stageWrapper.find('[data-vebk-geo-mode="offline-svg"]').trigger('click', {
      clientX: 120,
      clientY: 80,
    })
    expect(mapPicks.length).toBe(1)
    expect(mapPicks[0]).toHaveLength(2)

    stageWrapper.unmount()
  })

  it('createEChartsGeoAdapter registers GeoJSON, syncs options, handles click/pick, and falls back offline', async () => {
    const clickHandlers: Array<(params: any) => void> = []
    const mockInst = {
      setOption: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn(),
      isDisposed: vi.fn(() => false),
      on: vi.fn((ev: string, fn: (p: any) => void) => {
        if (ev === 'click') clickHandlers.push(fn)
      }),
      convertFromPixel: vi.fn(() => [121.47, 31.23]),
    }
    const mockECharts = {
      init: vi.fn(() => mockInst),
      registerMap: vi.fn(),
      getMap: vi.fn(() => null),
    }

    const { ctx, emitDrill } = createMockContext()
    const pickedCoords: Array<[number, number] | undefined> = []
    const adapter = createEChartsGeoAdapter({
      echarts: mockECharts,
      mapName: 'china-ioc',
      geoJson: { type: 'FeatureCollection', features: [] },
      initialData: SAMPLE_DATA,
      linkageDimension: 'city',
      onMapPick: (p) => pickedCoords.push(p.coord),
    })

    const container = document.createElement('div')
    await adapter.mount(container, ctx)

    expect(mockECharts.registerMap).toHaveBeenCalledWith('china-ioc', {
      type: 'FeatureCollection',
      features: [],
    })
    expect(mockECharts.init).toHaveBeenCalledWith(container, 'dark', { renderer: 'canvas' })
    expect(mockInst.setOption).toHaveBeenCalledTimes(1)

    // Marker click emits linkage drill
    clickHandlers[0]?.({ data: { _point: SAMPLE_POINTS[0] } })
    expect(emitDrill).toHaveBeenCalledWith({
      sourceId: 'screen-geo-adapter',
      dimension: 'city',
      value: 'sh',
      label: '上海节点',
    })

    // Container click converts anti-scaled pixel -> geo coord
    container.dispatchEvent(new MouseEvent('click', { clientX: 50, clientY: 50 }))
    expect(pickedCoords[0]).toEqual([121.47, 31.23])

    adapter.resize?.()
    expect(mockInst.resize).toHaveBeenCalledTimes(1)

    adapter.dispose?.()
    expect(mockInst.dispose).toHaveBeenCalledTimes(1)

    // Offline fallback when map GeoJSON is missing
    const fallbackEl = document.createElement('div')
    const fallbackAdapter = createEChartsGeoAdapter({
      echarts: { init: vi.fn(() => mockInst), getMap: () => null },
      initialData: SAMPLE_DATA,
    })
    await fallbackAdapter.mount(fallbackEl, ctx)
    expect(fallbackEl.querySelector('[data-vebk-geo-mode="offline-svg"]')).toBeTruthy()
    fallbackAdapter.dispose?.()
  })

  it('createMapLibreAdapter mounts Map/Markers with anti-scale picking and gracefully falls back offline', async () => {
    const markerRemovals = vi.fn()
    const mapMock = {
      resize: vi.fn(),
      remove: vi.fn(),
      unproject: vi.fn(() => ({ lng: 121.5, lat: 31.2 })),
      setCenter: vi.fn(),
      setZoom: vi.fn(),
    }
    const createdMarkerEls: HTMLElement[] = []

    const mockMapLibre = {
      Map: vi.fn(() => mapMock),
      Marker: vi.fn((opts?: Record<string, unknown>) => {
        if (opts?.element instanceof HTMLElement) createdMarkerEls.push(opts.element)
        return {
          setLngLat: vi.fn().mockReturnThis(),
          addTo: vi.fn().mockReturnThis(),
          remove: markerRemovals,
        }
      }),
    }

    const { ctx, emitDrill } = createMockContext()
    const picked: Array<[number, number] | undefined> = []
    const adapter = createMapLibreAdapter({
      maplibre: mockMapLibre,
      initialData: SAMPLE_DATA,
      linkageDimension: 'zone',
      onMapPick: (p) => picked.push(p.coord),
    })

    const container = document.createElement('div')
    await adapter.mount(container, ctx)
    expect(mockMapLibre.Map).toHaveBeenCalledTimes(1)
    expect(createdMarkerEls).toHaveLength(3)

    // Clicking first DOM marker triggers drill linkage
    createdMarkerEls[0].click()
    expect(emitDrill).toHaveBeenCalledWith(expect.objectContaining({ dimension: 'zone', value: 'sh' }))

    // Container click runs unproject on anti-scaled local coords
    container.dispatchEvent(new MouseEvent('click', { clientX: 40, clientY: 60 }))
    expect(picked[0]).toEqual([121.5, 31.2])

    // Update replaces markers & updates camera
    adapter.update?.({ points: [SAMPLE_POINTS[1]], center: [116.4, 39.9], zoom: 6 }, ctx)
    expect(markerRemovals).toHaveBeenCalledTimes(3)
    expect(mapMock.setCenter).toHaveBeenCalledWith([116.4, 39.9])
    expect(mapMock.setZoom).toHaveBeenCalledWith(6)

    adapter.resize?.()
    expect(mapMock.resize).toHaveBeenCalledTimes(1)

    adapter.dispose?.()
    expect(mapMock.remove).toHaveBeenCalledTimes(1)

    // Offline fallback when maplibre-gl is not installed
    const offlineContainer = document.createElement('div')
    const offlineAdapter = createMapLibreAdapter({ initialData: SAMPLE_DATA })
    await offlineAdapter.mount(offlineContainer, ctx)
    expect(offlineContainer.querySelector('[data-vebk-geo-mode="offline-svg"]')).toBeTruthy()
    offlineAdapter.dispose?.()
  })

  it('createAMapAdapter loads via loader, syncs light/dark styles, creates overlays, and falls back without key', async () => {
    const markerClicks: Array<() => void> = []
    const mapInst = {
      add: vi.fn(),
      remove: vi.fn(),
      resize: vi.fn(),
      destroy: vi.fn(),
      setMapStyle: vi.fn(),
      setCenter: vi.fn(),
      setZoom: vi.fn(),
      containerToLngLat: vi.fn(() => ({ getLng: () => 116.41, getLat: () => 39.91 })),
    }
    const mockAMap = {
      Map: vi.fn(() => mapInst),
      Marker: vi.fn(() => ({
        on: vi.fn((ev: string, fn: (event: any) => void) => {
          if (ev === 'click') markerClicks.push(() => fn({}))
        }),
      })),
      Polyline: vi.fn(() => ({})),
      Pixel: vi.fn((x: number, y: number) => ({ x, y })),
    }
    const loader = { load: vi.fn(async () => mockAMap) }

    const { ctx, emitDrill } = createMockContext('cyber-dark')
    const picked: Array<[number, number] | undefined> = []
    const adapter = createAMapAdapter({
      key: 'test-amap-key',
      securityJsCode: 'test-secret',
      loader,
      initialData: SAMPLE_DATA,
      linkageDimension: 'site',
      onMapPick: (p) => picked.push(p.coord),
    })

    const container = document.createElement('div')
    await adapter.mount(container, ctx)
    expect(loader.load).toHaveBeenCalledWith(expect.objectContaining({ key: 'test-amap-key' }))
    expect(mockAMap.Map).toHaveBeenCalledWith(
      container,
      expect.objectContaining({ mapStyle: 'amap://styles/darkblue' }),
    )
    expect(mapInst.add).toHaveBeenCalledTimes(1)

    // Trigger marker click -> drill linkage
    markerClicks[0]?.()
    expect(emitDrill).toHaveBeenCalledWith(expect.objectContaining({ dimension: 'site', value: 'sh' }))

    // Container click -> containerToLngLat with anti-scaled pixel
    container.dispatchEvent(new MouseEvent('click', { clientX: 80, clientY: 40 }))
    expect(picked[0]).toEqual([116.41, 39.91])

    // Update theme to executive-light -> auto switches mapStyle to normal
    const { ctx: lightCtx } = createMockContext('executive-light')
    adapter.update?.({ points: [SAMPLE_POINTS[0]] }, lightCtx)
    expect(mapInst.setMapStyle).toHaveBeenCalledWith('amap://styles/normal')

    adapter.resize?.()
    expect(mapInst.resize).toHaveBeenCalledTimes(1)
    adapter.dispose?.()
    expect(mapInst.destroy).toHaveBeenCalledTimes(1)

    // Without key -> offline SVG fallback
    const offlineEl = document.createElement('div')
    const noKeyAdapter = createAMapAdapter({ initialData: SAMPLE_DATA })
    await noKeyAdapter.mount(offlineEl, ctx)
    expect(offlineEl.querySelector('[data-vebk-geo-mode="offline-svg"]')).toBeTruthy()
    noKeyAdapter.dispose?.()
  })

  it('resolves real @vebk/screen ScreenThemeConfig tokens across all 4 geo adapters and reacts to theme switching (P1-04)', async () => {
    const opsTheme = VEBK_SCREEN_THEMES['ops-graphite']
    const lightTheme = VEBK_SCREEN_THEMES['executive-light']

    expect(resolveGeoThemeTokens(opsTheme)).toMatchObject({
      key: 'ops-graphite',
      isDark: true,
      accent: '#10b981',
      bg: '#0d1117',
    })
    expect(resolveGeoThemeTokens(lightTheme)).toMatchObject({
      key: 'executive-light',
      isDark: false,
      accent: '#2563eb',
      bg: '#f1f5f9',
      textPrimary: '#0f172a',
    })

    // 1. Offline SVG adapter mounted inside ScreenContainer without :data reacts to live theme switch
    const activeTheme = ref<'ops-graphite' | 'executive-light'>('ops-graphite')
    const offlineAdapter = createOfflineGeoAdapter({ initialData: SAMPLE_DATA })
    const liveStage = mount({
      components: { ScreenContainer, ScreenMapStage },
      setup() {
        return { activeTheme, offlineAdapter }
      },
      template: `
        <ScreenContainer mode="responsive" :theme="activeTheme">
          <ScreenMapStage title="主题联动地图" :adapter="offlineAdapter" :height="300" />
        </ScreenContainer>
      `,
    })
    await nextTick()
    await vi.waitFor(() => {
      expect(liveStage.find('[data-vebk-geo-mode="offline-svg"] path').attributes('stroke')).toBe('#10b981')
    })

    activeTheme.value = 'executive-light'
    await nextTick()
    expect(liveStage.find('[data-vebk-geo-mode="offline-svg"] path').attributes('stroke')).toBe('#2563eb')
    expect(liveStage.findAll('[data-geo-point-id]')).toHaveLength(3)
    liveStage.unmount()

    // 2. ECharts, AMap & MapLibre adapters read tokens['--vebk-screen-*'] directly
    const realOpsCtx: GeoStageContext = {
      scale: { scaleX: ref(1), scaleY: ref(1), toCanvasPoint: (x, y) => ({ x, y }) },
      theme: opsTheme,
      linkage: { demoMode: ref(false), emitDrill: vi.fn() },
    }
    const realLightCtx: GeoStageContext = {
      ...realOpsCtx,
      theme: lightTheme,
    }

    const ecInst = { setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn(), isDisposed: () => false }
    const ecAdapter = createEChartsGeoAdapter({
      echarts: { init: vi.fn(() => ecInst), registerMap: vi.fn(), getMap: () => null },
      geoJson: { type: 'FeatureCollection', features: [] },
      initialData: SAMPLE_DATA,
    })
    await ecAdapter.mount(document.createElement('div'), realOpsCtx)
    expect((ecInst.setOption.mock.calls[0][0] as any).series[0].itemStyle.color).toBe('#10b981')
    ecAdapter.update?.(undefined, realLightCtx)
    expect((ecInst.setOption.mock.calls[1][0] as any).series[0].itemStyle.color).toBe('#2563eb')
    ecAdapter.dispose?.()

    const polylineSpy = vi.fn(() => ({}))
    const amapInst = { add: vi.fn(), remove: vi.fn(), destroy: vi.fn(), setMapStyle: vi.fn() }
    const amapAdapter = createAMapAdapter({
      AMap: { Map: vi.fn(() => amapInst), Marker: vi.fn(() => ({})), Polyline: polylineSpy },
      initialData: SAMPLE_DATA,
    })
    await amapAdapter.mount(document.createElement('div'), realOpsCtx)
    expect(polylineSpy).toHaveBeenCalledWith(expect.objectContaining({ strokeColor: '#10b981' }))
    amapAdapter.dispose?.()

    const setPaintSpy = vi.fn()
    const mlMap = { resize: vi.fn(), remove: vi.fn(), setPaintProperty: setPaintSpy }
    const markerEls: HTMLElement[] = []
    const mapCtorSpy = vi.fn((_opts?: Record<string, unknown>) => mlMap)
    const mlAdapter = createMapLibreAdapter({
      maplibre: {
        Map: mapCtorSpy,
        Marker: vi.fn((opts?: Record<string, unknown>) => {
          if (opts?.element instanceof HTMLElement) markerEls.push(opts.element)
          return { setLngLat: vi.fn().mockReturnThis(), addTo: vi.fn().mockReturnThis(), remove: vi.fn() }
        }),
      },
      initialData: SAMPLE_DATA,
    })
    await mlAdapter.mount(document.createElement('div'), realOpsCtx)
    expect((mapCtorSpy.mock.calls[0][0] as any).style.layers[0].paint['background-color']).toBe('#0d1117')
    expect(markerEls[0].style.borderColor).toBeTruthy()
    mlAdapter.update?.(undefined, realLightCtx)
    expect(setPaintSpy).toHaveBeenCalledWith('background', 'background-color', '#f1f5f9')
    mlAdapter.dispose?.()
  })
})
