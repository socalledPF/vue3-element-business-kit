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
import { useLocale, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { deepClone, getByPath, isPlainObject, setByPath } from '@vebk/utils'
import ProFormField from './ProFormField.vue'
import type { ColSpanConfig, ProFormProps, ProFormSchema } from './types'

defineOptions({
  name: 'ProForm',
})

const props = withDefaults(defineProps<ProFormProps>(), {
  schemas: () => [],
  columns: 1,
  gutter: 16,
  labelWidth: '100px',
  labelPosition: 'right',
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
const formRef = ref<FormInstance>()

function buildInitialModel(): Recordable {
  const base: Recordable = {}
  for (const schema of props.schemas) {
    if (schema.valueType === 'group' || schema.valueType === 'divider') continue
    if (schema.defaultValue !== undefined) {
      setByPath(base, schema.prop, deepClone(schema.defaultValue))
    } else if (schema.valueType === 'checkbox') {
      setByPath(base, schema.prop, [])
    }
  }
  const source = props.modelValue ?? props.initialValues
  if (source) {
    Object.entries(deepClone(source)).forEach(([key, val]) => {
      base[key] = val
    })
  }
  return base
}

const formModel = reactive<Recordable>(buildInitialModel())

watch(
  () => props.modelValue,
  (next) => {
    if (!next) return
    Object.keys(next).forEach((key) => {
      if (formModel[key] !== next[key]) {
        formModel[key] = next[key]
      }
    })
  },
  { deep: true },
)

watch(
  () => props.initialValues,
  (next) => {
    if (!next || props.modelValue) return
    const fresh = buildInitialModel()
    Object.keys(formModel).forEach((k) => delete formModel[k])
    Object.assign(formModel, fresh)
  },
  { deep: true },
)

function isHidden(schema: ProFormSchema): boolean {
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
  const activeProps = new Set(visibleSchemas.value.map((s) => s.prop))

  Object.entries(result).forEach(([key, value]) => {
    const schema = visibleSchemas.value.find((s) => s.prop === key)
    if (!schema) {
      if (activeProps.size === 0 || !props.schemas.some((s) => s.prop === key)) {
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
                <span>{{ schema.label }}</span>
                <ElTooltip v-if="schema.tooltip" :content="schema.tooltip" placement="top">
                  <ElIcon :class="ns.e('tooltip-icon')">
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
