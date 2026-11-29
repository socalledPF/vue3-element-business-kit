<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElButton, ElStep, ElSteps } from 'element-plus'
import { useLocale, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { deepClone } from '@vebk/utils'
import { ProForm } from '../form'
import type { ProStepFormProps } from './types'

defineOptions({
  name: 'ProStepForm',
})

const props = withDefaults(defineProps<ProStepFormProps>(), {
  steps: () => [],
  current: 0,
  clickable: false,
  alignCenter: true,
  simple: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Recordable): void
  (e: 'update:current', step: number): void
  (e: 'step-change', nextStep: number, prevStep: number): void
  (e: 'finish', values: Recordable): void
}>()

const ns = useNamespace('pro-step-form')
const { t } = useLocale()

const currentStep = ref(props.current)
const submitting = ref(false)
const navigating = ref(false)
const stepFormRefs = ref<Record<string, InstanceType<typeof ProForm> | null>>({})

const sharedModel = reactive<Recordable>(
  deepClone(props.modelValue ?? props.initialValues ?? {}),
)

async function invokeHook(handler: unknown, ...args: any[]): Promise<any> {
  if (Array.isArray(handler)) {
    let last: any
    for (const fn of handler) {
      if (typeof fn === 'function') {
        last = await fn(...args)
        if (last === false) return false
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
  () => props.current,
  (val) => {
    if (typeof val === 'number' && val !== currentStep.value) {
      currentStep.value = val
    }
  },
)

watch(
  () => props.steps.length,
  (len) => {
    if (len > 0 && currentStep.value >= len) {
      currentStep.value = len - 1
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

const isFirst = computed(() => currentStep.value <= 0)
const isLast = computed(() => currentStep.value >= props.steps.length - 1)

function setStepFormRef(key: string, el: any) {
  stepFormRefs.value[key] = el
}

function handleModelUpdate(next: Recordable) {
  Object.assign(sharedModel, next)
  emit('update:modelValue', { ...sharedModel })
}

function getFieldsValue(applyTransform = true): Recordable {
  const allStepProps = new Set<string>()
  for (const step of props.steps) {
    for (const s of step.schemas) {
      allStepProps.add(s.prop)
    }
  }
  const merged: Recordable = {}
  // Preserve undeclared passthrough keys from sharedModel
  for (const [k, v] of Object.entries(deepClone(sharedModel))) {
    if (!allStepProps.has(k)) {
      merged[k] = v
    }
  }
  for (const step of props.steps) {
    const formInst = stepFormRefs.value[step.key]
    if (!formInst) continue
    const stepProps = new Set(step.schemas.map((s) => s.prop))
    const stepValues = formInst.getFieldsValue(applyTransform)
    for (const [k, v] of Object.entries(stepValues)) {
      // Include keys declared by this step OR newly created by this step's transform
      if (stepProps.has(k) || !allStepProps.has(k)) {
        merged[k] = v
      }
    }
  }
  return merged
}

async function validateStep(index: number): Promise<boolean> {
  const step = props.steps[index]
  if (!step) return true
  const formInst = stepFormRefs.value[step.key]
  if (!formInst) return true
  return formInst.validate()
}

async function goTo(targetIndex: number): Promise<boolean> {
  if (
    navigating.value ||
    targetIndex < 0 ||
    targetIndex >= props.steps.length ||
    targetIndex === currentStep.value
  ) {
    return false
  }
  navigating.value = true
  try {
    if (targetIndex > currentStep.value) {
      for (let i = currentStep.value; i < targetIndex; i++) {
        const valid = await validateStep(i)
        if (!valid) {
          if (i !== currentStep.value) {
            currentStep.value = i
            emit('update:current', i)
          }
          return false
        }
      }
    }
    const prev = currentStep.value
    if (props.onStepChange) {
      const allowed = await invokeHook(props.onStepChange, targetIndex, prev, getFieldsValue(true))
      if (allowed === false) return false
    }

    currentStep.value = targetIndex
    emit('update:current', targetIndex)
    if (!props.onStepChange) {
      emit('step-change', targetIndex, prev)
    }
    return true
  } finally {
    navigating.value = false
  }
}

async function next(): Promise<boolean> {
  return goTo(currentStep.value + 1)
}

async function prev(): Promise<boolean> {
  return goTo(currentStep.value - 1)
}

async function submit(): Promise<boolean> {
  if (submitting.value || navigating.value) return false
  for (let i = 0; i < props.steps.length; i++) {
    const ok = await validateStep(i)
    if (!ok) {
      currentStep.value = i
      emit('update:current', i)
      return false
    }
  }

  const values = getFieldsValue(true)
  submitting.value = true
  try {
    if (props.onFinish) {
      const res = await invokeHook(props.onFinish, values)
      if (res === false) return false
    } else {
      emit('finish', values)
    }
    return true
  } finally {
    submitting.value = false
  }
}

function reset() {
  Object.keys(sharedModel).forEach((k) => delete sharedModel[k])
  Object.assign(sharedModel, deepClone(props.initialValues ?? {}))
  for (const step of props.steps) {
    stepFormRefs.value[step.key]?.resetFields()
  }
  currentStep.value = 0
  emit('update:current', 0)
  emit('update:modelValue', { ...sharedModel })
}

function handleStepClick(index: number) {
  if (!props.clickable || submitting.value) return
  void goTo(index)
}

defineExpose({
  next,
  prev,
  goTo,
  submit,
  reset,
  getFieldsValue,
  currentStep,
})
</script>

<template>
  <div :class="ns.b()">
    <ElSteps
      :active="currentStep"
      :align-center="props.alignCenter"
      :simple="props.simple"
      finish-status="success"
      :class="ns.e('steps')"
    >
      <ElStep
        v-for="(step, idx) in props.steps"
        :key="step.key"
        :title="step.title"
        :description="step.description"
        :icon="step.icon"
        :class="props.clickable ? ns.is('clickable') : ''"
        @click="handleStepClick(idx)"
      />
    </ElSteps>

    <div :class="ns.e('content')">
      <div
        v-for="(step, idx) in props.steps"
        v-show="idx === currentStep"
        :key="step.key"
        :class="ns.e('pane')"
      >
        <ProForm
          :ref="(el) => setStepFormRef(step.key, el)"
          :model-value="sharedModel"
          :schemas="step.schemas"
          v-bind="{ ...(props.formProps ?? {}), ...(step.formProps ?? {}) }"
          @update:model-value="handleModelUpdate"
        />
      </div>
    </div>

    <div :class="ns.e('footer')">
      <slot
        name="footer"
        :current="currentStep"
        :is-first="isFirst"
        :is-last="isLast"
        :loading="submitting"
        :prev="prev"
        :next="next"
        :submit="submit"
      >
        <ElButton v-if="!isFirst" :disabled="submitting" @click="prev">
          {{ props.prevText ?? t('proStepForm.prev') }}
        </ElButton>
        <ElButton v-if="!isLast" type="primary" :disabled="submitting" @click="next">
          {{ props.nextText ?? t('proStepForm.next') }}
        </ElButton>
        <ElButton v-else type="primary" :loading="submitting" @click="submit">
          {{ props.submitText ?? t('proStepForm.submit') }}
        </ElButton>
      </slot>
    </div>
  </div>
</template>
