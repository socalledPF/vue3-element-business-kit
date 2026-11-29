<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import { ElButton, ElMessage, ElRadioButton, ElRadioGroup, ElSwitch, ElTag } from 'element-plus'
import { Back } from '@element-plus/icons-vue'
import type {
  ScreenChartCard,
  ScreenContainer,
  ScreenHeaderVariant,
  ScreenMapPoint,
  ScreenRenderer,
  ScreenScaleMode,
  ScreenSchema,
  ScreenThemeKey,
  ScreenVideoStream,
  UseScreenDataOptions,
} from '@vebk/screen'

const router = useRouter()

const activeScenario = ref<'bi' | 'ops'>('bi')
const screenTheme = ref<ScreenThemeKey>('cyber-dark')
const headerVariant = ref<ScreenHeaderVariant>('tech')
const scaleMode = ref<ScreenScaleMode>('fit')
const demoMode = ref(false)
const simulateOffline = ref(false)
const selectedZone = ref('全集群总览')

const biRendererRef = ref<InstanceType<typeof ScreenRenderer>>()
const opsContainerRef = ref<InstanceType<typeof ScreenContainer>>()
const opsTrendRef = ref<InstanceType<typeof ScreenChartCard>>()

const GRID_ROW_TEMPLATE = '118px minmax(0, 1.08fr) minmax(0, 1fr)'

watch(activeScenario, () => {
  simulateOffline.value = false
  selectedZone.value = '全集群总览'
})

function enterFullscreen() {
  if (activeScenario.value === 'bi') {
    void biRendererRef.value?.containerRef?.toggleFullscreen()
  } else {
    void opsContainerRef.value?.toggleFullscreen()
  }
}

const REGION_MAP: Record<string, { label: string; factor: number; attainment: number }> = {
  east: { label: '华东一区', factor: 1.32, attainment: 103.8 },
  south: { label: '华南一区', factor: 1.12, attainment: 95.4 },
  north: { label: '华北二区', factor: 0.9, attainment: 86.2 },
  ap: { label: '新加坡亚太区', factor: 0.72, attainment: 81.5 },
}

