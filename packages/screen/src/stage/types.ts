import type { EChartsLikeModule } from '@vebk/charts'
import type { Recordable } from '@vebk/utils'
import type { UseScreenDataOptions } from '../runtime'
import type { ScreenSchema } from '../schema/types'

export interface ScreenStageSlide {
  id: string
  label: string
  subtitle?: string
  /** Optional short code badge (e.g. '01', 'IOC', 'OPS') */
  code?: string
  /** Optional status or counter badge (e.g. alert count) */
  badge?: string | number
  disabled?: boolean
  /** Optional ScreenSchema auto-rendered by ScreenRenderer when no custom slot is supplied */
  schema?: ScreenSchema
  meta?: Recordable
}

export interface ScreenStageRotationProps {
  slides: ScreenStageSlide[]
  /** Active slide id or 0-based index */
  modelValue?: string | number
  /** Enable automatic timed rotation */
  autoplay?: boolean
  /** Rotation interval in ms (default 12000) */
  interval?: number
  /** Loop around when reaching the first or last slide (default true) */
  loop?: boolean
  /** Pause rotation while mouse hovers or focus enters stage (default true) */
  pauseOnHover?: boolean
  /** Pause rotation when browser tab is hidden (default true) */
  pauseWhenHidden?: boolean
  /** Enable keyboard & remote control navigation on the stage element (default true) */
  keyboard?: boolean
  /** Also listen to window-level keyboard/remote keys for dedicated fullscreen wall displays (default false) */
  globalKeyboard?: boolean
  /** Keep inactive slides mounted via v-show to preserve chart/video instances (default false) */
  keepAlive?: boolean
  /** Explicit stage height (e.g. '640px' or 640) */
  height?: string | number
  /** Forwarded to inner ScreenRenderer when a slide uses `schema` */
  dataSources?: Record<string, UseScreenDataOptions<any>>
  echarts?: EChartsLikeModule
  demoMode?: boolean
  showHeader?: boolean
}

export interface ScreenCarouselProps extends ScreenStageRotationProps {
  /** Show prev/next and play/pause controls (default true) */
  showControls?: boolean
  /** Show bottom slide indicator bar (default true) */
  showIndicators?: boolean
  /** Show subtle rotation indicator bar when actively rotating (default true) */
  showProgress?: boolean
}

export type ScreenTabStageVariant = 'tech' | 'pills' | 'underline'

export interface ScreenTabStageProps extends ScreenStageRotationProps {
  /** Optional stage bar title displayed on the left of tabs */
  title?: string
  /** Tab bar visual style (default 'tech') */
  variant?: ScreenTabStageVariant
  /** Position of the tab navigation bar (default 'top') */
  tabPosition?: 'top' | 'bottom'
  /** Show rotation play/pause toggle button when multiple slides exist (default true) */
  showPlayToggle?: boolean
}
