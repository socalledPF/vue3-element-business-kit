<script setup lang="ts">
import { computed, defineComponent, onBeforeUnmount, ref, watch } from 'vue'
import type { VNodeChild } from 'vue'
import {
  ElCascader,
  ElCheckbox,
  ElCheckboxGroup,
  ElDatePicker,
  ElInput,
  ElInputNumber,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElRate,
  ElSelect,
  ElSlider,
  ElSwitch,
  ElTimePicker,
  ElTreeSelect,
} from 'element-plus'
import { useDict, useGlobalConfig, useLocale } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { getByPath, isEmptyValue } from '@vebk/utils'
import { ProSelect } from '../select'
import ProValueDisplay from '../shared/ProValueDisplay.vue'
import { renderWithHostScope, resolveHostScope } from '../shared/render-scope'
import { ProUpload } from '../upload'
import type { ProFormOption, ProFormSchema } from './types'

defineOptions({
  name: 'ProFormField',
})

const RenderVNode = defineComponent({
  name: 'ProRenderVNode',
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

const props = defineProps<{
  schema: ProFormSchema
  model: Recordable
  modelValue: any
  disabled?: boolean
  readonly?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: any): void
  (e: 'enter'): void
}>()

const { t } = useLocale()
const globalConfig = useGlobalConfig()
const hostScope = resolveHostScope()

function renderCustomField(): VNodeChild {
  if (!props.schema.render) return null
  return renderWithHostScope(
    () =>
      props.schema.render!({
        model: props.model,
        value: props.modelValue,
        schema: props.schema,
      }),
    hostScope,
  )
}

const valueType = computed(() => props.schema.valueType ?? 'input')

const { options: dictOptions, loading: dictLoading } = useDict(() => props.schema.dictType)
const asyncOptions = ref<ProFormOption[]>([])
const asyncLoading = ref(false)
let optionsReqId = 0

async function loadAsyncOptions() {
  if (typeof props.schema.options !== 'function') return
  const reqId = ++optionsReqId
  asyncLoading.value = true
  try {
    const result = await props.schema.options(props.model)
    if (reqId === optionsReqId) {
      asyncOptions.value = Array.isArray(result) ? result : []
    }
  } catch {
    if (reqId === optionsReqId) {
      asyncOptions.value = []
    }
  } finally {
    if (reqId === optionsReqId) {
      asyncLoading.value = false
    }
  }
}

onBeforeUnmount(() => {
  optionsReqId += 1
})

watch(
  () => props.schema.options,
  (opt) => {
    if (typeof opt === 'function') {
      void loadAsyncOptions()
    }
  },
  { immediate: true },
)

const dependencyValues = computed(() => {
  const deps = props.schema.dependencies
  if (!deps?.length) return []
  return deps.map((dep) => getByPath(props.model, dep))
})

watch(dependencyValues, (nextVals, prevVals) => {
  const deps = props.schema.dependencies
  if (!deps?.length || !prevVals) return
  deps.forEach((dep, index) => {
    if (nextVals[index] !== prevVals[index]) {
      props.schema.onDependencyChange?.(props.model, dep)
    }
  })
  if (typeof props.schema.options === 'function') {
    void loadAsyncOptions()
  }
})

const resolvedOptions = computed<ProFormOption[]>(() => {
  if (Array.isArray(props.schema.options)) {
    return props.schema.options
  }
  if (typeof props.schema.options === 'function') {
    return asyncOptions.value
  }
  if (props.schema.dictType) {
    return dictOptions.value.map((item) => ({
      label: item.label,
      value: item.value,
      disabled: item.disabled,
    }))
  }
  return []
})

const optionsLoading = computed(() => dictLoading.value || asyncLoading.value)

const resolvedFieldProps = computed<Recordable>(() => {
  const raw = props.schema.fieldProps
  const resolved = typeof raw === 'function' ? raw(props.model) : (raw ?? {})
  return resolved
})

const isSelectLike = computed(() =>
  [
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
  ].includes(valueType.value),
)

const resolvedPlaceholder = computed(() => {
  if (props.schema.placeholder) return props.schema.placeholder
  if (resolvedFieldProps.value.placeholder) return resolvedFieldProps.value.placeholder
  const label = props.schema.label ?? ''
  return isSelectLike.value
    ? t('proForm.selectPlaceholder', { label })
    : t('proForm.inputPlaceholder', { label })
})

const resolvedClearable = computed(
  () => resolvedFieldProps.value.clearable ?? props.schema.clearable ?? true,
)

const innerValue = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val),
})

const isValueEmpty = computed(() => isEmptyValue(props.modelValue, { emptyArrayIsEmpty: true }))

const readonlyText = computed(() => {
  const val = props.modelValue
  if (isValueEmpty.value) {
    return globalConfig.value.emptyText ?? '-'
  }
  if (valueType.value === 'switch') {
    return val ? t('common.yes') : t('common.no')
  }
  if (['select', 'pro-select', 'radio', 'checkbox'].includes(valueType.value)) {
    const values = Array.isArray(val) ? val : [val]
    const labels = values.map((v) => {
      const found = resolvedOptions.value.find((o) => String(o.value) === String(v))
      return found ? found.label : String(v)
    })
    return labels.join(', ')
  }
  if (Array.isArray(val)) {
    return val.join(' ~ ')
  }
  return String(val)
})
</script>

