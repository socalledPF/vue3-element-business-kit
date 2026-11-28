import type { ComponentSize, Recordable } from '@vebk/utils'
import type { ProFormSchema } from '../form/types'

export type ProSearchActionPosition = 'inline' | 'new-line'

export interface ProSearchProps<TModel extends Recordable = Recordable> {
  schemas: ProFormSchema<TModel>[]
  modelValue?: TModel
  defaultCollapsed?: boolean
  /**
   * Number of rows to display when collapsed (used when `defaultVisibleCount` is not specified)
   * @default 1
   */
  collapsedRows?: number
  /**
   * Explicit number of fields visible when collapsed (overrides `collapsedRows`)
   */
  defaultVisibleCount?: number
  collapsible?: boolean
  /**
   * Maximum columns per row (or fixed columns when `responsive` is false)
   * @default 4
   */
  columns?: number
  /**
   * Automatically adjust columns based on container width via ResizeObserver
   * @default true
   */
  responsive?: boolean
  /**
   * Minimum width (px) per column when `responsive` is enabled
   * @default 280
   */
  minColumnWidth?: number
  /**
   * Action buttons placement strategy:
   * - 'inline': share the last row when space allows, otherwise wrap cleanly to the next row right-aligned
   * - 'new-line': always render actions on their own bottom row right-aligned
   * @default 'inline'
   */
  actionPosition?: ProSearchActionPosition
  gutter?: number
  labelWidth?: string | number
  size?: ComponentSize
  loading?: boolean
  card?: boolean
  searchText?: string
  resetText?: string
  resetImmediate?: boolean
}
