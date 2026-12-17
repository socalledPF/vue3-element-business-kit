<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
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
  animated: false,
  expandable: false,
  loading: false,
})

const ns = useNamespace('screen-panel')
const uid = useId()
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
      ns.is('animated', props.animated),
      ns.is('expanded', expanded),
      ns.is('loading', props.loading),
    ]"
    :data-status="props.status || 'idle'"
  >
    <template v-if="props.variant === 'tech'">
      <span :class="[ns.e('corner'), ns.is('tl')]" aria-hidden="true" />
      <span :class="[ns.e('corner'), ns.is('tr')]" aria-hidden="true" />
      <span :class="[ns.e('corner'), ns.is('bl')]" aria-hidden="true" />
      <span :class="[ns.e('corner'), ns.is('br')]" aria-hidden="true" />
    </template>

    <svg
      v-else-if="props.variant === 'chamfer-hud'"
      :class="ns.e('frame')"
      viewBox="0 0 360 156"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon points="16,2 344,2 358,16 358,140 344,154 16,154 2,140 2,16" fill="var(--vebk-screen-surface)" stroke="var(--vebk-screen-border)" stroke-width="1.3" />
      <polygon points="20,6 340,6 354,20 354,136 340,150 20,150 6,136 6,20" fill="none" stroke="var(--_ac)" stroke-opacity="0.22" />
      <path d="M2 28V16L16 2h18M326 2h18l14 14v12M2 128v12l14 14h18M326 154h18l14-14v-12" fill="none" stroke="var(--_ac)" stroke-width="2.4" />
    </svg>

    <svg
      v-else-if="props.variant === 'title-notch'"
      :class="ns.e('frame')"
      viewBox="0 0 360 156"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M2 10L14 2H166L186 28H350L358 36V148L350 154H10L2 148Z" fill="var(--vebk-screen-surface)" stroke="var(--_bs)" stroke-width="1.3" />
      <path d="M14 2H166L186 28H2V10Z" fill="var(--vebk-screen-accent-soft)" />
      <path d="M14 2H166" stroke="var(--_ac)" stroke-width="2.6" />
      <path d="M296 10h8l-6 10h-8ZM310 10h8l-6 10h-8ZM324 10h8l-6 10h-8ZM338 10h8l-6 10h-8Z" fill="var(--_ac)" opacity="0.55" />
    </svg>

    <svg
      v-else-if="props.variant === 'scan-beam'"
      :class="ns.e('frame')"
      viewBox="0 0 360 156"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="`${uid}-g`" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="var(--_ac)" />
          <stop offset="50%" stop-color="var(--_a2)" stop-opacity="0.9" />
          <stop offset="100%" stop-color="var(--_ac)" stop-opacity="0.2" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="356" height="152" rx="10" fill="var(--vebk-screen-surface)" stroke="var(--vebk-screen-border)" stroke-width="1.2" />
      <rect class="vebk-screen-orbit" x="2" y="2" width="356" height="152" rx="10" fill="none" :stroke="`url(#${uid}-g)`" stroke-width="2.4" stroke-dasharray="140 880" />
    </svg>

    <svg
      v-else-if="props.variant === 'cyber-corners'"
      :class="ns.e('frame')"
      viewBox="0 0 360 156"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="352" height="148" rx="4" fill="var(--vebk-screen-surface)" stroke="var(--vebk-screen-border)" />
      <path d="M2 22V2h22M336 2h22v20M2 134v20h22M336 154h22v-20" fill="none" stroke="var(--_ac)" stroke-width="2.6" />
      <path d="M8 16V8h8M344 8h8v8M8 140v8h8M344 148h8v-8" fill="none" stroke="var(--_ac)" stroke-opacity="0.55" stroke-width="1.2" />
      <polygon points="138,4 222,4 214,10 146,10" fill="var(--_ac)" opacity="0.6" />
    </svg>

    <svg
      v-else-if="props.variant === 'grid-blueprint'"
      :class="ns.e('frame')"
      viewBox="0 0 360 156"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="6" y="6" width="348" height="144" fill="var(--vebk-screen-surface)" stroke="var(--vebk-screen-border)" stroke-dasharray="6 3" />
      <path d="M1 6h10M6 1v10M349 6h10M354 1v10M1 150h10M6 145v10M349 150h10M354 145v10" stroke="var(--_ac)" stroke-width="1.6" />
      <path d="M90 6v6M180 6v8M270 6v6M90 150v-6M180 150v-8M270 150v-6" stroke="var(--_bs)" />
    </svg>

    <template v-else-if="props.variant === 'executive-ridge'">
      <span :class="[ns.e('rivet'), ns.is('tl')]" aria-hidden="true" />
      <span :class="[ns.e('rivet'), ns.is('tr')]" aria-hidden="true" />
      <span :class="[ns.e('rivet'), ns.is('bl')]" aria-hidden="true" />
      <span :class="[ns.e('rivet'), ns.is('br')]" aria-hidden="true" />
    </template>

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
