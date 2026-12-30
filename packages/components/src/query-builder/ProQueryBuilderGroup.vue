<script setup lang="ts">
import { computed, reactive, watchEffect } from 'vue'
import {
  ElButton,
  ElDatePicker,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSelect,
  ElSwitch,
} from 'element-plus'
import { useDict, useLocale, useNamespace } from '@vebk/hooks'
import type { ComponentSize } from '@vebk/utils'
import {
  createQueryGroup,
  createQueryRule,
  getDefaultValueForOperator,
  getOperatorsForField,
  isQueryGroup,
} from './engine'
import type {
  ProQueryCombinator,
  ProQueryField,
  ProQueryFieldOption,
  ProQueryGroup,
  ProQueryOperator,
  ProQueryRule,
} from './types'

defineOptions({
  name: 'ProQueryBuilderGroup',
})

const props = defineProps<{
  group: ProQueryGroup
  fields: ProQueryField[]
  depth: number
  maxDepth: number
  allowNot: boolean
  size?: ComponentSize
  readonly?: boolean
  disabled?: boolean
  nextId: (kind: 'g' | 'r') => string
}>()

const emit = defineEmits<{
  (e: 'update:group', next: ProQueryGroup): void
  (e: 'remove'): void
}>()

const ns = useNamespace('pro-query-builder')
const { t } = useLocale()

const isLocked = computed(() => Boolean(props.readonly || props.disabled))
const fieldMap = computed(() => new Map(props.fields.map((f) => [f.prop, f])))

// Load dictionaries reactively for any `dictType` declared on fields
const dictCache = reactive<Record<string, ProQueryFieldOption[]>>({})
const dictTypes = computed(() =>
  Array.from(
    new Set(
      props.fields
        .map((f) => f.dictType)
        .filter((d): d is string => typeof d === 'string' && d.length > 0),
    ),
  ),
)

watchEffect(() => {
  for (const dictType of dictTypes.value) {
    if (dictCache[dictType]) continue
    const { options } = useDict(dictType)
    watchEffect(() => {
      dictCache[dictType] = options.value.map((item) => ({
        label: item.label,
        value: item.value,
        disabled: item.disabled,
      }))
    })
  }
})

const OPERATOR_LOCALE_MAP: Record<ProQueryOperator, string> = {
  eq: 'proQueryBuilder.opEq',
  ne: 'proQueryBuilder.opNe',
  contains: 'proQueryBuilder.opContains',
  notContains: 'proQueryBuilder.opNotContains',
  startsWith: 'proQueryBuilder.opStartsWith',
  endsWith: 'proQueryBuilder.opEndsWith',
  gt: 'proQueryBuilder.opGt',
  gte: 'proQueryBuilder.opGte',
  lt: 'proQueryBuilder.opLt',
  lte: 'proQueryBuilder.opLte',
  between: 'proQueryBuilder.opBetween',
  in: 'proQueryBuilder.opIn',
  notIn: 'proQueryBuilder.opNotIn',
  isEmpty: 'proQueryBuilder.opIsEmpty',
  isNotEmpty: 'proQueryBuilder.opIsNotEmpty',
}

function getField(prop: string): ProQueryField | undefined {
  return fieldMap.value.get(prop)
}

function getOptionsForField(field?: ProQueryField): ProQueryFieldOption[] {
  if (!field) return []
  if (field.options?.length) return field.options
  if (field.dictOptions?.length) {
    return field.dictOptions.map((item) => ({
      label: item.label,
      value: item.value,
      disabled: item.disabled,
    }))
  }
  if (field.dictType && dictCache[field.dictType]) {
    return dictCache[field.dictType]
  }
  return []
}

function patchGroup(patch: Partial<ProQueryGroup>) {
  emit('update:group', {
    ...props.group,
    ...patch,
  })
}

function setCombinator(combinator: ProQueryCombinator) {
  if (isLocked.value || props.group.combinator === combinator) return
  patchGroup({ combinator })
}

function toggleNot() {
  if (isLocked.value) return
  patchGroup({ not: !props.group.not })
}

