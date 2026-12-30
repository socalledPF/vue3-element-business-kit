<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useNamespace } from '@vebk/hooks'
import { provideScreenLinkage, provideScreenScale, provideScreenTheme } from '../runtime'
import type { ScreenContainerProps } from './types'

defineOptions({
  name: 'ScreenContainer',
})

const props = withDefaults(defineProps<ScreenContainerProps>(), {
  designWidth: 1920,
  designHeight: 1080,
  mode: 'fit',
  theme: 'cyber-dark',
  demoMode: false,
  showGridBg: true,
})

const emit = defineEmits<{
  (e: 'scale-change', payload: { scaleX: number; scaleY: number; width: number; height: number }): void
}>()

const ns = useNamespace('screen-container')
const rootRef = ref<HTMLElement>()
const stageRef = ref<HTMLElement>()
const viewportWidth = ref(props.designWidth)
const viewportHeight = ref(props.designHeight)
const isFullscreen = ref(false)

let observer: ResizeObserver | null = null

const scaleCtx = provideScreenScale({
  mode: computed(() => props.mode),
  designWidth: computed(() => props.designWidth),
  designHeight: computed(() => props.designHeight),
  viewportWidth,
  viewportHeight,
  stageEl: stageRef,
})

const themeCtx = provideScreenTheme(props.theme)
const linkageCtx = provideScreenLinkage(props.initialFilters ?? {}, props.demoMode)

watch(
  () => props.theme,
  (next) => {
    themeCtx.setTheme(next)
  },
)

watch(
  () => props.demoMode,
  (next) => {
    linkageCtx.setDemoMode(Boolean(next))
  },
)

function syncViewportSize() {
  const el = rootRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const w = rect.width || el.clientWidth || props.designWidth
  const h = rect.height || el.clientHeight || props.designHeight
  viewportWidth.value = w
  viewportHeight.value = h
  emit('scale-change', {
    scaleX: scaleCtx.scaleX.value,
    scaleY: scaleCtx.scaleY.value,
    width: w,
    height: h,
  })
}

async function toggleFullscreen() {
  if (typeof document === 'undefined') return
  try {
    if (!document.fullscreenElement && !isFullscreen.value && rootRef.value?.requestFullscreen) {
      await rootRef.value.requestFullscreen()
      isFullscreen.value = true
    } else if (document.fullscreenElement === rootRef.value && document.exitFullscreen) {
      await document.exitFullscreen()
      isFullscreen.value = false
    } else {
      isFullscreen.value = !isFullscreen.value
    }
  } catch {
    isFullscreen.value = !isFullscreen.value
  }
  await nextTick()
  syncViewportSize()
}

function handleFullscreenChange() {
  if (typeof document === 'undefined') return
  const fsEl = document.fullscreenElement
  if (fsEl) {
    if (fsEl === rootRef.value) {
      isFullscreen.value = true
      void nextTick().then(() => syncViewportSize())
    }
    return
  }
  if (isFullscreen.value) {
    isFullscreen.value = false
    void nextTick().then(() => syncViewportSize())
  }
}

function handleEscapeKey(event: KeyboardEvent) {
  if (event.key === 'Escape' && isFullscreen.value && !document.fullscreenElement) {
    isFullscreen.value = false
    void nextTick().then(() => syncViewportSize())
  }
}

onMounted(() => {
  syncViewportSize()
  if (typeof ResizeObserver !== 'undefined' && rootRef.value) {
    observer = new ResizeObserver(() => {
      syncViewportSize()
    })
    observer.observe(rootRef.value)
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    window.addEventListener('keydown', handleEscapeKey)
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  if (typeof document !== 'undefined') {
    document.removeEventListener('fullscreenchange', handleFullscreenChange)
    window.removeEventListener('keydown', handleEscapeKey)
  }
})

const rootStyle = computed(() => {
  const base: Record<string, string> = {
    ...themeCtx.cssVars.value,
  }
  if (props.themeTokens) {
    for (const [k, v] of Object.entries(props.themeTokens)) {
      if (k.startsWith('--vebk-screen-') && typeof v === 'string') {
        base[k] = v
      }
    }
  }
  if (isFullscreen.value) {
    base.width = '100vw'
    base.height = '100vh'
  } else if (props.height !== undefined) {
    base.height = typeof props.height === 'number' ? `${props.height}px` : props.height
  }
  return base
})

const stageStyle = computed(() => {
  if (props.mode === 'responsive') {
    return {
      width: '100%',
      height: isFullscreen.value || props.height !== undefined ? '100%' : 'auto',
      minHeight: '100%',
    }
  }
  const sx = scaleCtx.scaleX.value
  const sy = scaleCtx.scaleY.value
  return {
    width: `${props.designWidth}px`,
    height: `${props.designHeight}px`,
    transform: `scale(${sx}, ${sy})`,
    transformOrigin: 'top left',
  }
})

const scalerWrapStyle = computed(() => {
  if (props.mode === 'responsive') {
    return {
      width: '100%',
      height: isFullscreen.value || props.height !== undefined ? '100%' : 'auto',
      minHeight: '100%',
    }
  }
  return {
    width: `${Math.round(props.designWidth * scaleCtx.scaleX.value)}px`,
    height: `${Math.round(props.designHeight * scaleCtx.scaleY.value)}px`,
  }
})

defineExpose({
  toggleFullscreen,
  isFullscreen,
  scale: scaleCtx,
  theme: themeCtx,
  linkage: linkageCtx,
  syncViewportSize,
})
</script>

<template>
  <div
    ref="rootRef"
    :class="[
      ns.b(),
      ns.m(props.mode),
      ns.is('grid-bg', props.showGridBg),
      ns.is('dark', themeCtx.theme.value.isDark),
      ns.is('fullscreen', isFullscreen),
      ns.is('has-backdrop', Boolean($slots.backdrop)),
    ]"
    :data-screen-theme="themeCtx.themeKey.value"
    :style="rootStyle"
  >
    <!-- Unscaled 1:1 backdrop layer for GIS maps / 3D WebGL scenes without transform coordinate drift -->
    <div v-if="$slots.backdrop" :class="ns.e('backdrop')" data-screen-layer="backdrop">
      <slot name="backdrop" :scale="scaleCtx" :theme="themeCtx.theme.value" :linkage="linkageCtx" />
    </div>

    <div :class="ns.e('viewport')">
      <div :class="ns.e('scaler')" :style="scalerWrapStyle">
        <div ref="stageRef" :class="ns.e('stage')" :style="stageStyle" data-screen-layer="stage">
          <slot
            :scale="scaleCtx"
            :theme="themeCtx.theme.value"
            :linkage="linkageCtx"
            :toggle-fullscreen="toggleFullscreen"
            :is-fullscreen="isFullscreen"
          />
        </div>
      </div>
    </div>

    <!-- Unscaled 1:1 overlay layer for crisp popups, drill drawers & HUD controls -->
    <div v-if="$slots.overlay" :class="ns.e('overlay')" data-screen-layer="overlay">
      <slot name="overlay" :scale="scaleCtx" :theme="themeCtx.theme.value" :linkage="linkageCtx" />
    </div>
  </div>
</template>
