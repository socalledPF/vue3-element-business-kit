<script setup lang="ts">
import { computed } from 'vue'
import type { FormItemRule } from 'element-plus'
import { ElButton, ElCol, ElFormItem, ElIcon, ElRow } from 'element-plus'
import { ArrowDown, ArrowUp, CopyDocument, Delete, Plus } from '@element-plus/icons-vue'
import { useLocale, useNamespace, usePermission } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { deepClone, getByPath, setByPath } from '@vebk/utils'
import ProFormField from '../form/ProFormField.vue'
import type { ColSpanConfig, ProFormSchema } from '../form/types'
import type { ProFormListProps } from './types'

defineOptions({
  name: 'ProFormList',
})

const props = withDefaults(defineProps<ProFormListProps>(), {
  modelValue: () => [],
  schemas: () => [],
  columns: 3,
  gutter: 12,
  min: 0,
  addable: true,
  copyable: true,
  sortable: true,
  removable: true,
  disabled: false,
  readonly: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Recordable[]): void
  (e: 'add', item: Recordable, index: number): void
  (e: 'remove', item: Recordable, index: number): void
  (e: 'copy', item: Recordable, index: number): void
}>()

const ns = useNamespace('pro-form-list')
const { t } = useLocale()
const { hasPermission } = usePermission()

const items = computed<Recordable[]>(() => (Array.isArray(props.modelValue) ? props.modelValue : []))
const rowKeyMap = new WeakMap<Recordable, string>()
let rowKeySeq = 0

function getRowStableKey(item: Recordable, fallbackIdx: number): string {
  if (!item || typeof item !== 'object') return `row-${fallbackIdx}`
  let key = rowKeyMap.get(item)
  if (!key) {
    rowKeySeq += 1
    key = `row-${rowKeySeq}`
    rowKeyMap.set(item, key)
  }
  return key
}

const canAdd = computed(
  () =>
    !props.disabled &&
    !props.readonly &&
    props.addable &&
    (props.max === undefined || items.value.length < props.max),
)

const canRemove = computed(
  () => !props.disabled && !props.readonly && props.removable && items.value.length > props.min,
)

function buildNewItem(): Recordable {
  const base: Recordable = {}
  for (const schema of props.schemas) {
    if (schema.defaultValue !== undefined) {
      setByPath(base, schema.prop, deepClone(schema.defaultValue))
    } else if (schema.valueType === 'checkbox') {
      setByPath(base, schema.prop, [])
    }
  }
  const extra =
    typeof props.defaultItemValue === 'function'
      ? props.defaultItemValue()
      : (props.defaultItemValue ?? {})
  return { ...base, ...deepClone(extra) }
}

function emitList(next: Recordable[]) {
  emit('update:modelValue', next)
}

function handleAdd() {
  if (!canAdd.value) return
  const nextItem = buildNewItem()
  const next = [...items.value, nextItem]
  emitList(next)
  emit('add', nextItem, next.length - 1)
}

function handleCopy(index: number) {
  if (!canAdd.value || !props.copyable) return
  const cloned = deepClone(items.value[index] ?? {})
  const next = [...items.value]
  next.splice(index + 1, 0, cloned)
  emitList(next)
  emit('copy', cloned, index + 1)
}

function handleRemove(index: number) {
  if (!canRemove.value) return
  const removed = items.value[index]
  const next = items.value.filter((_, idx) => idx !== index)
  emitList(next)
  emit('remove', removed, index)
}

function handleMove(index: number, delta: -1 | 1) {
  if (props.disabled || props.readonly || !props.sortable) return
  const targetIdx = index + delta
  if (targetIdx < 0 || targetIdx >= items.value.length) return
  const next = [...items.value]
  const [moved] = next.splice(index, 1)
  next.splice(targetIdx, 0, moved)
  emitList(next)
}

function updateItemField(rowIndex: number, prop: string, val: any) {
  const next = items.value.map((item, idx) => {
    if (idx !== rowIndex) return item
    const existingKey = getRowStableKey(item, idx)
    const copy = deepClone(item)
    rowKeyMap.set(copy, existingKey)
    setByPath(copy, prop, val)
    return copy
  })
  emitList(next)
}

function getVisibleSchemas(item: Recordable): ProFormSchema[] {
  return props.schemas.filter((schema) => {
    if (schema.permission && !hasPermission(schema.permission, schema.permissionMode ?? 'some')) {
      return false
    }
    const hidden =
      typeof schema.hidden === 'function' ? schema.hidden(item) : Boolean(schema.hidden)
    return !hidden
  })
}

function getColProps(colSpan?: ColSpanConfig): Recordable {
  if (typeof colSpan === 'number') return { span: colSpan }
  if (colSpan && typeof colSpan === 'object') return colSpan
  return { span: Math.max(1, Math.min(24, Math.floor(24 / Math.max(1, props.columns)))) }
}

