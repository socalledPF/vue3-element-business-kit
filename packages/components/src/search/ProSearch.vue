<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElButton, ElCol, ElForm, ElFormItem, ElIcon, ElRow } from 'element-plus'
import { ArrowDown, ArrowUp, RefreshLeft, Search } from '@element-plus/icons-vue'
import { useLocale, useNamespace } from '@vebk/hooks'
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
  defaultVisibleCount: 3,
  collapsible: true,
  columns: 4,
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
const collapsed = ref(props.defaultCollapsed)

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
    Object.keys(next).forEach((key) => {
      if (searchModel[key] !== next[key]) {
        searchModel[key] = next[key]
      }
    })
  },
  { deep: true },
)

const activeSchemas = computed(() =>
  props.schemas.filter((schema) => {
    const hidden =
      typeof schema.hidden === 'function' ? schema.hidden(searchModel) : Boolean(schema.hidden)
    return !hidden
  }),
)

const showCollapseToggle = computed(
  () => props.collapsible && activeSchemas.value.length > props.defaultVisibleCount,
)

const displayedSchemas = computed(() => {
  if (!showCollapseToggle.value || !collapsed.value) {
    return activeSchemas.value
  }
  return activeSchemas.value.slice(0, props.defaultVisibleCount)
})

function getSpan(schema: ProFormSchema): Recordable {
  if (typeof schema.colSpan === 'number') return { span: schema.colSpan }
  if (schema.colSpan && typeof schema.colSpan === 'object') return schema.colSpan
  const defaultSpan = Math.max(4, Math.min(24, Math.floor(24 / Math.max(1, props.columns))))
  return { xs: 24, sm: 12, md: 12, lg: defaultSpan, xl: defaultSpan }
}

const actionColSpan = computed(() => {
  const defaultSpan = Math.max(4, Math.min(24, Math.floor(24 / Math.max(1, props.columns))))
  return { xs: 24, sm: 12, md: 12, lg: defaultSpan, xl: defaultSpan }
})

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

function setValues(values: Recordable) {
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
})
</script>

<template>
  <div :class="[ns.b(), props.card ? ns.m('card') : '']">
    <ElForm
      :model="searchModel"
      :label-width="props.labelWidth"
      :size="props.size"
      :class="ns.e('form')"
      @submit.prevent="handleSearch"
    >
      <ElRow :gutter="props.gutter">
        <ElCol
          v-for="schema in displayedSchemas"
          :key="schema.prop"
          v-bind="getSpan(schema)"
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
        </ElCol>

        <ElCol v-bind="actionColSpan" :class="ns.e('actions-col')">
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
        </ElCol>
      </ElRow>
    </ElForm>
  </div>
</template>
