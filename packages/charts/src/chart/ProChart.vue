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
const isDark = ref(
  typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
)

let resizeObserver: ResizeObserver | null = null
let darkObserver: MutationObserver | null = null
let resizeTimer: ReturnType<typeof setTimeout> | null = null
let cachedECharts: EChartsLikeModule | null = null
let initSeq = 0
let initializing = false

const containerStyle = computed(() => ({
  width: typeof props.width === 'number' ? `${props.width}px` : props.width,
  height: typeof props.height === 'number' ? `${props.height}px` : props.height,
}))

const showEmpty = computed(() => props.empty || !props.option)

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

function resolveTheme(): string | Recordable | undefined {
  if (props.theme) return props.theme
  if (props.autoDarkTheme && isDark.value) return 'dark'
  return undefined
}

function applyOption(opt?: Recordable | null, notMerge = props.notMerge) {
  const inst = chartInstance.value
  if (!inst || !opt) return
  const mergedOpt =
    props.autoDarkTheme && isDark.value && opt.backgroundColor === undefined
      ? { backgroundColor: 'transparent', ...opt }
      : opt
  inst.setOption(mergedOpt, notMerge)
}

function disposeChart() {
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

    disposeChart()
    const inst = echartsMod.init(containerRef.value, resolveTheme(), {
      renderer: props.renderer,
    })
    chartInstance.value = inst
    inst.on?.('click', (params: any) => emit('chart-click', params))
    applyOption(props.option)
    emit('ready', inst)
  } finally {
    if (seq === initSeq) initializing = false
  }
}

function resize() {
  chartInstance.value?.resize()
}

function setOption(opt: Recordable, notMerge = props.notMerge) {
  applyOption(opt, notMerge)
}

function exportImage(filename = 'chart.png'): string | undefined {
  const dataUrl = chartInstance.value?.getDataURL?.({
    type: 'png',
    pixelRatio: 2,
    backgroundColor: isDark.value ? '#141414' : '#ffffff',
  })
  if (dataUrl && typeof document !== 'undefined') {
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = filename
    a.click()
  }
  return dataUrl
}

watch(
  () => props.option,
  (next) => {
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
  [isDark, () => props.theme, () => props.renderer, () => props.empty, () => props.echarts],
  () => {
    if (showEmpty.value) {
      disposeChart()
    } else {
      void initChart()
    }
  },
)

onMounted(() => {
  if (!showEmpty.value) {
    void initChart()
  }

  if (props.autoResize && typeof ResizeObserver !== 'undefined' && containerRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (resizeTimer) clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => {
        resizeTimer = null
        resize()
      }, 60)
    })
    resizeObserver.observe(containerRef.value)
  }

  if (props.autoDarkTheme && typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    darkObserver = new MutationObserver(() => {
      isDark.value = document.documentElement.classList.contains('dark')
    })
    darkObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    })
  }
})

onBeforeUnmount(() => {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeObserver?.disconnect()
  darkObserver?.disconnect()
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
      :aria-label="String(props.option?.title?.text || 'Data visualization chart')"
    />
  </div>
</template>
