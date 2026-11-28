<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import type { EChartsLikeModule } from '@vebk/charts'
import { ProChart, ProStatCard } from '@vebk/charts'

const echartsMod = shallowRef<EChartsLikeModule>()
const activePeriod = ref<'week' | 'month'>('month')

onMounted(async () => {
  const mod = await import('echarts')
  echartsMod.value = mod
})

const chartOption = ref({
  tooltip: { trigger: 'axis' },
  grid: { left: 42, right: 16, top: 20, bottom: 26 },
  xAxis: {
    type: 'category',
    data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  },
  yAxis: { type: 'value' },
  series: [
    {
      name: '订单量',
      type: 'bar',
      barWidth: 20,
      itemStyle: { color: '#409eff', borderRadius: [4, 4, 0, 0] },
      data: [120, 148, 175, 162, 210, 198, 240],
    },
  ],
})
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 16px">
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px">
      <ProStatCard
        title="月度 GMV"
        :value="2458900"
        value-type="money"
        :precision="2"
        :trend="12.6"
        trend-label="环比"
        :sparkline="[140, 162, 158, 195, 220, 245]"
        sparkline-type="area"
      />
      <ProStatCard
        title="工单响应达标率"
        :value="0.986"
        value-type="percent"
        :precision="1"
        :trend="1.4"
        trend-label="同比"
        :sparkline="[94, 95, 96.2, 97.4, 98.1, 98.6]"
        sparkline-type="bar"
        sparkline-color="#0f9d58"
      />
      <ProStatCard
        title="异常超时率"
        :value="0.018"
        value-type="percent"
        :precision="1"
        :trend="-2.5"
        trend-label="较上周"
        reverse-trend-color
        :sparkline="[4.3, 3.8, 3.1, 2.4, 1.8]"
        sparkline-type="line"
        sparkline-color="#0f9d58"
      />
    </div>

    <div
      style="
        padding: 14px;
        border: 1px solid var(--el-border-color-lighter);
        border-radius: 6px;
        background: var(--el-bg-color);
      "
    >
      <div style="margin-bottom: 8px; font-size: 13px; font-weight: 600">
        近 7 日业务趋势（当前周期：{{ activePeriod }}）
      </div>
      <ProChart :echarts="echartsMod" :option="chartOption" :height="240" />
    </div>
  </div>
</template>
