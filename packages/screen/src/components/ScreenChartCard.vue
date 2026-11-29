<script setup lang="ts">
import { computed, ref } from 'vue'
import { ProChart } from '@vebk/charts'
import type { Recordable } from '@vebk/utils'
import { useScreenData, useScreenLinkage, useScreenTheme } from '../runtime'
import ScreenPanel from './ScreenPanel.vue'
import type { ScreenChartCardProps } from './types'

defineOptions({
  name: 'ScreenChartCard',
})

const props = withDefaults(defineProps<ScreenChartCardProps>(), {
  variant: 'tech',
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

const screenData = props.dataSource ? useScreenData(props.dataSource) : null

const resolvedOption = computed<Recordable | null>(() => {
  const theme = themeCtx.theme.value
  const raw = props.buildOption
    ? props.buildOption(screenData ? screenData.data.value : undefined, theme)
    : (props.option ?? null)

  if (!raw) return null
  return {
    color: theme.chartColors,
    backgroundColor: 'transparent',
    textStyle: {
      color: theme.tokens['--vebk-screen-text-muted'],
      ...(raw.textStyle ?? {}),
    },
    ...raw,
  }
})

const panelStatus = computed(() => screenData?.status.value)
const panelUpdatedAt = computed(() => screenData?.updatedAt.value ?? null)
const chartLoading = computed(() => screenData?.status.value === 'loading')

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
  refresh: () => screenData?.refresh(),
  chartRef,
  status: panelStatus,
  data: screenData?.data,
})
</script>

<template>
  <ScreenPanel
    :title="props.title"
    :subtitle="props.subtitle"
    :variant="props.variant"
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
