import { createAntiScaleCoordinatePicker } from './anti-scale'
import { createOfflineGeoAdapter } from './offline-geo'
import type {
  BaseGeoAdapterOptions,
  GeoCoordinate,
  GeoMarkerPoint,
  GeoStageAdapter,
  GeoStageContext,
  GeoStageData,
  GeoThemeLike,
} from './types'
import { emitGeoPointSelection, normalizeGeoStageData } from './types'

export interface EChartsGeoInstanceLike {
  setOption: (option: Record<string, unknown>, notMerge?: boolean) => void
  resize: () => void
  dispose: () => void
  isDisposed?: () => boolean
  on?: (eventName: string, handler: (params: any) => void) => void
  convertFromPixel?: (finder: string | Record<string, unknown>, value: [number, number]) => number[] | null
}

export interface EChartsGeoModuleLike {
  init: (el: HTMLElement, theme?: string, opts?: Record<string, unknown>) => EChartsGeoInstanceLike
  registerMap?: (mapName: string, geoJson: Record<string, unknown>) => void
  getMap?: (mapName: string) => unknown
}

export interface EChartsGeoAdapterOptions extends BaseGeoAdapterOptions {
  /** Optional injected echarts module (otherwise lazily imported from peerDependency `echarts`) */
  echarts?: EChartsGeoModuleLike
  /** Registered ECharts map name (default: 'vebk-geo') */
  mapName?: string
  /** Optional GeoJSON object automatically registered via `echarts.registerMap(mapName, geoJson)` */
  geoJson?: Record<string, unknown>
  /** Enable mouse zoom & pan (default: true) */
  roam?: boolean | 'scale' | 'move'
  zoom?: number
  center?: GeoCoordinate
  renderer?: 'canvas' | 'svg'
  /** Custom option builder overriding the default geo + scatter + lines option */
  buildOption?: (data: GeoStageData, theme: GeoThemeLike, mapName: string) => Record<string, unknown>
}

function buildDefaultEChartsGeoOption(
  data: GeoStageData,
  theme: GeoThemeLike,
  mapName: string,
  options: Pick<EChartsGeoAdapterOptions, 'roam' | 'zoom' | 'center'>,
): Record<string, unknown> {
  const accent = theme.accent || '#38bdf8'
  const border = theme.border || 'rgba(56, 189, 248, 0.35)'
  const areaBg = theme.panelBg || '#0f172a'
  const textColor = theme.textPrimary || '#e2e8f0'
  const points = data.points ?? []
  const lines = data.lines ?? []

  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item' },
    geo: {
      map: mapName,
      roam: options.roam ?? true,
      zoom: data.zoom ?? options.zoom ?? 1.15,
      center: data.center ?? options.center,
      itemStyle: {
        areaColor: areaBg,
        borderColor: border,
        borderWidth: 1,
      },
      emphasis: {
        label: { color: textColor },
        itemStyle: { areaColor: accent },
      },
    },
    series: [
      {
        name: 'points',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        symbolSize: 10,
        itemStyle: { color: accent },
        label: { show: true, position: 'right', formatter: '{b}', color: textColor, fontSize: 11 },
        data: points.map((pt) => ({
          name: pt.label,
          value: [pt.coord[0], pt.coord[1], pt.value ?? 0],
          _point: pt,
        })),
      },
      ...(lines.length > 0
        ? [
            {
              name: 'lines',
              type: 'lines',
              coordinateSystem: 'geo',
              effect: { show: true, symbolSize: 5, color: accent },
              lineStyle: { color: accent, width: 1.5, opacity: 0.7, curveness: 0.2 },
              data: lines.map((ln) => ({
                fromName: ln.fromName,
                toName: ln.toName,
                coords: [ln.from, ln.to],
                value: ln.value,
              })),
            },
          ]
        : []),
    ],
  }
}

async function resolveEChartsModule(
  injected?: EChartsGeoModuleLike,
): Promise<EChartsGeoModuleLike | null> {
  if (injected) return injected
  try {
    const pkg = 'echarts'
    const mod = (await import(/* @vite-ignore */ pkg)) as any
    return (mod?.init ? mod : mod?.default) ?? null
  } catch {
    return null
  }
}

