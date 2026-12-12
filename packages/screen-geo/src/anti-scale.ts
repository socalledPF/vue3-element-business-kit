import type {
  AntiScalePickEvent,
  GeoBoundingBox,
  GeoCoordinate,
  GeoMarkerPoint,
  GeoScaleContextLike,
} from './types'

const DEFAULT_BOUNDS: GeoBoundingBox = {
  minLng: 73,
  maxLng: 136,
  minLat: 16,
  maxLat: 54,
}

export function computeGeoBounds(
  points: GeoMarkerPoint[] = [],
  extraCoords: GeoCoordinate[] = [],
  paddingRatio = 0.14,
): GeoBoundingBox {
  const allCoords: GeoCoordinate[] = [
    ...points.map((p) => p.coord),
    ...extraCoords,
  ].filter(
    (c): c is GeoCoordinate =>
      Array.isArray(c) &&
      c.length === 2 &&
      Number.isFinite(c[0]) &&
      Number.isFinite(c[1]),
  )

  if (allCoords.length === 0) return { ...DEFAULT_BOUNDS }

  let minLng = allCoords[0][0]
  let maxLng = allCoords[0][0]
  let minLat = allCoords[0][1]
  let maxLat = allCoords[0][1]

  for (const [lng, lat] of allCoords) {
    if (lng < minLng) minLng = lng
    if (lng > maxLng) maxLng = lng
    if (lat < minLat) minLat = lat
    if (lat > maxLat) maxLat = lat
  }

  const lngSpan = Math.max(maxLng - minLng, 0.2)
  const latSpan = Math.max(maxLat - minLat, 0.2)
  const padLng = lngSpan * paddingRatio
  const padLat = latSpan * paddingRatio

  return {
    minLng: minLng - padLng,
    maxLng: maxLng + padLng,
    minLat: minLat - padLat,
    maxLat: maxLat + padLat,
  }
}

export function projectGeoToLocal(
  coord: GeoCoordinate,
  bounds: GeoBoundingBox,
  width: number,
  height: number,
): { x: number; y: number } {
  const lngSpan = Math.max(bounds.maxLng - bounds.minLng, 1e-6)
  const latSpan = Math.max(bounds.maxLat - bounds.minLat, 1e-6)
  const x = ((coord[0] - bounds.minLng) / lngSpan) * width
  const y = (1 - (coord[1] - bounds.minLat) / latSpan) * height
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
  }
}

export function unprojectLocalToGeo(
  localX: number,
  localY: number,
  bounds: GeoBoundingBox,
  width: number,
  height: number,
): GeoCoordinate {
  const safeW = Math.max(width, 1)
  const safeH = Math.max(height, 1)
  const lng = bounds.minLng + (localX / safeW) * (bounds.maxLng - bounds.minLng)
  const lat = bounds.maxLat - (localY / safeH) * (bounds.maxLat - bounds.minLat)
  return [Number(lng.toFixed(6)), Number(lat.toFixed(6))]
}

export interface AntiScaleCoordinatePicker {
  pickFromClientPoint: (
    clientX: number,
    clientY: number,
    extra?: { coord?: GeoCoordinate; point?: GeoMarkerPoint },
  ) => AntiScalePickEvent
  pickFromEvent: (
    event: Pick<MouseEvent, 'clientX' | 'clientY'>,
    extra?: { coord?: GeoCoordinate; point?: GeoMarkerPoint },
  ) => AntiScalePickEvent
}

/**
 * Anti-scale pointer picker eliminating click/hover offset when a map stage is rendered
 * inside a CSS `transform: scale(scaleX, scaleY)` ScreenContainer.
 */
export function createAntiScaleCoordinatePicker(
  container: HTMLElement,
  scale: GeoScaleContextLike,
): AntiScaleCoordinatePicker {
  function pickFromClientPoint(
    clientX: number,
    clientY: number,
    extra?: { coord?: GeoCoordinate; point?: GeoMarkerPoint },
  ): AntiScalePickEvent {
    const rect = container.getBoundingClientRect()
    const sx = Number.isFinite(scale.scaleX?.value) && scale.scaleX.value > 0 ? scale.scaleX.value : 1
    const sy = Number.isFinite(scale.scaleY?.value) && scale.scaleY.value > 0 ? scale.scaleY.value : 1
    const localX = Number(((clientX - rect.left) / sx).toFixed(2))
    const localY = Number(((clientY - rect.top) / sy).toFixed(2))
    const canvasPt = scale.toCanvasPoint ? scale.toCanvasPoint(clientX, clientY) : { x: localX, y: localY }

    return {
      clientX,
      clientY,
      localX,
      localY,
      canvasX: canvasPt.x,
      canvasY: canvasPt.y,
      scaleX: sx,
      scaleY: sy,
      coord: extra?.coord,
      point: extra?.point,
    }
  }

  return {
    pickFromClientPoint,
    pickFromEvent(event, extra) {
      return pickFromClientPoint(event.clientX, event.clientY, extra)
    },
  }
}
