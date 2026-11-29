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

const resolvedPrecision = computed(() => {
  const raw =
    props.precision ?? (props.valueType === 'money' || props.valueType === 'percent' ? 2 : 0)
  const num = Number(raw)
  if (!Number.isFinite(num)) return 0
  return Math.min(20, Math.max(0, Math.floor(num)))
})

const formattedValue = computed(() => {
  const val = props.value
  if (val === null || val === undefined || val === '') {
    return globalConfig.value.emptyText ?? '-'
  }
  if (props.valueType === 'raw') {
    return String(val)
  }
  if (props.valueType === 'money') {
    return formatMoney(val, { currency: props.currency, decimals: resolvedPrecision.value })
  }
  if (props.valueType === 'percent') {
    return formatPercent(val, { decimals: resolvedPrecision.value })
  }
  const num = Number(val)
  if (!Number.isFinite(num)) return String(val)
  return num.toLocaleString('en-US', {
    minimumFractionDigits: resolvedPrecision.value,
    maximumFractionDigits: resolvedPrecision.value,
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
  if (props.trend === undefined || props.trend === null || !Number.isFinite(props.trend)) return ''
  const abs = Math.abs(props.trend)
  const sign = props.trend > 0 ? '+' : props.trend < 0 ? '-' : ''
  return `${sign}${abs.toFixed(1)}%`
})

const cleanSparkline = computed<number[]>(() => {
  const data = props.sparkline
  if (!Array.isArray(data) || !data.length) return []
  const out: number[] = []
  for (const val of data) {
    const n = Number(val)
    if (Number.isFinite(n)) out.push(n)
  }
  return out
})

const showSparkline = computed(() =>
  props.sparklineType === 'bar'
    ? cleanSparkline.value.length >= 1
    : cleanSparkline.value.length >= 2,
)

// Lightweight zero-dependency SVG Sparkline geometry (viewBox 120 x 36)
const sparklinePoints = computed(() => {
  const data = cleanSparkline.value
  if (data.length < 2) return []
  let min = data[0]
  let max = data[0]
  for (let i = 1; i < data.length; i++) {
    if (data[i] < min) min = data[i]
    if (data[i] > max) max = data[i]
  }
  const range = max - min
  const width = 120
  const height = 36
  const padY = 4

  return data.map((val, idx) => {
    const x = (idx / (data.length - 1)) * width
    const y = range === 0 ? height / 2 : height - padY - ((val - min) / range) * (height - padY * 2)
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
  const data = cleanSparkline.value
  if (!data.length) return []
  let dataMin = data[0]
  let dataMax = data[0]
  for (let i = 1; i < data.length; i++) {
    if (data[i] < dataMin) dataMin = data[i]
    if (data[i] > dataMax) dataMax = data[i]
  }
  const min = Math.min(0, dataMin)
  const max = Math.max(0, dataMax)
  const range = max - min || 1
  const width = 120
  const height = 36
  const padTop = 2
  const padBottom = 2
  const innerH = height - padTop - padBottom
  const zeroY = padTop + (max / range) * innerH
  const preferredGap = data.length > 24 ? 1 : data.length > 12 ? 2 : 3
  const rawBarW = (width - preferredGap * Math.max(0, data.length - 1)) / data.length
  const barW = rawBarW >= 1 ? rawBarW : width / data.length
  const step = data.length > 1 ? (width - barW) / (data.length - 1) : 0

  return data.map((val, idx) => {
    const rawH = (Math.abs(val) / range) * innerH
    const h = Math.max(2, rawH)
    const y = val >= 0 ? Math.max(padTop, zeroY - h) : Math.min(height - padBottom - h, zeroY)
    return {
      x: Number((idx * step).toFixed(2)),
      y: Number(y.toFixed(2)),
      w: Number(barW.toFixed(2)),
      h: Number(h.toFixed(2)),
    }
  })
})

const strokeColor = computed(() => props.sparklineColor ?? 'var(--vebk-color-primary, #409eff)')

function handleKeyActivate(event: KeyboardEvent) {
  if (!props.clickable || event.target !== event.currentTarget) return
  event.preventDefault()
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
    @keydown.enter="handleKeyActivate"
    @keydown.space="handleKeyActivate"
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
          v-if="showSparkline"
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

      <div
        v-if="trendDirection || props.trendLabel || props.description || $slots.footer"
        :class="ns.e('footer')"
      >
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
