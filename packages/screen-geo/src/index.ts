export { version } from './version'
export {
  computeGeoBounds,
  createAntiScaleCoordinatePicker,
  projectGeoToLocal,
  unprojectLocalToGeo,
} from './anti-scale'
export type { AntiScaleCoordinatePicker } from './anti-scale'
export { createOfflineGeoAdapter } from './offline-geo'
export type { OfflineGeoAdapterOptions } from './offline-geo'
export { createEChartsGeoAdapter } from './echarts-geo'
export type {
  EChartsGeoAdapterOptions,
  EChartsGeoInstanceLike,
  EChartsGeoModuleLike,
} from './echarts-geo'
export { createMapLibreAdapter } from './maplibre'
export type {
  MapLibreAdapterOptions,
  MapLibreMapLike,
  MapLibreMarkerLike,
  MapLibreModuleLike,
} from './maplibre'
export { createAMapAdapter } from './amap'
export type {
  AMapAdapterOptions,
  AMapInstanceLike,
  AMapLoaderLike,
  AMapNamespaceLike,
  AMapOverlayLike,
} from './amap'
export { emitGeoPointSelection, normalizeGeoStageData, resolveGeoThemeTokens } from './types'
export type {
  AntiScalePickEvent,
  BaseGeoAdapterOptions,
  GeoBoundingBox,
  GeoCoordinate,
  GeoFlightLine,
  GeoLinkageLike,
  GeoMarkerPoint,
  GeoScaleContextLike,
  GeoSeverity,
  GeoStageAdapter,
  GeoStageContext,
  GeoStageData,
  GeoThemeLike,
  ResolvedGeoTheme,
} from './types'
