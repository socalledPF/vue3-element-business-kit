<script setup lang="ts">
import { computed, h, onMounted, provide, reactive, ref, triggerRef, useSlots, watch } from 'vue'
import type { VNode } from 'vue'
import type { TableInstance } from 'element-plus'
import {
  ElAutoResizer,
  ElButton,
  ElCheckbox,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElIcon,
  ElMessage,
  ElPagination,
  ElPopover,
  ElTable,
  ElTableColumn,
  ElTableV2,
  ElTooltip,
  vLoading,
} from 'element-plus'
import {
  ArrowDown,
  ArrowUp,
  Download,
  FullScreen,
  Operation,
  Refresh,
  Setting,
} from '@element-plus/icons-vue'
import { useGlobalConfig, useLocale, useNamespace, useTable } from '@vebk/hooks'
import type { ComponentSize, Recordable } from '@vebk/utils'
import {
  deepClone,
  desensitizeValue,
  downloadCsv,
  formatDate,
  formatMoney,
  formatPercent,
  getByPath,
  isEmptyValue,
  isPlainObject,
  parseQuery,
  safeSum,
  setByPath,
  stringifyQuery,
} from '@vebk/utils'
import { ProActionBar } from '../action-bar'
import type { ProActionItem } from '../action-bar/types'
import { ProFilterViews } from '../filter-views'
import ProFormField from '../form/ProFormField.vue'
import type { ProFormSchema, ProFormValueType } from '../form/types'
import { ProSearch } from '../search'
import ProValueDisplay from '../shared/ProValueDisplay.vue'
import { renderWithHostScope, resolveHostScope, VEBK_HOST_SCOPE_KEY } from '../shared/render-scope'
import type {
  ProTableColumn,
  ProTableEditableConfig,
  ProTableProps,
  ProTableSyncUrlConfig,
} from './types'

interface ResolvedTableColumn extends ProTableColumn {
  _key: string
  _children?: ResolvedTableColumn[]
}

defineOptions({
  name: 'ProTable',
})

const props = withDefaults(defineProps<ProTableProps>(), {
  columns: () => [],
  immediate: true,
  pagination: true,
  search: true,
  showToolbar: true,
  toolbar: () => ({
    refresh: true,
    density: true,
    columnSetting: true,
    fullscreen: true,
  }),
  card: true,
  border: false,
  stripe: false,
  selection: false,
  showIndex: false,
  showExpand: false,
  defaultExpandAll: false,
  showSummary: false,
  exportable: false,
  virtual: false,
  virtualHeight: 480,
  rowHeight: 48,
  columnResizable: false,
  columnDraggable: false,
  syncUrl: false,
})

const emit = defineEmits<{
  (e: 'selection-change', rows: any[]): void
  (e: 'load-success', list: any[], total: number): void
  (e: 'load-error', error: Error): void
  (e: 'search', params: Recordable): void
  (e: 'reset'): void
  (e: 'row-save', row: any, index: number, changes: Recordable): void
  (e: 'row-cancel-edit', row: any, index: number): void
  (e: 'export', payload: { rows: any[]; params: Recordable }): void
  (e: 'column-resize', key: string, newWidth: number, oldWidth: number): void
  (e: 'column-reorder', orderedKeys: string[], fromKey: string, toKey: string): void
}>()

const ns = useNamespace('pro-table')
const slots = useSlots()
const { t } = useLocale()
const globalConfig = useGlobalConfig()
const hostScope = resolveHostScope()
if (hostScope.scopeId) {
  provide(VEBK_HOST_SCOPE_KEY, hostScope)
}

const draggingColKey = ref<string | null>(null)
const dragOverColKey = ref<string | null>(null)

const tableRef = ref<TableInstance>()
const searchRef = ref<InstanceType<typeof ProSearch>>()
const density = ref<ComponentSize>(props.defaultSize ?? globalConfig.value.size ?? 'default')
const isFullscreen = ref(false)
const selectedRows = ref<Recordable[]>([])
const exporting = ref(false)

// Inline editing state
const editingMap = reactive<Record<string, Recordable>>({})
const savingMap = reactive<Record<string, boolean>>({})
const cellErrorMap = reactive<Record<string, Record<string, string>>>({})

const editableConfig = computed<ProTableEditableConfig | null>(() => {
  if (!props.editable) return null
  if (props.editable === true) {
    return { mode: 'single', autoEditActions: true }
  }
  return {
    mode: props.editable.mode ?? 'single',
    autoEditActions: props.editable.autoEditActions ?? true,
    onSave: props.editable.onSave,
    onCancel: props.editable.onCancel,
  }
})

const toolbarOptions = computed(() => ({
  refresh: props.toolbar?.refresh ?? true,
  density: props.toolbar?.density ?? true,
  columnSetting: props.toolbar?.columnSetting ?? true,
  fullscreen: props.toolbar?.fullscreen ?? true,
  export: props.toolbar?.export ?? Boolean(props.exportable || props.exportConfig),
}))

const resolvedReserveSelection = computed(() => {
  if (!props.rowKey) return false
  if (props.reserveSelection !== undefined) return props.reserveSelection
  return true
})

function collectLeafColumns<T extends ProTableColumn>(cols: T[]): T[] {
  const out: T[] = []
  for (const col of cols) {
    if (col.children?.length) {
      out.push(...collectLeafColumns(col.children as T[]))
    } else {
      out.push(col)
    }
  }
  return out
}

const allLeafColumns = computed(() => collectLeafColumns(props.columns))

const hasColumnSummary = computed(() => allLeafColumns.value.some((col) => Boolean(col.summary)))
const resolvedShowSummary = computed(() => Boolean(props.showSummary || hasColumnSummary.value))

// Derive search schemas from columns (including nested grouped leaf columns) or explicit searchSchemas prop
const resolvedSearchSchemas = computed<ProFormSchema[]>(() => {
  if (props.search === false) return []
  if (props.searchSchemas?.length) return props.searchSchemas

  const items: Array<{ order: number; schema: ProFormSchema }> = []
  allLeafColumns.value.forEach((col, idx) => {
    if (!col.prop || col.hideInSearch || !col.search) return
    const cfg = typeof col.search === 'object' ? col.search : {}
    const { order, ...restCfg } = cfg
    let defaultValueType: ProFormValueType = 'input'
    if (col.dictType || col.dictOptions) {
      defaultValueType = 'select'
    } else if (col.valueType === 'date' || col.valueType === 'datetime') {
      defaultValueType = 'daterange'
    }
    items.push({
      order: order ?? idx,
      schema: {
        ...restCfg,
        prop: restCfg.prop ?? col.prop,
        label: restCfg.label ?? col.label,
        valueType: restCfg.valueType ?? defaultValueType,
        dictType: restCfg.dictType ?? col.dictType,
        options:
          restCfg.options ??
          col.dictOptions?.map((item) => ({
            label: item.label,
            value: item.value,
            disabled: item.disabled,
          })),
      },
    })
  })

  return items.sort((a, b) => a.order - b.order).map((i) => i.schema)
})