function addRule() {
  if (isLocked.value) return
  const firstField = props.fields[0]
  const nextRule = createQueryRule(firstField, props.nextId('r'))
  patchGroup({ rules: [...props.group.rules, nextRule] })
}

function addSubGroup() {
  if (isLocked.value || props.depth >= props.maxDepth) return
  const firstField = props.fields[0]
  const childRules = firstField ? [createQueryRule(firstField, props.nextId('r'))] : []
  const nextSub = createQueryGroup(
    props.group.combinator === 'and' ? 'or' : 'and',
    childRules,
    props.nextId('g'),
  )
  patchGroup({ rules: [...props.group.rules, nextSub] })
}

function updateItem(index: number, nextItem: ProQueryRule | ProQueryGroup) {
  const nextRules = props.group.rules.slice()
  nextRules[index] = nextItem
  patchGroup({ rules: nextRules })
}

function removeItem(index: number) {
  if (isLocked.value) return
  const nextRules = props.group.rules.filter((_, idx) => idx !== index)
  patchGroup({ rules: nextRules })
}

function handleFieldChange(index: number, rule: ProQueryRule, nextFieldProp: string) {
  const nextField = getField(nextFieldProp)
  const ops = getOperatorsForField(nextField)
  const nextOp = nextField?.defaultOperator ?? ops[0] ?? 'eq'
  updateItem(index, {
    ...rule,
    field: nextFieldProp,
    operator: nextOp,
    value: getDefaultValueForOperator(nextField, nextOp),
  })
}

function handleOperatorChange(index: number, rule: ProQueryRule, nextOp: ProQueryOperator) {
  const field = getField(rule.field)
  const needsReset =
    nextOp === 'isEmpty' ||
    nextOp === 'isNotEmpty' ||
    nextOp === 'between' ||
    rule.operator === 'between' ||
    nextOp === 'in' ||
    nextOp === 'notIn' ||
    rule.operator === 'in' ||
    rule.operator === 'notIn'
  updateItem(index, {
    ...rule,
    operator: nextOp,
    value: needsReset ? getDefaultValueForOperator(field, nextOp) : rule.value,
  })
}

function handleValueChange(index: number, rule: ProQueryRule, val: any) {
  updateItem(index, {
    ...rule,
    value: val,
  })
}

function handleRangeValueChange(index: number, rule: ProQueryRule, part: 0 | 1, val: any) {
  const pair = Array.isArray(rule.value) ? [...rule.value] : [undefined, undefined]
  pair[part] = val
  handleValueChange(index, rule, pair)
}

function isNoValueOperator(op: ProQueryOperator): boolean {
  return op === 'isEmpty' || op === 'isNotEmpty'
}
</script>

