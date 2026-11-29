<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElIcon } from 'element-plus'
import { FullScreen } from '@element-plus/icons-vue'
import { useNamespace } from '@vebk/hooks'
import { formatDate } from '@vebk/utils'
import { useScreenLinkage } from '../runtime'
import type { ScreenHeaderProps } from './types'

defineOptions({
  name: 'ScreenHeader',
})

const props = withDefaults(defineProps<ScreenHeaderProps>(), {
  variant: 'tech',
  showClock: true,
  showFullscreen: true,
  showDemoBadge: true,
})

const emit = defineEmits<{
  (e: 'fullscreen'): void
}>()

const ns = useNamespace('screen-header')
const linkage = useScreenLinkage()

const nowText = ref('')
let clockTimer: ReturnType<typeof setInterval> | null = null
let mounted = false

function stopClock() {
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
}

function syncClock() {
  stopClock()
  if (!mounted || !props.showClock) return
  nowText.value = formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')
  clockTimer = setInterval(() => {
    nowText.value = formatDate(new Date(), 'YYYY-MM-DD HH:mm:ss')
  }, 1000)
}

watch(
  () => props.showClock,
  () => {
    syncClock()
  },
)

onMounted(() => {
  mounted = true
  syncClock()
})

onBeforeUnmount(() => {
  mounted = false
  stopClock()
})
</script>

<template>
  <header :class="[ns.b(), ns.m(props.variant)]">
    <div :class="ns.e('wing')">
      <slot name="left" />
    </div>

    <div :class="ns.e('center')">
      <template v-if="props.variant === 'tech'">
        <span :class="ns.e('crown-bg')" aria-hidden="true" />
        <svg
          :class="[ns.e('crown-edge'), ns.is('left')]"
          viewBox="0 0 24 64"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M 0.5 0 L 23.5 63.5"
            fill="none"
            stroke="var(--vebk-screen-border)"
            stroke-width="1.25"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <svg
          :class="[ns.e('crown-edge'), ns.is('right')]"
          viewBox="0 0 24 64"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M 23.5 0 L 0.5 63.5"
            fill="none"
            stroke="var(--vebk-screen-border)"
            stroke-width="1.25"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <span :class="ns.e('crown-base')" aria-hidden="true" />
      </template>

      <h1 :class="ns.e('title')">{{ props.title }}</h1>
      <div v-if="props.subtitle" :class="ns.e('subtitle')">{{ props.subtitle }}</div>
    </div>

    <div :class="[ns.e('wing'), ns.is('right')]">
      <slot name="right" />
      <span v-if="props.showDemoBadge && linkage.demoMode.value" :class="ns.e('demo-badge')">
        演示模式
      </span>
      <time v-if="props.showClock" :class="ns.e('clock')">{{ nowText }}</time>
      <button
        v-if="props.showFullscreen"
        type="button"
        :class="ns.e('icon-btn')"
        aria-label="切换全屏"
        title="切换全屏"
        @click="emit('fullscreen')"
      >
        <ElIcon :size="16"><FullScreen /></ElIcon>
      </button>
    </div>
  </header>
</template>
