import type { Recordable } from '@vebk/utils'
import type { ProFormSchema } from '../form/types'

export interface ProFormListProps<TItem extends Recordable = Recordable> {
  modelValue?: TItem[]
  /**
   * Parent ElForm field prop prefix (e.g. 'items') so nested validation paths resolve to 'items.0.name'
   */
  propPrefix?: string
  schemas: ProFormSchema<TItem>[]
  columns?: number
  gutter?: number
  min?: number
  max?: number
  addable?: boolean
  copyable?: boolean
  sortable?: boolean
  removable?: boolean
  disabled?: boolean
  readonly?: boolean
  creatorButtonText?: string
  defaultItemValue?: Partial<TItem> | (() => Partial<TItem>)
  itemTitle?: string | ((index: number, item: TItem) => string)
}