<template>
  <RenderVNode v-if="props.schema.render" :render="renderCustomField" />

  <template v-else-if="props.readonly">
    <ProUpload
      v-if="valueType === 'upload'"
      v-bind="resolvedFieldProps"
      :model-value="props.modelValue"
      readonly
    />
    <ProValueDisplay
      v-else-if="props.schema.desensitize && !isValueEmpty"
      :value="readonlyText"
      :desensitize="props.schema.desensitize"
      :desensitize-toggleable="props.schema.desensitizeToggleable ?? true"
    />
    <span v-else class="vebk-pro-form__readonly-value">{{ readonlyText }}</span>
  </template>

  <ElInput
    v-else-if="valueType === 'input'"
    v-bind="resolvedFieldProps"
    v-model="innerValue"
    :placeholder="resolvedPlaceholder"
    :clearable="resolvedClearable"
    :disabled="props.disabled || Boolean(resolvedFieldProps.disabled)"
    @keyup.enter="emit('enter')"
  />

  <ElInput
    v-else-if="valueType === 'textarea'"
    v-bind="resolvedFieldProps"
    v-model="innerValue"
    type="textarea"
    :rows="resolvedFieldProps.rows ?? 3"
    :placeholder="resolvedPlaceholder"
    :disabled="props.disabled || Boolean(resolvedFieldProps.disabled)"
  />

  <ElInputNumber
    v-else-if="valueType === 'number'"
    v-bind="resolvedFieldProps"
    v-model="innerValue"
    :placeholder="resolvedPlaceholder"
    :disabled="props.disabled || Boolean(resolvedFieldProps.disabled)"
    :controls-position="resolvedFieldProps.controlsPosition ?? 'right'"
  />

  <ElSelect
    v-else-if="valueType === 'select'"
    v-bind="resolvedFieldProps"
    v-model="innerValue"
    :placeholder="resolvedPlaceholder"
    :clearable="resolvedClearable"
    :disabled="props.disabled || Boolean(resolvedFieldProps.disabled)"
    :loading="optionsLoading"
  >
    <ElOption
      v-for="opt in resolvedOptions"
      :key="String(opt.value)"
      :label="opt.label"
      :value="opt.value"
      :disabled="opt.disabled"
    />
  </ElSelect>

  <ProSelect
    v-else-if="valueType === 'pro-select'"
    v-bind="resolvedFieldProps"
    v-model="innerValue"
    :dict-type="props.schema.dictType"
    :options="resolvedOptions.length ? resolvedOptions : undefined"
    :placeholder="resolvedPlaceholder"
    :clearable="resolvedClearable"
    :disabled="props.disabled || Boolean(resolvedFieldProps.disabled)"
  />

  <ElRadioGroup
    v-else-if="valueType === 'radio'"
    v-model="innerValue"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  >
    <ElRadio
      v-for="opt in resolvedOptions"
      :key="String(opt.value)"
      :value="opt.value"
      :disabled="opt.disabled"
    >
      {{ opt.label }}
    </ElRadio>
  </ElRadioGroup>

  <ElCheckboxGroup
    v-else-if="valueType === 'checkbox'"
    v-model="innerValue"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  >
    <ElCheckbox
      v-for="opt in resolvedOptions"
      :key="String(opt.value)"
      :value="opt.value"
      :disabled="opt.disabled"
    >
      {{ opt.label }}
    </ElCheckbox>
  </ElCheckboxGroup>

  <ElSwitch
    v-else-if="valueType === 'switch'"
    v-model="innerValue"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  />

  <ElDatePicker
    v-else-if="
      valueType === 'date' ||
      valueType === 'daterange' ||
      valueType === 'datetime' ||
      valueType === 'datetimerange'
    "
    v-model="innerValue"
    :type="valueType"
    :placeholder="resolvedPlaceholder"
    :clearable="resolvedClearable"
    :disabled="props.disabled"
    :value-format="
      resolvedFieldProps.valueFormat ??
      (valueType.includes('datetime') ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD')
    "
    v-bind="resolvedFieldProps"
  />

  <ElTimePicker
    v-else-if="valueType === 'time'"
    v-model="innerValue"
    :placeholder="resolvedPlaceholder"
    :clearable="resolvedClearable"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  />

  <ElCascader
    v-else-if="valueType === 'cascader'"
    v-model="innerValue"
    :options="(resolvedOptions as any)"
    :placeholder="resolvedPlaceholder"
    :clearable="resolvedClearable"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  />

  <ElTreeSelect
    v-else-if="valueType === 'tree-select'"
    v-model="innerValue"
    :data="resolvedOptions"
    :placeholder="resolvedPlaceholder"
    :clearable="resolvedClearable"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  />

  <ElSlider
    v-else-if="valueType === 'slider'"
    v-model="innerValue"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  />

  <ElRate
    v-else-if="valueType === 'rate'"
    v-model="innerValue"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  />

  <ProUpload
    v-else-if="valueType === 'upload'"
    v-model="innerValue"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
  />

  <ElInput
    v-else
    v-model="innerValue"
    :placeholder="resolvedPlaceholder"
    :clearable="resolvedClearable"
    :disabled="props.disabled"
    v-bind="resolvedFieldProps"
    @keyup.enter="emit('enter')"
  />
</template>
