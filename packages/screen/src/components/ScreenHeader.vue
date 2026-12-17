<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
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
  animated: false,
  showClock: true,
  showFullscreen: true,
  showDemoBadge: true,
})

const emit = defineEmits<{
  (e: 'fullscreen'): void
}>()

const ns = useNamespace('screen-header')
const linkage = useScreenLinkage()
const uid = useId()

const PULSE_BARS = [14, 24, 34, 20, 40, 28, 18, 32, 22, 12]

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

watch(() => props.showClock, syncClock)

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
  <header :class="[ns.b(), ns.m(props.variant), ns.is('animated', props.animated)]">
    <svg
      v-if="props.variant === 'cyber-wing'"
      :class="ns.e('frame')"
      viewBox="0 0 960 74"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="`${uid}-g`" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="var(--_ac)" stop-opacity="0" />
          <stop offset="28%" stop-color="var(--_bs)" stop-opacity="0.85" />
          <stop offset="50%" stop-color="var(--_ac)" />
          <stop offset="72%" stop-color="var(--_bs)" stop-opacity="0.85" />
          <stop offset="100%" stop-color="var(--_ac)" stop-opacity="0" />
        </linearGradient>
        <linearGradient :id="`${uid}-f`" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="var(--vebk-screen-surface-elevated)" stop-opacity="0.96" />
          <stop offset="100%" stop-color="var(--vebk-screen-surface)" stop-opacity="0.82" />
        </linearGradient>
      </defs>
      <polygon points="248,2 712,2 676,66 284,66" :fill="`url(#${uid}-f)`" stroke="var(--_bs)" stroke-width="1.4" />
      <polygon points="262,6 698,6 668,60 292,60" fill="none" stroke="var(--_ac)" stroke-opacity="0.28" />
      <path d="M12 18H228l30 36h20M948 18H732l-30 36h-20" fill="none" stroke="var(--_bs)" stroke-width="1.4" />
      <path d="M42 26H218l26 32M918 26H742l-26 32" fill="none" stroke="var(--_ac)" stroke-opacity="0.4" />
      <path class="vebk-screen-flow" d="M30 18H228l30 36M930 18H732l-30 36" fill="none" stroke="var(--_ac)" stroke-width="2" stroke-dasharray="16 104" />
      <path d="M156 11h18l-6 5h-18ZM804 11h-18l6 5h18Z" fill="var(--_ac)" opacity="0.85" />
      <path d="M180 11h16l-6 5h-16ZM780 11h-16l6 5h16Z" fill="var(--_ac)" opacity="0.55" />
      <path d="M202 11h12l-6 5h-12ZM758 11h-12l6 5h12Z" fill="var(--_ac)" opacity="0.3" />
      <rect x="360" y="65" width="240" height="3" rx="1.5" :fill="`url(#${uid}-g)`" />
    </svg>

    <svg
      v-else-if="props.variant === 'arc-horizon'"
      :class="ns.e('frame')"
      viewBox="0 0 960 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient :id="`${uid}-h`" cx="50%" cy="15%" r="48%">
          <stop offset="0%" stop-color="var(--_ac)" stop-opacity="0.26" />
          <stop offset="100%" stop-color="var(--_ac)" stop-opacity="0" />
        </radialGradient>
        <linearGradient :id="`${uid}-a`" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="var(--_ac)" stop-opacity="0" />
          <stop offset="22%" stop-color="var(--_bs)" stop-opacity="0.8" />
          <stop offset="50%" stop-color="var(--_ac)" />
          <stop offset="78%" stop-color="var(--_bs)" stop-opacity="0.8" />
          <stop offset="100%" stop-color="var(--_ac)" stop-opacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="480" cy="14" rx="340" ry="52" :fill="`url(#${uid}-h)`" />
      <path d="M16 10H944" stroke="var(--vebk-screen-border)" />
      <path d="M16 32Q480 92 944 32" fill="none" :stroke="`url(#${uid}-a)`" stroke-width="2" />
      <path d="M120 40Q480 82 840 40" fill="none" stroke="var(--_ac)" stroke-opacity="0.35" stroke-dasharray="4 6" />
      <path class="vebk-screen-flow" d="M80 36Q480 88 880 36" fill="none" stroke="var(--_ac)" stroke-width="2.2" stroke-dasharray="28 150" />
      <polygon points="480,62 487,68 480,74 473,68" fill="var(--_ac)" />
      <path d="M150 22v8M170 24v6M190 26v6M210 28v7M750 28v7M770 26v6M790 24v6M810 22v8" stroke="var(--_ac)" stroke-opacity="0.55" stroke-width="1.2" />
    </svg>

    <svg
      v-else-if="props.variant === 'mecha-bracket'"
      :class="ns.e('frame')"
      viewBox="0 0 960 74"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M10 36L34 12H222L244 4H716L738 12H926L950 36L926 62H736L712 70H248L224 62H34Z" fill="var(--vebk-screen-surface)" stroke="var(--vebk-screen-border)" stroke-width="1.2" />
      <polygon points="256,6 704,6 724,26 724,48 704,68 256,68 236,48 236,26" fill="var(--vebk-screen-surface-elevated)" stroke="var(--_bs)" stroke-width="1.6" />
      <path d="M244 20l14-14h38M716 20l-14-14h-38M244 54l14 14h38M716 54l-14 14h-38" fill="none" stroke="var(--_ac)" stroke-width="3" />
      <g fill="none" stroke="var(--_ac)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path class="vebk-screen-chev-1" d="M168 28l10 9-10 9M792 28l-10 9 10 9" />
        <path class="vebk-screen-chev-2" d="M184 28l10 9-10 9M776 28l-10 9 10 9" />
        <path class="vebk-screen-chev-3" d="M200 28l10 9-10 9M760 28l-10 9 10 9" />
      </g>
    </svg>

    <svg
      v-else-if="props.variant === 'command-ribbon'"
      :class="ns.e('frame')"
      viewBox="0 0 960 72"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="`${uid}-l`" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="var(--_ac)" stop-opacity="0" />
          <stop offset="50%" stop-color="var(--_ac)" />
          <stop offset="100%" stop-color="var(--_ac)" stop-opacity="0" />
        </linearGradient>
      </defs>
      <rect x="6" y="8" width="948" height="56" rx="8" fill="var(--vebk-screen-surface)" stroke="var(--vebk-screen-border)" stroke-width="1.2" />
      <polygon points="220,4 740,4 716,68 244,68" fill="var(--vebk-screen-surface-elevated)" stroke="var(--_bs)" stroke-width="1.3" />
      <path d="M200 18h24l-16 38h-24M760 18h-24l16 38h24" fill="none" stroke="var(--_bs)" stroke-width="1.1" />
      <rect x="330" y="3" width="300" height="2.5" rx="1.25" :fill="`url(#${uid}-l)`" />
      <rect x="380" y="67" width="200" height="2.5" rx="1.25" :fill="`url(#${uid}-l)`" />
    </svg>

    <svg
      v-else-if="props.variant === 'pulse-wave'"
      :class="ns.e('frame')"
      viewBox="0 0 960 74"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect width="960" height="72" fill="var(--vebk-screen-surface)" fill-opacity="0.72" />
      <path d="M16 68H944" stroke="var(--vebk-screen-border)" stroke-width="1.2" />
      <path class="vebk-screen-flow" d="M16 68H944" stroke="var(--_ac)" stroke-width="2.4" stroke-dasharray="90 260" />
      <path d="M250 6H710" stroke="var(--_bs)" stroke-width="1.2" />
      <circle cx="250" cy="6" r="3" fill="var(--_ac)" />
      <circle cx="710" cy="6" r="3" fill="var(--_ac)" />
      <template v-for="(h, i) in PULSE_BARS" :key="i">
        <rect
          class="vebk-screen-eq"
          :style="{ animationDelay: `${(i * 0.14).toFixed(2)}s` }"
          :x="70 + i * 14"
          :y="36 - h / 2"
          width="6"
          :height="h"
          rx="3"
          fill="var(--_ac)"
          :opacity="(0.35 + i * 0.06).toFixed(2)"
        />
        <rect
          class="vebk-screen-eq"
          :style="{ animationDelay: `${(i * 0.14).toFixed(2)}s` }"
          :x="880 - i * 14"
          :y="36 - h / 2"
          width="6"
          :height="h"
          rx="3"
          fill="var(--_ac)"
          :opacity="(0.35 + i * 0.06).toFixed(2)"
        />
      </template>
    </svg>

    <svg
      v-else-if="props.variant === 'holo-crest'"
      :class="ns.e('frame')"
      viewBox="0 0 960 76"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient :id="`${uid}-c`" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="var(--_ac)" stop-opacity="0.1" />
          <stop offset="50%" stop-color="var(--_ac)" stop-opacity="0.95" />
          <stop offset="100%" stop-color="var(--_ac)" stop-opacity="0.1" />
        </linearGradient>
      </defs>
      <rect x="330" y="2" width="300" height="4" rx="2" :fill="`url(#${uid}-c)`" />
      <path d="M270 10H690L712 38L690 66H270L248 38Z" fill="var(--vebk-screen-surface-elevated)" fill-opacity="0.88" stroke="var(--_bs)" stroke-width="1.4" />
      <path d="M278 16H682L698 38L682 60H278L262 38Z" fill="none" stroke="var(--_ac)" stroke-opacity="0.3" />
      <path d="M18 34H226l12 8H30ZM942 34H734l-12 8H930Z" fill="var(--vebk-screen-accent-soft)" stroke="var(--vebk-screen-border)" />
      <circle cx="248" cy="38" r="3.5" fill="var(--_ac)" />
      <circle cx="712" cy="38" r="3.5" fill="var(--_ac)" />
    </svg>

    <div :class="ns.e('wing')">
      <slot name="left" />
    </div>

    <div :class="ns.e('center')">
      <template v-if="props.variant === 'tech'">
        <span :class="ns.e('crown-bg')" aria-hidden="true" />
        <svg :class="[ns.e('crown-edge'), ns.is('left')]" viewBox="0 0 24 64" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0.5 0L23.5 63.5" fill="none" stroke="var(--vebk-screen-border)" stroke-width="1.25" vector-effect="non-scaling-stroke" />
        </svg>
        <svg :class="[ns.e('crown-edge'), ns.is('right')]" viewBox="0 0 24 64" preserveAspectRatio="none" aria-hidden="true">
          <path d="M23.5 0L0.5 63.5" fill="none" stroke="var(--vebk-screen-border)" stroke-width="1.25" vector-effect="non-scaling-stroke" />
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
