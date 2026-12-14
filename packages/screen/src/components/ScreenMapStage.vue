<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useNamespace } from '@vebk/hooks'
import { useScreenLinkage, useScreenScale, useScreenTheme } from '../runtime'
import type {
  ScreenMapPoint,
  ScreenMapStageProps,
  ScreenStageAdapter,
  ScreenStageContext,
} from './types'

defineOptions({
  name: 'ScreenMapStage',
})

const props = withDefaults(defineProps<ScreenMapStageProps>(), {
  points: () => [],
  height: 360,
  interactive: true,
  sourceId: 'screen-map-stage',
})

const emit = defineEmits<{
  (e: 'point-click', point: ScreenMapPoint): void
}>()

const ns = useNamespace('screen-map-stage')
const scale = useScreenScale()
const themeCtx = useScreenTheme()
const linkage = useScreenLinkage()

const radarGradientId = `vebk-screen-radar-${useId()}`
const mountRef = ref<HTMLElement>()
const activePointId = ref<string | null>(null)
let resizeObserver: ResizeObserver | null = null
let activeAdapter: ScreenStageAdapter | null = null
let mountSeq = 0
let unmounted = false

function getStageContext(): ScreenStageContext {
  return {
    scale,
    theme: themeCtx.theme.value,
    linkage,
  }
}

function clampPercent(val: number): number {
  const num = Number(val)
  if (!Number.isFinite(num)) return 50
  return Math.min(100, Math.max(0, num))
}

const stageStyle = computed(() => ({
  height: typeof props.height === 'number' ? `${props.height}px` : props.height,
}))

function handlePointClick(point: ScreenMapPoint) {
  if (!props.interactive) return
  activePointId.value = activePointId.value === point.id ? null : point.id
  emit('point-click', point)

  if (props.linkageDimension) {
    linkage.emitDrill({
      sourceId: props.sourceId,
      dimension: props.linkageDimension,
      value: activePointId.value === null ? '' : point.id,
      label: activePointId.value === null ? undefined : point.label,
    })
  }
}

function disposeActiveAdapter() {
  resizeObserver?.disconnect()
  resizeObserver = null
  if (activeAdapter) {
    const prev = activeAdapter
    activeAdapter = null
    try {
      prev.dispose?.()
    } catch {
      // Ignore adapter dispose errors during swap/unmount
    }
  }
}

async function mountAdapter(adapter?: ScreenStageAdapter) {
  const seq = ++mountSeq
  disposeActiveAdapter()
  if (!adapter || unmounted) return

  if (!mountRef.value) {
    await nextTick()
  }
  if (seq !== mountSeq || unmounted || !mountRef.value) return

  try {
    await adapter.mount(mountRef.value, getStageContext())
  } catch {
    return
  }

  if (seq !== mountSeq || unmounted || !mountRef.value) {
    try {
      adapter.dispose?.()
    } catch {
      // Ignore late dispose errors
    }
    return
  }

  activeAdapter = adapter
  if (props.data !== undefined) {
    activeAdapter.update?.(props.data, getStageContext())
  }
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      activeAdapter?.resize?.()
    })
    resizeObserver.observe(mountRef.value)
  }
}

onMounted(() => {
  if (props.adapter) {
    void mountAdapter(props.adapter)
  }
})

watch(
  () => props.adapter,
  (next) => {
    void mountAdapter(next)
  },
)

watch(
  () => props.data,
  (next) => {
    if (activeAdapter && next !== undefined) {
      activeAdapter.update?.(next, getStageContext())
    }
  },
)

watch(
  () => themeCtx.themeKey.value,
  () => {
    if (activeAdapter) {
      activeAdapter.update?.(props.data, getStageContext())
    }
  },
)

onBeforeUnmount(() => {
  unmounted = true
  mountSeq += 1
  disposeActiveAdapter()
})

defineExpose({
  activePointId,
  toCanvasPoint: scale.toCanvasPoint,
})
</script>

<template>
  <div :class="ns.b()" :style="stageStyle" role="region" :aria-label="props.title || 'GIS & 3D stage'">
    <div v-if="props.adapter" ref="mountRef" :class="ns.e('adapter-host')" />

    <slot v-else name="fallback" :points="props.points" :select="handlePointClick">
      <div :class="ns.e('fallback')">
        <svg :class="ns.e('radar-svg')" viewBox="0 0 600 320" preserveAspectRatio="xMidYMid meet">
          <defs>
            <radialGradient :id="radarGradientId" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="var(--vebk-screen-accent)" stop-opacity="0.22" />
              <stop offset="100%" stop-color="var(--vebk-screen-accent)" stop-opacity="0" />
            </radialGradient>
          </defs>
          <circle cx="300" cy="160" r="140" :fill="`url(#${radarGradientId})`" />
          <circle cx="300" cy="160" r="52" fill="none" stroke="var(--vebk-screen-border)" stroke-dasharray="4 4" />
          <circle cx="300" cy="160" r="100" fill="none" stroke="var(--vebk-screen-border)" stroke-dasharray="4 4" />
          <circle cx="300" cy="160" r="144" fill="none" stroke="var(--vebk-screen-border)" />
          <line x1="80" y1="160" x2="520" y2="160" stroke="var(--vebk-screen-border)" stroke-opacity="0.5" />
          <line x1="300" y1="20" x2="300" y2="300" stroke="var(--vebk-screen-border)" stroke-opacity="0.5" />
        </svg>

        <button
          v-for="pt in props.points"
          :key="pt.id"
          type="button"
          :class="[
            ns.e('point'),
            `is-severity-${pt.severity ?? 'normal'}`,
            ns.is('active', activePointId === pt.id),
          ]"
          :style="{ left: `${clampPercent(pt.x)}%`, top: `${clampPercent(pt.y)}%` }"
          :aria-pressed="activePointId === pt.id"
          @click="handlePointClick(pt)"
        >
          <span :class="ns.e('point-pulse')" />
          <span :class="ns.e('point-dot')" />
          <span :class="ns.e('point-label')">
            {{ pt.label }}
            <strong v-if="pt.value !== undefined">{{ pt.value }}</strong>
          </span>
        </button>
      </div>
    </slot>

    <div v-if="$slots.toolbar" :class="ns.e('toolbar')">
      <slot name="toolbar" />
    </div>
    <div v-if="$slots.legend" :class="ns.e('legend')">
      <slot name="legend" />
    </div>
  </div>
</template>
