<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElButton, ElDialog, ElIcon } from 'element-plus'
import { FullScreen } from '@element-plus/icons-vue'
import { resolveMountTarget, useGlobalConfig, useLocale, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { ProForm } from '../form'
import type { ProDialogProps } from './types'

defineOptions({
  name: 'ProDialog',
})

const props = withDefaults(defineProps<ProDialogProps>(), {
  modelValue: false,
  width: '560px',
  top: '10vh',
  fullscreen: false,
  showFullscreen: true,
  draggable: false,
  destroyOnClose: true,
  closeOnClickModal: false,
  closeOnPressEscape: true,
  showClose: true,
  showFooter: true,
  confirmType: 'primary',
  confirmLoading: false,
  confirmDisabled: false,
  appendToBody: undefined,
  resetFormOnClose: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', visible: boolean): void
  (e: 'confirm', values?: Recordable): void
  (e: 'cancel'): void
  (e: 'open'): void
  (e: 'closed'): void
}>()

const ns = useNamespace('pro-dialog')
const { t } = useLocale()
const globalConfig = useGlobalConfig()
const isMounted = ref(false)

onMounted(() => {
  isMounted.value = true
})

const resolvedTargetNode = computed(() => {
  if (!isMounted.value) return null
  const raw = props.appendTo ?? globalConfig.value.overlay?.appendTo
  return raw ? resolveMountTarget(raw) : null
})

const isShadowTarget = computed(
  () => typeof ShadowRoot !== 'undefined' && resolvedTargetNode.value instanceof ShadowRoot,
)

const effectiveAppendTo = computed<string | HTMLElement | undefined>(() => {
  if (!resolvedTargetNode.value || isShadowTarget.value) return undefined
  return resolvedTargetNode.value as HTMLElement
})

const effectiveAppendToBody = computed<boolean>(() => {
  if (isShadowTarget.value || effectiveAppendTo.value) return false
  return props.appendToBody ?? globalConfig.value.overlay?.appendToBody ?? true
})

const proFormRef = ref<InstanceType<typeof ProForm>>()
const internalFullscreen = ref(props.fullscreen)
const submitting = ref(false)

watch(
  () => props.fullscreen,
  (val) => {
    internalFullscreen.value = val
  },
)

const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val),
})

const isBusy = computed(() => Boolean(props.confirmLoading || submitting.value))

function handleBeforeClose(done: () => void) {
  if (isBusy.value) return
  emit('cancel')
  done()
}

function handleCancel() {
  if (isBusy.value) return
  emit('cancel')
  visible.value = false
}

async function invokeConfirmProp(handler: unknown, values?: Recordable): Promise<any> {
  if (Array.isArray(handler)) {
    let last: any
    for (const fn of handler) {
      if (typeof fn === 'function') {
        last = await fn(values)
        if (last === false) return false
      }
    }
    return last
  }
  if (typeof handler === 'function') {
    return handler(values)
  }
  return undefined
}

async function handleConfirm() {
  if (isBusy.value || props.confirmDisabled) return

  let values: Recordable | undefined
  if (props.formSchemas?.length && proFormRef.value) {
    const valid = await proFormRef.value.validate()
    if (!valid) return
    values = proFormRef.value.getFieldsValue(true)
  }

  if (props.onConfirm) {
    submitting.value = true
    try {
      const result = await invokeConfirmProp(props.onConfirm, values)
      if (result !== false) {
        visible.value = false
      }
    } finally {
      submitting.value = false
    }
  } else {
    emit('confirm', values)
  }
}

function handleClosed() {
  if (props.resetFormOnClose) {
    proFormRef.value?.resetFields()
  }
  emit('closed')
}

defineExpose({
  formRef: proFormRef,
  confirm: handleConfirm,
  cancel: handleCancel,
})
</script>

<template>
  <ElDialog
    v-model="visible"
    :width="props.width"
    :top="props.top"
    :fullscreen="internalFullscreen"
    :draggable="props.draggable"
    :destroy-on-close="props.destroyOnClose"
    :close-on-click-modal="props.closeOnClickModal && !isBusy"
    :close-on-press-escape="props.closeOnPressEscape && !isBusy"
    :show-close="props.showClose && !isBusy"
    :append-to="effectiveAppendTo"
    :append-to-body="effectiveAppendToBody"
    :before-close="handleBeforeClose"
    :class="ns.b()"
    @open="emit('open')"
    @closed="handleClosed"
  >
    <template #header>
      <div :class="ns.e('header')">
        <div :class="ns.e('title-group')">
          <slot name="header">
            <span :class="ns.e('title')">{{ props.title }}</span>
            <span v-if="props.subtitle" :class="ns.e('subtitle')">{{ props.subtitle }}</span>
          </slot>
        </div>

        <button
          v-if="props.showFullscreen"
          type="button"
          class="vebk-icon-trigger"
          :aria-label="internalFullscreen ? t('proDialog.exitFullscreen') : t('proDialog.fullscreen')"
          :aria-pressed="internalFullscreen"
          :title="internalFullscreen ? t('proDialog.exitFullscreen') : t('proDialog.fullscreen')"
          @click="internalFullscreen = !internalFullscreen"
        >
          <ElIcon :size="15"><FullScreen /></ElIcon>
        </button>
      </div>
    </template>

    <ProForm
      v-if="props.formSchemas?.length"
      ref="proFormRef"
      :schemas="props.formSchemas"
      :initial-values="props.initialValues"
      v-bind="props.formProps"
    />
    <slot :form-ref="proFormRef" :loading="isBusy" />

    <template v-if="props.showFooter" #footer>
      <div :class="ns.e('footer')">
        <slot name="footer" :confirm="handleConfirm" :cancel="handleCancel" :loading="isBusy">
          <ElButton :disabled="isBusy" @click="handleCancel">
            {{ props.cancelText ?? t('proDialog.cancel') }}
          </ElButton>
          <ElButton
            :type="props.confirmType"
            :loading="isBusy"
            :disabled="props.confirmDisabled"
            @click="handleConfirm"
          >
            {{ props.confirmText ?? t('proDialog.confirm') }}
          </ElButton>
        </slot>
      </div>
    </template>
  </ElDialog>
</template>
