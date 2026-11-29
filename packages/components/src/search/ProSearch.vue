<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import type { CSSProperties } from 'vue'
import { ElButton, ElForm, ElFormItem, ElIcon } from 'element-plus'
import { ArrowDown, ArrowUp, RefreshLeft, Search } from '@element-plus/icons-vue'
import { useLocale, useNamespace, usePermission } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { deepClone, getByPath, isPlainObject, omitEmpty, setByPath } from '@vebk/utils'
import ProFormField from '../form/ProFormField.vue'
import type { ProFormSchema } from '../form/types'
import type { ProSearchProps } from './types'

defineOptions({
  name: 'ProSearch',
})

const props = withDefaults(defineProps<ProSearchProps>(), {
  schemas: () => [],
  defaultCollapsed: true,
  collapsedRows: 1,
  collapsible: true,
  columns: 4,
  responsive: true,
  minColumnWidth: 280,
  actionPosition: 'inline',
  gutter: 16,
  labelWidth: '84px',
  loading: false,
  card: true,
  resetImmediate: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Recordable): void
  (e: 'search', values: Recordable): void
  (e: 'reset', values: Recordable): void
}>()

const ns = useNamespace('pro-search')
const { t } = useLocale()
const { hasPermission } = usePermission()
const containerRef = ref<HTMLElement>()
const containerWidth = ref(0)
const collapsed = ref(props.defaultCollapsed)

let resizeObserver: ResizeObserver | null = null

function updateContainerWidth() {
  const el = containerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const style = typeof window !== 'undefined' ? window.getComputedStyle(el) : null
  const paddingX = style
    ? (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)
    : 0
  const borderX = style
    ? (parseFloat(style.borderLeftWidth) || 0) + (parseFloat(style.borderRightWidth) || 0)
    : 0
  const innerWidth = Math.max(0, rect.width - paddingX - borderX)
  if (innerWidth > 0) {
    containerWidth.value = innerWidth
  }
}