const syncUrlConfig = computed<Required<ProTableSyncUrlConfig> | null>(() => {
  if (!props.syncUrl) return null
  if (props.syncUrl === true) {
    return { prefix: '', mode: 'replace', syncPagination: true, syncSort: true, exclude: [] }
  }
  return {
    prefix: props.syncUrl.prefix ?? '',
    mode: props.syncUrl.mode ?? 'replace',
    syncPagination: props.syncUrl.syncPagination !== false,
    syncSort: props.syncUrl.syncSort !== false,
    exclude: props.syncUrl.exclude ?? [],
  }
})

const {
  data: tableData,
  loading,
  total,
  currentPage,
  pageSize,
  pageSizes,
  searchParams,
  sortState,
  search,
  reload,
  refresh,
  reset,
  handlePageChange,
  handleSizeChange,
  handleSortChange,
} = useTable({
  request: () => props.request,
  staticData: () => props.data,
  defaultParams: () => props.defaultParams,
  immediate: props.immediate && !props.syncUrl,
  pagination: () => props.pagination,
  tableConfig: () => props.tableConfig,
  beforeSearch: props.beforeSearch,
  transformResponse: props.transformResponse,
  onLoadSuccess: (list, count) => emit('load-success', list, count),
  onLoadError: (err) => emit('load-error', err),
})

// Prune stale inline edit drafts whenever tableData updates (pagination/search/refresh)
watch(tableData, (rows) => {
  const activeKeys = new Set(rows.map((r, i) => resolveRowKey(r, i)))
  for (const key of Object.keys(editingMap)) {
    if (!activeKeys.has(key)) {
      delete editingMap[key]
      delete cellErrorMap[key]
      delete savingMap[key]
    }
  }
})

// Row key resolution
function resolveRowKey(row: Recordable, index = 0): string {
  if (typeof props.rowKey === 'function') {
    return String(props.rowKey(row))
  }
  if (typeof props.rowKey === 'string') {
    const val = getByPath(row, props.rowKey)
    if (val !== undefined && val !== null) return String(val)
  }
  if (row?.id !== undefined && row?.id !== null) return String(row.id)
  if (row?.key !== undefined && row?.key !== null) return String(row.key)
  return `__row_${index}`
}

function isEditing(row: Recordable, index = 0): boolean {
  return Boolean(editingMap[resolveRowKey(row, index)])
}

function isColumnEditable(col: ProTableColumn, row: Recordable, index: number): boolean {
  if (!col.prop || !col.editable) return false
  if (typeof col.editable === 'function') return col.editable(row, index)
  return true
}

function buildEditFieldSchema(col: ProTableColumn): ProFormSchema {
  const override = typeof col.editable === 'object' ? col.editable : {}
  let defaultValueType: ProFormValueType = 'input'
  if (col.dictType || col.dictOptions) {
    defaultValueType = 'select'
  } else if (col.valueType === 'money' || col.valueType === 'percent') {
    defaultValueType = 'number'
  } else if (col.valueType === 'date') {
    defaultValueType = 'date'
  } else if (col.valueType === 'datetime') {
    defaultValueType = 'datetime'
  }

  return {
    prop: col.prop ?? '',
    label: col.label,
    valueType: override.valueType ?? defaultValueType,
    dictType: override.dictType ?? col.dictType,
    options:
      override.options ??
      col.dictOptions?.map((item) => ({
        label: item.label,
        value: item.value,
        disabled: item.disabled,
      })),
    clearable: false,
    ...override,
  }
}

function startEdit(row: Recordable, index = 0): boolean {
  const key = resolveRowKey(row, index)
  if (editingMap[key]) return true

  const mode = editableConfig.value?.mode ?? 'single'
  if (mode === 'single' && Object.keys(editingMap).length > 0) {
    ElMessage.warning(t('proTable.singleEditTip'))
    return false
  }

  editingMap[key] = deepClone(row)
  cellErrorMap[key] = {}
  return true
}

function cancelEdit(row: Recordable, index = 0): void {
  const key = resolveRowKey(row, index)
  if (!editingMap[key]) return
  delete editingMap[key]
  delete cellErrorMap[key]
  delete savingMap[key]
  editableConfig.value?.onCancel?.(row, index)
  emit('row-cancel-edit', row, index)
}

function updateEditCell(row: Recordable, index: number, prop: string, val: any) {
  const key = resolveRowKey(row, index)
  const draft = editingMap[key]
  if (!draft) return
  setByPath(draft, prop, val)
  if (cellErrorMap[key]?.[prop]) {
    delete cellErrorMap[key][prop]
  }
}

function isValueEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    try {
      return JSON.stringify(a) === JSON.stringify(b)
    } catch {
      return false
    }
  }
  return false
}

function validateEditRow(row: Recordable, index: number): boolean {
  const key = resolveRowKey(row, index)
  const draft = editingMap[key]
  if (!draft) return true

  const errors: Record<string, string> = {}
  for (const col of visibleLeafColumns.value) {
    if (!col.prop || !isColumnEditable(col, draft, index)) continue
    const schema = buildEditFieldSchema(col)
    const val = getByPath(draft, col.prop)
    const isRequired =
      typeof schema.required === 'function' ? schema.required(draft) : Boolean(schema.required)
    const fallbackMsg = t('proForm.requiredInput', { label: col.label ?? col.prop })

    if (isRequired && isEmptyValue(val, { emptyArrayIsEmpty: true })) {
      errors[col.prop] = fallbackMsg
      continue
    }

    if (schema.rules?.length) {
      for (const rule of schema.rules) {
        const ruleMsg = typeof rule.message === 'string' ? rule.message : fallbackMsg
        if (rule.required && isEmptyValue(val, { emptyArrayIsEmpty: true })) {
          errors[col.prop] = ruleMsg
          break
        }
        if (val !== undefined && val !== null && val !== '') {
          if (rule.pattern) {
            try {
              const regex =
                rule.pattern instanceof RegExp
                  ? new RegExp(rule.pattern.source, rule.pattern.flags.replace(/[gy]/g, ''))
                  : new RegExp(rule.pattern)
              if (!regex.test(String(val))) {
                errors[col.prop] = ruleMsg
                break
              }
            } catch {
              // Ignore malformed regex string
            }
          }
          const lenTarget =
            typeof val === 'number'
              ? val
              : typeof val === 'string' || Array.isArray(val)
                ? val.length
                : null
          if (lenTarget !== null) {
            if (typeof rule.min === 'number' && lenTarget < rule.min) {
              errors[col.prop] = ruleMsg
              break
            }
            if (typeof rule.max === 'number' && lenTarget > rule.max) {
              errors[col.prop] = ruleMsg
              break
            }
            if (typeof rule.len === 'number' && lenTarget !== rule.len) {
              errors[col.prop] = ruleMsg
              break
            }
          }
        }
        if (typeof rule.validator === 'function') {
          let syncErr: string | null = null
          try {
            ;(rule.validator as any)(rule, val, (e?: Error | string) => {
              if (e) syncErr = e instanceof Error ? e.message : String(e)
            })
          } catch (e) {
            syncErr = e instanceof Error ? e.message : String(e)
          }
          if (syncErr) {
            errors[col.prop] = syncErr
            break
          }
        }
      }
    }
  }

  cellErrorMap[key] = errors
  return Object.keys(errors).length === 0
}

