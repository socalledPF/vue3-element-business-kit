<script setup lang="ts">
import { computed } from 'vue'
import { ElIcon, ElSkeleton } from 'element-plus'
import { CaretBottom, CaretTop } from '@element-plus/icons-vue'
import { useGlobalConfig, useNamespace } from '@vebk/hooks'
import { formatMoney, formatPercent } from '@vebk/utils'
import type { ProStatCardProps } from './types'

defineOptions({
  name: 'ProStatCard',
})

const props = withDefaults(defineProps<ProStatCardProps>(), {
  valueType: 'number',
  precision: 0,
  currency: '¥',
  reverseTrendColor: false,
  loading: false,
  sparklineType: 'area',
  clickable: false,
  bordered: true,
})

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void
}>()

const ns = useNamespace('pro-stat-card')
const globalConfig = useGlobalConfig()

const formattedValue = computed(() => {
  const val = props.value
  if (val === null || val === undefined || val === '') {
    return globalConfig.value.emptyText ?? '-'
  }
  if (props.valueType === 'raw') {
    return String(val)
  }
  if (props.valueType === 'money') {
    return formatMoney(val, { currency: props.currency, decimals: props.precision ?? 2 })
  }
  if (props.valueType === 'percent') {
    return formatPercent(val, { decimals: props.precision ?? 2 })
  }
  const num = Number(val)
  if (!Number.isFinite(num)) return String(val)
  return num.toLocaleString('en-US', {
    minimumFractionDigits: props.precision,
    maximumFractionDigits: props.precision,
  })
})

const trendDirection = computed<'up' | 'down' | 'flat' | null>(() => {
  if (props.trend === undefined || props.trend === null || !Number.isFinite(props.trend)) {
    return null
  }
  if (props.trend > 0) return 'up'
  if (props.trend < 0) return 'down'
  return 'flat'
})

const trendStateClass = computed(() => {
  if (!trendDirection.value || trendDirection.value === 'flat') return 'is-flat'
  const isPositive = props.reverseTrendColor
    ? trendDirection.value === 'down'
    : trendDirection.value === 'up'
  return isPositive ? 'is-positive' : 'is-negative'
})

const formattedTrend = computed(() => {
  if (props.trend === undefined || props.trend === null) return ''
  const abs = Math.abs(props.trend)
  const sign = props.trend > 0 ? '+' : props.trend < 0 ? '-' : ''
  return `${sign}${abs.toFixed(1)}%`
})

// Lightweight zero-dependency SVG Sparkline geometry (viewBox 120 x 36)
const sparklinePoints = computed(() => {
  const data = props.sparkline
  if (!data || data.length < 2) return []
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const width = 120
  const height = 36
  const padY = 4

  return data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width
    const y = height - padY - ((val - min) / range) * (height - padY * 2)
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)), val }
  })
})

const sparklinePath = computed(() => {
  const pts = sparklinePoints.value
  if (!pts.length) return ''
  return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ')
})

const sparklineAreaPath = computed(() => {
  const pts = sparklinePoints.value
  if (!pts.length) return ''
  const line = sparklinePath.value
  const last = pts[pts.length - 1]
  const first = pts[0]
  return `${line} L${last.x} 36 L${first.x} 36 Z`
})

const sparklineBars = computed(() => {
  const data = props.sparkline
  if (!data || !data.length) return []
  const min = Math.min(0, ...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const width = 120
  const height = 36
  const gap = 3
  const barW = Math.max(2, (width - gap * (data.length - 1)) / data.length)

  return data.map((val, idx) => {
    const h = Math.max(3, ((val - min) / range) * (height - 4))
    return {
      x: Number((idx * (barW + gap)).toFixed(2)),
      y: Number((height - h).toFixed(2)),
      w: Number(barW.toFixed(2)),
      h: Number(h.toFixed(2)),
    }
  })
})

const strokeColor = computed(() => props.sparklineColor ?? 'var(--vebk-color-primary)')

function handleKeyActivate(event: KeyboardEvent) {
  if (!props.clickable) return
  emit('click', event as unknown as MouseEvent)
}
</script>

<template>
  <div
    :class="[
      ns.b(),
      ns.is('bordered', props.bordered),
      ns.is('clickable', props.clickable),
    ]"
    :role="props.clickable ? 'button' : undefined"
    :tabindex="props.clickable ? 0 : undefined"
    :aria-label="props.clickable ? `${props.title}: ${formattedValue}` : undefined"
    @click="props.clickable && emit('click', $event)"
    @keydown.enter.prevent="handleKeyActivate"
    @keydown.space.prevent="handleKeyActivate"
  >
    <ElSkeleton v-if="props.loading" :rows="2" animated />

    <template v-else>
      <div :class="ns.e('header')">
        <div :class="ns.e('title-wrap')">
          <span v-if="props.icon" :class="ns.e('icon')">
            <ElIcon :size="16"><component :is="props.icon" /></ElIcon>
          </span>
          <span :class="ns.e('title')">{{ props.title }}</span>
        </div>
        <div v-if="$slots.extra" :class="ns.e('extra')">
          <slot name="extra" />
        </div>
      </div>

      <div :class="ns.e('body')">
        <div :class="ns.e('metric')">
          <span v-if="props.prefix" :class="ns.e('affix')">{{ props.prefix }}</span>
          <span :class="ns.e('value')">{{ formattedValue }}</span>
          <span v-if="props.suffix" :class="ns.e('affix')">{{ props.suffix }}</span>
        </div>

        <svg
          v-if="props.sparkline && props.sparkline.length >= 2"
          :class="ns.e('sparkline')"
          viewBox="0 0 120 36"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <template v-if="props.sparklineType === 'bar'">
            <rect
              v-for="(bar, idx) in sparklineBars"
              :key="idx"
              :x="bar.x"
              :y="bar.y"
              :width="bar.w"
              :height="bar.h"
              rx="1.5"
              :fill="strokeColor"
              fill-opacity="0.82"
            />
          </template>
          <template v-else>
            <path
              v-if="props.sparklineType === 'area'"
              :d="sparklineAreaPath"
              :fill="strokeColor"
              fill-opacity="0.14"
            />
            <path
              :d="sparklinePath"
              fill="none"
              :stroke="strokeColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </template>
        </svg>
      </div>

      <div v-if="trendDirection || props.description || $slots.footer" :class="ns.e('footer')">
        <slot name="footer">
          <span v-if="trendDirection" :class="[ns.e('trend'), trendStateClass]">
            <ElIcon v-if="trendDirection === 'up'" :size="13"><CaretTop /></ElIcon>
            <ElIcon v-else-if="trendDirection === 'down'" :size="13"><CaretBottom /></ElIcon>
            <span>{{ formattedTrend }}</span>
          </span>
          <span v-if="props.trendLabel" :class="ns.e('trend-label')">{{ props.trendLabel }}</span>
          <span v-if="props.description" :class="ns.e('desc')">{{ props.description }}</span>
        </slot>
      </div>
    </template>
  </div>
</template>
