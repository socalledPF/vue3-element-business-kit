import type { VNodeChild } from 'vue'
import type { TableInstance } from 'element-plus'
import type { DictTagType, TablePaginationOption, VebkDictItem, VebkTableConfig } from '@vebk/hooks'
import type {
  ComponentSize,
  DesensitizeRule,
  FormatMoneyOptions,
  FormatPercentOptions,
  Recordable,
} from '@vebk/utils'
import type { ProActionItem } from '../action-bar/types'
import type { ProDictTagMode } from '../dict-tag/types'
import type { ProFormSchema } from '../form/types'
import type { ProSearchProps } from '../search/types'
import type { ProDisplayValueType } from '../shared/ProValueDisplay.vue'

export interface ProTableColumn<TRow = any> {
  prop?: string
  label?: string
  key?: string
  type?: 'selection' | 'index' | 'expand'
  width?: string | number
  minWidth?: string | number
  fixed?: boolean | 'left' | 'right'
  align?: 'left' | 'center' | 'right'
  headerAlign?: 'left' | 'center' | 'right'
  sortable?: boolean | 'custom'
  showOverflowTooltip?: boolean
  hideInTable?: boolean
  defaultVisible?: boolean
  valueType?: ProDisplayValueType | 'action' | 'custom'
  dictType?: string
  dictOptions?: VebkDictItem[]
  dictMode?: ProDictTagMode
  dateFormat?: string
  moneyOptions?: FormatMoneyOptions
  percentOptions?: FormatPercentOptions
  tagType?: DictTagType
  copyable?: boolean
  desensitize?: DesensitizeRule
  desensitizeToggleable?: boolean
  emptyText?: string
  formatter?: (row: TRow, column: ProTableColumn<TRow>, value: any, index: number) => string
  render?: (ctx: { row: TRow; value: any; index: number; column: ProTableColumn<TRow> }) => VNodeChild
  slot?: string
  headerSlot?: string
  onLinkClick?: (row: TRow, value: any, index: number) => void
  actions?: ProActionItem<TRow>[] | ((row: TRow, index: number) => ProActionItem<TRow>[])
  actionMaxVisible?: number
  search?: boolean | (Partial<ProFormSchema> & { order?: number })
  hideInSearch?: boolean
  columnProps?: Recordable
}

export interface ProTableToolbarConfig {
  refresh?: boolean
  density?: boolean
  columnSetting?: boolean
  fullscreen?: boolean
}

export interface ProTableProps<TRow = any> {
  columns: ProTableColumn<TRow>[]
  request?: (params: Recordable) => Promise<any>
  data?: TRow[]
  rowKey?: string | ((row: TRow) => string)
  title?: string
  subtitle?: string
  defaultParams?: Recordable
  immediate?: boolean
  pagination?: boolean | TablePaginationOption
  search?: boolean
  searchSchemas?: ProFormSchema[]
  searchProps?: Partial<Omit<ProSearchProps, 'schemas'>>
  showToolbar?: boolean
  toolbar?: ProTableToolbarConfig
  card?: boolean
  border?: boolean
  stripe?: boolean
  selection?: boolean
  showIndex?: boolean
  defaultSize?: ComponentSize
  persistenceKey?: string
  tableConfig?: VebkTableConfig
  beforeSearch?: (params: Recordable) => Recordable
  transformResponse?: (response: unknown) => { list: TRow[]; total: number }
  tableProps?: Recordable
  emptyText?: string
}

export interface ProTableExpose<TRow = any> {
  refresh: () => Promise<void>
  reload: () => Promise<void>
  reset: () => Promise<void>
  getSelectionRows: () => TRow[]
  clearSelection: () => void
  getSearchParams: () => Recordable
  setSearchParams: (params: Recordable) => void
  tableRef: TableInstance | undefined
}