const biSchema = computed<ScreenSchema>(() => ({
  id: 'cp-bi-cockpit',
  title: 'CloudPulse 集团云运营指挥舱',
  subtitle: '由线上 @vebk/screen ScreenRenderer 驱动 | 点击大区排行实时下钻全图联动',
  theme: screenTheme.value,
  headerVariant: headerVariant.value,
  scaleMode: scaleMode.value,
  designWidth: 1920,
  designHeight: 1080,
  gridColumns: 24,
  gridGap: 14,
  gridRowTemplate: GRID_ROW_TEMPLATE,
  initialFilters: { region: '' },
  nodes: [
    {
      id: 'kpi-arr',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '本月实时订阅 GMV',
        value: 5286400,
        prefix: '¥',
        trend: 15.8,
        trendLabel: '环比上月 | 目标达成率 91.4%',
        tileMode: true,
      },
    },
    {
      id: 'kpi-tenants',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '活跃企业租户数',
        value: 1642,
        unit: '家',
        trend: 10.4,
        trendLabel: '大客户续约率 96.2%',
        sparkline: [1180, 1260, 1340, 1410, 1495, 1570, 1642],
      },
    },
    {
      id: 'kpi-sla',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '全球集群可用性 SLA',
        value: 99.96,
        decimals: 2,
        suffix: '%',
        trend: 0.1,
        trendLabel: '4 区域多活容灾健康',
        severity: 'success',
        sparkline: [99.91, 99.92, 99.93, 99.95, 99.96],
      },
    },
    {
      id: 'kpi-ticket',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '高危工单逾期率',
        value: 0.62,
        decimals: 2,
        suffix: '%',
        trend: -5.4,
        trendLabel: '连续 6 周低于 1% 红线',
        reverseTrendColor: true,
        severity: 'warning',
        sparkline: [1.35, 1.18, 0.98, 0.84, 0.71, 0.62],
      },
    },
    {
      id: 'bi-mix',
      type: 'chart-card',
      title: '云产品线营收结构占比',
      grid: { colSpan: 7, rowSpan: 1 },
      dataSourceKey: 'biRevenue',
      props: {
        height: '100%',
        buildOption: (p: { mix?: Array<{ name: string; value: number }> } | undefined) => ({
          tooltip: { trigger: 'item', formatter: '{b}: {c}万 ({d}%)' },
          legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
          series: [
            {
              type: 'pie',
              radius: ['46%', '72%'],
              center: ['50%', '43%'],
              label: { show: false },
              itemStyle: { borderRadius: 5 },
              data: p?.mix ?? [
                { name: '企业云底座', value: 460 },
                { name: '容器专属集群', value: 310 },
                { name: '多活数据中台', value: 240 },
                { name: 'AI 运维席位', value: 185 },
              ],
            },
          ],
        }),
      },
    },
    {
      id: 'bi-trend',
      type: 'chart-card',
      title: '月度营收与回款趋势（响应右侧大区下钻）',
      grid: { colSpan: 10, rowSpan: 1 },
      dataSourceKey: 'biRevenue',
      props: {
        height: '100%',
        buildOption: (
          p: { regionLabel?: string; revenue?: number[]; cash?: number[] } | undefined,
        ) => ({
          title: {
            text: `当前统计范围：${p?.regionLabel ?? '全集团'}`,
            left: 8,
            top: 0,
            textStyle: { fontSize: 12, fontWeight: 500 },
          },
          tooltip: { trigger: 'axis' },
          legend: { right: 8, top: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 11 } },
          grid: { left: 46, right: 16, top: 34, bottom: 24 },
          xAxis: { type: 'category', data: ['6月', '7月', '8月', '9月', '10月', '11月'] },
          yAxis: { type: 'value' },
          series: [
            {
              name: '订阅营收 (万)',
              type: 'bar',
              barWidth: 18,
              itemStyle: { borderRadius: [4, 4, 0, 0] },
              data: p?.revenue ?? [272, 265, 312, 348, 386, 428],
            },
            {
              name: '实收回款 (万)',
              type: 'line',
              smooth: true,
              data: p?.cash ?? [245, 250, 290, 326, 362, 405],
            },
          ],
        }),
      },
    },
    {
      id: 'bi-rank',
      type: 'rank-bar',
      title: '云区域营收贡献排行（点击下钻）',
      grid: { colSpan: 7, rowSpan: 1 },
      props: {
        unit: '万元',
        linkageDimension: 'region',
        items: [
          { id: 'east', label: '华东一区', value: 1890, extra: '+19%' },
          { id: 'south', label: '华南一区', value: 1420, extra: '+14%' },
          { id: 'north', label: '华北二区', value: 1060, extra: '+11%' },
          { id: 'ap', label: '新加坡亚太区', value: 780, extra: '+24%' },
        ],
      },
    },
    {
      id: 'bi-deals',
      type: 'scroll-board',
      title: '大客户实时签约流水（悬停暂停）',
      grid: { colSpan: 15, rowSpan: 1 },
      props: {
        visibleRows: 5,
        rowHeight: 36,
        columns: [
          { prop: 'customer', label: '企业客户', width: 150 },
          { prop: 'sku', label: '订阅方案' },
          { prop: 'amount', label: '合同额', width: 90, align: 'right' },
          { prop: 'status', label: '状态', width: 80, badge: true, align: 'center' },
        ],
        data: [
          { customer: '鹏城金融控股', sku: '企业云底座旗舰版 (64C)', amount: '¥285万', status: '已签约' },
          { customer: '华东智造集团', sku: '多活数据中台年度包', amount: '¥164万', status: '已回款' },
          { customer: '星辰跨境物流', sku: '容器编排专属集群', amount: '¥128万', status: '交付中' },
          { customer: '天府新能源集团', sku: 'AI 运维 Copilot 200 席位', amount: '¥96万', status: '已回款' },
          { customer: '海河智慧港务', sku: 'IOC 大屏监测套件', amount: '¥142万', status: '已签约' },
          { customer: '凌云航空科技', sku: '跨区域灾备专线服务', amount: '¥118万', status: '交付中' },
        ],
      },
    },
    {
      id: 'bi-gauge',
      type: 'chart-card',
      title: '年度业绩达成进度',
      grid: { colSpan: 9, rowSpan: 1 },
      dataSourceKey: 'biRevenue',
      props: {
        height: '100%',
        buildOption: (p: { attainment?: number; regionLabel?: string } | undefined) => ({
          series: [
            {
              type: 'gauge',
              startAngle: 205,
              endAngle: -25,
              min: 0,
              max: 120,
              progress: { show: true, width: 12, roundCap: true },
              axisLine: { lineStyle: { width: 12 } },
              axisTick: { show: false },
              splitLine: { length: 6, lineStyle: { width: 1.5 } },
              axisLabel: { distance: 16, fontSize: 10 },
              pointer: { length: '55%', width: 4 },
              title: { offsetCenter: [0, '68%'], fontSize: 12 },
              detail: {
                valueAnimation: true,
                formatter: '{value}%',
                fontSize: 22,
                fontWeight: 700,
                offsetCenter: [0, '35%'],
              },
              data: [{ value: p?.attainment ?? 91.4, name: p?.regionLabel ?? '全集团' }],
            },
          ],
        }),
      },
    },
  ],
}))

