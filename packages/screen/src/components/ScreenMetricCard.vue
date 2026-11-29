<script setup lang="ts">
import { computed } from 'vue'
import { useNamespace } from '@vebk/hooks'
import ScreenNumberFlip from './ScreenNumberFlip.vue'
import type { ScreenMetricCardProps } from './types'

defineOptions({
  name: 'ScreenMetricCard',
})

const props = withDefaults(defineProps<ScreenMetricCardProps>(), {
  value: 0,
  decimals: 0,
  reverseTrendColor: false,
  severity: 'normal',
  clickable: false,
  tileMode: false,
})

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void
}>()

const ns = useNamespace('screen-metric-card')

const trendDirection = computed<'up' | 'down' | 'flat' | null>(() => {
  if (props.trend === undefined || props.trend === null || !Number.isFinite(props.trend)) {
    return null
  }
  if (props.trend > 0) return 'up'
  if (props.trend < 0) return 'down'
  return 'flat'
})

const trendClass = computed(() => {
  if (!trendDirection.value || trendDirection.value === 'flat') return 'is-flat'
  const positive = props.reverseTrendColor
    ? trendDirection.value === 'down'
    : trendDirection.value === 'up'
  return positive ? 'is-positive' : 'is-negative'
})

const trendText = computed(() => {
  if (props.trend === undefined || props.trend === null || !Number.isFinite(props.trend)) return ''
  const sign = props.trend > 0 ? '+' : props.trend < 0 ? '-' : ''
  return `${sign}${Math.abs(props.trend).toFixed(1)}%`
})

const sparklinePath = computed(() => {
  const raw = props.sparkline
  if (!Array.isArray(raw) || raw.length < 2) return ''
  const arr: number[] = []
  for (const v of raw) {
    const n = Number(v)
    if (Number.isFinite(n)) arr.push(n)
  }
  if (arr.length < 2) return ''
  let min = arr[0]
  let max = arr[0]
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] < min) min = arr[i]
    if (arr[i] > max) max = arr[i]
  }
  const range = max - min
  return arr
    .map((val, idx) => {
      const x = ((idx / (arr.length - 1)) * 100).toFixed(2)
      const y = (range === 0 ? 16 : 28 - ((val - min) / range) * 22).toFixed(2)
      return `${idx === 0 ? 'M' : 'L'}${x} ${y}`
    })
    .join(' ')
})

const sparklineArea = computed(() => {
  if (!sparklinePath.value) return ''
  return `${sparklinePath.value} L100 32 L0 32 Z`
})

function handleKeyActivate(event: KeyboardEvent) {
  if (!props.clickable || event.target !== event.currentTarget) return
  event.preventDefault()
  emit('click', event as unknown as MouseEvent)
}
</script>

<template>
  <div
    :class="[ns.b(), `is-severity-${props.severity}`, ns.is('clickable', props.clickable)]"
    :role="props.clickable ? 'button' : undefined"
    :tabindex="props.clickable ? 0 : undefined"
    @click="props.clickable && emit('click', $event)"
    @keydown.enter="handleKeyActivate"
    @keydown.space="handleKeyActivate"
  >
    <div :class="ns.e('top')">
      <span :class="ns.e('title')">{{ props.title }}</span>
      <span v-if="trendDirection" :class="[ns.e('trend'), trendClass]">
        <span>{{ trendDirection === 'up' ? '▲' : trendDirection === 'down' ? '▼' : '–' }}</span>
        <span>{{ trendText }}</span>
      </span>
    </div>

    <div :class="ns.e('main')">
      <div :class="ns.e('value-row')">
        <ScreenNumberFlip
          :value="props.value"
          :decimals="props.decimals"
          :prefix="props.prefix"
          :suffix="props.suffix"
          :tile-mode="props.tileMode"
        />
        <span v-if="props.unit" :class="ns.e('unit')">{{ props.unit }}</span>
      </div>

      <svg
        v-if="sparklinePath"
        :class="ns.e('sparkline')"
        viewBox="0 0 100 32"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path :d="sparklineArea" fill="var(--vebk-screen-accent)" fill-opacity="0.18" />
        <path
          :d="sparklinePath"
          fill="none"
          stroke="var(--vebk-screen-accent)"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
    </div>

    <div v-if="props.trendLabel || $slots.footer" :class="ns.e('footer')">
      <slot name="footer">{{ props.trendLabel }}</slot>
    </div>
  </div>
</template>
