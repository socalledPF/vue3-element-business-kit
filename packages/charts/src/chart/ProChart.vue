<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { ElEmpty, vLoading } from 'element-plus'
import { useLocale, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { getEChartsProvider } from './provider'
import type { EChartsLikeInstance, EChartsLikeModule, ProChartProps } from './types'

defineOptions({
  name: 'ProChart',
})

const props = withDefaults(defineProps<ProChartProps>(), {
  width: '100%',
  height: 320,
  autoDarkTheme: true,
  autoResize: true,
  renderer: 'canvas',
  loading: false,
  empty: false,
  notMerge: true,
})

const emit = defineEmits<{
  (e: 'ready', instance: EChartsLikeInstance): void
  (e: 'chart-click', params: any): void
}>()

const ns = useNamespace('pro-chart')
const { t } = useLocale()

const containerRef = ref<HTMLElement>()
const chartInstance = shallowRef<EChartsLikeInstance | null>(null)
const isDark = ref(false)

let resizeObserver: ResizeObserver | null = null
let darkObservers: MutationObserver[] = []
let resizeTimer: ReturnType<typeof setTimeout> | null = null
let cachedECharts: EChartsLikeModule | null = null
let initSeq = 0
let initializing = false
let lastOption: Recordable | null = null
let lastNotMerge: boolean | undefined

const containerStyle = computed(() => ({
  width: typeof props.width === 'number' ? `${props.width}px` : props.width,
  height: typeof props.height === 'number' ? `${props.height}px` : props.height,
}))

const showEmpty = computed(() => props.empty || !props.option)

const resolvedTheme = computed<string | Recordable | undefined>(() => {
  if (props.theme) return props.theme
  if (props.autoDarkTheme && isDark.value) return 'dark'
  return undefined
})

const isEffectiveDark = computed(() => resolvedTheme.value === 'dark')

const ariaLabel = computed(() => {
  const title = props.option?.title
  const first = Array.isArray(title) ? title[0] : title
  return String(first?.text || 'Data visualization chart')
})

async function resolveECharts(): Promise<EChartsLikeModule | null> {
  if (props.echarts) return props.echarts
  const provided = getEChartsProvider()
  if (provided) return provided
  if (cachedECharts) return cachedECharts

  try {
    const modName = 'echarts'
    const mod = (await import(/* @vite-ignore */ modName)) as any
    cachedECharts = (mod?.init ? mod : mod?.default) ?? null
    return cachedECharts
  } catch {
    return null
  }
}

function applyOption(opt?: Recordable | null, notMerge = props.notMerge) {
  const inst = chartInstance.value
  if (!inst || inst.isDisposed?.() || !opt) return
  const mergedOpt =
    props.autoDarkTheme && isEffectiveDark.value && opt.backgroundColor === undefined
      ? { backgroundColor: 'transparent', ...opt }
      : opt
  inst.setOption(mergedOpt, notMerge)
}

function disposeChart(invalidatePending = true) {
  if (invalidatePending) {
    initSeq += 1
    initializing = false
  }
  if (chartInstance.value && !chartInstance.value.isDisposed?.()) {
    chartInstance.value.dispose()
  }
  chartInstance.value = null
}

async function initChart() {
  if (!containerRef.value || showEmpty.value) return
  const seq = ++initSeq
  initializing = true
  try {
    const echartsMod = await resolveECharts()
    if (seq !== initSeq || !echartsMod || !containerRef.value || showEmpty.value) return

    disposeChart(false)
    const inst = echartsMod.init(containerRef.value, resolvedTheme.value, {
      renderer: props.renderer,
    })
    if (seq !== initSeq) {
      if (!inst.isDisposed?.()) inst.dispose()
      return
    }
    chartInstance.value = inst
    inst.on?.('click', (params: any) => emit('chart-click', params))
    const optToApply = lastOption ?? props.option
    applyOption(optToApply, lastNotMerge ?? props.notMerge)
    emit('ready', inst)
  } catch {
    // Gracefully swallow chart init errors to avoid breaking surrounding dashboard
  } finally {
    if (seq === initSeq) initializing = false
  }
}

function resize() {
  const inst = chartInstance.value
  if (!inst || inst.isDisposed?.()) return
  inst.resize()
}

function setOption(opt: Recordable, notMerge = props.notMerge) {
  lastOption = opt
  lastNotMerge = notMerge
  applyOption(opt, notMerge)
}

function exportImage(filename = 'chart.png'): string | undefined {
  const inst = chartInstance.value
  if (!inst || inst.isDisposed?.()) return undefined
  const themeVal = resolvedTheme.value
  const bg =
    typeof themeVal === 'object' && typeof themeVal.backgroundColor === 'string'
      ? themeVal.backgroundColor
      : isEffectiveDark.value
        ? '#141414'
        : '#ffffff'
  const dataUrl = inst.getDataURL?.({
    type: 'png',
    pixelRatio: 2,
    backgroundColor: bg,
  })
  if (dataUrl && typeof document !== 'undefined') {
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = filename
    a.click()
  }
  return dataUrl
}

function teardownResizeObserver() {
  if (resizeTimer) {
    clearTimeout(resizeTimer)
    resizeTimer = null
  }
  resizeObserver?.disconnect()
  resizeObserver = null
}

function setupResizeObserver() {
  teardownResizeObserver()
  if (props.autoResize && typeof ResizeObserver !== 'undefined' && containerRef.value) {
    resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (rect && (rect.width <= 0 || rect.height <= 0)) return
      if (resizeTimer) clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        resizeTimer = null
        resize()
      }, 60)
    })
    resizeObserver.observe(containerRef.value)
  }
}