const biDataSources: Record<string, UseScreenDataOptions> = {
  biRevenue: {
    watchLinkageKeys: ['region'],
    fetcher: async (params) => {
      const hit = REGION_MAP[String(params.region ?? '')]
      const factor = hit?.factor ?? 1
      return {
        regionLabel: hit?.label ?? '全集团',
        attainment: hit?.attainment ?? 91.4,
        revenue: [272, 265, 312, 348, 386, 428].map((v) => Math.round(v * factor)),
        cash: [245, 250, 290, 326, 362, 405].map((v) => Math.round(v * factor)),
        mix: [
          { name: '企业云底座', value: Math.round(460 * factor) },
          { name: '容器专属集群', value: Math.round(310 * factor) },
          { name: '多活数据中台', value: Math.round(240 * factor) },
          { name: 'AI 运维席位', value: Math.round(185 * factor) },
        ],
      }
    },
    mockData: {
      regionLabel: '汇报演示兜底数据',
      attainment: 98.2,
      revenue: [300, 320, 350, 380, 420, 460],
      cash: [280, 300, 330, 365, 400, 442],
      mix: [
        { name: '企业云底座', value: 520 },
        { name: '容器专属集群', value: 360 },
        { name: '多活数据中台', value: 280 },
        { name: 'AI 运维席位', value: 220 },
      ],
    },
  },
}

const opsDataSource: UseScreenDataOptions<{ times: string[]; qps: number[]; p99: number[] }> = {
  pollInterval: 15000,
  fetcher: async () => {
    if (simulateOffline.value) throw new Error('模拟链路中断')
    const jitter = Math.round(Math.random() * 1400)
    return {
      times: ['14:00', '14:10', '14:20', '14:30', '14:40', '14:50'],
      qps: [46200, 48100, 50400, 49600, 52800, 54200 + jitter],
      p99: [26, 29, 31, 28, 30, 27],
    }
  },
  mockData: {
    times: ['14:00', '14:10', '14:20', '14:30', '14:40', '14:50'],
    qps: [48000, 49500, 51200, 52400, 53900, 56000],
    p99: [22, 23, 24, 22, 21, 22],
  },
}

const opsPoints: ScreenMapPoint[] = [
  { id: 'hz', label: '杭州核心机房', x: 64, y: 54, value: 'QPS 24.6k', severity: 'success' },
  { id: 'sz', label: '深圳前海机房', x: 56, y: 76, value: 'QPS 15.2k', severity: 'normal' },
  { id: 'bj', label: '北京亦庄灾备', x: 54, y: 28, value: 'CPU 78%', severity: 'warning' },
  { id: 'sg', label: '新加坡边缘节点', x: 28, y: 68, value: '告警 1', severity: 'danger' },
]

const opsStreams: ScreenVideoStream[] = [
  { id: 'v1', title: 'NOC-01 杭州核心冷通道', status: 'online', location: 'HZ-AZ1 3F' },
  { id: 'v2', title: 'NOC-02 深圳配电监控', status: 'online', location: 'SZ-AZ1 1F' },
  { id: 'v3', title: 'NOC-03 北京灾备机柜区', status: 'reconnecting', location: 'BJ-AZ2 2F' },
  { id: 'v4', title: 'NOC-04 边缘网关机房', status: 'offline', location: 'SG-EDGE' },
]