async function saveEdit(row: Recordable, index = 0): Promise<boolean> {
  const key = resolveRowKey(row, index)
  const draft = editingMap[key]
  if (!draft || savingMap[key]) return false

  if (!validateEditRow(row, index)) {
    return false
  }

  const changes: Recordable = {}
  for (const col of visibleLeafColumns.value) {
    if (!col.prop || !isColumnEditable(col, draft, index)) continue
    const nextVal = getByPath(draft, col.prop)
    const prevVal = getByPath(row, col.prop)
    if (!isValueEqual(nextVal, prevVal)) {
      changes[col.prop] = nextVal
    }
  }

  savingMap[key] = true
  try {
    const res = await editableConfig.value?.onSave?.(draft, index, changes)
    if (res === false || !editingMap[key]) {
      return false
    }
    const mergedRow = isPlainObject(res) ? { ...deepClone(draft), ...res } : deepClone(draft)
    Object.assign(row, mergedRow)
    triggerRef(tableData)
    delete editingMap[key]
    delete cellErrorMap[key]
    emit('row-save', row, index, changes)
    return true
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : t('common.noData'))
    return false
  } finally {
    savingMap[key] = false
  }
}

// Column settings with optional localStorage persistence (visibility, order, fixed, width, nested widths)
interface ColumnStateItem {
  key: string
  visible: boolean
  fixed?: boolean | 'left' | 'right'
  width?: number
  childWidths?: Record<string, number>
}

function getColumnKey(col: ProTableColumn, index: number, prefix = ''): string {
  const base = col.key ?? col.prop ?? col.type ?? (col.label ? `group-${col.label}-${index}` : `col-${index}`)
  return prefix ? `${prefix}.${base}` : base
}

function resolveColumnTree(
  col: ProTableColumn,
  key: string,
  childWidths?: Record<string, number>,
): ResolvedTableColumn {
  const rawChildren = col.children?.filter((child) => !child.hideInTable)
  if (!rawChildren?.length) {
    return {
      ...col,
      _key: key,
      width: childWidths?.[key] ?? col.width,
    }
  }
  return {
    ...col,
    _key: key,
    _children: rawChildren.map((child, idx) =>
      resolveColumnTree(child, getColumnKey(child, idx, key), childWidths),
    ),
  }
}

function normalizeFixed(val: unknown): boolean | 'left' | 'right' | undefined {
  if (val === true || val === 'left') return 'left'
  if (val === 'right') return 'right'
  if (val === false) return false
  return undefined
}