<template>
  <div
    :class="[ns.e('group'), ns.is('nested', props.depth > 1), ns.is('not', Boolean(props.group.not))]"
    :data-query-depth="props.depth"
    :data-query-group-id="props.group.id"
  >
    <div :class="ns.e('group-header')">
      <div :class="ns.e('combinator')" role="group" aria-label="逻辑关系">
        <button
          type="button"
          :class="[ns.e('comb-btn'), ns.is('active', props.group.combinator === 'and')]"
          :disabled="isLocked"
          data-qb-combinator="and"
          @click="setCombinator('and')"
        >
          {{ t('proQueryBuilder.and') }}
        </button>
        <button
          type="button"
          :class="[ns.e('comb-btn'), ns.is('active', props.group.combinator === 'or')]"
          :disabled="isLocked"
          data-qb-combinator="or"
          @click="setCombinator('or')"
        >
          {{ t('proQueryBuilder.or') }}
        </button>
        <button
          v-if="props.allowNot"
          type="button"
          :class="[ns.e('comb-btn'), ns.e('not-btn'), ns.is('active', Boolean(props.group.not))]"
          :disabled="isLocked"
          :aria-pressed="Boolean(props.group.not)"
          data-qb-action="toggle-not"
          @click="toggleNot"
        >
          {{ t('proQueryBuilder.not') }}
        </button>
      </div>

      <div v-if="!isLocked" :class="ns.e('group-actions')">
        <ElButton
          :size="props.size ?? 'small'"
          plain
          type="primary"
          data-qb-action="add-rule"
          @click="addRule"
        >
          + {{ t('proQueryBuilder.addRule') }}
        </ElButton>
        <ElButton
          v-if="props.depth < props.maxDepth"
          :size="props.size ?? 'small'"
          plain
          data-qb-action="add-group"
          @click="addSubGroup"
        >
          + {{ t('proQueryBuilder.addGroup') }}
        </ElButton>
        <ElButton
          v-if="props.depth > 1"
          :size="props.size ?? 'small'"
          link
          type="danger"
          data-qb-action="remove-group"
          @click="emit('remove')"
        >
          {{ t('proQueryBuilder.removeGroup') }}
        </ElButton>
      </div>
    </div>

    <div :class="ns.e('rules')">
      <div v-if="!props.group.rules.length" :class="ns.e('empty')">
        {{ t('proQueryBuilder.empty') }}
      </div>

      <template v-for="(item, idx) in props.group.rules" :key="item.id">
        <ProQueryBuilderGroup
          v-if="isQueryGroup(item)"
          :group="item"
          :fields="props.fields"
          :depth="props.depth + 1"
          :max-depth="props.maxDepth"
          :allow-not="props.allowNot"
          :size="props.size"
          :readonly="props.readonly"
          :disabled="props.disabled"
          :next-id="props.nextId"
          @update:group="(nextSub) => updateItem(idx, nextSub)"
          @remove="removeItem(idx)"
        />

        <div v-else :class="ns.e('rule')" :data-query-rule-id="item.id">
          <ElSelect
            :model-value="item.field"
            :size="props.size ?? 'default'"
            :disabled="isLocked"
            :placeholder="t('proQueryBuilder.fieldPlaceholder')"
            :class="ns.e('field-select')"
            @update:model-value="(val) => handleFieldChange(idx, item, String(val))"
          >
            <ElOption
              v-for="f in props.fields"
              :key="f.prop"
              :label="f.label"
              :value="f.prop"
            />
          </ElSelect>

          <ElSelect
            :model-value="item.operator"
            :size="props.size ?? 'default'"
            :disabled="isLocked"
            :placeholder="t('proQueryBuilder.operatorPlaceholder')"
            :class="ns.e('op-select')"
            @update:model-value="(val) => handleOperatorChange(idx, item, val as ProQueryOperator)"
          >
            <ElOption
              v-for="op in getOperatorsForField(getField(item.field))"
              :key="op"
              :label="t(OPERATOR_LOCALE_MAP[op])"
              :value="op"
            />
          </ElSelect>

          <div v-if="!isNoValueOperator(item.operator)" :class="ns.e('value-wrap')">
            <!-- Number between -->
            <template v-if="item.operator === 'between' && getField(item.field)?.type === 'number'">
              <ElInputNumber
                :model-value="Array.isArray(item.value) ? item.value[0] : undefined"
                :size="props.size ?? 'default'"
                :disabled="isLocked"
                :placeholder="t('proQueryBuilder.rangeStart')"
                controls-position="right"
                @update:model-value="(val) => handleRangeValueChange(idx, item, 0, val)"
              />
              <span :class="ns.e('range-sep')">~</span>
              <ElInputNumber
                :model-value="Array.isArray(item.value) ? item.value[1] : undefined"
                :size="props.size ?? 'default'"
                :disabled="isLocked"
                :placeholder="t('proQueryBuilder.rangeEnd')"
                controls-position="right"
                @update:model-value="(val) => handleRangeValueChange(idx, item, 1, val)"
              />
            </template>

            <!-- Date / Datetime between -->
            <ElDatePicker
              v-else-if="
                item.operator === 'between' &&
                (getField(item.field)?.type === 'date' || getField(item.field)?.type === 'datetime')
              "
              :model-value="item.value"
              :type="getField(item.field)?.type === 'datetime' ? 'datetimerange' : 'daterange'"
              :value-format="
                getField(item.field)?.type === 'datetime' ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD'
              "
              :size="props.size ?? 'default'"
              :disabled="isLocked"
              :start-placeholder="t('proQueryBuilder.rangeStart')"
              :end-placeholder="t('proQueryBuilder.rangeEnd')"
              @update:model-value="(val) => handleValueChange(idx, item, val)"
            />

            <!-- Generic text between -->
            <template v-else-if="item.operator === 'between'">
              <ElInput
                :model-value="Array.isArray(item.value) ? item.value[0] : ''"
                :size="props.size ?? 'default'"
                :disabled="isLocked"
                :placeholder="t('proQueryBuilder.rangeStart')"
                @update:model-value="(val) => handleRangeValueChange(idx, item, 0, val)"
              />
              <span :class="ns.e('range-sep')">~</span>
              <ElInput
                :model-value="Array.isArray(item.value) ? item.value[1] : ''"
                :size="props.size ?? 'default'"
                :disabled="isLocked"
                :placeholder="t('proQueryBuilder.rangeEnd')"
                @update:model-value="(val) => handleRangeValueChange(idx, item, 1, val)"
              />
            </template>

            <!-- Select / Dict -->
            <ElSelect
              v-else-if="
                getField(item.field)?.type === 'select' ||
                getField(item.field)?.type === 'dict' ||
                Boolean(getField(item.field)?.dictType) ||
                Boolean(getField(item.field)?.options?.length)
              "
              :model-value="item.value"
              :multiple="item.operator === 'in' || item.operator === 'notIn' || getField(item.field)?.multiple"
              collapse-tags
              clearable
              :size="props.size ?? 'default'"
              :disabled="isLocked"
              :placeholder="getField(item.field)?.placeholder ?? t('proQueryBuilder.valuePlaceholder')"
              v-bind="getField(item.field)?.fieldProps"
              @update:model-value="(val) => handleValueChange(idx, item, val)"
            >
              <ElOption
                v-for="opt in getOptionsForField(getField(item.field))"
                :key="String(opt.value)"
                :label="opt.label"
                :value="opt.value"
                :disabled="opt.disabled"
              />
            </ElSelect>

            <!-- Number -->
            <ElInputNumber
              v-else-if="getField(item.field)?.type === 'number'"
              :model-value="typeof item.value === 'number' ? item.value : undefined"
              :size="props.size ?? 'default'"
              :disabled="isLocked"
              :placeholder="getField(item.field)?.placeholder ?? t('proQueryBuilder.valuePlaceholder')"
              controls-position="right"
              v-bind="getField(item.field)?.fieldProps"
              @update:model-value="(val) => handleValueChange(idx, item, val)"
            />

            <!-- Date / Datetime -->
            <ElDatePicker
              v-else-if="
                getField(item.field)?.type === 'date' || getField(item.field)?.type === 'datetime'
              "
              :model-value="item.value"
              :type="getField(item.field)?.type === 'datetime' ? 'datetime' : 'date'"
              :value-format="
                getField(item.field)?.type === 'datetime' ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD'
              "
              :size="props.size ?? 'default'"
              :disabled="isLocked"
              :placeholder="getField(item.field)?.placeholder ?? t('proQueryBuilder.valuePlaceholder')"
              v-bind="getField(item.field)?.fieldProps"
              @update:model-value="(val) => handleValueChange(idx, item, val)"
            />

            <!-- Boolean -->
            <ElSwitch
              v-else-if="getField(item.field)?.type === 'boolean'"
              :model-value="Boolean(item.value)"
              :disabled="isLocked"
              v-bind="getField(item.field)?.fieldProps"
              @update:model-value="(val) => handleValueChange(idx, item, Boolean(val))"
            />

            <!-- Text fallback -->
            <ElInput
              v-else
              :model-value="item.value ?? ''"
              clearable
              :size="props.size ?? 'default'"
              :disabled="isLocked"
              :placeholder="getField(item.field)?.placeholder ?? t('proQueryBuilder.valuePlaceholder')"
              v-bind="getField(item.field)?.fieldProps"
              @update:model-value="(val) => handleValueChange(idx, item, val)"
            />
          </div>

          <ElButton
            v-if="!isLocked"
            link
            type="danger"
            :size="props.size ?? 'small'"
            :aria-label="t('proQueryBuilder.removeRule')"
            data-qb-action="remove-rule"
            @click="removeItem(idx)"
          >
            ✕
          </ElButton>
        </div>
      </template>
    </div>
  </div>
</template>