function teardownDarkObserver() {
  for (const obs of darkObservers) {
    obs.disconnect()
  }
  darkObservers = []
}

function detectDarkMode(): boolean {
  if (typeof document === 'undefined') return false
  if (
    document.documentElement.classList.contains('dark') ||
    document.documentElement.getAttribute('data-theme') === 'dark'
  ) {
    return true
  }
  const el = containerRef.value
  if (!el) return false
  if (el.closest?.('.dark, [data-theme="dark"]')) {
    return true
  }
  if (typeof ShadowRoot !== 'undefined') {
    const rootNode = el.getRootNode?.()
    if (rootNode instanceof ShadowRoot && rootNode.host instanceof HTMLElement) {
      return (
        rootNode.host.classList.contains('dark') ||
        rootNode.host.getAttribute('data-theme') === 'dark'
      )
    }
  }
  return false
}

function setupDarkObserver() {
  teardownDarkObserver()
  if (props.autoDarkTheme && typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    isDark.value = detectDarkMode()
    const targets = new Set<Element>([document.documentElement])

    const el = containerRef.value
    const scopedAncestor = el?.closest?.('[data-vebk-scope], [data-qiankun]')
    if (scopedAncestor) {
      targets.add(scopedAncestor)
    }
    if (el && typeof ShadowRoot !== 'undefined') {
      const rootNode = el.getRootNode?.()
      if (rootNode instanceof ShadowRoot && rootNode.host instanceof HTMLElement) {
        targets.add(rootNode.host)
      }
    }

    const observeOpts = { attributes: true, attributeFilter: ['class', 'data-theme'] }
    for (const target of targets) {
      const obs = new MutationObserver(() => {
        isDark.value = detectDarkMode()
      })
      obs.observe(target, observeOpts)
      darkObservers.push(obs)
    }
  }
}

watch(
  () => props.option,
  (next) => {
    lastOption = next ?? null
    lastNotMerge = undefined
    if (!next || props.empty) {
      disposeChart()
      return
    }
    if (!chartInstance.value) {
      if (!initializing) {
        void initChart()
      }
    } else {
      applyOption(next)
    }
  },
  { deep: true },
)

watch(
  [resolvedTheme, () => props.renderer, () => props.empty, () => props.echarts],
  () => {
    if (showEmpty.value) {
      disposeChart()
    } else {
      void initChart()
    }
  },
)

watch(
  () => props.autoResize,
  () => {
    setupResizeObserver()
  },
)

watch(
  () => props.autoDarkTheme,
  () => {
    setupDarkObserver()
  },
)

onMounted(() => {
  setupDarkObserver()
  if (!showEmpty.value) {
    void initChart()
  }
  setupResizeObserver()
})

onBeforeUnmount(() => {
  teardownResizeObserver()
  teardownDarkObserver()
  disposeChart()
})

defineExpose({
  getInstance: () => chartInstance.value,
  resize,
  setOption,
  exportImage,
})
</script>

<template>
  <div v-loading="props.loading" :class="ns.b()" :style="containerStyle">
    <div v-if="showEmpty" :class="ns.e('empty')">
      <slot name="empty">
        <ElEmpty :description="props.emptyText ?? t('common.empty')" :image-size="64" />
      </slot>
    </div>
    <div
      v-show="!showEmpty"
      ref="containerRef"
      :class="ns.e('canvas')"
      role="img"
      :aria-label="ariaLabel"
    />
  </div>
</template>