function sanitizeChildWidths(input: unknown): Record<string, number> | undefined {
  if (!isPlainObject(input)) return undefined
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(input)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue
    if (typeof v === 'number' && Number.isFinite(v) && v >= 40) {
      out[k] = Math.round(v)
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

const storageKey = computed(() =>
  props.persistenceKey ? `vebk:pro-table:cols:${props.persistenceKey}` : '',
)

const tableColumnsWithKey = computed(() =>
  props.columns
    .map((col, idx) => ({ col, key: getColumnKey(col, idx) }))
    .filter(({ col }) => !col.hideInTable),
)

const columnStates = ref<ColumnStateItem[]>([])

function buildDefaultColumnStates(): ColumnStateItem[] {
  return tableColumnsWithKey.value.map(({ col, key }) => ({
    key,
    visible: col.defaultVisible !== false,
    fixed: normalizeFixed(col.fixed),
  }))
}

function loadColumnStates() {
  const defaults = buildDefaultColumnStates()
  if (!storageKey.value || typeof window === 'undefined') {
    columnStates.value = defaults
    return
  }
  try {
    const savedRaw = window.localStorage.getItem(storageKey.value)
    if (!savedRaw) {
      columnStates.value = defaults
      return
    }
    const saved = JSON.parse(savedRaw)
    if (!Array.isArray(saved)) {
      columnStates.value = defaults
      return
    }
    const defaultMap = new Map(defaults.map((item) => [item.key, item]))
    const merged: ColumnStateItem[] = []

    for (const item of saved) {
      if (item && typeof item === 'object' && typeof item.key === 'string' && defaultMap.has(item.key)) {
        const persistedWidth =
          typeof item.width === 'number' && Number.isFinite(item.width) && item.width >= 40
            ? Math.round(item.width)
            : undefined
        const childWidths = sanitizeChildWidths(item.childWidths)
        merged.push({
          key: item.key,
          visible: Boolean(item.visible),
          fixed: normalizeFixed(item.fixed),
          width: persistedWidth,
          ...(childWidths ? { childWidths } : {}),
        })
        defaultMap.delete(item.key)
      }
    }
    for (const rest of defaultMap.values()) {
      merged.push(rest)
    }
    columnStates.value = merged
  } catch {
    columnStates.value = defaults
  }
}

function saveColumnStates() {
  if (!storageKey.value || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey.value, JSON.stringify(columnStates.value))
  } catch {
    // Ignore storage quota errors
  }
}

const columnKeysSignature = computed(() => tableColumnsWithKey.value.map((c) => c.key).join('|'))
let isMounted = false

columnStates.value = buildDefaultColumnStates()

watch([columnKeysSignature, storageKey], () => {
  if (isMounted) {
    loadColumnStates()
  } else {
    columnStates.value = buildDefaultColumnStates()
  }
})

const managedUrlKeys = new Set<string>()
let urlSyncReady = false

function restoreStateFromUrl() {
  const cfg = syncUrlConfig.value
  if (!cfg || typeof window === 'undefined') return
  const parsed = parseQuery(window.location.search, { parseNumbers: true, parseBooleans: true })
  const excludeSet = new Set(cfg.exclude)
  const prefix = cfg.prefix
  const reserved = new Set(['page', 'pageSize', 'sortField', 'sortOrder'])
  const allowedSearchKeys = new Set<string>([
    ...resolvedSearchSchemas.value.map((s) => s.prop),
    ...Object.keys(props.defaultParams ?? {}),
  ])

  const restoredSearch: Recordable = {}
  for (const [rawKey, rawVal] of Object.entries(parsed)) {
    if (prefix && !rawKey.startsWith(prefix)) continue
    const key = prefix ? rawKey.slice(prefix.length) : rawKey
    if (!key || excludeSet.has(key)) continue
    if (reserved.has(key)) continue
    if (!prefix && allowedSearchKeys.size > 0 && !allowedSearchKeys.has(key)) continue
    restoredSearch[key] = rawVal
    managedUrlKeys.add(rawKey)
  }

  if (Object.keys(restoredSearch).length > 0) {
    searchParams.value = {
      ...(props.defaultParams ?? {}),
      ...restoredSearch,
    }
    searchRef.value?.setValues(restoredSearch, { replace: true })
  }

  if (cfg.syncPagination) {
    const pVal = Number(parsed[`${prefix}page`])
    if (Number.isInteger(pVal) && pVal > 0) {
      currentPage.value = pVal
      managedUrlKeys.add(`${prefix}page`)
    }
    const sVal = Number(parsed[`${prefix}pageSize`])
    if (Number.isInteger(sVal) && sVal > 0) {
      pageSize.value = sVal
      managedUrlKeys.add(`${prefix}pageSize`)
    }
  }

  if (cfg.syncSort) {
    const sf = parsed[`${prefix}sortField`]
    const so = parsed[`${prefix}sortOrder`]
    if (typeof sf === 'string' && sf && (so === 'asc' || so === 'desc')) {
      sortState.value = { prop: sf, order: so === 'asc' ? 'ascending' : 'descending' }
      managedUrlKeys.add(`${prefix}sortField`)
      managedUrlKeys.add(`${prefix}sortOrder`)
    }
  }
}

function syncStateToUrl() {
  const cfg = syncUrlConfig.value
  if (!cfg || !urlSyncReady || typeof window === 'undefined') return
  const prefix = cfg.prefix
  const excludeSet = new Set(cfg.exclude)
  const existing = parseQuery(window.location.search)

  // Clear previously managed keys before writing fresh state
  for (const key of managedUrlKeys) {
    delete existing[key]
  }
  for (const schema of resolvedSearchSchemas.value) {
    delete existing[`${prefix}${schema.prop}`]
  }
  if (cfg.syncPagination) {
    delete existing[`${prefix}page`]
    delete existing[`${prefix}pageSize`]
  }
  if (cfg.syncSort) {
    delete existing[`${prefix}sortField`]
    delete existing[`${prefix}sortOrder`]
  }

  const nextQuery: Recordable = { ...existing }
  for (const [k, v] of Object.entries(searchParams.value)) {
    if (excludeSet.has(k) || isEmptyValue(v, { emptyArrayIsEmpty: true })) continue
    const fullKey = `${prefix}${k}`
    nextQuery[fullKey] = v
    managedUrlKeys.add(fullKey)
  }

  if (cfg.syncPagination) {
    if (currentPage.value > 1) {
      nextQuery[`${prefix}page`] = currentPage.value
      managedUrlKeys.add(`${prefix}page`)
    }
    const defaultSize =
      (typeof props.pagination === 'object' ? props.pagination.pageSize : undefined) ??
      props.tableConfig?.defaultPageSize ??
      globalConfig.value.table?.defaultPageSize ??
      20
    if (pageSize.value !== defaultSize) {
      nextQuery[`${prefix}pageSize`] = pageSize.value
      managedUrlKeys.add(`${prefix}pageSize`)
    }
  }

  if (cfg.syncSort && sortState.value.prop && sortState.value.order) {
    nextQuery[`${prefix}sortField`] = sortState.value.prop
    nextQuery[`${prefix}sortOrder`] = sortState.value.order === 'ascending' ? 'asc' : 'desc'
    managedUrlKeys.add(`${prefix}sortField`)
    managedUrlKeys.add(`${prefix}sortOrder`)
  }

  const rawQs = stringifyQuery(nextQuery)
  const qs = rawQs ? `?${rawQs}` : ''
  const nextUrl = `${window.location.pathname}${qs}${window.location.hash}`
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (nextUrl !== currentUrl) {
    const method = cfg.mode === 'push' ? 'pushState' : 'replaceState'
    window.history[method](window.history.state, '', nextUrl)
  }
}

watch(
  [searchParams, currentPage, pageSize, sortState],
  () => {
    syncStateToUrl()
  },
  { deep: true },
)

onMounted(() => {
  isMounted = true
  loadColumnStates()
  if (syncUrlConfig.value) {
    restoreStateFromUrl()
    urlSyncReady = true
    if (props.immediate || !props.request) {
      void refresh()
    }
  }
})

const columnLookup = computed(() => {
  const map = new Map<string, ProTableColumn>()
  for (const { col, key } of tableColumnsWithKey.value) {
    map.set(key, col)
  }
  return map
})

const configurableColumns = computed(() =>
  columnStates.value
    .map((state) => {
      const col = columnLookup.value.get(state.key)
      return col ? { state, col } : null
    })
    .filter((item): item is { state: ColumnStateItem; col: ProTableColumn } => Boolean(item)),
)

const visibleColumns = computed<ResolvedTableColumn[]>(() =>
  configurableColumns.value
    .filter((item) => item.state.visible)
    .map((item) => {
      const resolved = resolveColumnTree(item.col, item.state.key, item.state.childWidths)
      return {
        ...resolved,
        fixed: item.state.fixed,
        width: resolved._children?.length ? resolved.width : (item.state.width ?? resolved.width),
      }
    }),
)

function flattenResolvedLeaves(cols: ResolvedTableColumn[]): ResolvedTableColumn[] {
  const out: ResolvedTableColumn[] = []
  for (const col of cols) {
    if (col._children?.length) {
      out.push(...flattenResolvedLeaves(col._children))
    } else {
      out.push(col)
    }
  }
  return out
}

const visibleLeafColumns = computed<ResolvedTableColumn[]>(() =>
  flattenResolvedLeaves(visibleColumns.value),
)

function handleHeaderDragend(newWidth: number, oldWidth: number, column: Recordable) {
  const key = column?.columnKey || column?.property
  if (!key) return
  const rounded = Math.max(40, Math.round(newWidth))
  const directTarget = columnStates.value.find((item) => item.key === key)
  if (directTarget) {
    directTarget.width = rounded
    saveColumnStates()
    emit('column-resize', directTarget.key, rounded, Math.round(oldWidth))
    return
  }

  // Handle nested grouped leaf column width persistence
  const rootKey = String(key).split('.')[0]
  const parentState = columnStates.value.find((item) => item.key === rootKey)
  if (parentState) {
    parentState.childWidths = {
      ...(parentState.childWidths ?? {}),
      [String(key)]: rounded,
    }
    saveColumnStates()
    emit('column-resize', String(key), rounded, Math.round(oldWidth))
  }
}

function reorderColumns(fromKey: string, toKey: string): boolean {
  if (!fromKey || !toKey || fromKey === toKey) return false
  const fromIdx = columnStates.value.findIndex((item) => item.key === fromKey)
  const toIdx = columnStates.value.findIndex((item) => item.key === toKey)
  if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return false
  const copy = [...columnStates.value]
  const [moved] = copy.splice(fromIdx, 1)
  copy.splice(toIdx, 0, moved)
  columnStates.value = copy
  saveColumnStates()
  emit(
    'column-reorder',
    copy.map((item) => item.key),
    fromKey,
    toKey,
  )
  return true
}

function handleColumnDragStart(key: string, event: DragEvent) {
  draggingColKey.value = key
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', key)
  }
}

function handleColumnDragOver(key: string, event: DragEvent) {
  event.preventDefault()
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move'
  }
  dragOverColKey.value = key
}

function handleColumnDrop(targetKey: string, event: DragEvent) {
  event.preventDefault()
  const sourceKey = draggingColKey.value || event.dataTransfer?.getData('text/plain') || ''
  if (sourceKey && sourceKey !== targetKey) {
    reorderColumns(sourceKey, targetKey)
  }
  draggingColKey.value = null
  dragOverColKey.value = null
}

