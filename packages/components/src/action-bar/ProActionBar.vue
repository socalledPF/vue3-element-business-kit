<script setup lang="ts">
import { computed, reactive } from 'vue'
import {
  ElButton,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElIcon,
  ElMessageBox,
  ElPopconfirm,
  ElTooltip,
} from 'element-plus'
import { ArrowDown } from '@element-plus/icons-vue'
import { useLocale, useNamespace, usePermission } from '@vebk/hooks'
import type { ActionButtonType, ProActionBarProps, ProActionConfirmConfig, ProActionItem } from './types'

defineOptions({
  name: 'ProActionBar',
})

const props = withDefaults(defineProps<ProActionBarProps>(), {
  actions: () => [],
  maxVisible: 3,
  mode: 'link',
  size: 'small',
  divider: true,
})

const emit = defineEmits<{
  (e: 'action', item: ProActionItem, row: any, index?: number): void
}>()

const ns = useNamespace('pro-action-bar')
const { t } = useLocale()
const { hasPermission } = usePermission()

const loadingMap = reactive<Record<string, boolean>>({})

interface NormalizedAction {
  key: string
  label: string
  type: ActionButtonType
  disabled: boolean
  loading: boolean
  confirm?: ProActionConfirmConfig
  raw: ProActionItem
}

function normalizeConfirm(
  confirm: ProActionItem['confirm'],
  label: string,
): ProActionConfirmConfig | undefined {
  if (!confirm) return undefined
  if (confirm === true) {
    return {
      title: t('proActionBar.confirmTitle'),
      message: t('proActionBar.confirmMessage', { label }),
      type: 'warning',
      mode: 'popconfirm',
    }
  }
  if (typeof confirm === 'string') {
    return {
      title: t('proActionBar.confirmTitle'),
      message: confirm,
      type: 'warning',
      mode: 'popconfirm',
    }
  }
  return {
    title: confirm.title ?? t('proActionBar.confirmTitle'),
    message: confirm.message ?? t('proActionBar.confirmMessage', { label }),
    type: confirm.type ?? 'warning',
    mode: confirm.mode ?? 'popconfirm',
    confirmButtonText: confirm.confirmButtonText,
    cancelButtonText: confirm.cancelButtonText,
  }
}

const availableActions = computed<NormalizedAction[]>(() => {
  const list: NormalizedAction[] = []
  props.actions.forEach((item, idx) => {
    if (item.permission && !hasPermission(item.permission, item.permissionMode ?? 'some')) {
      return
    }
    const isHidden =
      typeof item.hidden === 'function' ? item.hidden(props.row, props.index) : Boolean(item.hidden)
    if (isHidden) return

    const label =
      typeof item.label === 'function' ? item.label(props.row, props.index) : item.label
    const type: ActionButtonType =
      typeof item.type === 'function'
        ? item.type(props.row, props.index)
        : (item.type ?? 'primary')
    const disabled =
      typeof item.disabled === 'function'
        ? item.disabled(props.row, props.index)
        : Boolean(item.disabled)
    const key = item.key ?? `${label}-${idx}`

    list.push({
      key,
      label,
      type,
      disabled,
      loading: Boolean(item.loading || loadingMap[key]),
      confirm: normalizeConfirm(item.confirm, label),
      raw: item,
    })
  })
  return list
})

const inlineActions = computed(() => {
  const max = Math.max(0, props.maxVisible)
  if (availableActions.value.length <= max) {
    return availableActions.value
  }
  return availableActions.value.slice(0, max)
})

const overflowActions = computed(() => {
  const max = Math.max(0, props.maxVisible)
  if (availableActions.value.length <= max) {
    return []
  }
  return availableActions.value.slice(max)
})

async function runAction(action: NormalizedAction) {
  if (action.disabled || action.loading) return
  emit('action', action.raw, props.row, props.index)
  if (!action.raw.onClick) return

  try {
    const result = action.raw.onClick(props.row, props.index)
    if (result && typeof (result as Promise<void>).then === 'function') {
      loadingMap[action.key] = true
      await result
    }
  } finally {
    loadingMap[action.key] = false
  }
}

