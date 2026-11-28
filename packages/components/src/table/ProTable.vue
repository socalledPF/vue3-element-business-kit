<script setup lang="ts">
import { computed, defineComponent, ref, watch } from 'vue'
import type { VNodeChild } from 'vue'
import type { TableInstance } from 'element-plus'
import {
  ElButton,
  ElCheckbox,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElIcon,
  ElPagination,
  ElPopover,
  ElTable,
  ElTableColumn,
  ElTooltip,
  vLoading,
} from 'element-plus'
import {
  ArrowDown,
  ArrowUp,
  FullScreen,
  Operation,
  Refresh,
  Setting,
} from '@element-plus/icons-vue'
import { useGlobalConfig, useLocale, useNamespace, useTable } from '@vebk/hooks'
import type { ComponentSize, Recordable } from '@vebk/utils'
import { getByPath } from '@vebk/utils'
import { ProActionBar } from '../action-bar'
import type { ProActionItem } from '../action-bar/types'
import type { ProFormSchema, ProFormValueType } from '../form/types'
import { ProSearch } from '../search'
import ProValueDisplay from '../shared/ProValueDisplay.vue'
import type { ProTableColumn, ProTableProps } from './types'

defineOptions({
  name: 'ProTable',
})

const RenderVNode = defineComponent({
  name: 'ProTableCellRender',
  props: {
    render: {
      type: Function,
      required: true,
    },
  },
  setup(props) {
    return () => (props.render as () => VNodeChild)()
  },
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
})

const emit = defineEmits<{
  (e: 'selection-change', rows: any[]): void
  (e: 'load-success', list: any[], total: number): void
  (e: 'load-error', error: Error): void
  (e: 'search', params: Recordable): void
  (e: 'reset'): void
}>()

const ns = useNamespace('pro-table')
const { t } = useLocale()
const globalConfig = useGlobalConfig()

const tableRef = ref<TableInstance>()
const searchRef = ref<InstanceType<typeof ProSearch>>()
const density = ref<ComponentSize>(props.defaultSize ?? globalConfig.value.size ?? 'default')
const isFullscreen = ref(false)
const selectedRows = ref<Recordable[]>([])

const toolbarOptions = computed(() => ({
  refresh: props.toolbar?.refresh ?? true,
  density: props.toolbar?.density ?? true,
  columnSetting: props.toolbar?.columnSetting ?? true,
  fullscreen: props.toolbar?.fullscreen ?? true,
}))

// Derive search schemas from columns or explicit searchSchemas prop
const resolvedSearchSchemas = computed<ProFormSchema[]>(() => {
  if (props.search === false) return []
  if (props.searchSchemas?.length) return props.searchSchemas

  const items: Array<{ order: number; schema: ProFormSchema }> = []
  props.columns.forEach((col, idx) => {
    if (!col.prop || col.hideInSearch || !col.search) return
    const cfg = typeof col.search === 'object' ? col.search : {}
    let defaultValueType: ProFormValueType = 'input'
    if (col.dictType || col.dictOptions) {
      defaultValueType = 'select'
    } else if (col.valueType === 'date' || col.valueType === 'datetime') {
      defaultValueType = 'daterange'
    }
    items.push({
      order: cfg.order ?? idx,
      schema: {
        prop: cfg.prop ?? col.prop,
        label: cfg.label ?? col.label,
        valueType: cfg.valueType ?? defaultValueType,
        dictType: cfg.dictType ?? col.dictType,
        options:
          cfg.options ??
          col.dictOptions?.map((item) => ({
            label: item.label,
            value: item.value,
            disabled: item.disabled,
          })),
        ...cfg,
      },
    })
  })

  return items.sort((a, b) => a.order - b.order).map((i) => i.schema)
})

const {
  data: tableData,
  loading,
  total,
  currentPage,
  pageSize,
  pageSizes,
  searchParams,
  search,
  reload,
  refresh,
  reset,
  handlePageChange,
  handleSizeChange,
  handleSortChange,
} = useTable({
  request: props.request,
  staticData: () => props.data,
  defaultParams: props.defaultParams,
  immediate: props.immediate,
  pagination: props.pagination,
  tableConfig: props.tableConfig,
  beforeSearch: props.beforeSearch,
  transformResponse: props.transformResponse,
  onLoadSuccess: (list, count) => emit('load-success', list, count),
  onLoadError: (err) => emit('load-error', err),
})

// Column settings with optional localStorage persistence
interface ColumnStateItem {
  key: string
  visible: boolean
  fixed?: boolean | 'left' | 'right'
}

function getColumnKey(col: ProTableColumn, index: number): string {
  return col.key ?? col.prop ?? col.type ?? `col-${index}`
}

const storageKey = computed(() =>
  props.persistenceKey ? `vebk:pro-table:cols:${props.persistenceKey}` : '',
)

const columnStates = ref<ColumnStateItem[]>([])