function handleColumnDragEnd() {
  draggingColKey.value = null
  dragOverColKey.value = null
}

const hasLeftFixedColumn = computed(() =>
  visibleColumns.value.some((col) => col.fixed === true || col.fixed === 'left'),
)

function parsePixelWidth(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : 0
  if (typeof raw === 'string') {
    const parsed = Number.parseFloat(raw)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
  }
  return 0
}

const virtualColumns = computed(() =>
  visibleLeafColumns.value
    .filter((col) => col.type !== 'selection' && col.type !== 'expand')
    .map((col, idx) => ({
      key: col._key || col.prop || `vcol-${idx}`,
      dataKey: col.prop ?? '',
      title: col.label ?? col.prop ?? '',
      width: parsePixelWidth(col.width) || parsePixelWidth(col.minWidth) || 150,
      align: col.align ?? 'left',
      fixed: col.fixed === true ? 'left' : col.fixed || undefined,
      cellRenderer: ({ rowData, rowIndex }: { rowData: Recordable; rowIndex: number }) => {
        if (col.type === 'index') {
          return h('span', String(rowIndex + 1))
        }
        const val = getCellValue(rowData, col, rowIndex)
        if (col.render) {
          return renderWithHostScope(
            () => col.render!({ row: rowData, value: val, index: rowIndex, column: col }),
            hostScope,
          )
        }
        if (col.valueType === 'action' || col.actions) {
          return h(ProActionBar, {
            actions: resolveRowActions(col, rowData, rowIndex),
            row: rowData,
            index: rowIndex,
            maxVisible: col.actionMaxVisible ?? 3,
          })
        }
        return h(ProValueDisplay, {
          value: val,
          valueType: col.valueType && col.valueType !== 'custom' ? col.valueType : 'text',
          dictType: col.dictType,
          dictOptions: col.dictOptions,
          dictMode: col.dictMode,
          dateFormat: col.dateFormat,
          moneyOptions: col.moneyOptions,
          percentOptions: col.percentOptions,
          tagType: col.tagType,
          copyable: col.copyable,
          desensitize: col.desensitize,
          desensitizeToggleable: col.desensitizeToggleable,
          emptyText: col.emptyText ?? globalConfig.value.emptyText,
          onLinkClick: col.onLinkClick
            ? () => col.onLinkClick!(rowData, val, rowIndex)
            : undefined,
        })
      },
    })),
)

function toggleColumnVisible(key: string, visible: boolean) {
  const target = columnStates.value.find((s) => s.key === key)
  if (target) {
    target.visible = visible
    saveColumnStates()
  }
}

function moveColumn(index: number, delta: -1 | 1) {
  const nextIndex = index + delta
  if (nextIndex < 0 || nextIndex >= columnStates.value.length) return
  const copy = [...columnStates.value]
  const [moved] = copy.splice(index, 1)
  copy.splice(nextIndex, 0, moved)
  columnStates.value = copy
  saveColumnStates()
}

function toggleColumnFixed(key: string, side: 'left' | 'right') {
  const target = columnStates.value.find((s) => s.key === key)
  if (!target) return
  target.fixed = target.fixed === side ? false : side
  saveColumnStates()
}

function resetColumnStates() {
  columnStates.value = buildDefaultColumnStates()
  if (storageKey.value && typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(storageKey.value)
    } catch {
      // Ignore storage errors
    }
  }
}

function handleSearchSubmit(values: Recordable) {
  emit('search', values)
  searchParams.value = {
    ...(props.defaultParams ?? {}),
    ...values,
  }
  void reload()
}

function handleSearchReset() {
  tableRef.value?.clearSort?.()
  emit('reset')
  void reset()
}

function handleFilterViewSelect(params: Recordable) {
  searchRef.value?.setValues(params, { replace: true })
  searchParams.value = {
    ...(props.defaultParams ?? {}),
    ...params,
  }
  void reload()
}

function handleSelectionChange(rows: Recordable[]) {
  selectedRows.value = rows
  emit('selection-change', rows)
}

function clearSelection() {
  tableRef.value?.clearSelection()
  selectedRows.value = []
}

function getSelectionRows(): Recordable[] {
  return tableRef.value?.getSelectionRows?.() ?? selectedRows.value
}

function getCellValue(row: Recordable, col: ProTableColumn, index: number): any {
  const raw = col.prop ? getByPath(row, col.prop) : undefined
  if (col.formatter) {
    return col.formatter(row, col, raw, index)
  }
  return raw
}

function resolveRowActions(col: ProTableColumn, row: Recordable, index: number): ProActionItem[] {
  const key = resolveRowKey(row, index)
  if (editableConfig.value?.autoEditActions !== false && editingMap[key]) {
    return [
      {
        key: '__vebk_save',
        label: t('proTable.save'),
        type: 'primary',
        loading: Boolean(savingMap[key]),
        onClick: async () => {
          await saveEdit(row, index)
        },
      },
      {
        key: '__vebk_cancel',
        label: t('proTable.cancelEdit'),
        type: 'info',
        disabled: Boolean(savingMap[key]),
        onClick: () => {
          cancelEdit(row, index)
        },
      },
    ]
  }
  if (!col.actions) return []
  return typeof col.actions === 'function' ? col.actions(row, index) : col.actions
}

