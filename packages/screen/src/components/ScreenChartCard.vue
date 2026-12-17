<script setup lang="ts">
import type { EffectScope } from 'vue'
import { computed, effectScope, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { ProChart } from '@vebk/charts'
import type { Recordable } from '@vebk/utils'
import { useScreenData, useScreenLinkage, useScreenTheme } from '../runtime'
import type { UseScreenDataOptions, UseScreenDataReturn } from '../runtime'
import ScreenPanel from './ScreenPanel.vue'
import type { ScreenChartCardProps } from './types'

defineOptions({
  name: 'ScreenChartCard',
})

const props = withDefaults(defineProps<ScreenChartCardProps>(), {
  variant: 'tech',
  animated: false,
  height: 220,
  expandable: true,
  sourceId: 'screen-chart-card',
})

const emit = defineEmits<{
  (e: 'chart-click', params: any): void
}>()

const themeCtx = useScreenTheme()
const linkage = useScreenLinkage()
const chartRef = ref<InstanceType<typeof ProChart>>()

const screenDataRef = shallowRef<UseScreenDataReturn<any> | null>(null)
let dataScope: EffectScope | null = null

function bindDataSource(ds?: UseScreenDataOptions<any>) {
  dataScope?.stop()
  dataScope = null
  if (!ds) {
    screenDataRef.value = null
    return
  }
  dataScope = effectScope()
  screenDataRef.value = dataScope.run(() => useScreenData(ds)) ?? null
}

watch(
  () => props.dataSource,
  (next) => {
    bindDataSource(next)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  dataScope?.stop()
  dataScope = null
})

const resolvedOption = computed<Recordable | null>(() => {
  const theme = themeCtx.theme.value
  const currentData = screenDataRef.value?.data.value
  const raw = props.buildOption
    ? props.buildOption(currentData, theme)
    : (props.option ?? null)

  if (!raw) return null
  return {
    color: theme.chartColors,
    backgroundColor: 'transparent',
    ...raw,
    textStyle: {
      color: theme.tokens['--vebk-screen-text-muted'],
      ...(raw.textStyle ?? {}),
    },
  }
})

const panelStatus = computed(() => screenDataRef.value?.status.value)
const panelUpdatedAt = computed(() => screenDataRef.value?.updatedAt.value ?? null)
const chartLoading = computed(() => screenDataRef.value?.status.value === 'loading')
const exposedData = computed(() => screenDataRef.value?.data.value)

function handleChartClick(params: any) {
  emit('chart-click', params)
  if (props.linkageDimension && params?.name !== undefined) {
    linkage.emitDrill({
      sourceId: props.sourceId,
      dimension: props.linkageDimension,
      value: params.name,
      label: String(params.name),
    })
  }
}

defineExpose({
  refresh: () => screenDataRef.value?.refresh(),
  chartRef,
  status: panelStatus,
  data: exposedData,
})
</script>

<template>
  <ScreenPanel
    :title="props.title"
    :subtitle="props.subtitle"
    :variant="props.variant"
    :animated="props.animated"
    :status="panelStatus"
    :updated-at="panelUpdatedAt"
    :expandable="props.expandable"
    :loading="chartLoading"
  >
    <template v-if="$slots.extra" #extra>
      <slot name="extra" />
    </template>

    <ProChart
      ref="chartRef"
      :echarts="props.echarts"
      :option="resolvedOption"
      :height="props.height"
      :theme="themeCtx.theme.value.isDark ? 'dark' : undefined"
      :auto-dark-theme="false"
      :loading="chartLoading"
      @chart-click="handleChartClick"
    />
  </ScreenPanel>
</template>
