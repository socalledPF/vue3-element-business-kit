import type { EChartsLikeModule } from '@vebk/charts'
import type { Recordable } from '@vebk/utils'
import type {
  ScreenDataStatus,
  ScreenLinkageContext,
  ScreenScaleContext,
  ScreenScaleMode,
  ScreenThemeConfig,
  ScreenThemeKey,
  UseScreenDataOptions,
} from '../runtime'

export type ScreenPanelVariant =
  | 'tech'
  | 'glass'
  | 'clean'
  | 'chamfer-hud'
  | 'title-notch'
  | 'scan-beam'
  | 'cyber-corners'
  | 'grid-blueprint'
  | 'executive-ridge'

export type ScreenHeaderVariant =
  | 'tech'
  | 'bordered'
  | 'minimal'
  | 'cyber-wing'
  | 'arc-horizon'
  | 'mecha-bracket'
  | 'command-ribbon'
  | 'pulse-wave'
  | 'holo-crest'

export type ScreenDecorationType =
  | 'section-title'
  | 'divider'
  | 'hud-reticle'
  | 'accent-strip'
  | 'kpi-pedestal'
  | 'status-badge'

export type ScreenDecorationVariant =
  | 'slash-flag'
  | 'chevron'
  | 'badge'
  | 'diamond'
  | 'pulse'
  | 'ruler'
  | 'chevrons'
  | 'blocks'
  | 'live'
  | 'stale'
  | 'fps'

export type ScreenSeverity = 'normal' | 'success' | 'warning' | 'danger'

export interface ScreenContainerProps {
  designWidth?: number
  designHeight?: number
  mode?: ScreenScaleMode
  theme?: ScreenThemeKey
  /** Custom `--vebk-screen-*` CSS variable overrides merged atop the active theme preset */
  themeTokens?: Record<string, string>
  initialFilters?: Recordable
  demoMode?: boolean
  /** Optional explicit container height for embedded previews (e.g. '680px') */
  height?: string | number
  showGridBg?: boolean
}

export interface ScreenHeaderProps {
  title: string
  subtitle?: string
  variant?: ScreenHeaderVariant
  /** Enable decorative SVG/CSS motion effects (default false) */
  animated?: boolean
  showClock?: boolean
  showFullscreen?: boolean
  showDemoBadge?: boolean
}

export interface ScreenGridProps {
  columns?: number
  gap?: number
  rowHeight?: number | string
  /** CSS grid-template-rows (e.g. 'auto minmax(280px, 1fr) minmax(240px, 1fr)') for 100% fullscreen height fill */
  rowTemplate?: string
}

export interface ScreenPanelProps {
  title?: string
  subtitle?: string
  variant?: ScreenPanelVariant
  /** Enable decorative border/scan motion effects (default false) */
  animated?: boolean
  status?: ScreenDataStatus
  updatedAt?: number | null
  expandable?: boolean
  loading?: boolean
  bodyPadding?: number | string
}

export interface ScreenNumberFlipProps {
  value?: number | null
  duration?: number
  decimals?: number
  prefix?: string
  suffix?: string
  separator?: string
  tileMode?: boolean
}

export interface ScreenMetricCardProps {
  title: string
  value?: number | null
  decimals?: number
  prefix?: string
  suffix?: string
  unit?: string
  trend?: number | null
  trendLabel?: string
  reverseTrendColor?: boolean
  sparkline?: number[]
  severity?: ScreenSeverity
  clickable?: boolean
  tileMode?: boolean
}

export interface ScreenScrollColumn {
  prop: string
  label: string
  width?: string | number
  align?: 'left' | 'center' | 'right'
  badge?: boolean
}

export interface ScreenScrollBoardProps {
  columns: ScreenScrollColumn[]
  data?: Recordable[]
  rowHeight?: number
  visibleRows?: number
  autoScroll?: boolean
  scrollInterval?: number
  pauseOnHover?: boolean
  showIndex?: boolean
  emptyText?: string
}

export interface ScreenRankItem {
  id?: string | number
  label: string
  value: number
  extra?: string
  color?: string
}

export interface ScreenRankBarProps {
  items?: ScreenRankItem[]
  max?: number
  unit?: string
  showRankBadge?: boolean
  clickable?: boolean
  activeId?: string | number | null
  linkageDimension?: string
  sourceId?: string
}

export interface ScreenChartCardProps {
  title?: string
  subtitle?: string
  variant?: ScreenPanelVariant
  /** Forwarded to inner ScreenPanel border motion toggle (default false) */
  animated?: boolean
  option?: Recordable | null
  buildOption?: (data: any, theme: ScreenThemeConfig) => Recordable | null
  dataSource?: UseScreenDataOptions<any>
  echarts?: EChartsLikeModule
  height?: number | string
  expandable?: boolean
  linkageDimension?: string
  sourceId?: string
}

export interface ScreenStageContext {
  scale: ScreenScaleContext
  theme: ScreenThemeConfig
  linkage: ScreenLinkageContext
}

export interface ScreenStageAdapter {
  mount: (container: HTMLElement, ctx: ScreenStageContext) => void | Promise<void>
  update?: (data: any, ctx: ScreenStageContext) => void
  resize?: () => void
  dispose?: () => void
}

export interface ScreenMapPoint {
  id: string
  label: string
  x: number
  y: number
  value?: number | string
  severity?: ScreenSeverity
  meta?: Recordable
}

export interface ScreenMapStageProps {
  title?: string
  adapter?: ScreenStageAdapter
  data?: any
  points?: ScreenMapPoint[]
  height?: number | string
  interactive?: boolean
  linkageDimension?: string
  sourceId?: string
}

export interface ScreenVideoStream {
  id: string
  title: string
  url?: string
  status?: 'online' | 'offline' | 'reconnecting'
  location?: string
  poster?: string
}

export interface ScreenVideoAdapter {
  attach: (videoEl: HTMLVideoElement, stream: ScreenVideoStream) => void | (() => void)
}

export interface ScreenVideoWallProps {
  streams?: ScreenVideoStream[]
  layout?: 1 | 4 | 9
  adapter?: ScreenVideoAdapter
  muted?: boolean
  showLayoutSwitch?: boolean
}

export interface ScreenDecorationProps {
  /** Atomic decoration family */
  type?: ScreenDecorationType
  /** Sub-style variant depending on `type` */
  variant?: ScreenDecorationVariant
  /** Primary label (section title, HUD tag, badge text, or KPI caption) */
  title?: string
  /** Secondary label (section code, coordinates, or telemetry meta) */
  subtitle?: string
  /** Highlight metric value for `kpi-pedestal` */
  value?: number | string
  /** Value unit suffix for `kpi-pedestal` */
  unit?: string
  /** Enable decorative SVG/CSS motion effects (default false) */
  animated?: boolean
}
