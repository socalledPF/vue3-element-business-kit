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

export interface MapLibreMarkerLike {
  setLngLat: (coord: GeoCoordinate) => MapLibreMarkerLike
  addTo: (map: MapLibreMapLike) => MapLibreMarkerLike
  getElement?: () => HTMLElement
  remove: () => void
}

export interface MapLibreMapLike {
  resize: () => void
  remove: () => void
  on?: (eventName: string, handler: (event: any) => void) => void
  unproject?: (point: [number, number]) => { lng: number; lat: number }
  setCenter?: (center: GeoCoordinate) => void
  setZoom?: (zoom: number) => void
  setPaintProperty?: (layerId: string, name: string, value: unknown) => void
}

export interface MapLibreModuleLike {
  Map: new (options: Record<string, unknown>) => MapLibreMapLike
  Marker?: new (options?: Record<string, unknown>) => MapLibreMarkerLike
}

export interface MapLibreAdapterOptions extends BaseGeoAdapterOptions {
  /** Optional injected maplibre-gl module (otherwise lazily imported from peerDependency `maplibre-gl`) */
  maplibre?: MapLibreModuleLike
  /** MapLibre style URL or StyleSpecification object */
  style?: string | Record<string, unknown>
  center?: GeoCoordinate
  zoom?: number
  pitch?: number
  bearing?: number
  /** Extra options forwarded directly to `new maplibre.Map(...)` */
  mapOptions?: Record<string, unknown>
}

async function resolveMapLibreModule(
  injected?: MapLibreModuleLike,
): Promise<MapLibreModuleLike | null> {
  if (injected) return injected
  try {
    const pkg = 'maplibre-gl'
    const mod = (await import(/* @vite-ignore */ pkg)) as any
    return (mod?.Map ? mod : mod?.default) ?? null
  } catch {
    return null
  }
}

export function createMapLibreAdapter(options: MapLibreAdapterOptions = {}): GeoStageAdapter {
  const allowFallback = options.offlineFallback !== false

  let map: MapLibreMapLike | null = null
  let maplibreMod: MapLibreModuleLike | null = null
  let fallbackAdapter: GeoStageAdapter | null = null
  let currentCtx: GeoStageContext | null = null
  let currentData: GeoStageData = options.initialData ?? {}
  let markers: MapLibreMarkerLike[] = []
  let removePickListener: (() => void) | null = null
  let hostEl: HTMLElement | null = null
  let disposed = false

  function clearMarkers() {
    for (const marker of markers) {
      try {
        marker.remove()
      } catch {
        // Ignore cleanup errors
      }
    }
    markers = []
  }

  function syncMarkers() {
    clearMarkers()
    if (!map || !maplibreMod?.Marker || !currentCtx || !hostEl) return
    const picker = createAntiScaleCoordinatePicker(hostEl, currentCtx.scale)
    const { accent, panelBg, textPrimary } = resolveGeoThemeTokens(currentCtx.theme)

    for (const pt of currentData.points ?? []) {
      const markerEl = typeof document !== 'undefined' ? document.createElement('button') : undefined
      if (markerEl) {
        markerEl.type = 'button'
        markerEl.setAttribute('data-maplibre-point-id', pt.id)
        markerEl.setAttribute('aria-label', pt.label)
        markerEl.textContent = pt.label
        markerEl.style.cssText =
          'padding:2px 6px;border-radius:999px;border-width:1px;border-style:solid;font-size:11px;cursor:pointer;'
        markerEl.style.borderColor = accent
        markerEl.style.background = panelBg
        markerEl.style.color = textPrimary
        markerEl.addEventListener('click', (ev) => {
          ev.stopPropagation()
          if (!currentCtx) return
          const pick = picker.pickFromEvent(ev, { coord: pt.coord, point: pt })
          emitGeoPointSelection(pt, currentCtx, options, pick)
        })
      }

      const marker = new maplibreMod.Marker(markerEl ? { element: markerEl } : undefined)
      marker.setLngLat(pt.coord).addTo(map)
      markers.push(marker)
    }
  }

  return {
    async mount(container, ctx) {
      disposed = false
      hostEl = container
      currentCtx = ctx
      const mod = await resolveMapLibreModule(options.maplibre)
      if (disposed) return

      if (!mod) {
        if (allowFallback) {
          fallbackAdapter = createOfflineGeoAdapter({
            ...options,
            initialData: currentData,
            badgeText: options.offlineLabel ?? 'MAPLIBRE OFFLINE FALLBACK',
          })
          await fallbackAdapter.mount(container, ctx)
        }
        return
      }

      const resolvedTheme = resolveGeoThemeTokens(ctx.theme)
      const bgColor = ctx.theme?.panelBg || resolvedTheme.bg

      maplibreMod = mod
      map = new mod.Map({
        container,
        style:
          options.style ?? {
            version: 8,
            sources: {},
            layers: [
              {
                id: 'background',
                type: 'background',
                paint: { 'background-color': bgColor },
              },
            ],
          },
        center: currentData.center ?? options.center ?? [116.4074, 39.9042],
        zoom: currentData.zoom ?? options.zoom ?? 4,
        pitch: options.pitch ?? 0,
        bearing: options.bearing ?? 0,
        ...(options.mapOptions ?? {}),
      })

      const picker = createAntiScaleCoordinatePicker(container, ctx.scale)
      if (options.onMapPick) {
        const onClick = (ev: MouseEvent) => {
          const basePick = picker.pickFromEvent(ev)
          const lngLat = map?.unproject?.([basePick.localX, basePick.localY])
          const coord: GeoCoordinate | undefined =
            lngLat && Number.isFinite(lngLat.lng) && Number.isFinite(lngLat.lat)
              ? [Number(lngLat.lng.toFixed(6)), Number(lngLat.lat.toFixed(6))]
              : undefined
          options.onMapPick?.({ ...basePick, coord })
        }
        container.addEventListener('click', onClick)
        removePickListener = () => container.removeEventListener('click', onClick)
      }

      syncMarkers()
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
      if (!options.style) {
        const bgColor = ctx.theme?.panelBg || resolveGeoThemeTokens(ctx.theme).bg
        try {
          map?.setPaintProperty?.('background', 'background-color', bgColor)
        } catch {
          // Ignore when map style is still loading
        }
      }
      if (currentData.center) map?.setCenter?.(currentData.center)
      if (currentData.zoom !== undefined) map?.setZoom?.(currentData.zoom)
      syncMarkers()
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
      clearMarkers()
      if (removePickListener) {
        removePickListener()
        removePickListener = null
      }
      if (fallbackAdapter) {
        fallbackAdapter.dispose?.()
        fallbackAdapter = null
      }
      if (map) {
        map.remove()
        map = null
      }
      maplibreMod = null
      hostEl = null
      currentCtx = null
    },
  }
}