const SELECT_TYPES = new Set([
  'select',
  'pro-select',
  'radio',
  'checkbox',
  'date',
  'daterange',
  'datetime',
  'datetimerange',
  'time',
  'cascader',
  'tree-select',
  'upload',
])

function getFieldRules(schema: ProFormSchema, item: Recordable): FormItemRule[] {
  const fieldReadonly =
    props.readonly ||
    (typeof schema.readonly === 'function' ? schema.readonly(item) : Boolean(schema.readonly))
  if (fieldReadonly) return []
  const rules: FormItemRule[] = []
  const isRequired =
    typeof schema.required === 'function' ? schema.required(item) : Boolean(schema.required)
  if (isRequired) {
    const vt = schema.valueType ?? 'input'
    const label = schema.label ?? schema.prop
    rules.push({
      required: true,
      message: SELECT_TYPES.has(vt)
        ? t('proForm.requiredSelect', { label })
        : t('proForm.requiredInput', { label }),
      trigger: SELECT_TYPES.has(vt) ? 'change' : 'blur',
    })
  }
  if (schema.rules?.length) {
    rules.push(...schema.rules)
  }
  return rules
}

function resolvePropPath(rowIndex: number, prop: string): string {
  return props.propPrefix ? `${props.propPrefix}.${rowIndex}.${prop}` : `${rowIndex}.${prop}`
}

function resolveRowTitle(index: number, item: Recordable): string {
  if (typeof props.itemTitle === 'function') {
    return props.itemTitle(index, item)
  }
  if (props.itemTitle) {
    return `${props.itemTitle} #${index + 1}`
  }
  return `#${index + 1}`
}

defineExpose({
  add: handleAdd,
  copy: handleCopy,
  remove: handleRemove,
  move: handleMove,
})
</script>

<template>
  <div :class="ns.b()">
    <div v-if="items.length === 0" :class="ns.e('empty')">
      {{ t('proFormList.empty') }}
    </div>

    <div v-else :class="ns.e('rows')">
      <div
        v-for="(item, rowIndex) in items"
        :key="getRowStableKey(item, rowIndex)"
        :class="ns.e('row')"
      >
        <div :class="ns.e('row-header')">
          <span :class="ns.e('row-title')">{{ resolveRowTitle(rowIndex, item) }}</span>

          <div v-if="!props.disabled && !props.readonly" :class="ns.e('row-actions')">
            <ElButton
              v-if="props.sortable"
              link
              size="small"
              :disabled="rowIndex === 0"
              :title="t('proFormList.moveUp')"
              @click="handleMove(rowIndex, -1)"
            >
              <ElIcon><ArrowUp /></ElIcon>
            </ElButton>
            <ElButton
              v-if="props.sortable"
              link
              size="small"
              :disabled="rowIndex === items.length - 1"
              :title="t('proFormList.moveDown')"
              @click="handleMove(rowIndex, 1)"
            >
              <ElIcon><ArrowDown /></ElIcon>
            </ElButton>
            <ElButton
              v-if="props.copyable"
              link
              size="small"
              type="primary"
              :disabled="!canAdd"
              :title="t('proFormList.copy')"
              @click="handleCopy(rowIndex)"
            >
              <ElIcon><CopyDocument /></ElIcon>
            </ElButton>
            <ElButton
              v-if="props.removable"
              link
              size="small"
              type="danger"
              :disabled="!canRemove"
              :title="t('proFormList.remove')"
              @click="handleRemove(rowIndex)"
            >
              <ElIcon><Delete /></ElIcon>
            </ElButton>
          </div>
        </div>

        <ElRow :gutter="props.gutter">
          <ElCol
            v-for="schema in getVisibleSchemas(item)"
            :key="schema.prop"
            v-bind="getColProps(schema.colSpan)"
          >
            <ElFormItem
              :label="schema.label"
              :prop="resolvePropPath(rowIndex, schema.prop)"
              :rules="getFieldRules(schema, item)"
              label-width="auto"
              v-bind="schema.formItemProps"
            >
              <ProFormField
                :schema="schema"
                :model="item"
                :model-value="getByPath(item, schema.prop)"
                :disabled="
                  props.disabled ||
                  (typeof schema.disabled === 'function'
                    ? schema.disabled(item)
                    : Boolean(schema.disabled))
                "
                :readonly="
                  props.readonly ||
                  (typeof schema.readonly === 'function'
                    ? schema.readonly(item)
                    : Boolean(schema.readonly))
                "
                @update:model-value="(val) => updateItemField(rowIndex, schema.prop, val)"
              />
            </ElFormItem>
          </ElCol>
        </ElRow>
      </div>
    </div>

    <ElButton
      v-if="!props.readonly && props.addable"
      :class="ns.e('creator')"
      type="primary"
      plain
      :icon="Plus"
      :disabled="!canAdd"
      @click="handleAdd"
    >
      {{ props.creatorButtonText ?? t('proFormList.add') }}
    </ElButton>
  </div>
</template>