async function handleActionClick(action: NormalizedAction, forceMessageBox = false) {
  if (action.disabled || action.loading) return
  if (action.confirm && (forceMessageBox || action.confirm.mode === 'messagebox')) {
    try {
      await ElMessageBox.confirm(
        action.confirm.message ?? t('proActionBar.confirmMessage', { label: action.label }),
        action.confirm.title ?? t('proActionBar.confirmTitle'),
        {
          type: action.confirm.type ?? 'warning',
          confirmButtonText: action.confirm.confirmButtonText ?? t('common.confirm'),
          cancelButtonText: action.confirm.cancelButtonText ?? t('common.cancel'),
        },
      )
    } catch {
      // Cancelled by user
      return
    }
    await runAction(action)
    return
  }
  await runAction(action)
}

function handleDropdownCommand(key: string) {
  const target = overflowActions.value.find((item) => item.key === key)
  if (target) {
    void handleActionClick(target, true)
  }
}

const resolvedMoreText = computed(() => props.moreText ?? t('proActionBar.more'))
</script>

<template>
  <div :class="ns.b()">
    <template v-for="(action, idx) in inlineActions" :key="action.key">
      <ElPopconfirm
        v-if="action.confirm && action.confirm.mode !== 'messagebox'"
        :title="action.confirm.message"
        :disabled="action.disabled || action.loading"
        :confirm-button-text="action.confirm.confirmButtonText ?? t('common.confirm')"
        :cancel-button-text="action.confirm.cancelButtonText ?? t('common.cancel')"
        @confirm="runAction(action)"
      >
        <template #reference>
          <ElButton
            :link="props.mode === 'link'"
            :type="action.type"
            :size="props.size"
            :icon="action.raw.icon"
            :disabled="action.disabled"
            :loading="action.loading"
          >
            {{ action.label }}
          </ElButton>
        </template>
      </ElPopconfirm>

      <ElTooltip
        v-else-if="action.raw.tooltip"
        :content="action.raw.tooltip"
        placement="top"
      >
        <ElButton
          :link="props.mode === 'link'"
          :type="action.type"
          :size="props.size"
          :icon="action.raw.icon"
          :disabled="action.disabled"
          :loading="action.loading"
          @click="handleActionClick(action)"
        >
          {{ action.label }}
        </ElButton>
      </ElTooltip>

      <ElButton
        v-else
        :link="props.mode === 'link'"
        :type="action.type"
        :size="props.size"
        :icon="action.raw.icon"
        :disabled="action.disabled"
        :loading="action.loading"
        @click="handleActionClick(action)"
      >
        {{ action.label }}
      </ElButton>

      <span
        v-if="
          props.mode === 'link' &&
          props.divider &&
          (idx < inlineActions.length - 1 || overflowActions.length > 0)
        "
        :class="ns.e('divider')"
        aria-hidden="true"
      />
    </template>

    <ElDropdown
      v-if="overflowActions.length > 0"
      trigger="click"
      @command="handleDropdownCommand"
    >
      <ElButton
        :link="props.mode === 'link'"
        type="primary"
        :size="props.size"
        :class="ns.e('more-trigger')"
      >
        <span>{{ resolvedMoreText }}</span>
        <ElIcon><ArrowDown /></ElIcon>
      </ElButton>
      <template #dropdown>
        <ElDropdownMenu>
          <ElDropdownItem
            v-for="item in overflowActions"
            :key="item.key"
            :command="item.key"
            :disabled="item.disabled || item.loading"
            :divided="item.raw.divided"
            :icon="item.raw.icon"
          >
            {{ item.label }}
          </ElDropdownItem>
        </ElDropdownMenu>
      </template>
    </ElDropdown>
  </div>
</template>
