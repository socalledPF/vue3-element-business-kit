import { createAntiScaleCoordinatePicker } from './anti-scale'
import { createOfflineGeoAdapter } from './offline-geo'
import type {
  BaseGeoAdapterOptions,
  GeoCoordinate,
  GeoStageAdapter,
  GeoStageContext,
  GeoStageData,
} from './types'
import { emitGeoPointSelection, normalizeGeoStageData, resolveGeoThemeTokens } from './types'

export interface AMapOverlayLike {
  on?: (eventName: string, handler: (event: any) => void) => void
  setMap?: (map: AMapInstanceLike | null) => void
}

export interface AMapInstanceLike {
  add?: (overlays: AMapOverlayLike | AMapOverlayLike[]) => void
  remove?: (overlays: AMapOverlayLike | AMapOverlayLike[]) => void
  resize?: () => void
  destroy: () => void
  setMapStyle?: (style: string) => void
  setCenter?: (center: GeoCoordinate) => void
  setZoom?: (zoom: number) => void
  containerToLngLat?: (pixel: unknown) => { getLng?: () => number; getLat?: () => number; lng?: number; lat?: number } | null
}

export interface AMapNamespaceLike {
  Map: new (container: HTMLElement, options: Record<string, unknown>) => AMapInstanceLike
  Marker?: new (options: Record<string, unknown>) => AMapOverlayLike
  Polyline?: new (options: Record<string, unknown>) => AMapOverlayLike
  Pixel?: new (x: number, y: number) => unknown
}

export interface AMapLoaderLike {
  load: (config: Record<string, unknown>) => Promise<AMapNamespaceLike>
}

export interface AMapAdapterOptions extends BaseGeoAdapterOptions {
  /** AMap JSAPI key */
  key?: string
  /** Optional AMap securityJsCode for JSAPI 2.0 */
  securityJsCode?: string
  /** JSAPI version (default: '2.0') */
  version?: string
  plugins?: string[]
  /** Optional preloaded AMap namespace (e.g. `window.AMap` or mock in tests) */
  AMap?: AMapNamespaceLike
  /** Optional injected `@amap/amap-jsapi-loader` module */
  loader?: AMapLoaderLike
  center?: GeoCoordinate
  zoom?: number
  mapStyle?: string
  mapOptions?: Record<string, unknown>
}

async function resolveAMapNamespace(
  options: AMapAdapterOptions,
): Promise<AMapNamespaceLike | null> {
  if (options.AMap) return options.AMap
  if (typeof window !== 'undefined' && (window as any).AMap?.Map) {
    return (window as any).AMap as AMapNamespaceLike
  }
  if (!options.key) return null

  if (options.securityJsCode && typeof window !== 'undefined') {
    ;(window as any)._AMapSecurityConfig = { securityJsCode: options.securityJsCode }
  }

  try {
    let loader = options.loader
    if (!loader) {
      const pkg = '@amap/amap-jsapi-loader'
      const mod = (await import(/* @vite-ignore */ pkg)) as any
      loader = (mod?.load ? mod : mod?.default) as AMapLoaderLike | undefined
    }
    if (!loader?.load) return null
    return await loader.load({
      key: options.key,
      version: options.version ?? '2.0',
      plugins: options.plugins ?? [],
    })
  } catch {
    return null
  }
}

function resolveDefaultAMapStyle(ctx: GeoStageContext, explicit?: string): string {
  if (explicit) return explicit
  return resolveGeoThemeTokens(ctx.theme).isDark
    ? 'amap://styles/darkblue'
    : 'amap://styles/normal'
}

