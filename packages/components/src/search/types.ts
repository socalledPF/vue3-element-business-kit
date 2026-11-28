import type { ComponentSize, Recordable } from '@vebk/utils'
import type { ProFormSchema } from '../form/types'

export interface ProSearchProps<TModel extends Recordable = Recordable> {
  schemas: ProFormSchema<TModel>[]
  modelValue?: TModel
  defaultCollapsed?: boolean
  defaultVisibleCount?: number
  collapsible?: boolean
  columns?: number
  gutter?: number
  labelWidth?: string | number
  size?: ComponentSize
  loading?: boolean
  card?: boolean
  searchText?: string
  resetText?: string
  resetImmediate?: boolean
}