function buildDefaultColumnStates(): ColumnStateItem[] {
  return props.columns
    .filter((col) => !col.hideInTable)
    .map((col, idx) => ({
      key: getColumnKey(col, idx),
      visible: col.defaultVisible !== false,
      fixed: col.fixed,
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
    const saved = JSON.parse(savedRaw) as ColumnStateItem[]
    const defaultMap = new Map(defaults.map((item) => [item.key, item]))
    const merged: ColumnStateItem[] = []

    for (const item of saved) {
      if (defaultMap.has(item.key)) {
        merged.push({
          key: item.key,
          visible: Boolean(item.visible),
          fixed: item.fixed,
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

watch(
  () => props.columns,
  () => {
    loadColumnStates()
  },
  { immediate: true, deep: false },
)

const columnLookup = computed(() => {
  const map = new Map<string, ProTableColumn>()
  props.columns.forEach((col, idx) => {
    if (!col.hideInTable) {
      map.set(getColumnKey(col, idx), col)
    }
  })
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

const visibleColumns = computed(() =>
  configurableColumns.value
    .filter((item) => item.state.visible)
    .map((item) => ({
      ...item.col,
      _key: item.state.key,
      fixed: item.state.fixed,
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
    window.localStorage.removeItem(storageKey.value)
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
  emit('reset')
  void reset()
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
  if (!col.actions) return []
  return typeof col.actions === 'function' ? col.actions(row, index) : col.actions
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

const paginationLayout = 'total, sizes, prev, pager, next, jumper'

defineExpose({
  refresh,
  reload,
  reset: async () => {
    searchRef.value?.reset()
    await reset()
  },
  search,
  getSelectionRows,
  clearSelection,
  getSearchParams,
  setSearchParams,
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
              toolbarOptions.refresh ||
              toolbarOptions.density ||
              toolbarOptions.columnSetting ||
              toolbarOptions.fullscreen
            "
            :class="ns.e('tools')"
          >
            <ElTooltip v-if="toolbarOptions.refresh" :content="t('proTable.refresh')" placement="top">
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
              @command="handleDensityCommand"
            >
              <span>
                <ElTooltip :content="t('proTable.density')" placement="top">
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
            >
              <template #reference>
                <span>
                  <ElTooltip :content="t('proTable.columnSetting')" placement="top">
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
                    :class="ns.e('column-item')"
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
                        @click="moveColumn(idx, -1)"
                      >
                        <ElIcon :size="12"><ArrowUp /></ElIcon>
                      </button>
                      <button
                        type="button"
                        class="vebk-icon-trigger"
                        :disabled="idx === configurableColumns.length - 1"
                        @click="moveColumn(idx, 1)"
                      >
                        <ElIcon :size="12"><ArrowDown /></ElIcon>
                      </button>
                      <ElButton
                        link
                        size="small"
                        :type="item.state.fixed === 'left' ? 'primary' : 'info'"
                        @click="toggleColumnFixed(item.state.key, 'left')"
                      >
                        L
                      </ElButton>
                      <ElButton
                        link
                        size="small"
                        :type="item.state.fixed === 'right' ? 'primary' : 'info'"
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

      <ElTable
        ref="tableRef"
        v-loading="loading"
        :data="tableData"
        :row-key="props.rowKey"
        :size="density"
        :border="props.border"
        :stripe="props.stripe"
        :empty-text="props.emptyText ?? t('common.empty')"
        v-bind="props.tableProps"
        @selection-change="handleSelectionChange"
        @sort-change="handleSortChange"
      >
        <ElTableColumn v-if="props.selection" type="selection" width="48" align="center" />
        <ElTableColumn
          v-if="props.showIndex"
          type="index"
          :label="t('proTable.index')"
          width="60"
          align="center"
        />

        <template v-for="col in visibleColumns" :key="col._key">
          <ElTableColumn
            v-if="col.type === 'selection' || col.type === 'index'"
            :type="col.type"
            :label="col.label"
            :width="col.width"
            :fixed="col.fixed"
            :align="col.align ?? 'center'"
            v-bind="col.columnProps"
          />

          <ElTableColumn
            v-else
            :type="col.type ?? 'default'"
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="col.minWidth"
            :fixed="col.fixed"
            :align="col.align"
            :header-align="col.headerAlign"
            :sortable="col.sortable"
            :show-overflow-tooltip="
              col.showOverflowTooltip ??
              (col.valueType !== 'action' && col.valueType !== 'dict' && !col.copyable && !col.desensitize)
            "
            v-bind="col.columnProps"
          >
            <template
              v-if="col.headerSlot || (col.prop && $slots[`header-${col.prop}`])"
              #header="headerScope"
            >
              <slot
                :name="col.headerSlot ?? `header-${col.prop}`"
                v-bind="headerScope"
                :column-schema="col"
              />
            </template>

            <template #default="scope">
              <slot
                v-if="col.slot || (col.prop && $slots[`cell-${col.prop}`])"
                :name="col.slot ?? `cell-${col.prop}`"
                :row="scope.row"
                :index="scope.$index"
                :value="getCellValue(scope.row, col, scope.$index)"
                :column="col"
              />

              <RenderVNode
                v-else-if="col.render"
                :render="
                  () =>
                    col.render!({
                      row: scope.row,
                      index: scope.$index,
                      value: getCellValue(scope.row, col, scope.$index),
                      column: col,
                    })
                "
              />

              <ProActionBar
                v-else-if="col.valueType === 'action' || col.actions"
                :actions="resolveRowActions(col, scope.row, scope.$index)"
                :row="scope.row"
                :index="scope.$index"
                :max-visible="col.actionMaxVisible ?? 3"
              />

              <ProValueDisplay
                v-else
                :value="getCellValue(scope.row, col, scope.$index)"
                :value-type="
                  col.valueType && col.valueType !== 'custom' ? col.valueType : 'text'
                "
                :dict-type="col.dictType"
                :dict-options="col.dictOptions"
                :dict-mode="col.dictMode"
                :date-format="col.dateFormat"
                :money-options="col.moneyOptions"
                :percent-options="col.percentOptions"
                :tag-type="col.tagType"
                :copyable="col.copyable"
                :desensitize="col.desensitize"
                :desensitize-toggleable="col.desensitizeToggleable"
                :empty-text="col.emptyText ?? globalConfig.emptyText"
                :on-link-click="
                  col.onLinkClick
                    ? () =>
                        col.onLinkClick!(
                          scope.row,
                          getCellValue(scope.row, col, scope.$index),
                          scope.$index,
                        )
                    : undefined
                "
              />
            </template>
          </ElTableColumn>
        </template>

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
