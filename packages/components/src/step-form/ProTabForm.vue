<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElBadge, ElButton, ElTabPane, ElTabs } from 'element-plus'
import { useLocale, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { deepClone, setByPath } from '@vebk/utils'
import { ProForm } from '../form'
import type { ProTabFormProps } from './types'

defineOptions({
  name: 'ProTabForm',
})

const props = withDefaults(defineProps<ProTabFormProps>(), {
  tabs: () => [],
  type: 'border-card',
  showFooter: true,
  submitLoading: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Recordable): void
  (e: 'update:activeTab', name: string): void
  (e: 'submit', values: Recordable): void
  (e: 'reset', values: Recordable): void
}>()

const ns = useNamespace('pro-tab-form')
const { t } = useLocale()

const currentTab = ref(props.activeTab ?? props.tabs[0]?.name ?? '')
const submitting = ref(false)
const tabFormRefs = ref<Record<string, InstanceType<typeof ProForm> | null>>({})
const tabErrorCounts = reactive<Record<string, number>>({})

const sharedModel = reactive<Recordable>(
  deepClone(props.modelValue ?? props.initialValues ?? {}),
)

async function invokeHook(handler: unknown, ...args: any[]): Promise<any> {
  if (Array.isArray(handler)) {
    let last: any
    for (const fn of handler) {
      if (typeof fn === 'function') {
        last = await fn(...args)
      }
    }
    return last
  }
  if (typeof handler === 'function') {
    return handler(...args)
  }
  return undefined
}

watch(
  () => props.activeTab,
  (val) => {
    if (val && val !== currentTab.value) {
      currentTab.value = val
    }
  },
)

watch(
  () => props.tabs,
  (tabs) => {
    if (tabs.length && !tabs.some((t) => t.name === currentTab.value)) {
      currentTab.value = tabs[0].name
    }
  },
)

watch(
  () => props.modelValue,
  (next) => {
    if (!next) return
    const nextKeys = new Set(Object.keys(next))
    Object.keys(sharedModel).forEach((key) => {
      if (!nextKeys.has(key)) {
        delete sharedModel[key]
      }
    })
    Object.keys(next).forEach((key) => {
      if (sharedModel[key] !== next[key]) {
        sharedModel[key] = deepClone(next[key])
      }
    })
  },
  { deep: true },
)

const isBusy = computed(() => Boolean(props.submitLoading || submitting.value))

function setTabFormRef(name: string, el: any) {
  tabFormRefs.value[name] = el
}

function handleTabChange(name: string | number) {
  const str = String(name)
  currentTab.value = str
  emit('update:activeTab', str)
}

function handleModelUpdate(next: Recordable) {
  Object.assign(sharedModel, next)
  emit('update:modelValue', { ...sharedModel })
}

function getFieldsValue(applyTransform = true): Recordable {
  const allTabProps = new Set<string>()
  for (const tab of props.tabs) {
    for (const s of tab.schemas) {
      allTabProps.add(s.prop)
    }
  }
  const merged: Recordable = {}
  for (const [k, v] of Object.entries(deepClone(sharedModel))) {
    if (!allTabProps.has(k)) {
      merged[k] = v
    }
  }
  for (const tab of props.tabs) {
    const inst = tabFormRefs.value[tab.name]
    if (!inst) continue
    const tabProps = new Set(tab.schemas.map((s) => s.prop))
    const tabValues = inst.getFieldsValue(applyTransform)
    for (const [k, v] of Object.entries(tabValues)) {
      if (tabProps.has(k) || !allTabProps.has(k)) {
        merged[k] = v
      }
    }
  }
  return merged
}

function setFieldsValue(values: Recordable) {
  Object.entries(values).forEach(([k, v]) => {
    setByPath(sharedModel, k, deepClone(v))
  })
  emit('update:modelValue', { ...sharedModel })
}

async function validate(): Promise<boolean> {
  let firstErrorTab: string | null = null
  let allValid = true

  for (const tab of props.tabs) {
    const inst = tabFormRefs.value[tab.name]
    const elForm = inst?.formRef
    if (!elForm) {
      tabErrorCounts[tab.name] = 0
      continue
    }
    try {
      await elForm.validate()
      tabErrorCounts[tab.name] = 0
    } catch (invalidFields) {
      allValid = false
      const count =
        invalidFields && typeof invalidFields === 'object'
          ? Math.max(1, Object.keys(invalidFields).length)
          : 1
      tabErrorCounts[tab.name] = count
      if (!firstErrorTab) {
        firstErrorTab = tab.name
      }
    }
  }

  if (!allValid && firstErrorTab) {
    currentTab.value = firstErrorTab
    emit('update:activeTab', firstErrorTab)
  }

  return allValid
}

function resetFields() {
  Object.keys(sharedModel).forEach((k) => delete sharedModel[k])
  Object.assign(sharedModel, deepClone(props.initialValues ?? {}))
  for (const tab of props.tabs) {
    tabErrorCounts[tab.name] = 0
    tabFormRefs.value[tab.name]?.resetFields()
  }
  emit('update:modelValue', { ...sharedModel })
  emit('reset', getFieldsValue(true))
}

async function handleSubmit() {
  if (isBusy.value) return
  const valid = await validate()
  if (!valid) return

  const values = getFieldsValue(true)
  submitting.value = true
  try {
    if (props.onSubmit) {
      await invokeHook(props.onSubmit, values)
    } else {
      emit('submit', values)
    }
  } finally {
    submitting.value = false
  }
}

defineExpose({
  validate,
  resetFields,
  getFieldsValue,
  setFieldsValue,
  activeTab: currentTab,
  tabErrors: tabErrorCounts,
})
</script>

<template>
  <div :class="ns.b()">
    <ElTabs :model-value="currentTab" :type="props.type" @tab-change="handleTabChange">
      <ElTabPane
        v-for="tab in props.tabs"
        :key="tab.name"
        :name="tab.name"
        :disabled="tab.disabled"
      >
        <template #label>
          <span :class="ns.e('tab-label')">
            <span>{{ tab.label }}</span>
            <ElBadge
              v-if="tabErrorCounts[tab.name] > 0"
              :value="tabErrorCounts[tab.name]"
              type="danger"
              :class="ns.e('error-badge')"
            />
          </span>
        </template>

        <ProForm
          :ref="(el) => setTabFormRef(tab.name, el)"
          :model-value="sharedModel"
          :schemas="tab.schemas"
          v-bind="{ ...(props.formProps ?? {}), ...(tab.formProps ?? {}) }"
          @update:model-value="handleModelUpdate"
        />
      </ElTabPane>
    </ElTabs>

    <div v-if="props.showFooter" :class="ns.e('footer')">
      <slot name="footer" :submit="handleSubmit" :reset="resetFields" :loading="isBusy">
        <ElButton :disabled="isBusy" @click="resetFields">
          {{ props.resetText ?? t('proForm.reset') }}
        </ElButton>
        <ElButton type="primary" :loading="isBusy" @click="handleSubmit">
          {{ props.submitText ?? t('proForm.submit') }}
        </ElButton>
      </slot>
    </div>
  </div>
</template>
