<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { FormInstance, FormItemRule } from 'element-plus'
import {
  ElButton,
  ElCol,
  ElDivider,
  ElForm,
  ElFormItem,
  ElIcon,
  ElRow,
  ElTooltip,
} from 'element-plus'
import { QuestionFilled } from '@element-plus/icons-vue'
import { useFormDraft, useLocale, useNamespace, usePermission } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { deepClone, getByPath, isPlainObject, setByPath } from '@vebk/utils'
import { deepEqual } from '../diff/engine'
import { ProFormList } from '../form-list'
import ProFormField from './ProFormField.vue'
import type { ColSpanConfig, ProFormLabelOverflow, ProFormProps, ProFormSchema } from './types'

defineOptions({
  name: 'ProForm',
})

const props = withDefaults(defineProps<ProFormProps>(), {
  schemas: () => [],
  columns: 1,
  gutter: 16,
  labelWidth: '100px',
  labelPosition: 'right',
  labelOverflow: 'wrap',
  disabled: false,
  readonly: false,
  showFooter: false,
  submitLoading: false,
  footerAlign: 'right',
  scrollToError: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Recordable): void
  (e: 'change', prop: string, value: unknown, model: Recordable): void
  (e: 'submit', values: Recordable): void
  (e: 'reset', values: Recordable): void
}>()

const ns = useNamespace('pro-form')
const { t } = useLocale()
const { hasPermission } = usePermission()
const formRef = ref<FormInstance>()
const labelOverflowMap = reactive<Record<string, boolean>>({})

function resolveLabelOverflow(schema: ProFormSchema): ProFormLabelOverflow {
  return schema.labelOverflow ?? props.labelOverflow
}

function checkLabelOverflow(schema: ProFormSchema, event: Event) {
  const el = event.currentTarget as HTMLElement | null
  if (!el) return
  const mode = resolveLabelOverflow(schema)
  labelOverflowMap[schema.prop] =
    mode === 'ellipsis'
      ? el.scrollWidth > el.clientWidth + 1
      : el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1
}

let baselineSnapshot: Recordable = deepClone(props.initialValues ?? props.modelValue ?? {})

function buildSchemaDefaults(): Recordable {
  const defaults: Recordable = {}
  for (const schema of props.schemas) {
    if (schema.valueType === 'group' || schema.valueType === 'divider') continue
    if (schema.defaultValue !== undefined) {
      setByPath(defaults, schema.prop, deepClone(schema.defaultValue))
    } else if (schema.valueType === 'checkbox' || schema.valueType === 'list') {
      setByPath(defaults, schema.prop, [])
    }
  }
  return defaults
}

function buildInitialModel(sourceOverride?: Recordable): Recordable {
  const base = buildSchemaDefaults()
  const source = sourceOverride ?? baselineSnapshot
  if (source) {
    Object.entries(deepClone(source)).forEach(([key, val]) => {
      base[key] = val
    })
  }
  return base
}

function hasOwnPath(obj: Recordable, path: string): boolean {
  let current: any = obj
  for (const key of path.split('.')) {
    if (!key) continue
    if (!current || typeof current !== 'object' || !Object.prototype.hasOwnProperty.call(current, key)) {
      return false
    }
    current = current[key]
  }
  return true
}

const formModel = reactive<Recordable>(buildInitialModel(props.modelValue ?? props.initialValues))

const { hasDraft, restoreDraft, clearDraft, saveDraft } = useFormDraft(
  () => props.draftKey,
  formModel,
  {
    storage: props.draftStorage ?? 'local',
    onRestore: () => {
      emit('update:modelValue', { ...formModel })
    },
  },
)

watch(
  () => props.modelValue,
  (next) => {
    if (!next) return
    const nextKeys = new Set(Object.keys(next))
    const schemaDefaults = buildSchemaDefaults()

    Object.keys(formModel).forEach((key) => {
      if (!nextKeys.has(key)) {
        if (Object.prototype.hasOwnProperty.call(schemaDefaults, key)) {
          if (!deepEqual(formModel[key], schemaDefaults[key])) {
            formModel[key] = deepClone(schemaDefaults[key])
          }
        } else {
          delete formModel[key]
        }
      }
    })

    Object.keys(next).forEach((key) => {
      if (!deepEqual(formModel[key], next[key])) {
        formModel[key] = deepClone(next[key])
      }
    })

    for (const schema of props.schemas) {
      if (schema.valueType === 'group' || schema.valueType === 'divider') continue
      if (hasOwnPath(next, schema.prop) || getByPath(formModel, schema.prop) !== undefined) continue
      const topKey = schema.prop.split('.')[0]
      if (schema.prop.includes('.') && nextKeys.has(topKey) && !isPlainObject(formModel[topKey])) {
        continue
      }
      if (schema.defaultValue !== undefined) {
        setByPath(formModel, schema.prop, deepClone(schema.defaultValue))
      } else if (schema.valueType === 'checkbox' || schema.valueType === 'list') {
        setByPath(formModel, schema.prop, [])
      }
    }
  },
  { deep: true },
)