onMounted(() => {
  updateContainerWidth()
  if (typeof ResizeObserver !== 'undefined' && containerRef.value) {
    resizeObserver = new ResizeObserver(() => {
      updateContainerWidth()
    })
    resizeObserver.observe(containerRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
})

function createDefaults(): Recordable {
  const result: Recordable = {}
  for (const schema of props.schemas) {
    if (schema.defaultValue !== undefined) {
      setByPath(result, schema.prop, deepClone(schema.defaultValue))
    }
  }
  if (props.modelValue) {
    Object.assign(result, deepClone(props.modelValue))
  }
  return result
}

const searchModel = reactive<Recordable>(createDefaults())

watch(
  () => props.modelValue,
  (next) => {
    if (!next) return
    const nextKeys = new Set(Object.keys(next))
    Object.keys(searchModel).forEach((key) => {
      if (!nextKeys.has(key)) {
        delete searchModel[key]
      }
    })
    Object.keys(next).forEach((key) => {
      if (searchModel[key] !== next[key]) {
        searchModel[key] = deepClone(next[key])
      }
    })
  },
  { deep: true },
)

const activeColumns = computed(() => {
  const maxCols = Math.max(1, props.columns)
  if (!props.responsive || containerWidth.value <= 0) {
    return maxCols
  }
  const minCol = Math.max(180, props.minColumnWidth)
  const gap = Math.max(0, props.gutter)
  const fit = Math.floor((containerWidth.value + gap) / (minCol + gap))
  return Math.max(1, Math.min(maxCols, fit))
})

function getItemGridSpan(schema: ProFormSchema): number {
  const cols = activeColumns.value
  if (typeof schema.colSpan === 'number' && schema.colSpan > 0) {
    // Support both 24-grid scale (e.g. 12, 24) and direct column counts when <= cols
    if (schema.colSpan > cols) {
      return Math.max(1, Math.min(cols, Math.round((schema.colSpan / 24) * cols)))
    }
    return Math.max(1, Math.min(cols, schema.colSpan))
  }
  return 1
}

const activeSchemas = computed(() =>
  props.schemas.filter((schema) => {
    if (schema.valueType === 'group' || schema.valueType === 'divider') return false
    if (schema.permission && !hasPermission(schema.permission, schema.permissionMode ?? 'some')) {
      return false
    }
    const hidden =
      typeof schema.hidden === 'function' ? schema.hidden(searchModel) : Boolean(schema.hidden)
    return !hidden
  }),
)

const collapsedVisibleCount = computed(() => {
  const total = activeSchemas.value.length
  if (total === 0) return 0

  if (props.defaultVisibleCount !== undefined) {
    return Math.max(1, props.defaultVisibleCount)
  }

  const cols = activeColumns.value
  const rows = Math.max(1, props.collapsedRows)
  const totalSlots = cols * rows
  const reserveActionSlot = props.actionPosition === 'inline' && cols >= 2 ? 1 : 0
  const maxFieldSlots = Math.max(1, totalSlots - reserveActionSlot)

  let usedSlots = 0
  let count = 0
  for (const schema of activeSchemas.value) {
    const span = getItemGridSpan(schema)
    if (count > 0 && usedSlots + span > maxFieldSlots) {
      break
    }
    usedSlots += span
    count += 1
  }
  return Math.max(1, count)
})

const showCollapseToggle = computed(
  () => props.collapsible && activeSchemas.value.length > collapsedVisibleCount.value,
)

const displayedSchemas = computed(() => {
  if (!showCollapseToggle.value || !collapsed.value) {
    return activeSchemas.value
  }
  return activeSchemas.value.slice(0, collapsedVisibleCount.value)
})

const gridStyle = computed<CSSProperties>(() => ({
  gridTemplateColumns: `repeat(${activeColumns.value}, minmax(0, 1fr))`,
  columnGap: `${props.gutter}px`,
}))

const actionCellStyle = computed<CSSProperties>(() => {
  const cols = activeColumns.value
  if (props.actionPosition === 'new-line' || cols === 1) {
    return { gridColumn: '1 / -1' }
  }

  let rowUsed = 0
  for (const schema of displayedSchemas.value) {
    const span = getItemGridSpan(schema)
    if (rowUsed + span > cols) {
      rowUsed = span
    } else {
      rowUsed += span
    }
  }

  // Last row is full -> wrap actions cleanly onto a dedicated row, right-aligned
  if (rowUsed === 0 || rowUsed >= cols) {
    return { gridColumn: '1 / -1' }
  }

  // Share the remaining slots at the end of the last row
  return { gridColumn: `${rowUsed + 1} / -1` }
})

function getItemStyle(schema: ProFormSchema): CSSProperties | undefined {
  const span = getItemGridSpan(schema)
  return span > 1 ? { gridColumn: `span ${span}` } : undefined
}

function updateField(prop: string, val: any) {
  setByPath(searchModel, prop, val)
  emit('update:modelValue', { ...searchModel })
}

function getValues(): Recordable {
  const raw = deepClone(searchModel)
  const output: Recordable = {}

  for (const schema of activeSchemas.value) {
    const val = getByPath(raw, schema.prop)
    if (schema.transform) {
      const transformed = schema.transform(val, raw)
      if (isPlainObject(transformed)) {
        Object.assign(output, transformed)
      } else {
        setByPath(output, schema.prop, transformed)
      }
    } else if (val !== undefined) {
      setByPath(output, schema.prop, val)
    }
  }

  return omitEmpty(output, { removeEmptyArray: true })
}

function setValues(values: Recordable, options?: { replace?: boolean }) {
  if (options?.replace) {
    Object.keys(searchModel).forEach((k) => delete searchModel[k])
    for (const schema of props.schemas) {
      if (schema.defaultValue !== undefined) {
        setByPath(searchModel, schema.prop, deepClone(schema.defaultValue))
      }
    }
  }
  Object.entries(values).forEach(([k, v]) => {
    setByPath(searchModel, k, deepClone(v))
  })
  emit('update:modelValue', { ...searchModel })
}

function handleSearch() {
  emit('search', getValues())
}

function handleReset() {
  Object.keys(searchModel).forEach((k) => delete searchModel[k])
  for (const schema of props.schemas) {
    if (schema.defaultValue !== undefined) {
      setByPath(searchModel, schema.prop, deepClone(schema.defaultValue))
    }
  }
  const values = getValues()
  emit('update:modelValue', { ...searchModel })
  emit('reset', values)
  if (props.resetImmediate) {
    emit('search', values)
  }
}

function toggleCollapsed() {
  collapsed.value = !collapsed.value
}

defineExpose({
  search: handleSearch,
  reset: handleReset,
  getValues,
  setValues,
  toggleCollapsed,
  collapsed,
  activeColumns,
})
</script>

<template>
  <div ref="containerRef" :class="[ns.b(), props.card ? ns.m('card') : '']">
    <ElForm
      :model="searchModel"
      :label-width="props.labelWidth"
      :size="props.size"
      :class="ns.e('form')"
      @submit.prevent="handleSearch"
    >
      <div :class="ns.e('grid')" :style="gridStyle">
        <div
          v-for="schema in displayedSchemas"
          :key="schema.prop"
          :class="ns.e('item')"
          :style="getItemStyle(schema)"
        >
          <ElFormItem :label="schema.label" :prop="schema.prop" v-bind="schema.formItemProps">
            <slot
              v-if="schema.slot || $slots[`search-${schema.prop}`]"
              :name="schema.slot ?? `search-${schema.prop}`"
              :model="searchModel"
              :schema="schema"
              :value="getByPath(searchModel, schema.prop)"
              :set-value="(v: any) => updateField(schema.prop, v)"
            />
            <ProFormField
              v-else
              :schema="schema"
              :model="searchModel"
              :model-value="getByPath(searchModel, schema.prop)"
              @update:model-value="(val) => updateField(schema.prop, val)"
              @enter="handleSearch"
            />
          </ElFormItem>
        </div>

        <div :class="ns.e('actions-cell')" :style="actionCellStyle">
          <div :class="ns.e('actions')">
            <ElButton type="primary" :icon="Search" :loading="props.loading" @click="handleSearch">
              {{ props.searchText ?? t('proSearch.search') }}
            </ElButton>
            <ElButton :icon="RefreshLeft" @click="handleReset">
              {{ props.resetText ?? t('proSearch.reset') }}
            </ElButton>
            <ElButton
              v-if="showCollapseToggle"
              link
              type="primary"
              :class="ns.e('toggle')"
              @click="toggleCollapsed"
            >
              <span>{{ collapsed ? t('proSearch.expand') : t('proSearch.collapse') }}</span>
              <ElIcon>
                <ArrowDown v-if="collapsed" />
                <ArrowUp v-else />
              </ElIcon>
            </ElButton>
          </div>
        </div>
      </div>
    </ElForm>
  </div>
</template>
