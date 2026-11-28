import type { ComponentSize, Recordable } from '@vebk/utils'

export interface ProSelectOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
  raw?: Recordable
}

export interface ProSelectRequestParams {
  keyword: string
  page: number
  pageSize: number
}

export interface ProSelectRequestResult {
  list: any[]
  total?: number
  hasMore?: boolean
}

export interface ProSelectFieldNames {
  label?: string
  value?: string
  disabled?: string
}

export interface ProSelectProps {
  modelValue?: any
  options?: any[]
  dictType?: string
  request?: (params: ProSelectRequestParams) => Promise<ProSelectRequestResult | any[]>
  /**
   * Backfill labels for selected values not yet present in current remote page
   */
  resolveSelected?: (values: Array<string | number>) => Promise<any[]>
  initialOptions?: any[]
  fieldNames?: ProSelectFieldNames
  multiple?: boolean
  collapseTags?: boolean
  collapseTagsTooltip?: boolean
  maxCollapseTags?: number
  filterable?: boolean
  clearable?: boolean
  disabled?: boolean
  placeholder?: string
  size?: ComponentSize
  pageSize?: number
  debounceMs?: number
  immediate?: boolean
  /**
   * Use Element Plus ElSelectV2 virtualized dropdown for large option lists
   */
  virtual?: boolean
  height?: number
}
