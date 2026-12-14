export type GeoCoordinate = [lng: number, lat: number]

export type GeoSeverity = 'normal' | 'warning' | 'critical'

export interface GeoMarkerPoint {
  id: string
  label: string
  coord: GeoCoordinate
  value?: number | string
  severity?: GeoSeverity
  meta?: Record<string, unknown>
}

export interface GeoFlightLine {
  from: GeoCoordinate
  to: GeoCoordinate
  fromName?: string
  toName?: string
  value?: number
}

export interface GeoStageData {
  points?: GeoMarkerPoint[]
  lines?: GeoFlightLine[]
  center?: GeoCoordinate
  zoom?: number
  geoJson?: Record<string, unknown>
}

export interface GeoBoundingBox {
  minLng: number
  maxLng: number
  minLat: number
  maxLat: number
}

export interface GeoScaleContextLike {
  scaleX: { value: number }
  scaleY: { value: number }
  toCanvasPoint: (clientX: number, clientY: number) => { x: number; y: number }
}

export interface GeoThemeLike {
  key?: string
  isDark?: boolean
  bg?: string
  panelBg?: string
  border?: string
  accent?: string
  textPrimary?: string
  textSecondary?: string
  palette?: string[]
  chartColors?: string[]
  tokens?: Record<string, string>
}

export interface ResolvedGeoTheme {
  key: string
  isDark: boolean
  bg: string
  panelBg: string
  border: string
  accent: string
  textPrimary: string
  textSecondary: string
  warning: string
  danger: string
  palette: string[]
}

/**
 * Resolves theme colors from either `@vebk/screen` `ScreenThemeConfig` (`tokens['--vebk-screen-*']`)
 * or flat custom `GeoThemeLike` overrides.
 */
export function resolveGeoThemeTokens(theme?: GeoThemeLike): ResolvedGeoTheme {
  const tokens = theme?.tokens
  const key = theme?.key ?? 'cyber-dark'
  const isDark = theme?.isDark ?? key !== 'executive-light'

  return {
    key,
    isDark,
    bg: theme?.bg ?? tokens?.['--vebk-screen-bg'] ?? (isDark ? '#050b18' : '#f1f5f9'),
    panelBg:
      theme?.panelBg ??
      tokens?.['--vebk-screen-surface'] ??
      tokens?.['--vebk-screen-bg'] ??
      (isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.92)'),
    border:
      theme?.border ??
      tokens?.['--vebk-screen-border'] ??
      (isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(148, 163, 184, 0.36)'),
    accent: theme?.accent ?? tokens?.['--vebk-screen-accent'] ?? (isDark ? '#38bdf8' : '#2563eb'),
    textPrimary:
      theme?.textPrimary ?? tokens?.['--vebk-screen-text'] ?? (isDark ? '#e2e8f0' : '#0f172a'),
    textSecondary:
      theme?.textSecondary ??
      tokens?.['--vebk-screen-text-muted'] ??
      (isDark ? '#94a3b8' : '#64748b'),
    warning: tokens?.['--vebk-screen-warning'] ?? (isDark ? '#f59e0b' : '#d97706'),
    danger: tokens?.['--vebk-screen-danger'] ?? (isDark ? '#ef4444' : '#dc2626'),
    palette: theme?.palette ?? theme?.chartColors ?? ['#38bdf8', '#22c55e', '#f59e0b', '#ef4444'],
  }
}

export interface GeoLinkageLike {
  demoMode?: { value: boolean }
  emitDrill?: (payload: {
    sourceId: string
    dimension: string
    value: string | number
    label?: string
  }) => void
}

/**
 * Structurally compatible with `@vebk/screen` `ScreenStageContext`.
 */
export interface GeoStageContext {
  scale: GeoScaleContextLike
  theme: GeoThemeLike
  linkage: GeoLinkageLike
}

/**
 * Structurally compatible with `@vebk/screen` `ScreenStageAdapter`.
 */
export interface GeoStageAdapter {
  mount: (container: HTMLElement, ctx: GeoStageContext) => void | Promise<void>
  update?: (data: unknown, ctx: GeoStageContext) => void
  resize?: () => void
  dispose?: () => void
}

export interface AntiScalePickEvent {
  clientX: number
  clientY: number
  /** Coordinates normalized into unscaled container-local pixel space */
  localX: number
  localY: number
  /** Coordinates normalized into ScreenContainer design canvas space */
  canvasX: number
  canvasY: number
  scaleX: number
  scaleY: number
  coord?: GeoCoordinate
  point?: GeoMarkerPoint
}

export interface BaseGeoAdapterOptions {
  /** Initial data rendered on mount if ScreenMapStage doesn't immediately call update() */
  initialData?: GeoStageData
  /** Screen linkage drill dimension emitted when a marker is clicked */
  linkageDimension?: string
  /** Source id passed to useScreenLinkage().emitDrill */
  sourceId?: string
  /** Fallback to interactive offline SVG stage when engine is absent or fails to load (default: true) */
  offlineFallback?: boolean
  /** Callback fired when a geo marker is clicked */
  onPointClick?: (point: GeoMarkerPoint, pick?: AntiScalePickEvent) => void
  /** Callback fired on anti-scaled container/map pointer picking */
  onMapPick?: (pick: AntiScalePickEvent) => void
  /** Optional custom offline status badge text */
  offlineLabel?: string
}

export function normalizeGeoStageData(raw: unknown): GeoStageData {
  if (!raw || typeof raw !== 'object') return {}
  if (Array.isArray(raw)) {
    return { points: raw as GeoMarkerPoint[] }
  }
  const rec = raw as Record<string, unknown>
  return {
    points: Array.isArray(rec.points) ? (rec.points as GeoMarkerPoint[]) : undefined,
    lines: Array.isArray(rec.lines) ? (rec.lines as GeoFlightLine[]) : undefined,
    center: Array.isArray(rec.center) && rec.center.length === 2 ? (rec.center as GeoCoordinate) : undefined,
    zoom: typeof rec.zoom === 'number' && Number.isFinite(rec.zoom) ? rec.zoom : undefined,
    geoJson: rec.geoJson && typeof rec.geoJson === 'object' ? (rec.geoJson as Record<string, unknown>) : undefined,
  }
}

export function emitGeoPointSelection(
  point: GeoMarkerPoint,
  ctx: GeoStageContext,
  options: Pick<BaseGeoAdapterOptions, 'linkageDimension' | 'sourceId' | 'onPointClick'>,
  pick?: AntiScalePickEvent,
) {
  options.onPointClick?.(point, pick)
  if (options.linkageDimension && ctx.linkage?.emitDrill) {
    ctx.linkage.emitDrill({
      sourceId: options.sourceId ?? 'screen-geo-adapter',
      dimension: options.linkageDimension,
      value: point.id,
      label: point.label,
    })
  }
}