export function createAMapAdapter(options: AMapAdapterOptions = {}): GeoStageAdapter {
  const allowFallback = options.offlineFallback !== false

  let amapNs: AMapNamespaceLike | null = null
  let map: AMapInstanceLike | null = null
  let fallbackAdapter: GeoStageAdapter | null = null
  let currentCtx: GeoStageContext | null = null
  let currentData: GeoStageData = options.initialData ?? {}
  let overlays: AMapOverlayLike[] = []
  let removePickListener: (() => void) | null = null
  let hostEl: HTMLElement | null = null
  let disposed = false

  function clearOverlays() {
    if (overlays.length > 0 && map?.remove) {
      try {
        map.remove(overlays)
      } catch {
        // Ignore cleanup errors
      }
    }
    overlays = []
  }

  function syncOverlays() {
    clearOverlays()
    if (!amapNs || !map || !currentCtx || !hostEl) return
    const picker = createAntiScaleCoordinatePicker(hostEl, currentCtx.scale)
    const created: AMapOverlayLike[] = []

    if (amapNs.Marker) {
      for (const pt of currentData.points ?? []) {
        const marker = new amapNs.Marker({
          position: pt.coord,
          title: pt.label,
          extData: pt,
        })
        marker.on?.('click', (ev: any) => {
          if (!currentCtx) return
          const domEv = ev?.originEvent as MouseEvent | undefined
          const pick = domEv
            ? picker.pickFromEvent(domEv, { coord: pt.coord, point: pt })
            : picker.pickFromClientPoint(0, 0, { coord: pt.coord, point: pt })
          emitGeoPointSelection(pt, currentCtx, options, pick)
        })
        created.push(marker)
      }
    }

    if (amapNs.Polyline) {
      const { accent } = resolveGeoThemeTokens(currentCtx.theme)
      for (const ln of currentData.lines ?? []) {
        created.push(
          new amapNs.Polyline({
            path: [ln.from, ln.to],
            strokeColor: accent,
            strokeWeight: 2,
            strokeOpacity: 0.78,
          }),
        )
      }
    }

    if (created.length > 0) {
      map.add?.(created)
      overlays = created
    }
  }

  return {
    async mount(container, ctx) {
      disposed = false
      hostEl = container
      currentCtx = ctx
      const ns = await resolveAMapNamespace(options)
      if (disposed) return

      if (!ns) {
        if (allowFallback) {
          fallbackAdapter = createOfflineGeoAdapter({
            ...options,
            initialData: currentData,
            badgeText: options.offlineLabel ?? 'AMAP OFFLINE FALLBACK',
          })
          await fallbackAdapter.mount(container, ctx)
        }
        return
      }

      amapNs = ns
      map = new ns.Map(container, {
        center: currentData.center ?? options.center ?? [116.397428, 39.90923],
        zoom: currentData.zoom ?? options.zoom ?? 5,
        mapStyle: resolveDefaultAMapStyle(ctx, options.mapStyle),
        ...(options.mapOptions ?? {}),
      })

      const picker = createAntiScaleCoordinatePicker(container, ctx.scale)
      if (options.onMapPick) {
        const onClick = (ev: MouseEvent) => {
          const basePick = picker.pickFromEvent(ev)
          const pixel = amapNs?.Pixel ? new amapNs.Pixel(basePick.localX, basePick.localY) : [basePick.localX, basePick.localY]
          const res = map?.containerToLngLat?.(pixel)
          const lng = res?.getLng ? res.getLng() : res?.lng
          const lat = res?.getLat ? res.getLat() : res?.lat
          const coord: GeoCoordinate | undefined =
            typeof lng === 'number' && Number.isFinite(lng) && typeof lat === 'number' && Number.isFinite(lat)
              ? [Number(lng.toFixed(6)), Number(lat.toFixed(6))]
              : undefined
          options.onMapPick?.({ ...basePick, coord })
        }
        container.addEventListener('click', onClick)
        removePickListener = () => container.removeEventListener('click', onClick)
      }

      syncOverlays()
    },

    update(data, ctx) {
      currentCtx = ctx
      if (data !== undefined) {
        currentData = normalizeGeoStageData(data)
      }
      if (fallbackAdapter) {
        fallbackAdapter.update?.(data !== undefined ? currentData : undefined, ctx)
        return
      }
      map?.setMapStyle?.(resolveDefaultAMapStyle(ctx, options.mapStyle))
      if (currentData.center) map?.setCenter?.(currentData.center)
      if (currentData.zoom !== undefined) map?.setZoom?.(currentData.zoom)
      syncOverlays()
    },

    resize() {
      if (fallbackAdapter) {
        fallbackAdapter.resize?.()
        return
      }
      map?.resize?.()
    },

    dispose() {
      disposed = true
      clearOverlays()
      if (removePickListener) {
        removePickListener()
        removePickListener = null
      }
      if (fallbackAdapter) {
        fallbackAdapter.dispose?.()
        fallbackAdapter = null
      }
      if (map) {
        map.destroy()
        map = null
      }
      amapNs = null
      hostEl = null
      currentCtx = null
    },
  }
}
