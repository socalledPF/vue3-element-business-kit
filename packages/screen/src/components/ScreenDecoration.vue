<script setup lang="ts">
import { computed } from 'vue'
import { useNamespace } from '@vebk/hooks'
import type { ScreenDecorationProps, ScreenDecorationVariant } from './types'

defineOptions({
  name: 'ScreenDecoration',
})

const props = withDefaults(defineProps<ScreenDecorationProps>(), {
  type: 'section-title',
  title: '',
  subtitle: '',
  unit: '',
  animated: false,
})

const ns = useNamespace('screen-decoration')
const BLOCK_OPS = [0.2, 0.35, 0.5, 0.68, 0.85, 1, 0.85, 0.68, 0.5, 0.35, 0.2]

const subVariant = computed<ScreenDecorationVariant | ''>(() => {
  if (props.variant) return props.variant
  switch (props.type) {
    case 'section-title':
      return 'slash-flag'
    case 'divider':
      return 'diamond'
    case 'accent-strip':
      return 'chevrons'
    case 'status-badge':
      return 'live'
    default:
      return ''
  }
})
</script>

<template>
  <div
    :class="[
      ns.b(),
      ns.m(props.type),
      subVariant ? ns.m(subVariant) : '',
      ns.is('animated', props.animated),
    ]"
    :data-decoration-type="props.type"
    :data-decoration-variant="subVariant || undefined"
  >
    <template v-if="props.type === 'section-title'">
      <template v-if="subVariant === 'chevron'">
        <svg :class="ns.e('chevrons')" width="28" height="14" viewBox="0 0 28 14" aria-hidden="true">
          <g fill="none" stroke="var(--_ac)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path class="vebk-screen-chev-1" d="M2 2l6 5-6 5" />
            <path class="vebk-screen-chev-2" d="M10 2l6 5-6 5" />
            <path class="vebk-screen-chev-3" d="M18 2l6 5-6 5" />
          </g>
        </svg>
        <span :class="ns.e('title')">{{ props.title || '分节标题' }}</span>
        <span :class="[ns.e('tail'), ns.is('dashed')]" aria-hidden="true" />
        <span v-if="props.subtitle" :class="ns.e('code')">{{ props.subtitle }}</span>
      </template>

      <template v-else-if="subVariant === 'badge'">
        <div :class="ns.e('badge-row')">
          <div :class="ns.e('badge-left')">
            <span :class="ns.e('index-chip')">{{ props.subtitle || 'A-01' }}</span>
            <span :class="ns.e('title')">{{ props.title || '标尺徽章标题' }}</span>
          </div>
          <slot name="extra" />
        </div>
        <div :class="ns.e('ruler-bar')" aria-hidden="true">
          <span :class="ns.e('ruler-seg-lg')" />
          <span :class="ns.e('ruler-seg-sm')" />
          <span :class="ns.e('ruler-line')" />
        </div>
      </template>

      <template v-else>
        <span :class="ns.e('flags')" aria-hidden="true">
          <span :class="ns.e('flag-main')" />
          <span :class="ns.e('flag-sub')" />
        </span>
        <span :class="ns.e('title')">{{ props.title || '分节运行指标' }}</span>
        <span :class="ns.e('tail')" aria-hidden="true" />
        <span v-if="props.subtitle" :class="ns.e('code')">{{ props.subtitle }}</span>
      </template>
    </template>

    <template v-else-if="props.type === 'divider'">
      <svg v-if="subVariant === 'pulse'" :class="ns.e('divider-svg')" viewBox="0 0 420 20" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 10H420" stroke="var(--vebk-screen-border)" stroke-width="1.2" />
        <path class="vebk-screen-flow" d="M0 10H420" stroke="var(--_ac)" stroke-width="2.4" stroke-dasharray="48 160" />
      </svg>

      <svg v-else-if="subVariant === 'ruler'" :class="ns.e('divider-svg')" viewBox="0 0 420 24" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 12H420" stroke="var(--vebk-screen-border)" />
        <path d="M30 8v8M70 9v6M110 9v6M210 5v14M310 9v6M350 9v6M390 8v8" stroke="var(--_ac)" stroke-opacity="0.7" stroke-width="1.2" />
      </svg>

      <svg v-else :class="ns.e('divider-svg')" viewBox="0 0 420 24" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 12H188M232 12H420" stroke="var(--_bs)" stroke-width="1.2" />
        <polygon points="210,3 220,12 210,21 200,12" fill="var(--vebk-screen-accent-soft)" stroke="var(--_ac)" stroke-width="1.5" />
        <circle cx="210" cy="12" r="2.5" fill="var(--_ac)" />
        <circle cx="188" cy="12" r="2" fill="var(--_ac)" />
        <circle cx="232" cy="12" r="2" fill="var(--_ac)" />
      </svg>
    </template>

    <template v-else-if="props.type === 'hud-reticle'">
      <svg :class="ns.e('hud-svg')" viewBox="0 0 360 132" preserveAspectRatio="none" aria-hidden="true">
        <path d="M10 28V10h22M328 10h22v18M10 104v18h22M328 122h22v-18" fill="none" stroke="var(--_ac)" stroke-width="2" />
      </svg>
      <svg :class="ns.e('reticle-svg')" viewBox="0 0 100 100" aria-hidden="true">
        <circle class="vebk-screen-spin" cx="50" cy="50" r="38" fill="none" stroke="var(--_bs)" stroke-width="1.2" stroke-dasharray="8 6" />
        <circle cx="50" cy="50" r="19" fill="none" stroke="var(--_ac)" stroke-opacity="0.7" stroke-width="1.2" />
        <path d="M22 50h17M61 50h17M50 22v17M50 61v17" stroke="var(--_ac)" stroke-width="1.2" />
      </svg>
      <span v-if="props.title" :class="ns.e('hud-tag')">{{ props.title }}</span>
      <span v-if="props.subtitle" :class="ns.e('hud-coords')">{{ props.subtitle }}</span>
      <slot />
    </template>

    <template v-else-if="props.type === 'accent-strip'">
      <div v-if="subVariant === 'blocks'" :class="ns.e('blocks')" aria-hidden="true">
        <span v-for="(op, idx) in BLOCK_OPS" :key="idx" :class="ns.e('block')" :style="{ opacity: op }" />
      </div>

      <div v-else :class="ns.e('chevron-strip')">
        <svg width="42" height="16" viewBox="0 0 42 16" aria-hidden="true">
          <g fill="none" stroke="var(--_ac)" stroke-width="2" stroke-linecap="round">
            <path class="vebk-screen-chev-1" d="M4 3l7 5-7 5" />
            <path class="vebk-screen-chev-2" d="M16 3l7 5-7 5" />
            <path class="vebk-screen-chev-3" d="M28 3l7 5-7 5" />
          </g>
        </svg>
        <span :class="ns.e('strip-pill')">{{ props.title || 'SYSTEM TELEMETRY ACTIVE' }}</span>
        <svg width="42" height="16" viewBox="0 0 42 16" aria-hidden="true">
          <g fill="none" stroke="var(--_ac)" stroke-width="2" stroke-linecap="round">
            <path class="vebk-screen-chev-1" d="M38 3l-7 5 7 5" />
            <path class="vebk-screen-chev-2" d="M26 3l-7 5 7 5" />
            <path class="vebk-screen-chev-3" d="M14 3l-7 5 7 5" />
          </g>
        </svg>
      </div>
    </template>

    <template v-else-if="props.type === 'kpi-pedestal'">
      <div :class="ns.e('pedestal-ring')">
        <svg :class="ns.e('pedestal-svg')" viewBox="0 0 124 124" aria-hidden="true">
          <circle class="vebk-screen-spin" cx="62" cy="62" r="54" fill="none" stroke="var(--_bs)" stroke-width="1.6" stroke-dasharray="14 8" />
          <circle class="vebk-screen-spin-rev" cx="62" cy="62" r="44" fill="none" stroke="var(--_ac)" stroke-opacity="0.72" stroke-width="2" stroke-dasharray="60 220" />
          <ellipse cx="62" cy="112" rx="44" ry="7" fill="var(--vebk-screen-accent-soft)" stroke="var(--_bs)" />
        </svg>
        <div :class="ns.e('pedestal-val')">
          <span>{{ props.value ?? '99.4' }}</span>
          <span v-if="props.unit" :class="ns.e('pedestal-unit')">{{ props.unit }}</span>
        </div>
        <div v-if="props.title" :class="ns.e('pedestal-label')">{{ props.title }}</div>
      </div>
      <div v-if="props.subtitle" :class="ns.e('pedestal-sub')">{{ props.subtitle }}</div>
    </template>

    <template v-else-if="props.type === 'status-badge'">
      <span :class="[ns.e('chip'), `is-${subVariant}`]">
        <span v-if="subVariant === 'fps'" :class="ns.e('signal-bars')" aria-hidden="true">
          <span :class="ns.e('bar-1')" />
          <span :class="ns.e('bar-2')" />
          <span :class="ns.e('bar-3')" />
        </span>
        <span v-else :class="ns.e('dot-wrap')" aria-hidden="true">
          <span v-if="subVariant === 'live'" class="vebk-screen-ping" :class="ns.e('dot-ping')" />
          <span :class="ns.e('dot')" />
        </span>
        <span>{{ props.title || (subVariant === 'stale' ? '数据延迟' : subVariant === 'fps' ? '4K 60FPS' : '实时接入') }}</span>
        <span v-if="props.subtitle" :class="ns.e('chip-sub')">| {{ props.subtitle }}</span>
      </span>
    </template>
  </div>
</template>
