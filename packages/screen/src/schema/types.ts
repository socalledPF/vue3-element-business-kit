import type { Component } from 'vue'
import type { EChartsLikeModule } from '@vebk/charts'
import type { Recordable } from '@vebk/utils'
import type { ScreenHeaderVariant, ScreenPanelVariant } from '../components/types'
import type { ScreenScaleMode, ScreenThemeKey, UseScreenDataOptions } from '../runtime'

export type ScreenWidgetCategory =
  | 'metric'
  | 'chart'
  | 'list'
  | 'stage'
  | 'media'
  | 'decoration'
  | 'custom'

export interface ScreenWidgetMeta {
  type: string
  label: string
  category: ScreenWidgetCategory
  defaultSize: { colSpan: number; rowSpan: number }
  defaultProps?: Recordable
}

export interface ScreenWidgetDefinition {
  component: Component
  meta: ScreenWidgetMeta
}

export interface ScreenNodeSchema {
  id: string
  type: string
  title?: string
  /** Grid layout coordinates when schema.layoutMode === 'grid' */
  grid?: { colSpan: number; rowSpan?: number }
  /** Free-canvas absolute coordinates for 1:1 Figma layout & Phase 3 designer */
  rect?: { x: number; y: number; w: number; h: number; zIndex?: number }
  props?: Recordable
  /** Reference key into ScreenRenderer.dataSources */
  dataSourceKey?: string
  /** Wrap widget inside ScreenPanel automatically when true */
  panel?: boolean
  /** Per-node ScreenPanel / ScreenChartCard frame variant override */
  panelVariant?: ScreenPanelVariant
  /** Named slot override (`#widget-<id>` or explicit `slot`) for hybrid Pro-Code escape hatch */
  slot?: string
  /** Optional lock flag preventing accidental drag/resize/delete in visual designers */
  locked?: boolean
  /** Optional group identifier for multi-node grouping in visual designers */
  groupId?: string
}

export interface ScreenSchema {
  id: string
  title: string
  subtitle?: string
  designWidth?: number
  designHeight?: number
  scaleMode?: ScreenScaleMode
  theme?: ScreenThemeKey
  /** Optional `--vebk-screen-*` custom CSS variable overrides from Screen Theme Studio */
  themeTokens?: Record<string, string>
  headerVariant?: ScreenHeaderVariant
  /** Default ScreenPanel / ScreenChartCard frame variant for the whole screen */
  panelVariant?: ScreenPanelVariant
  /** Enable decorative vector/CSS motion across header, panels, and decorations (default false) */
  animated?: boolean
  layoutMode?: 'grid' | 'canvas'
  gridColumns?: number
  gridGap?: number
  gridRowTemplate?: string
  initialFilters?: Recordable
  nodes: ScreenNodeSchema[]
}

export interface ScreenRendererProps {
  schema: ScreenSchema
  dataSources?: Record<string, UseScreenDataOptions<any>>
  echarts?: EChartsLikeModule
  height?: string | number
  demoMode?: boolean
  showHeader?: boolean
}
