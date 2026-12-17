<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import type { EChartsLikeModule } from '@vebk/charts'
import type {
  ScreenHeaderVariant,
  ScreenPanelVariant,
  ScreenSchema,
  ScreenThemeKey,
  UseScreenDataOptions,
} from '@vebk/screen'
import { ScreenRenderer } from '@vebk/screen'

const echartsMod = shallowRef<EChartsLikeModule>()
const activeTheme = ref<ScreenThemeKey>('cyber-dark')
const headerVariant = ref<ScreenHeaderVariant>('cyber-wing')
const panelVariant = ref<ScreenPanelVariant>('title-notch')
const animated = ref(false)
const demoMode = ref(false)

const headerVariants: ScreenHeaderVariant[] = [
  'cyber-wing',
  'arc-horizon',
  'mecha-bracket',
  'command-ribbon',
  'pulse-wave',
  'holo-crest',
  'tech',
  'bordered',
  'minimal',
]

const panelVariants: ScreenPanelVariant[] = [
  'title-notch',
  'chamfer-hud',
  'scan-beam',
  'cyber-corners',
  'grid-blueprint',
  'executive-ridge',
  'tech',
  'glass',
  'clean',
]

onMounted(async () => {
  const mod = await import('echarts')
  echartsMod.value = mod
})

const schema = computed<ScreenSchema>(() => ({
  id: 'docs-bi-cockpit',
  title: '集团经营指挥舱',
  subtitle: 'Schema JSON 渲染 + 点击排行下钻联动',
  theme: activeTheme.value,
  headerVariant: headerVariant.value,
  panelVariant: panelVariant.value,
  animated: animated.value,
  scaleMode: 'responsive',
  gridColumns: 12,
  gridGap: 12,
  nodes: [
    {
      id: 'kpi-gmv',
      type: 'metric-card',
      grid: { colSpan: 4 },
      props: {
        title: '今日实时 GMV',
        value: 3894200,
        prefix: '¥',
        trend: 14.6,
        sparkline: [120, 148, 162, 185, 210, 245],
      },
    },
    {
      id: 'kpi-sla',
      type: 'metric-card',
      grid: { colSpan: 4 },
      props: {
        title: '核心集群 SLA',
        value: 99.96,
        decimals: 2,
        suffix: '%',
        trend: 0.1,
        severity: 'success',
      },
    },
    {
      id: 'kpi-alerts',
      type: 'metric-card',
      grid: { colSpan: 4 },
      props: {
        title: '待处置告警',
        value: 3,
        unit: '条',
        trend: -25.0,
        reverseTrendColor: true,
        severity: 'warning',
      },
    },
    {
      id: 'trend',
      type: 'chart-card',
      title: '区域营收趋势',
      grid: { colSpan: 7 },
      dataSourceKey: 'trend',
      props: {
        height: 200,
        buildOption: (rows: Array<{ name: string; val: number }>) => ({
          tooltip: { trigger: 'axis' },
          grid: { left: 36, right: 12, top: 18, bottom: 24 },
          xAxis: { type: 'category', data: (rows ?? []).map((r) => r.name) },
          yAxis: { type: 'value' },
          series: [{ type: 'bar', barWidth: 18, data: (rows ?? []).map((r) => r.val) }],
        }),
      },
    },
    {
      id: 'rank',
      type: 'rank-bar',
      title: '大区业绩排行（点击下钻）',
      grid: { colSpan: 5 },
      props: {
        unit: '万元',
        linkageDimension: 'region',
        items: [
          { id: 'east', label: '华东大区', value: 1420 },
          { id: 'south', label: '华南大区', value: 1180 },
          { id: 'north', label: '华北大区', value: 890 },
          { id: 'west', label: '西南大区', value: 640 },
        ],
      },
    },
  ],
}))

const dataSources: Record<string, UseScreenDataOptions> = {
  trend: {
    watchLinkageKeys: ['region'],
    fetcher: async (params) => {
      const factor = params.region === 'east' ? 1.3 : params.region === 'south' ? 1.1 : 1
      return [
        { name: 'Q1', val: Math.round(180 * factor) },
        { name: 'Q2', val: Math.round(220 * factor) },
        { name: 'Q3', val: Math.round(260 * factor) },
        { name: 'Q4', val: Math.round(310 * factor) },
      ]
    },
    mockData: [
      { name: 'Q1', val: 200 },
      { name: 'Q2', val: 250 },
      { name: 'Q3', val: 290 },
      { name: 'Q4', val: 340 },
    ],
  },
}
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 10px">
    <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
      <ElButton
        v-for="key in (['cyber-dark', 'ops-graphite', 'executive-light'] as const)"
        :key="key"
        size="small"
        :type="activeTheme === key ? 'primary' : 'default'"
        @click="activeTheme = key"
      >
        {{ key }}
      </ElButton>
      <ElButton size="small" @click="animated = !animated">
        {{ animated ? '动效流光: 开' : '动效流光: 关' }}
      </ElButton>
      <ElButton size="small" @click="demoMode = !demoMode">
        {{ demoMode ? '退出汇报演示态' : '开启汇报演示态' }}
      </ElButton>
      <select
        v-model="headerVariant"
        aria-label="页眉风格"
        style="height: 24px; padding: 0 8px; border-radius: 4px; font-size: 12px"
      >
        <option v-for="v in headerVariants" :key="v" :value="v">页眉: {{ v }}</option>
      </select>
      <select
        v-model="panelVariant"
        aria-label="面板边框"
        style="height: 24px; padding: 0 8px; border-radius: 4px; font-size: 12px"
      >
        <option v-for="v in panelVariants" :key="v" :value="v">面板: {{ v }}</option>
      </select>
    </div>

    <ScreenRenderer
      :schema="schema"
      :data-sources="dataSources"
      :echarts="echartsMod"
      :demo-mode="demoMode"
    />
  </div>
</template>