const opsAlerts = [
  { level: 'P1 严重', node: 'sg-edge-gw-02', msg: '上游骨干网抖动，流量已切换至备线', time: '14:52:08' },
  { level: 'P2 告警', node: 'bj-redis-04', msg: '内存水位达到 82%，已触发弹性扩容', time: '14:50:44' },
  { level: 'P3 正常', node: 'hz-k8s-ctrl', msg: '定时健康巡检 100% 通过', time: '14:48:19' },
  { level: 'P2 告警', node: 'sz-mq-broker', msg: '消费积压 1,420 条，正在加速消化', time: '14:46:02' },
  { level: 'P3 正常', node: 'billing-sync', msg: '对账任务完成，耗时 3.1s', time: '14:43:50' },
]

const opsPanelStatus = computed<'demo' | 'stale' | 'live'>(() =>
  demoMode.value ? 'demo' : simulateOffline.value ? 'stale' : 'live',
)

async function handleToggleOffline(val: string | number | boolean) {
  simulateOffline.value = Boolean(val)
  await opsTrendRef.value?.refresh()
}
</script>

<template>
  <div class="scr-page">
    <div class="scr-toolbar">
      <ElButton size="small" :icon="Back" @click="router.push('/dashboard')">返回后台控制台</ElButton>

      <div class="scr-group">
        <span class="scr-label">大屏模式</span>
        <ElRadioGroup v-model="activeScenario" size="small">
          <ElRadioButton value="bi">BI 经营指挥舱 (Schema JSON)</ElRadioButton>
          <ElRadioButton value="ops">7×24 云集群运维 (Pro-Code)</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="scr-group">
        <span class="scr-label">主题</span>
        <ElRadioGroup v-model="screenTheme" size="small">
          <ElRadioButton value="cyber-dark">科技深海</ElRadioButton>
          <ElRadioButton value="ops-graphite">运维石墨</ElRadioButton>
          <ElRadioButton value="executive-light">政企亮色</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="scr-group">
        <span class="scr-label">顶栏边框</span>
        <ElRadioGroup v-model="headerVariant" size="small">
          <ElRadioButton value="tech">冠顶科技</ElRadioButton>
          <ElRadioButton value="bordered">全景边框</ElRadioButton>
          <ElRadioButton value="minimal">极简底线</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="scr-group">
        <span class="scr-label">演示态</span>
        <ElSwitch v-model="demoMode" size="small" />
      </div>

      <div v-if="activeScenario === 'ops'" class="scr-group">
        <span class="scr-label">断网保底</span>
        <ElSwitch :model-value="simulateOffline" size="small" @update:model-value="handleToggleOffline" />
      </div>

      <ElButton type="primary" size="small" style="margin-left: auto" @click="enterFullscreen">
        全屏满屏放映
      </ElButton>
    </div>

    <div class="scr-stage">
      <ScreenRenderer
        v-if="activeScenario === 'bi'"
        ref="biRendererRef"
        :schema="biSchema"
        :data-sources="biDataSources"
        :echarts="echarts"
        :demo-mode="demoMode"
        height="100%"
      >
        <template #header-left="{ linkage }">
          <ElTag size="small" effect="dark" type="info">
            筛选维度：{{ REGION_MAP[String(linkage.filters.region ?? '')]?.label || '全集团' }}
          </ElTag>
          <ElButton
            v-if="linkage.filters.region"
            link
            type="primary"
            size="small"
            @click="linkage.resetFilters()"
          >
            重置下钻
          </ElButton>
        </template>
      </ScreenRenderer>

      <ScreenContainer
        v-else
        ref="opsContainerRef"
        :theme="screenTheme"
        :mode="scaleMode"
        :demo-mode="demoMode"
        height="100%"
      >
        <template #default="{ toggleFullscreen }">
          <ScreenHeader
            title="CloudPulse 7×24 云集群运行监控中心"
            subtitle="断网自动保底并点亮「数据延迟」状态灯 | 地图节点与多宫格视频墙联动"
            :variant="headerVariant"
            @fullscreen="toggleFullscreen"
          >
            <template #left>
              <ElTag
                :type="demoMode ? 'info' : simulateOffline ? 'warning' : 'success'"
                size="small"
                effect="dark"
              >
                {{ demoMode ? '汇报演示态' : simulateOffline ? '模拟断网保底中' : '实时链路健康' }}
              </ElTag>
              <ElTag size="small" effect="dark" type="primary">聚焦：{{ selectedZone }}</ElTag>
            </template>
          </ScreenHeader>

          <ScreenGrid :columns="24" :gap="14" :row-template="GRID_ROW_TEMPLATE">
            <div class="scr-cell" style="grid-column: span 6">
              <ScreenMetricCard title="集群实时 QPS" :value="54680" unit="req/s" :trend="8.4" severity="success" :sparkline="[44, 47, 49, 51, 53, 55]" />
            </div>
            <div class="scr-cell" style="grid-column: span 6">
              <ScreenMetricCard title="网关 P99 延迟" :value="27.4" :decimals="1" unit="ms" :trend="-9.1" reverse-trend-color :sparkline="[34, 32, 31, 29, 28, 27]" />
            </div>
            <div class="scr-cell" style="grid-column: span 6">
              <ScreenMetricCard title="在线容器实例" :value="1482" unit="Pods" :trend="2.6" tile-mode />
            </div>
            <div class="scr-cell" style="grid-column: span 6">
              <ScreenMetricCard title="未闭环严重告警" :value="1" unit="条" :trend="-50" reverse-trend-color severity="danger" />
            </div>

            <div class="scr-cell" style="grid-column: span 10">
              <ScreenChartCard
                ref="opsTrendRef"
                title="核心网关吞吐量与 P99 趋势"
                :data-source="opsDataSource"
                :echarts="echarts"
                height="100%"
                :build-option="
                  (d) => ({
                    tooltip: { trigger: 'axis' },
                    legend: { right: 8, top: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 11 } },
                    grid: { left: 50, right: 40, top: 28, bottom: 24 },
                    xAxis: { type: 'category', data: d?.times ?? [] },
                    yAxis: [
                      { type: 'value', name: 'QPS' },
                      { type: 'value', name: 'ms', splitLine: { show: false } },
                    ],
                    series: [
                      { name: 'QPS', type: 'line', smooth: true, areaStyle: { opacity: 0.16 }, data: d?.qps ?? [] },
                      { name: 'P99', type: 'bar', yAxisIndex: 1, barWidth: 14, data: d?.p99 ?? [] },
                    ],
                  })
                "
              />
            </div>

            <div class="scr-cell" style="grid-column: span 8">
              <ScreenPanel title="全球多活机房态势（点击点位定位）" :status="opsPanelStatus">
                <ScreenMapStage
                  title="多活机房态势"
                  :points="opsPoints"
                  height="100%"
                  @point-click="(pt) => (selectedZone = selectedZone === pt.label ? '全集群总览' : pt.label)"
                />
              </ScreenPanel>
            </div>

            <div class="scr-cell" style="grid-column: span 6">
              <ScreenPanel title="机房 NOC 监控墙" :status="opsPanelStatus">
                <ScreenVideoWall
                  :streams="opsStreams"
                  :layout="4"
                  @stream-click="(s) => ElMessage.info(`切换主监画面：${s.title}`)"
                />
              </ScreenPanel>
            </div>

            <div class="scr-cell" style="grid-column: span 24">
              <ScreenPanel title="实时运行告警事件流（悬停暂停）" :status="opsPanelStatus">
                <ScreenScrollBoard
                  :columns="[
                    { prop: 'level', label: '级别', width: 92, badge: true },
                    { prop: 'node', label: '节点标识', width: 170 },
                    { prop: 'msg', label: '告警事件摘要' },
                    { prop: 'time', label: '触发时间', width: 100, align: 'right' },
                  ]"
                  :data="opsAlerts"
                  :visible-rows="4"
                  @row-click="(r) => ElMessage.warning(`定位告警节点：${r.node}`)"
                />
              </ScreenPanel>
            </div>
          </ScreenGrid>
        </template>
      </ScreenContainer>
    </div>
  </div>
</template>

<style scoped>
.scr-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: #050b18;
  overflow: hidden;
}

.scr-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 8px 14px;
  background-color: #0f172a;
  border-bottom: 1px solid #1e293b;
  color: #cbd5e1;
}

.scr-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.scr-label {
  font-size: 12px;
  color: #94a3b8;
}

.scr-stage {
  flex: 1;
  min-height: 0;
}

/* 兼容线上 @vebk/screen@1.0.0 fit 模式下舞台 flex: 1 压缩问题（源码已修复待发 1.0.1） */
.scr-stage :deep(.vebk-screen-container--fit .vebk-screen-container__stage) {
  flex: none;
}

.scr-cell {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
}
</style>