// Summary calculation
function formatSummaryValue(col: ProTableColumn, value: number): string {
  if (col.valueType === 'money') {
    return formatMoney(value, col.moneyOptions)
  }
  if (col.valueType === 'percent') {
    return formatPercent(value, col.percentOptions)
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

function defaultSummaryMethod(param: { columns: any[]; data: Recordable[] }): string[] {
  const { columns, data } = param
  const sums: string[] = []
  let labeled = false

  columns.forEach((elCol, idx) => {
    if (elCol.type === 'selection' || elCol.type === 'expand') {
      sums[idx] = ''
      return
    }
    const schema = visibleLeafColumns.value.find((c) => c.prop && c.prop === elCol.property)
    if (!labeled && !schema?.summary) {
      labeled = true
      sums[idx] = props.sumText ?? t('proTable.summary')
      return
    }
    if (!schema || !schema.summary) {
      sums[idx] = ''
      return
    }

    const numericValues = data
      .map((row) => getByPath(row, schema.prop!))
      .filter(
        (v) =>
          v !== null &&
          v !== undefined &&
          v !== '' &&
          typeof v !== 'boolean' &&
          typeof v !== 'object' &&
          !(typeof v === 'string' && v.trim() === ''),
      )
      .map((v) => Number(v))
      .filter((num) => Number.isFinite(num))

    if (typeof schema.summary === 'function') {
      sums[idx] = String(schema.summary(numericValues, data))
      return
    }
    if (schema.summary === 'count') {
      sums[idx] = String(data.length)
      return
    }
    if (!numericValues.length) {
      sums[idx] = globalConfig.value.emptyText ?? '-'
      return
    }
    const totalVal = safeSum(numericValues)
    if (schema.summary === 'avg') {
      sums[idx] = formatSummaryValue(schema, totalVal / numericValues.length)
      return
    }
    sums[idx] = formatSummaryValue(schema, totalVal)
  })

  return sums
}

const resolvedSummaryMethod = computed(() => {
  if (props.summaryMethod) return props.summaryMethod
  if (resolvedShowSummary.value) return defaultSummaryMethod
  return undefined
})

// Pluggable export (CSV fallback or custom adapter)
function formatExportCell(row: Recordable, col: ProTableColumn, index: number): string {
  const val = getCellValue(row, col, index)
  if (isEmptyValue(val, { emptyArrayIsEmpty: true })) return ''
  let text: string
  if (col.valueType === 'dict' && col.dictOptions?.length) {
    const found = col.dictOptions.find((d) => String(d.value) === String(val))
    text = found ? found.label : String(val)
  } else if (col.valueType === 'money') {
    text = formatMoney(val, col.moneyOptions)
  } else if (col.valueType === 'percent') {
    text = formatPercent(val, col.percentOptions)
  } else if (col.valueType === 'date') {
    text = formatDate(val, col.dateFormat ?? 'YYYY-MM-DD', '')
  } else if (col.valueType === 'datetime') {
    text = formatDate(val, col.dateFormat ?? 'YYYY-MM-DD HH:mm:ss', '')
  } else {
    text = String(val)
  }
  if (col.desensitize) {
    return desensitizeValue(text, col.desensitize)
  }
  return text
}

async function exportData(): Promise<void> {
  if (exporting.value) return
  exporting.value = true
  try {
    const cfg = props.exportConfig
    const params = { ...searchParams.value }
    const selectionList = getSelectionRows()
    if (cfg?.selectedOnly && selectionList.length === 0) {
      ElMessage.warning(t('common.noData'))
      return
    }
    const targetRows = cfg?.selectedOnly ? selectionList : tableData.value

    if (cfg?.request) {
      await cfg.request(params, selectionList)
      emit('export', { rows: targetRows, params })
      return
    }

    const exportCols = visibleLeafColumns.value.filter((col) => {
      if (col.hideInExport || col.valueType === 'action' || col.actions) return false
      if (col.type === 'selection' || col.type === 'index' || col.type === 'expand') return false
      if (!col.prop) return false
      if (cfg?.columns?.length && !cfg.columns.includes(col.prop)) return false
      return true
    })

    if (cfg?.customExport) {
      await cfg.customExport(targetRows, exportCols)
      emit('export', { rows: targetRows, params })
      return
    }

    const headers = exportCols.map((c) => c.label ?? c.prop ?? '')
    const rows = targetRows.map((row, idx) =>
      exportCols.map((col) => formatExportCell(row, col, idx)),
    )
    const filename = cfg?.filename ?? props.title ?? 'table-export'
    downloadCsv(filename, headers, rows)
    ElMessage.success(t('proTable.exportSuccess'))
    emit('export', { rows: targetRows, params })
  } finally {
    exporting.value = false
  }
}

function getSearchParams(): Recordable {
  return searchRef.value?.getValues() ?? { ...searchParams.value }
}

function setSearchParams(params: Recordable) {
  searchRef.value?.setValues(params)
  searchParams.value = { ...searchParams.value, ...params }
}

function handleDensityCommand(next: ComponentSize) {
  density.value = next
}

function renderColumnHeader(col: ResolvedTableColumn, isTopLevel: boolean, headerScope: Recordable) {
  const headerSlotName = col.headerSlot ?? (col.prop ? `header-${col.prop}` : '')
  const slotFn = headerSlotName ? slots[headerSlotName] : undefined
  const inner = slotFn ? slotFn({ ...headerScope, columnSchema: col }) : col.label
  if (isTopLevel && props.columnDraggable) {
    return h(
      'span',
      {
        class: [
          ns.e('drag-header'),
          {
            'is-dragging': draggingColKey.value === col._key,
            'is-drag-over': dragOverColKey.value === col._key && draggingColKey.value !== col._key,
          },
        ],
        draggable: true,
        'data-draggable-col': col._key,
        onDragstart: (event: DragEvent) => handleColumnDragStart(col._key, event),
        onDragover: (event: DragEvent) => handleColumnDragOver(col._key, event),
        onDrop: (event: DragEvent) => handleColumnDrop(col._key, event),
        onDragend: handleColumnDragEnd,
      },
      inner,
    )
  }
  return inner
}

function renderColumnVNode(col: ResolvedTableColumn, isTopLevel: boolean): VNode {
  if (col.type === 'expand') {
    return h(
      ElTableColumn,
      {
        key: col._key,
        type: 'expand',
        width: col.width ?? 44,
        fixed: col.fixed,
        ...(col.columnProps ?? {}),
      },
      {
        default: (expandScope: Recordable) =>
          slots.expand ? slots.expand({ row: expandScope.row, index: expandScope.$index }) : null,
      },
    )
  }

  if (col.type === 'selection' || col.type === 'index') {
    return h(ElTableColumn, {
      key: col._key,
      type: col.type,
      label: col.label,
      width: col.width,
      fixed: col.fixed,
      align: col.align ?? 'center',
      reserveSelection: col.type === 'selection' ? resolvedReserveSelection.value : undefined,
      ...(col.columnProps ?? {}),
    })
  }

  const headerSlotName = col.headerSlot ?? (col.prop ? `header-${col.prop}` : '')
  const needsHeaderSlot = (isTopLevel && props.columnDraggable) || Boolean(headerSlotName && slots[headerSlotName])

  // Multi-level grouped header column
  if (col._children && col._children.length > 0) {
    const groupSlots: Record<string, any> = {
      default: () => col._children!.map((child) => renderColumnVNode(child, false)),
    }
    if (needsHeaderSlot) {
      groupSlots.header = (headerScope: Recordable) => renderColumnHeader(col, isTopLevel, headerScope)
    }
    return h(
      ElTableColumn,
      {
        key: col._key,
        columnKey: col._key,
        label: col.label,
        fixed: col.fixed,
        align: col.align ?? 'center',
        headerAlign: col.headerAlign ?? 'center',
        ...(col.columnProps ?? {}),
      },
      groupSlots,
    )
  }

  const cellSlotName = col.slot ?? (col.prop ? `cell-${col.prop}` : '')
  const leafSlots: Record<string, any> = {
    default: (scope: Recordable) => {
      const rowKeyStr = resolveRowKey(scope.row, scope.$index)
      if (
        col.prop &&
        isEditing(scope.row, scope.$index) &&
        isColumnEditable(col, editingMap[rowKeyStr], scope.$index)
      ) {
        const errMsg = cellErrorMap[rowKeyStr]?.[col.prop]
        return h(
          'div',
          { class: [ns.e('edit-cell'), ns.is('error', Boolean(errMsg))] },
          [
            h(ProFormField, {
              schema: buildEditFieldSchema(col),
              model: editingMap[rowKeyStr],
              modelValue: getByPath(editingMap[rowKeyStr], col.prop),
              disabled: Boolean(savingMap[rowKeyStr]),
              'onUpdate:modelValue': (val: any) => updateEditCell(scope.row, scope.$index, col.prop!, val),
              onEnter: () => void saveEdit(scope.row, scope.$index),
            }),
            errMsg ? h('div', { class: ns.e('edit-error') }, errMsg) : null,
          ],
        )
      }

      if (cellSlotName && slots[cellSlotName]) {
        return slots[cellSlotName]!({
          row: scope.row,
          index: scope.$index,
          value: getCellValue(scope.row, col, scope.$index),
          column: col,
          editing: isEditing(scope.row, scope.$index),
        })
      }

      if (col.render) {
        return renderWithHostScope(
          () =>
            col.render!({
              row: scope.row,
              index: scope.$index,
              value: getCellValue(scope.row, col, scope.$index),
              column: col,
            }),
          hostScope,
        )
      }

      if (col.valueType === 'action' || col.actions) {
        return h(ProActionBar, {
          actions: resolveRowActions(col, scope.row, scope.$index),
          row: scope.row,
          index: scope.$index,
          maxVisible: col.actionMaxVisible ?? 3,
        })
      }

      return h(ProValueDisplay, {
        value: getCellValue(scope.row, col, scope.$index),
        valueType: col.valueType && col.valueType !== 'custom' ? col.valueType : 'text',
        dictType: col.dictType,
        dictOptions: col.dictOptions,
        dictMode: col.dictMode,
        dateFormat: col.dateFormat,
        moneyOptions: col.moneyOptions,
        percentOptions: col.percentOptions,
        tagType: col.tagType,
        copyable: col.copyable,
        desensitize: col.desensitize,
        desensitizeToggleable: col.desensitizeToggleable,
        emptyText: col.emptyText ?? globalConfig.value.emptyText,
        onLinkClick: col.onLinkClick
          ? () => col.onLinkClick!(scope.row, getCellValue(scope.row, col, scope.$index), scope.$index)
          : undefined,
      })
    },
  }

  if (needsHeaderSlot) {
    leafSlots.header = (headerScope: Recordable) => renderColumnHeader(col, isTopLevel, headerScope)
  }

  return h(
    ElTableColumn,
    {
      key: col._key,
      type: col.type ?? 'default',
      columnKey: col._key,
      prop: col.prop,
      label: col.label,
      width: col.width,
      minWidth: col.minWidth,
      resizable: col.resizable ?? (props.columnResizable || props.border),
      fixed: col.fixed,
      align: col.align,
      headerAlign: col.headerAlign,
      sortable: col.sortable,
      showOverflowTooltip:
        col.showOverflowTooltip ??
        (!col.editable &&
          col.valueType !== 'action' &&
          col.valueType !== 'dict' &&
          !col.copyable &&
          !col.desensitize),
      ...(col.columnProps ?? {}),
    },
    leafSlots,
  )
}

const RenderTableColumns = () => visibleColumns.value.map((col) => renderColumnVNode(col, true))

const paginationLayout = 'total, sizes, prev, pager, next, jumper'

defineExpose({
  refresh,
  reload,
  reset: async () => {
    searchRef.value?.setValues({}, { replace: true })
    tableRef.value?.clearSort?.()
    await reset()
  },
  search,
  getSelectionRows,
  clearSelection,
  getSearchParams,
  setSearchParams,
  startEdit,
  cancelEdit,
  saveEdit,
  isEditing,
  exportData,
  reorderColumns,
  resetColumnSettings: resetColumnStates,
  tableRef,
  searchRef,
  data: tableData,
  total,
  loading,
})
</script>

<template>
  <div :class="[ns.b(), ns.is('fullscreen', isFullscreen)]">
    <ProSearch
      v-if="resolvedSearchSchemas.length > 0"
      ref="searchRef"
      :schemas="resolvedSearchSchemas"
      :loading="loading"
      :card="props.card"
      :size="density"
      :reset-immediate="false"
      v-bind="props.searchProps"
      @search="handleSearchSubmit"
      @reset="handleSearchReset"
    >
      <template v-for="(_, slotName) in $slots" :key="slotName" #[slotName]="slotScope">
        <slot
          v-if="String(slotName).startsWith('search-')"
          :name="slotName"
          v-bind="slotScope"
        />
      </template>
    </ProSearch>

    <div :class="props.card ? ns.e('card') : ''">
      <div v-if="props.filterViews" :class="ns.e('filter-views')">
        <ProFilterViews
          v-bind="props.filterViews"
          :current-params="searchParams"
          @select="handleFilterViewSelect"
        />
      </div>

      <div v-if="props.showToolbar" :class="ns.e('toolbar')">
        <div :class="ns.e('toolbar-left')">
          <slot name="toolbar-left">
            <h3 v-if="props.title" :class="ns.e('title')">{{ props.title }}</h3>
            <span v-if="props.subtitle" :class="ns.e('subtitle')">{{ props.subtitle }}</span>
          </slot>
        </div>

        <div :class="ns.e('toolbar-right')">
          <slot name="toolbar-right" />

          <div
            v-if="
              toolbarOptions.export ||
              toolbarOptions.refresh ||
              toolbarOptions.density ||
              toolbarOptions.columnSetting ||
              toolbarOptions.fullscreen
            "
            :class="ns.e('tools')"
          >
            <ElTooltip
              v-if="toolbarOptions.export"
              :content="t('proTable.export')"
              placement="top"
              :persistent="false"
            >
              <button
                type="button"
                :class="ns.e('tool-btn')"
                :disabled="exporting"
                :aria-label="t('proTable.export')"
                @click="exportData()"
              >
                <ElIcon :size="16"><Download /></ElIcon>
              </button>
            </ElTooltip>

            <ElTooltip
              v-if="toolbarOptions.refresh"
              :content="t('proTable.refresh')"
              placement="top"
              :persistent="false"
            >
              <button
                type="button"
                :class="ns.e('tool-btn')"
                :aria-label="t('proTable.refresh')"
                @click="refresh()"
              >
                <ElIcon :size="16"><Refresh /></ElIcon>
              </button>
            </ElTooltip>

            <ElDropdown
              v-if="toolbarOptions.density"
              trigger="click"
              :persistent="false"
              @command="handleDensityCommand"
            >
              <span>
                <ElTooltip
                  :content="t('proTable.density')"
                  placement="top"
                  :persistent="false"
                >
                  <button
                    type="button"
                    :class="ns.e('tool-btn')"
                    :aria-label="t('proTable.density')"
                  >
                    <ElIcon :size="16"><Operation /></ElIcon>
                  </button>
                </ElTooltip>
              </span>
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem command="large" :disabled="density === 'large'">
                    {{ t('proTable.densityLarge') }}
                  </ElDropdownItem>
                  <ElDropdownItem command="default" :disabled="density === 'default'">
                    {{ t('proTable.densityDefault') }}
                  </ElDropdownItem>
                  <ElDropdownItem command="small" :disabled="density === 'small'">
                    {{ t('proTable.densitySmall') }}
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>

            <ElPopover
              v-if="toolbarOptions.columnSetting"
              trigger="click"
              placement="bottom-end"
              :width="270"
              :persistent="false"
            >
              <template #reference>
                <span>
                  <ElTooltip
                    :content="t('proTable.columnSetting')"
                    placement="top"
                    :persistent="false"
                  >
                    <button
                      type="button"
                      :class="ns.e('tool-btn')"
                      :aria-label="t('proTable.columnSetting')"
                    >
                      <ElIcon :size="16"><Setting /></ElIcon>
                    </button>
                  </ElTooltip>
                </span>
              </template>

              <div :class="ns.e('column-panel')">
                <div :class="ns.e('column-panel-header')">
                  <span>{{ t('proTable.columnSetting') }}</span>
                  <ElButton link type="primary" size="small" @click="resetColumnStates">
                    {{ t('proTable.columnSettingReset') }}
                  </ElButton>
                </div>
                <div :class="ns.e('column-list')">
                  <div
                    v-for="(item, idx) in configurableColumns"
                    :key="item.state.key"
                    :class="[
                      ns.e('column-item'),
                      ns.is('dragging', draggingColKey === item.state.key),
                      ns.is('drag-over', dragOverColKey === item.state.key && draggingColKey !== item.state.key),
                    ]"
                    draggable="true"
                    :data-column-setting-key="item.state.key"
                    @dragstart="handleColumnDragStart(item.state.key, $event)"
                    @dragover="handleColumnDragOver(item.state.key, $event)"
                    @drop="handleColumnDrop(item.state.key, $event)"
                    @dragend="handleColumnDragEnd"
                  >
                    <ElCheckbox
                      :model-value="item.state.visible"
                      @update:model-value="(val) => toggleColumnVisible(item.state.key, Boolean(val))"
                    >
                      {{ item.col.label || item.col.prop || item.col.type }}
                    </ElCheckbox>
                    <div :class="ns.e('column-item-ops')">
                      <button
                        type="button"
                        class="vebk-icon-trigger"
                        :disabled="idx === 0"
                        :aria-label="`Move ${item.col.label || item.col.prop || item.state.key} up`"
                        @click="moveColumn(idx, -1)"
                      >
                        <ElIcon :size="12"><ArrowUp /></ElIcon>
                      </button>
                      <button
                        type="button"
                        class="vebk-icon-trigger"
                        :disabled="idx === configurableColumns.length - 1"
                        :aria-label="`Move ${item.col.label || item.col.prop || item.state.key} down`"
                        @click="moveColumn(idx, 1)"
                      >
                        <ElIcon :size="12"><ArrowDown /></ElIcon>
                      </button>
                      <ElButton
                        link
                        size="small"
                        :type="item.state.fixed === 'left' ? 'primary' : 'info'"
                        :aria-pressed="item.state.fixed === 'left'"
                        @click="toggleColumnFixed(item.state.key, 'left')"
                      >
                        L
                      </ElButton>
                      <ElButton
                        link
                        size="small"
                        :type="item.state.fixed === 'right' ? 'primary' : 'info'"
                        :aria-pressed="item.state.fixed === 'right'"
                        @click="toggleColumnFixed(item.state.key, 'right')"
                      >
                        R
                      </ElButton>
                    </div>
                  </div>
                </div>
              </div>
            </ElPopover>

            <ElTooltip
              v-if="toolbarOptions.fullscreen"
              :content="isFullscreen ? t('proTable.exitFullscreen') : t('proTable.fullscreen')"
              placement="top"
              :persistent="false"
            >
              <button
                type="button"
                :class="[ns.e('tool-btn'), ns.is('active', isFullscreen)]"
                :aria-label="isFullscreen ? t('proTable.exitFullscreen') : t('proTable.fullscreen')"
                @click="isFullscreen = !isFullscreen"
              >
                <ElIcon :size="16"><FullScreen /></ElIcon>
              </button>
            </ElTooltip>
          </div>
        </div>
      </div>

      <div v-if="selectedRows.length > 0" :class="ns.e('selection-bar')">
        <div :class="ns.e('selection-info')">
          <span>{{ t('proTable.selectedSummary', { count: selectedRows.length }) }}</span>
          <ElButton link type="primary" size="small" @click="clearSelection">
            {{ t('proTable.clearSelection') }}
          </ElButton>
        </div>
        <div v-if="$slots['selection-actions']" :class="ns.e('selection-actions')">
          <slot name="selection-actions" :rows="selectedRows" :clear="clearSelection" />
        </div>
      </div>

      <div
        v-if="props.virtual"
        v-loading="loading"
        :class="ns.e('virtual-wrap')"
        :style="{ height: `${props.virtualHeight}px` }"
        role="region"
        :aria-label="props.title || 'Virtual data table'"
      >
        <ElAutoResizer>
          <template #default="{ width, height }">
            <ElTableV2
              :columns="(virtualColumns as any)"
              :data="tableData"
              :width="width || 800"
              :height="height || props.virtualHeight"
              :row-height="props.rowHeight"
              fixed
            />
          </template>
        </ElAutoResizer>
      </div>

      <ElTable
        v-else
        ref="tableRef"
        v-loading="loading"
        :data="tableData"
        :row-key="props.rowKey"
        :size="density"
        :border="props.border || props.columnResizable"
        :stripe="props.stripe"
        :tree-props="props.treeProps"
        :lazy="props.lazy"
        :load="props.load"
        :default-expand-all="props.defaultExpandAll"
        :expand-row-keys="(props.expandRowKeys as any)"
        :show-summary="resolvedShowSummary"
        :sum-text="props.sumText ?? t('proTable.summary')"
        :summary-method="resolvedSummaryMethod"
        :empty-text="props.emptyText ?? t('common.empty')"
        v-bind="props.tableProps"
        @selection-change="handleSelectionChange"
        @sort-change="handleSortChange"
        @header-dragend="handleHeaderDragend"
      >
        <ElTableColumn
          v-if="props.showExpand || $slots.expand"
          type="expand"
          width="44"
          :fixed="hasLeftFixedColumn ? 'left' : undefined"
        >
          <template #default="expandScope">
            <slot name="expand" :row="expandScope.row" :index="expandScope.$index" />
          </template>
        </ElTableColumn>

        <ElTableColumn
          v-if="props.selection"
          type="selection"
          width="48"
          align="center"
          :fixed="hasLeftFixedColumn ? 'left' : undefined"
          :reserve-selection="resolvedReserveSelection"
        />

        <ElTableColumn
          v-if="props.showIndex"
          type="index"
          :label="t('proTable.index')"
          width="60"
          align="center"
          :fixed="hasLeftFixedColumn ? 'left' : undefined"
        />

        <RenderTableColumns />

        <template v-if="$slots.empty" #empty>
          <slot name="empty" />
        </template>
      </ElTable>

      <div v-if="props.pagination !== false" :class="ns.e('pagination')">
        <ElPagination
          :current-page="currentPage"
          :page-size="pageSize"
          :page-sizes="pageSizes"
          :total="total"
          :layout="paginationLayout"
          background
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>
    </div>
  </div>
</template>