export function createEChartsGeoAdapter(options: EChartsGeoAdapterOptions = {}): GeoStageAdapter {
  const mapName = options.mapName ?? 'vebk-geo'
  const allowFallback = options.offlineFallback !== false

  let instance: EChartsGeoInstanceLike | null = null
  let fallbackAdapter: GeoStageAdapter | null = null
  let currentData: GeoStageData = options.initialData ?? {}
  let currentCtx: GeoStageContext | null = null
  let removePickListener: (() => void) | null = null
  let disposed = false

  function applyChartData(ctx: GeoStageContext) {
    if (!instance || instance.isDisposed?.()) return
    const opt = options.buildOption
      ? options.buildOption(currentData, ctx.theme, mapName)
      : buildDefaultEChartsGeoOption(currentData, ctx.theme, mapName, options)
    instance.setOption(opt, true)
  }

  return {
    async mount(container, ctx) {
      disposed = false
      currentCtx = ctx
      const mod = await resolveEChartsModule(options.echarts)
      if (disposed) return

      const geoJson = currentData.geoJson ?? options.geoJson
      const hasMap = Boolean(geoJson || mod?.getMap?.(mapName))

      if (!mod || (!hasMap && allowFallback)) {
        if (allowFallback) {
          fallbackAdapter = createOfflineGeoAdapter({
            ...options,
            initialData: currentData,
            badgeText: options.offlineLabel ?? 'ECHARTS GEO OFFLINE FALLBACK',
          })
          await fallbackAdapter.mount(container, ctx)
        }
        return
      }

      if (geoJson && mod.registerMap) {
        mod.registerMap(mapName, geoJson)
      }

      const isDark = ctx.theme?.key !== 'executive-light'
      instance = mod.init(container, isDark ? 'dark' : undefined, {
        renderer: options.renderer ?? 'canvas',
      })

      const picker = createAntiScaleCoordinatePicker(container, ctx.scale)
      instance.on?.('click', (params: any) => {
        const pt = params?.data?._point as GeoMarkerPoint | undefined
        if (!pt || !currentCtx) return
        const nativeEv = params?.event?.event as MouseEvent | undefined
        const pick = nativeEv
          ? picker.pickFromEvent(nativeEv, { coord: pt.coord, point: pt })
          : picker.pickFromClientPoint(0, 0, { coord: pt.coord, point: pt })
        emitGeoPointSelection(pt, currentCtx, options, pick)
      })

      if (options.onMapPick) {
        const onContainerClick = (ev: MouseEvent) => {
          const basePick = picker.pickFromEvent(ev)
          const rawGeo = instance?.convertFromPixel?.('geo', [basePick.localX, basePick.localY])
          const coord =
            Array.isArray(rawGeo) && rawGeo.length >= 2 && Number.isFinite(rawGeo[0]) && Number.isFinite(rawGeo[1])
              ? ([Number(rawGeo[0].toFixed(6)), Number(rawGeo[1].toFixed(6))] as GeoCoordinate)
              : undefined
          options.onMapPick?.({ ...basePick, coord })
        }
        container.addEventListener('click', onContainerClick)
        removePickListener = () => container.removeEventListener('click', onContainerClick)
      }

      applyChartData(ctx)
    },

    update(data, ctx) {
      currentCtx = ctx
      currentData = normalizeGeoStageData(data)
      if (fallbackAdapter) {
        fallbackAdapter.update?.(currentData, ctx)
        return
      }
      applyChartData(ctx)
    },

    resize() {
      if (fallbackAdapter) {
        fallbackAdapter.resize?.()
        return
      }
      if (instance && !instance.isDisposed?.()) {
        instance.resize()
      }
    },

    dispose() {
      disposed = true
      if (removePickListener) {
        removePickListener()
        removePickListener = null
      }
      if (fallbackAdapter) {
        fallbackAdapter.dispose?.()
        fallbackAdapter = null
      }
      if (instance && !instance.isDisposed?.()) {
        instance.dispose()
      }
      instance = null
      currentCtx = null
    },
  }
}
