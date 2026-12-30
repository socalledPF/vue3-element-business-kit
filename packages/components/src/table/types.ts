import type { VNodeChild } from 'vue'
import type { TableInstance } from 'element-plus'
import type { DictTagType, TablePaginationOption, VebkDictItem, VebkTableConfig } from '@vebk/hooks'
import type {
  ComponentSize,
  DesensitizeRule,
  FormatMoneyOptions,
  FormatPercentOptions,
  MaybePromise,
  Recordable,
} from '@vebk/utils'
import type { ProActionItem } from '../action-bar/types'
import type { ProDictTagMode } from '../dict-tag/types'
import type { ProFilterViewsProps } from '../filter-views/types'
import type { ProFormSchema } from '../form/types'
import type { ProSearchProps } from '../search/types'
import type { ProDisplayValueType } from '../shared/ProValueDisplay.vue'

export type ProTableSummaryRule<TRow = any> =
  | boolean
  | 'sum'
  | 'avg'
  | 'count'
  | ((values: number[], rows: TRow[]) => string | number)

export interface ProTableEditableConfig<TRow = any> {
  mode?: 'single' | 'multiple'
  autoEditActions?: boolean
  onSave?: (row: TRow, index: number, changes: Partial<TRow>) => MaybePromise<any | false>
  onCancel?: (row: TRow, index: number) => void
}

export interface ProTableExportConfig<TRow = any> {
  filename?: string
  columns?: string[]
  selectedOnly?: boolean
  request?: (params: Recordable, selectedRows: TRow[]) => MaybePromise<void>
  customExport?: (rows: TRow[], columns: ProTableColumn<TRow>[]) => MaybePromise<void>
}

export interface ProTableTreeProps {
  children?: string
  hasChildren?: string
  checkStrictly?: boolean
}

export interface ProTableSyncUrlConfig {
  /** Optional query key prefix to isolate multiple tables on the same page */
  prefix?: string
  /** History update strategy (default: 'replace') */
  mode?: 'replace' | 'push'
  /** Sync currentPage & pageSize to URL (default: true) */
  syncPagination?: boolean
  /** Sync sortField & sortOrder to URL (default: true) */
  syncSort?: boolean
  /** Search field keys excluded from URL syncing */
  exclude?: string[]
}

export interface ProTableColumn<TRow = any> {
  prop?: string
  label?: string
  key?: string
  type?: 'selection' | 'index' | 'expand'
  width?: string | number
  minWidth?: string | number
  resizable?: boolean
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
  /**
   * Enable inline editing on this column (boolean, predicate, or ProFormSchema override)
   */
  editable?: boolean | Partial<ProFormSchema<Recordable>> | ((row: TRow, index: number) => boolean)
  /**
   * Column-level aggregation rule for table summary row
   */
  summary?: ProTableSummaryRule<TRow>
  /**
   * Exclude column from built-in CSV export
   */
  hideInExport?: boolean
  /**
   * Nested child columns for multi-level grouped table headers
   */
  children?: ProTableColumn<TRow>[]
  columnProps?: Recordable
}

export interface ProTableToolbarConfig {
  refresh?: boolean
  density?: boolean
  columnSetting?: boolean
  fullscreen?: boolean
  export?: boolean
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
  reserveSelection?: boolean
  showIndex?: boolean
  showExpand?: boolean
  treeProps?: ProTableTreeProps
  lazy?: boolean
  load?: (row: TRow, treeNode: any, resolve: (data: TRow[]) => void) => void
  defaultExpandAll?: boolean
  expandRowKeys?: Array<string | number>
  showSummary?: boolean
  sumText?: string
  summaryMethod?: (param: { columns: any[]; data: TRow[] }) => string[]
  editable?: boolean | ProTableEditableConfig<TRow>
  exportable?: boolean
  exportConfig?: ProTableExportConfig<TRow>
  filterViews?: Omit<ProFilterViewsProps, 'currentParams'>
  /**
   * Enable virtual scrolling via Element Plus ElTableV2 for 10k+ row datasets
   */
  virtual?: boolean
  virtualHeight?: number
  rowHeight?: number
  defaultSize?: ComponentSize
  persistenceKey?: string
  /**
   * Enable column width drag resizing (auto-persisted when `persistenceKey` is set)
   */
  columnResizable?: boolean
  /**
   * Enable drag-and-drop header column reordering (auto-persisted when `persistenceKey` is set)
   */
  columnDraggable?: boolean
  /**
   * Sync search params, pagination, and sorting with URL query string via parseQuery/stringifyQuery
   */
  syncUrl?: boolean | ProTableSyncUrlConfig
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
  search: (params?: Recordable) => Promise<void>
  getSelectionRows: () => TRow[]
  clearSelection: () => void
  getSearchParams: () => Recordable
  setSearchParams: (params: Recordable) => void
  startEdit: (row: TRow, index?: number) => boolean
  cancelEdit: (row: TRow, index?: number) => void
  saveEdit: (row: TRow, index?: number) => Promise<boolean>
  isEditing: (row: TRow, index?: number) => boolean
  exportData: () => Promise<void>
  reorderColumns: (fromKey: string, toKey: string) => boolean
  resetColumnSettings: () => void
  tableRef: TableInstance | undefined
  searchRef: any
  data: { value: TRow[] }
  total: { value: number }
  loading: { value: boolean }
}
