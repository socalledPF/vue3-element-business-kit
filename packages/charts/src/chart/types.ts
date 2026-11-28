import type { Recordable } from '@vebk/utils'

export interface EChartsLikeInstance {
  setOption: (option: Recordable, notMerge?: boolean) => void
  resize: (opts?: Recordable) => void
  dispose: () => void
  isDisposed?: () => boolean
  getDataURL?: (opts?: Recordable) => string
  on?: (eventName: string, handler: (...args: any[]) => void) => void
  off?: (eventName: string, handler?: (...args: any[]) => void) => void
}

export interface EChartsLikeModule {
  init: (
    dom: HTMLElement,
    theme?: string | Recordable | null,
    opts?: { renderer?: 'canvas' | 'svg'; width?: number | 'auto'; height?: number | 'auto' },
  ) => EChartsLikeInstance
}

export interface ProChartProps {
  option?: Recordable | null
  echarts?: EChartsLikeModule
  width?: string | number
  height?: string | number
  theme?: string | Recordable
  autoDarkTheme?: boolean
  autoResize?: boolean
  renderer?: 'canvas' | 'svg'
  loading?: boolean
  empty?: boolean
  emptyText?: string
  notMerge?: boolean
}