watch(
  () => props.initialValues,
  (next) => {
    baselineSnapshot = deepClone(next ?? {})
    if (!next || props.modelValue) return
    const fresh = buildInitialModel(baselineSnapshot)
    Object.keys(formModel).forEach((k) => delete formModel[k])
    Object.assign(formModel, fresh)
  },
  { deep: true },
)

function isHidden(schema: ProFormSchema): boolean {
  if (schema.permission && !hasPermission(schema.permission, schema.permissionMode ?? 'some')) {
    return true
  }
  return typeof schema.hidden === 'function' ? schema.hidden(formModel) : Boolean(schema.hidden)
}

function isDisabled(schema: ProFormSchema): boolean {
  if (props.disabled) return true
  return typeof schema.disabled === 'function'
    ? schema.disabled(formModel)
    : Boolean(schema.disabled)
}

function isReadonly(schema: ProFormSchema): boolean {
  if (props.readonly) return true
  return typeof schema.readonly === 'function'
    ? schema.readonly(formModel)
    : Boolean(schema.readonly)
}

const visibleSchemas = computed(() => props.schemas.filter((s) => !isHidden(s)))

function getColProps(colSpan?: ColSpanConfig): Recordable {
  if (typeof colSpan === 'number') {
    return { span: colSpan }
  }
  if (colSpan && typeof colSpan === 'object') {
    return colSpan
  }
  const span = Math.max(1, Math.min(24, Math.floor(24 / Math.max(1, props.columns))))
  return { span }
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

function getFieldRules(schema: ProFormSchema): FormItemRule[] {
  if (isReadonly(schema)) return []
  const rules: FormItemRule[] = []
  const isRequired =
    typeof schema.required === 'function' ? schema.required(formModel) : Boolean(schema.required)

  if (isRequired) {
    const vt = schema.valueType ?? 'input'
    const label = schema.label ?? schema.prop
    const message = SELECT_TYPES.has(vt)
      ? t('proForm.requiredSelect', { label })
      : t('proForm.requiredInput', { label })
    rules.push({
      required: true,
      message,
      trigger: SELECT_TYPES.has(vt) ? 'change' : 'blur',
    })
  }

  if (schema.rules?.length) {
    rules.push(...schema.rules)
  }
  return rules
}

function getFieldValue(prop: string): any {
  return getByPath(formModel, prop)
}

function handleFieldUpdate(prop: string, val: any) {
  setByPath(formModel, prop, val)
  emit('update:modelValue', { ...formModel })
  emit('change', prop, val, formModel)
}

function getFieldsValue(applyTransform = true): Recordable {
  const result = deepClone(formModel)
  if (!applyTransform) return result

  const output: Recordable = {}
  const declaredProps = new Set(props.schemas.map((s) => s.prop))

  Object.entries(result).forEach(([key, value]) => {
    const schema = visibleSchemas.value.find((s) => s.prop === key)
    if (!schema) {
      if (props.schemas.length === 0 || !declaredProps.has(key)) {
        output[key] = value
      }
      return
    }
    if (schema.transform) {
      const transformed = schema.transform(value, result)
      if (isPlainObject(transformed)) {
        Object.assign(output, transformed)
      } else {
        output[key] = transformed
      }
    } else {
      output[key] = value
    }
  })

  // Handle nested path fields that had transform
  for (const schema of visibleSchemas.value) {
    if (schema.prop.includes('.') && schema.transform) {
      const rawVal = getByPath(result, schema.prop)
      const transformed = schema.transform(rawVal, result)
      if (isPlainObject(transformed)) {
        Object.assign(output, transformed)
      } else {
        setByPath(output, schema.prop, transformed)
      }
    }
  }

  return output
}

function setFieldsValue(values: Recordable) {
  Object.entries(values).forEach(([key, val]) => {
    setByPath(formModel, key, deepClone(val))
  })
  emit('update:modelValue', { ...formModel })
}

async function validate(): Promise<boolean> {
  if (!formRef.value) return true
  try {
    await formRef.value.validate()
    return true
  } catch {
    return false
  }
}

async function validateField(fieldProps?: string | string[]): Promise<boolean> {
  if (!formRef.value) return true
  try {
    await formRef.value.validateField(fieldProps)
    return true
  } catch {
    return false
  }
}

function resetFields() {
  const fresh = buildInitialModel()
  Object.keys(formModel).forEach((k) => delete formModel[k])
  Object.assign(formModel, fresh)
  formRef.value?.clearValidate()
  clearDraft()
  emit('update:modelValue', { ...formModel })
  emit('reset', getFieldsValue(true))
}

function clearValidate(fieldProps?: string | string[]) {
  formRef.value?.clearValidate(fieldProps)
}

function scrollToField(prop: string) {
  formRef.value?.scrollToField(prop)
}

async function handleSubmit() {
  const valid = await validate()
  if (valid) {
    clearDraft()
    emit('submit', getFieldsValue(true))
  }
}

defineExpose({
  validate,
  validateField,
  resetFields,
  clearValidate,
  getFieldsValue,
  setFieldsValue,
  scrollToField,
  saveDraft,
  restoreDraft,
  clearDraft,
  hasDraft,
  formRef,
  model: formModel,
})
</script>

<template>
  <ElForm
    ref="formRef"
    :model="formModel"
    :label-width="props.labelWidth"
    :label-position="props.labelPosition"
    :size="props.size"
    :disabled="props.disabled"
    :scroll-to-error="props.scrollToError"
    :class="ns.b()"
    @submit.prevent="handleSubmit"
  >
    <div v-if="hasDraft && props.draftKey && !props.readonly" :class="ns.e('draft-bar')">
      <span>{{ t('proForm.draftFound') }}</span>
      <div :class="ns.e('draft-actions')">
        <ElButton link type="primary" size="small" @click="restoreDraft">
          {{ t('proForm.restoreDraft') }}
        </ElButton>
        <ElButton link type="info" size="small" @click="clearDraft">
          {{ t('proForm.discardDraft') }}
        </ElButton>
      </div>
    </div>

    <ElRow :gutter="props.gutter">
      <template v-for="schema in visibleSchemas" :key="schema.prop">
        <ElCol v-if="schema.valueType === 'group'" :span="24">
          <div :class="ns.e('group')">
            <span :class="ns.e('group-indicator')" />
            <span>{{ schema.label }}</span>
          </div>
        </ElCol>

        <ElCol v-else-if="schema.valueType === 'divider'" :span="24">
          <ElDivider content-position="left">{{ schema.label }}</ElDivider>
        </ElCol>

        <ElCol v-else v-bind="getColProps(schema.colSpan)">
          <ElFormItem
            :prop="schema.prop"
            :rules="getFieldRules(schema)"
            v-bind="schema.formItemProps"
          >
            <template v-if="schema.label" #label>
              <span :class="ns.e('label-wrap')">
                <ElTooltip
                  :content="schema.label"
                  placement="top"
                  :disabled="!labelOverflowMap[schema.prop]"
                >
                  <span
                    :class="[ns.e('label-text'), ns.is(resolveLabelOverflow(schema))]"
                    @mouseenter="checkLabelOverflow(schema, $event)"
                    @focus="checkLabelOverflow(schema, $event)"
                  >
                    {{ schema.label }}
                  </span>
                </ElTooltip>
                <ElTooltip v-if="schema.tooltip" :content="schema.tooltip" placement="top">
                  <ElIcon :class="ns.e('tooltip-icon')" tabindex="0" :aria-label="schema.tooltip">
                    <QuestionFilled />
                  </ElIcon>
                </ElTooltip>
              </span>
            </template>

            <slot
              v-if="schema.slot || $slots[`field-${schema.prop}`]"
              :name="schema.slot ?? `field-${schema.prop}`"
              :model="formModel"
              :schema="schema"
              :value="getFieldValue(schema.prop)"
              :set-value="(v: any) => handleFieldUpdate(schema.prop, v)"
              :disabled="isDisabled(schema)"
              :readonly="isReadonly(schema)"
            />

            <ProFormList
              v-else-if="schema.valueType === 'list'"
              :model-value="getFieldValue(schema.prop)"
              :prop-prefix="schema.prop"
              :schemas="schema.itemSchemas ?? []"
              :disabled="isDisabled(schema)"
              :readonly="isReadonly(schema)"
              v-bind="
                typeof schema.fieldProps === 'function'
                  ? schema.fieldProps(formModel)
                  : (schema.fieldProps ?? {})
              "
              @update:model-value="(val) => handleFieldUpdate(schema.prop, val)"
            />

            <ProFormField
              v-else
              :schema="schema"
              :model="formModel"
              :model-value="getFieldValue(schema.prop)"
              :disabled="isDisabled(schema)"
              :readonly="isReadonly(schema)"
              @update:model-value="(val) => handleFieldUpdate(schema.prop, val)"
            />
          </ElFormItem>
        </ElCol>
      </template>
    </ElRow>

    <div
      v-if="props.showFooter"
      :class="[ns.e('footer'), ns.is(props.footerAlign)]"
    >
      <slot name="footer" :submit="handleSubmit" :reset="resetFields" :loading="props.submitLoading">
        <ElButton @click="resetFields">
          {{ props.resetText ?? t('proForm.reset') }}
        </ElButton>
        <ElButton type="primary" :loading="props.submitLoading" @click="handleSubmit">
          {{ props.submitText ?? t('proForm.submit') }}
        </ElButton>
      </slot>
    </div>
  </ElForm>
</template>
