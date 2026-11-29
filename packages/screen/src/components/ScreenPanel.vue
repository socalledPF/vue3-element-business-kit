<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ElIcon } from 'element-plus'
import { FullScreen } from '@element-plus/icons-vue'
import { useNamespace } from '@vebk/hooks'
import { formatDate } from '@vebk/utils'
import type { ScreenPanelProps } from './types'

defineOptions({
  name: 'ScreenPanel',
})

const props = withDefaults(defineProps<ScreenPanelProps>(), {
  variant: 'tech',
  expandable: false,
  loading: false,
})

const ns = useNamespace('screen-panel')
const expanded = ref(false)
let listeningEscape = false

const statusLabel = computed(() => {
  switch (props.status) {
    case 'live':
      return '实时'
    case 'stale':
      return '数据延迟'
    case 'demo':
      return '演示'
    case 'error':
      return '连接异常'
    case 'loading':
      return '加载中'
    default:
      return ''
  }
})

const updatedText = computed(() =>
  props.updatedAt ? formatDate(new Date(props.updatedAt), 'HH:mm:ss') : '',
)

const bodyStyle = computed(() => {
  if (props.bodyPadding === undefined) return undefined
  return {
    padding: typeof props.bodyPadding === 'number' ? `${props.bodyPadding}px` : props.bodyPadding,
  }
})

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && expanded.value) {
    event.stopPropagation()
    event.stopImmediatePropagation?.()
    expanded.value = false
  }
}

function attachEscapeListener() {
  if (typeof window === 'undefined' || listeningEscape) return
  window.addEventListener('keydown', handleKeydown, true)
  listeningEscape = true
}

function detachEscapeListener() {
  if (typeof window === 'undefined' || !listeningEscape) return
  window.removeEventListener('keydown', handleKeydown, true)
  listeningEscape = false
}

watch(
  expanded,
  (isOpen) => {
    if (isOpen) {
      attachEscapeListener()
    } else {
      detachEscapeListener()
    }
  },
  { flush: 'sync' },
)

function toggleExpand() {
  expanded.value = !expanded.value
}

onBeforeUnmount(() => {
  detachEscapeListener()
})

defineExpose({
  expanded,
  toggleExpand,
})
</script>

<template>
  <section
    :class="[
      ns.b(),
      ns.m(props.variant),
      ns.is('expanded', expanded),
      ns.is('loading', props.loading),
    ]"
    :data-status="props.status || 'idle'"
  >
    <span v-if="props.variant === 'tech'" :class="[ns.e('corner'), ns.is('tl')]" aria-hidden="true" />
    <span v-if="props.variant === 'tech'" :class="[ns.e('corner'), ns.is('tr')]" aria-hidden="true" />
    <span v-if="props.variant === 'tech'" :class="[ns.e('corner'), ns.is('bl')]" aria-hidden="true" />
    <span v-if="props.variant === 'tech'" :class="[ns.e('corner'), ns.is('br')]" aria-hidden="true" />

    <header
      v-if="props.title || props.subtitle || props.status || props.expandable || $slots.extra"
      :class="ns.e('header')"
    >
      <div :class="ns.e('title-group')">
        <span :class="ns.e('accent-bar')" aria-hidden="true" />
        <h2 v-if="props.title" :class="ns.e('title')">{{ props.title }}</h2>
        <span v-if="props.subtitle" :class="ns.e('subtitle')">{{ props.subtitle }}</span>
      </div>

      <div :class="ns.e('tools')">
        <slot name="extra" />
        <span
          v-if="statusLabel"
          :class="[ns.e('status'), `is-${props.status}`]"
          :title="updatedText ? `更新于 ${updatedText}` : statusLabel"
        >
          <span :class="ns.e('status-dot')" />
          <span>{{ statusLabel }}</span>
        </span>
        <span v-if="updatedText" :class="ns.e('updated')">{{ updatedText }}</span>
        <button
          v-if="props.expandable"
          type="button"
          :class="ns.e('expand-btn')"
          :aria-pressed="expanded"
          :aria-label="expanded ? '退出面板放大' : '放大面板'"
          @click="toggleExpand"
        >
          <ElIcon :size="14"><FullScreen /></ElIcon>
        </button>
      </div>
    </header>

    <div :class="ns.e('body')" :style="bodyStyle">
      <slot />
    </div>
  </section>
</template>
