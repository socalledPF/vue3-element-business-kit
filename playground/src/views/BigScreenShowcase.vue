<script setup lang="ts">
import { computed, defineComponent, h, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ElButton, ElMessage, ElRadioButton, ElRadioGroup, ElSwitch, ElTag } from 'element-plus'
import type {
  ScreenHeaderVariant,
  ScreenMapPoint,
  ScreenScaleMode,
  ScreenSchema,
  ScreenThemeKey,
  ScreenVideoStream,
  UseScreenDataOptions,
} from '@vebk/screen'
import {
  ScreenChartCard,
  ScreenContainer,
  ScreenGrid,
  ScreenHeader,
  ScreenMapStage,
  ScreenMetricCard,
  ScreenPanel,
  ScreenRankBar,
  ScreenRenderer,
  ScreenScrollBoard,
  ScreenVideoWall,
  registerScreenWidget,
} from '@vebk/screen'
import { createOfflineGeoAdapter } from '@vebk/screen-geo'
import type { GeoStageData } from '@vebk/screen-geo'
import { createAutoVideoAdapter } from '@vebk/screen-video'
import { ScreenDesigner, createDefaultScreenSchema } from '@vebk/screen-designer'

const activeScenario = ref<'bi' | 'ops' | 'ioc' | 'designer'>('bi')
const designerSchema = ref<ScreenSchema>(createDefaultScreenSchema())
const customWidgetRegistered = ref(false)

const HostClusterBeacon = defineComponent({
  name: 'HostClusterBeacon',
  props: {
    title: { type: String, default: '宿主自定义健康灯' },
    cluster: { type: String, default: 'CN-EAST-01' },
  },
  setup(props) {
    return () =>
      h(
        'div',
        {
          style: {
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '6px',
            height: '100%',
            padding: '14px',
            borderRadius: '8px',
            border: '1px solid var(--vebk-screen-border)',
            background: 'var(--vebk-screen-surface)',
          },
          'data-host-beacon': props.cluster,
        },
        [
          h('strong', { style: { fontSize: '14px', color: 'var(--vebk-screen-accent)' } }, props.title),
          h('span', { style: { fontSize: '12px', color: 'var(--vebk-screen-text-muted)' } }, `集群标识：${props.cluster} | 状态：健康`),
        ],
      )
  },
})

function registerDemoCustomWidget() {
  registerScreenWidget('host-cluster-beacon', HostClusterBeacon, {
    label: '宿主自定义健康灯',
    category: 'custom',
    defaultSize: { colSpan: 8, rowSpan: 1 },
    defaultProps: { title: '宿主自定义健康灯', cluster: 'CN-EAST-01' },
  })
  customWidgetRegistered.value = true
  ElMessage.success('已通过 registerScreenWidget() 注册自定义物料，已实时出现在左侧物料库')
}
const screenTheme = ref<ScreenThemeKey>('cyber-dark')
const headerVariant = ref<ScreenHeaderVariant>('tech')
const scaleMode = ref<ScreenScaleMode>('responsive')
const demoMode = ref(false)
const simulateOffline = ref(false)
const opsChartRef = ref<InstanceType<typeof ScreenChartCard>>()
const opsNodeChartRef = ref<InstanceType<typeof ScreenChartCard>>()
const biRendererRef = ref<InstanceType<typeof ScreenRenderer>>()
const opsContainerRef = ref<InstanceType<typeof ScreenContainer>>()
const iocContainerRef = ref<InstanceType<typeof ScreenContainer>>()
const selectedZone = ref('全园区总览')
const useGeoAdapter = ref(false)

const iocGeoData: GeoStageData = {
  points: [
    { id: 'sh', label: '华东数据枢纽', coord: [121.4737, 31.2304], value: '99.8%', severity: 'normal' },
    { id: 'bj', label: '华北算力中心', coord: [116.4074, 39.9042], value: '94.2%', severity: 'warning' },
    { id: 'sz', label: '华南边缘机房', coord: [114.0579, 22.5431], value: '2 告警', severity: 'critical' },
  ],
  lines: [
    { from: [121.4737, 31.2304], to: [116.4074, 39.9042], fromName: '上海', toName: '北京' },
    { from: [121.4737, 31.2304], to: [114.0579, 22.5431], fromName: '上海', toName: '深圳' },
  ],
}

const iocGeoAdapter = createOfflineGeoAdapter({
  initialData: iocGeoData,
  linkageDimension: 'zone',
  badgeText: '@vebk/screen-geo 矢量适配',
  onPointClick: (pt) => handleToggleZone(pt.label),
})

const iocVideoAdapter = createAutoVideoAdapter({
  reconnect: { maxRetries: 3, baseDelayMs: 2000 },
})

const opsPanelStatus = computed<'demo' | 'stale' | 'live'>(() =>
  demoMode.value ? 'demo' : simulateOffline.value ? 'stale' : 'live',
)

watch(activeScenario, () => {
  simulateOffline.value = false
  selectedZone.value = '全园区总览'
})

function handleToggleZone(label: string) {
  selectedZone.value = selectedZone.value === label ? '全园区总览' : label
}

const GRID_ROW_TEMPLATE = 'minmax(112px, auto) minmax(255px, 1fr) minmax(235px, 1fr)'

function enterCurrentFullscreen() {
  if (activeScenario.value === 'bi') {
    void biRendererRef.value?.containerRef?.toggleFullscreen()
  } else if (activeScenario.value === 'ops') {
    void opsContainerRef.value?.toggleFullscreen()
  } else {
    void iocContainerRef.value?.toggleFullscreen()
  }
}

// ======================== Scenario 1: BI Command Center (Full 3-Row Schema JSON Driven) ========================
const biRecentDeals = [
  { customer: '华东智造集团', product: '企业云套件旗舰版', amount: '¥128万', status: '已签约' },
  { customer: '星辰物流科技', product: '供应链协同中台', amount: '¥86万', status: '已回款' },
  { customer: '鹏城金融控股', product: '数据中台 + BI 舱', amount: '¥215万', status: '已签约' },
  { customer: '天府能源集团', product: 'IOC 智慧园区底座', amount: '¥164万', status: '交付中' },
  { customer: '金陵医疗联盟', product: 'AI 业务助手席位', amount: '¥54万', status: '已回款' },
  { customer: '北辰商业地产', product: '多门店经营大屏', amount: '¥92万', status: '已签约' },
  { customer: '海河港务集团', product: '设备物联网监测', amount: '¥148万', status: '交付中' },
]

const biSchema = computed<ScreenSchema>(() => ({
  id: 'pg-bi-cockpit',
  title: '集团经营决策指挥舱',
  subtitle: 'Schema JSON 驱动完整三行大屏 + 排行点击下钻全图联动 + 3 套主题无缝切换',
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
    // Row 1: 4 core KPI metric cards
    {
      id: 'bi-gmv',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '今日实时 GMV',
        value: 4628500,
        prefix: '¥',
        trend: 16.4,
        trendLabel: '环比昨日同步增长 | 目标进度 88.2%',
        tileMode: true,
      },
    },
    {
      id: 'bi-orders',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '累计成交订单',
        value: 18426,
        unit: '笔',
        trend: 11.2,
        trendLabel: '大客户复购占比 64.5%',
        sparkline: [1120, 1280, 1410, 1380, 1620, 1790, 1940],
      },
    },
    {
      id: 'bi-margin',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '综合毛利率',
        value: 38.6,
        decimals: 1,
        suffix: '%',
        trend: 2.3,
        trendLabel: 'SaaS 订阅毛利达 71.4%',
        severity: 'success',
        sparkline: [34.2, 35.1, 36.4, 37.0, 37.9, 38.6],
      },
    },
    {
      id: 'bi-refund',
      type: 'metric-card',
      grid: { colSpan: 6 },
      props: {
        title: '异常退单率',
        value: 0.84,
        decimals: 2,
        suffix: '%',
        trend: -4.1,
        trendLabel: '连续 4 周低于 1% 红线',
        reverseTrendColor: true,
        severity: 'warning',
        sparkline: [1.42, 1.28, 1.15, 1.04, 0.92, 0.84],
      },
    },

    // Row 2: 3-column command center (Pie + Main Trend + Drill-down Rank)
    {
      id: 'bi-mix',
      type: 'chart-card',
      title: '业务线营收结构占比',
      grid: { colSpan: 7 },
      dataSourceKey: 'biRevenue',
      props: {
        height: '100%',
        buildOption: (payload: { mix?: Array<{ name: string; value: number }> } | undefined) => ({
          tooltip: { trigger: 'item', formatter: '{b}: {c}万 ({d}%)' },
          legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
          series: [
            {
              type: 'pie',
              radius: ['46%', '72%'],
              center: ['50%', '43%'],
              label: { show: false },
              itemStyle: { borderRadius: 5 },
              data: payload?.mix ?? [
                { name: '企业云套件', value: 420 },
                { name: '数据中台', value: 290 },
                { name: '供应链协同', value: 210 },
                { name: 'AI 业务助手', value: 160 },
              ],
            },
          ],
        }),
      },
    },
    {
      id: 'bi-trend',
      type: 'chart-card',
      title: '区域月度营收与回款趋势（响应下钻）',
      grid: { colSpan: 10 },
      dataSourceKey: 'biRevenue',
      props: {
        height: '100%',
        linkageDimension: 'month',
        buildOption: (
          payload:
            | { regionLabel: string; months: string[]; revenue: number[]; cash: number[] }
            | undefined,
        ) => ({
          title: {
            text: payload?.regionLabel ? `当前维度：${payload.regionLabel}` : '当前维度：全集团',
            left: 8,
            top: 0,
            textStyle: { fontSize: 12, fontWeight: 500 },
          },
          tooltip: { trigger: 'axis' },
          legend: { right: 8, top: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 11 } },
          grid: { left: 46, right: 18, top: 34, bottom: 26 },
          xAxis: {
            type: 'category',
            data: payload?.months ?? ['1月', '2月', '3月', '4月', '5月', '6月'],
          },
          yAxis: { type: 'value' },
          series: [
            {
              name: '营收 (万)',
              type: 'bar',
              barWidth: 18,
              itemStyle: { borderRadius: [4, 4, 0, 0] },
              data: payload?.revenue ?? [210, 245, 270, 290, 325, 368],
            },
            {
              name: '回款 (万)',
              type: 'line',
              smooth: true,
              data: payload?.cash ?? [180, 215, 248, 266, 298, 342],
            },
          ],
        }),
      },
    },
    {
      id: 'bi-rank',
      type: 'rank-bar',
      title: '各大区业绩排行（点击下钻）',
      grid: { colSpan: 7 },
      props: {
        unit: '万元',
        linkageDimension: 'region',
        items: [
          { id: 'east', label: '华东大区', value: 1680, extra: '+18%' },
          { id: 'south', label: '华南大区', value: 1320, extra: '+14%' },
          { id: 'north', label: '华北大区', value: 980, extra: '+9%' },
          { id: 'west', label: '西南大区', value: 740, extra: '+12%' },
          { id: 'central', label: '华中大区', value: 520, extra: '+7%' },
        ],
      },
    },

    // Row 3: 3-column bottom analytics (Channel Comparison + Live Deals Scroll + Target Gauge)
    {
      id: 'bi-channel',
      type: 'chart-card',
      title: '获客渠道转化贡献对比',
      grid: { colSpan: 8 },
      dataSourceKey: 'biRevenue',
      props: {
        height: '100%',
        buildOption: (payload: { channels?: number[] } | undefined) => ({
          tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
          grid: { left: 68, right: 24, top: 14, bottom: 24 },
          xAxis: { type: 'value' },
          yAxis: {
            type: 'category',
            data: ['直销大客', '生态伙伴', '线上自助', '老客增购'],
          },
          series: [
            {
              name: '贡献额 (万)',
              type: 'bar',
              barWidth: 14,
              itemStyle: { borderRadius: [0, 6, 6, 0] },
              data: payload?.channels ?? [520, 380, 240, 410],
            },
          ],
        }),
      },
    },
    {
      id: 'bi-deals',
      type: 'scroll-board',
      title: '大客户实时签约动态（悬停暂停）',
      grid: { colSpan: 9 },
      props: {
        visibleRows: 5,
        rowHeight: 36,
        columns: [
          { prop: 'customer', label: '签约客户', width: 122 },
          { prop: 'product', label: '采购方案' },
          { prop: 'amount', label: '合同额', width: 72, align: 'right' },
          { prop: 'status', label: '状态', width: 68, badge: true, align: 'center' },
        ],
        data: biRecentDeals,
      },
    },
    {
      id: 'bi-gauge',
      type: 'chart-card',
      title: '年度业绩目标达成率',
      grid: { colSpan: 7 },
      dataSourceKey: 'biRevenue',
      props: {
        height: '100%',
        buildOption: (payload: { attainment?: number; regionLabel?: string } | undefined) => ({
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
              data: [
                {
                  value: payload?.attainment ?? 88.2,
                  name: payload?.regionLabel ?? '全集团',
                },
              ],
            },
          ],
        }),
      },
    },
  ],
}))

const REGION_FACTOR: Record<string, { label: string; factor: number; attainment: number }> = {
  east: { label: '华东大区', factor: 1.35, attainment: 104.5 },
  south: { label: '华南大区', factor: 1.15, attainment: 96.2 },
  north: { label: '华北大区', factor: 0.92, attainment: 84.8 },
  west: { label: '西南大区', factor: 0.78, attainment: 79.4 },
  central: { label: '华中大区', factor: 0.65, attainment: 73.1 },
}

const biDataSources: Record<string, UseScreenDataOptions> = {
  biRevenue: {
    watchLinkageKeys: ['region'],
    fetcher: async (params) => {
      const hit = REGION_FACTOR[String(params.region ?? '')]
      const factor = hit?.factor ?? 1
      return {
        regionLabel: hit?.label ?? '全集团',
        attainment: hit?.attainment ?? 88.2,
        months: ['1月', '2月', '3月', '4月', '5月', '6月'],
        revenue: [210, 245, 270, 290, 325, 368].map((v) => Math.round(v * factor)),
        cash: [180, 215, 248, 266, 298, 342].map((v) => Math.round(v * factor)),
        mix: [
          { name: '企业云套件', value: Math.round(420 * factor) },
          { name: '数据中台', value: Math.round(290 * factor) },
          { name: '供应链协同', value: Math.round(210 * factor) },
          { name: 'AI 业务助手', value: Math.round(160 * factor) },
        ],
        channels: [520, 380, 240, 410].map((v) => Math.round(v * factor)),
      }
    },
    mockData: {
      regionLabel: '汇报演示兜底数据',
      attainment: 98.6,
      months: ['1月', '2月', '3月', '4月', '5月', '6月'],
      revenue: [260, 290, 320, 355, 390, 430],
      cash: [240, 268, 302, 330, 365, 405],
      mix: [
        { name: '企业云套件', value: 480 },
        { name: '数据中台', value: 340 },
        { name: '供应链协同', value: 250 },
        { name: 'AI 业务助手', value: 210 },
      ],
      channels: [610, 440, 290, 470],
    },
  },
}

// ======================== Scenario 2: 7x24 Ops Monitoring (Full 3-Row Pro-Code) ========================
const opsAlerts = [
  { level: 'P1 严重', service: 'order-gateway-hz', message: 'P99 响应时间突破 420ms 阈值', time: '08:52:14' },
  { level: 'P2 告警', service: 'redis-cluster-03', message: '内存水位达 84%，触发自动扩容预检', time: '08:51:40' },
  { level: 'P3 正常', service: 'billing-worker', message: '批次对账任务 100% 完成，耗时 4.2s', time: '08:50:19' },
  { level: 'P2 告警', service: 'mq-broker-sh', message: '消费组 lag 达 1,820 条', time: '08:49:02' },
  { level: 'P3 正常', service: 'auth-sso-edge', message: '证书自动续期校验通过', time: '08:47:55' },
  { level: 'P1 严重', service: 'pay-channel-02', message: '上游银行通道抖动，已自动切至备链路', time: '08:46:31' },
  { level: 'P3 正常', service: 'search-es-node4', message: '索引分片均衡完成', time: '08:45:12' },
]

const opsSlowServices = [
  { id: 'svc-1', label: 'order-settlement-api', value: 418, extra: 'P99' },
  { id: 'svc-2', label: 'risk-anti-fraud-rpc', value: 326, extra: 'P99' },
  { id: 'svc-3', label: 'inventory-lock-core', value: 245, extra: 'P99' },
  { id: 'svc-4', label: 'report-export-worker', value: 189, extra: 'P99' },
  { id: 'svc-5', label: 'sso-token-verify', value: 74, extra: 'P99' },
]

const opsDataSource: UseScreenDataOptions<{
  times: string[]
  qps: number[]
  latency: number[]
  cpu: number[]
  mem: number[]
}> = {
  pollInterval: 15000,
  fetcher: async () => {
    if (simulateOffline.value) {
      throw new Error('模拟链路中断')
    }
    const jitter = Math.round(Math.random() * 1800)
    return {
      times: ['08:00', '08:10', '08:20', '08:30', '08:40', '08:50'],
      qps: [41200, 43800, 46500, 44900, 48100, 49200 + jitter],
      latency: [28, 31, 35, 30, 34, 32],
      cpu: [58, 72, 64, 49],
      mem: [68, 84, 71, 61],
    }
  },
  mockData: {
    times: ['08:00', '08:10', '08:20', '08:30', '08:40', '08:50'],
    qps: [45000, 46800, 49200, 51000, 52600, 54000],
    latency: [22, 24, 25, 23, 21, 22],
    cpu: [52, 61, 55, 44],
    mem: [62, 74, 65, 58],
  },
}

const opsRadarOption = {
  tooltip: {},
  radar: {
    radius: '64%',
    indicator: [
      { name: '吞吐余量', max: 100 },
      { name: '时延稳定', max: 100 },
      { name: '零错率', max: 100 },
      { name: '弹性扩容', max: 100 },
      { name: '异地容灾', max: 100 },
    ],
  },
  series: [
    {
      type: 'radar',
      areaStyle: { opacity: 0.22 },
      data: [{ value: [92, 88, 99, 86, 95], name: '生产集群健康指数' }],
    },
  ],
}

async function handleToggleOffline(val: string | number | boolean) {
  simulateOffline.value = Boolean(val)
  await Promise.all([opsChartRef.value?.refresh(), opsNodeChartRef.value?.refresh()])
}

// ======================== Scenario 3: IOC Smart Park (Full 3-Row GIS/Video/Telemetry) ========================
const iocPoints: ScreenMapPoint[] = [
  { id: 'zone-a', label: 'A 栋研发总部', x: 24, y: 30, value: '在线 142', severity: 'normal' },
  { id: 'zone-b', label: 'B 栋数据中心', x: 52, y: 44, value: 'PUE 1.24', severity: 'warning' },
  { id: 'zone-c', label: '东门智慧闸口', x: 76, y: 26, value: '通行顺畅', severity: 'success' },
  { id: 'zone-d', label: '配电储能站', x: 66, y: 74, value: '告警 1', severity: 'danger' },
  { id: 'zone-e', label: 'C 栋会议展示厅', x: 26, y: 72, value: '访客 86', severity: 'normal' },
  { id: 'zone-f', label: '光伏屋顶阵列', x: 78, y: 56, value: '发电 420kW', severity: 'success' },
]

const iocBuildingEnergy = [
  { id: 'zone-b', label: 'B 栋数据中心', value: 6820, extra: 'PUE 1.24' },
  { id: 'zone-a', label: 'A 栋研发总部', value: 4910, extra: '-4.2%' },
  { id: 'zone-e', label: 'C 栋会议展示厅', value: 3120, extra: '-1.8%' },
  { id: 'zone-d', label: '配电储能站', value: 2180, extra: '峰谷套利' },
  { id: 'zone-c', label: '东门智慧闸口', value: 1390, extra: '正常' },
]

const iocStreams: ScreenVideoStream[] = [
  { id: 'cam-1', title: 'CAM-01 东门主通道', status: 'online', location: '东门入口' },
  { id: 'cam-2', title: 'CAM-02 数据中心冷通道', status: 'online', location: 'B 栋 3F' },
  { id: 'cam-3', title: 'CAM-03 地下车库 B2', status: 'reconnecting', location: 'B2 西区' },
  { id: 'cam-4', title: 'CAM-04 储能配电室', status: 'offline', location: '能源站 1F' },
  { id: 'cam-5', title: 'CAM-05 A 栋大堂闸机', status: 'online', location: 'A 栋 1F' },
  { id: 'cam-6', title: 'CAM-06 屋顶光伏阵列', status: 'online', location: 'B 栋屋面' },
  { id: 'cam-7', title: 'CAM-07 访客接待中庭', status: 'online', location: 'C 栋 1F' },
  { id: 'cam-8', title: 'CAM-08 消防水泵房', status: 'online', location: 'B1 设备层' },
  { id: 'cam-9', title: 'CAM-09 西侧周界围栏', status: 'online', location: '西门周界' },
]

const iocSecurityEvents = [
  { level: 'P1 严重', zone: '配电储能站', event: '2 号逆变器温度偏高 (68℃)', time: '09:12:08' },
  { level: 'P2 告警', zone: '地下车库 B2', event: 'CAM-03 弱网抖动自动重连', time: '09:10:42' },
  { level: 'P3 正常', zone: '东门智慧闸口', event: '早高峰通行效率 46 车/分', time: '09:08:15' },
  { level: 'P3 正常', zone: 'B 栋数据中心', event: '冷冻水供回水温差稳定 4.8℃', time: '09:05:31' },
  { level: 'P2 告警', zone: 'C 栋展示厅', event: '会议室 302 人员超额提醒', time: '09:03:19' },
  { level: 'P3 正常', zone: '光伏屋顶阵列', event: '实时绿电替代率达 28.4%', time: '09:00:00' },
]

const iocEnergyOption = {
  tooltip: { trigger: 'axis' },
  legend: { right: 8, top: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 11 } },
  grid: { left: 44, right: 16, top: 30, bottom: 24 },
  xAxis: { type: 'category', data: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00'] },
  yAxis: { type: 'value' },
  series: [
    { name: '总负荷 (kW)', type: 'line', smooth: true, areaStyle: { opacity: 0.16 }, data: [620, 580, 1480, 1920, 1760, 1140] },
    { name: '光伏发电 (kW)', type: 'line', smooth: true, areaStyle: { opacity: 0.16 }, data: [0, 0, 210, 480, 390, 40] },
  ],
}

const iocDevicePieOption = {
  tooltip: { trigger: 'item', formatter: '{b}: {c} 台 ({d}%)' },
  legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11 } },
  series: [
    {
      type: 'pie',
      radius: ['46%', '72%'],
      center: ['50%', '42%'],
      label: { show: false },
      itemStyle: { borderRadius: 4 },
      data: [
        { name: '暖通空调', value: 320 },
        { name: '智能照明', value: 640 },
        { name: '门禁道闸', value: 185 },
        { name: '视频安防', value: 240 },
        { name: '能耗电表', value: 410 },
      ],
    },
  ],
}
</script>

<template>
  <div class="pg-screen-wrap">
    <div class="pg-screen-bar">
      <div class="pg-screen-bar-group">
        <span class="pg-screen-label">样板场景</span>
        <ElRadioGroup v-model="activeScenario" size="small">
          <ElRadioButton value="bi">BI 指挥舱 (Schema JSON)</ElRadioButton>
          <ElRadioButton value="ops">7×24 运维监控 (Pro-Code)</ElRadioButton>
          <ElRadioButton value="ioc">IOC 智慧园区 (地图+视频)</ElRadioButton>
          <ElRadioButton value="designer">低代码编排器 (Studio)</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div v-if="activeScenario === 'designer'" class="pg-screen-bar-group">
        <ElButton
          size="small"
          type="warning"
          plain
          data-pg-register-custom-widget
          @click="registerDemoCustomWidget"
        >
          {{ customWidgetRegistered ? '已注册宿主组件 (可重复触发)' : '动态注册宿主自定义物料' }}
        </ElButton>
      </div>

      <div class="pg-screen-bar-group">
        <span class="pg-screen-label">大屏主题</span>
        <ElRadioGroup v-model="screenTheme" size="small">
          <ElRadioButton value="cyber-dark">科技深海</ElRadioButton>
          <ElRadioButton value="ops-graphite">运维石墨</ElRadioButton>
          <ElRadioButton value="executive-light">政企亮色</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="pg-screen-bar-group">
        <span class="pg-screen-label">顶栏边框</span>
        <ElRadioGroup v-model="headerVariant" size="small">
          <ElRadioButton value="tech">冠顶科技</ElRadioButton>
          <ElRadioButton value="bordered">全景边框</ElRadioButton>
          <ElRadioButton value="minimal">极简底线</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="pg-screen-bar-group">
        <span class="pg-screen-label">适配模式</span>
        <ElRadioGroup v-model="scaleMode" size="small">
          <ElRadioButton value="responsive">流式满屏</ElRadioButton>
          <ElRadioButton value="fit">等比缩放 (fit)</ElRadioButton>
          <ElRadioButton value="fill">铺满拉伸 (fill)</ElRadioButton>
        </ElRadioGroup>
      </div>

      <div class="pg-screen-bar-group">
        <span class="pg-screen-label">汇报演示态</span>
        <ElSwitch v-model="demoMode" size="small" />
      </div>

      <div v-if="activeScenario === 'ops'" class="pg-screen-bar-group">
        <span class="pg-screen-label">模拟断网保底</span>
        <ElSwitch :model-value="simulateOffline" size="small" @update:model-value="handleToggleOffline" />
      </div>

      <div v-if="activeScenario !== 'designer'" class="pg-screen-bar-group pg-screen-bar-right">
        <ElButton type="primary" size="small" @click="enterCurrentFullscreen">
          全屏满屏放映
        </ElButton>
      </div>
    </div>

    <!-- Scenario 4: @vebk/screen-designer Visual Low-Code Studio -->
    <ScreenDesigner
      v-if="activeScenario === 'designer'"
      v-model="designerSchema"
      :echarts="echarts"
      height="calc(100vh - 185px)"
    />

    <!-- Scenario 1: Full 3-Row Schema JSON Driven BI Cockpit -->
    <ScreenRenderer
      v-else-if="activeScenario === 'bi'"
      ref="biRendererRef"
      :schema="biSchema"
      :data-sources="biDataSources"
      :echarts="echarts"
      :demo-mode="demoMode"
      height="calc(100vh - 185px)"
    >
      <template #header-left="{ linkage }">
        <ElTag size="small" effect="dark" type="info">
          筛选维度：{{ REGION_FACTOR[String(linkage.filters.region ?? '')]?.label || '全集团' }}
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

    <!-- Scenario 2: Full 3-Row Pro-Code 7x24 Ops Monitoring Screen -->
    <ScreenContainer
      v-else-if="activeScenario === 'ops'"
      ref="opsContainerRef"
      :theme="screenTheme"
      :mode="scaleMode"
      :design-width="1920"
      :design-height="1080"
      :demo-mode="demoMode"
      height="calc(100vh - 185px)"
    >
      <template #default="{ toggleFullscreen }">
        <ScreenHeader
          title="生产集群 7×24 运行监控大屏"
          subtitle="断网自动保留末次有效数据并点亮「数据延迟」状态灯，绝不白屏打断挂屏"
          :variant="headerVariant"
          @fullscreen="toggleFullscreen"
        >
          <template #left>
            <ElTag
              :type="demoMode ? 'info' : simulateOffline ? 'warning' : 'success'"
              size="small"
              effect="dark"
            >
              {{ demoMode ? '汇报演示兜底中' : simulateOffline ? '链路模拟中断中' : '实时链路健康' }}
            </ElTag>
          </template>
        </ScreenHeader>

        <ScreenGrid :columns="24" :gap="14" :row-template="GRID_ROW_TEMPLATE">
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenMetricCard
              title="集群实时 QPS"
              :value="49860"
              unit="req/s"
              :trend="7.8"
              trend-label="峰值容量余量 42%"
              severity="success"
              :sparkline="[38, 41, 44, 43, 47, 50]"
            />
          </div>
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenMetricCard
              title="核心接口 P99"
              :value="34.2"
              :decimals="1"
              unit="ms"
              :trend="-6.4"
              trend-label="SLA 目标 <= 50ms"
              reverse-trend-color
              :sparkline="[42, 39, 38, 36, 35, 34]"
            />
          </div>
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenMetricCard
              title="在线微服务实例"
              :value="386"
              unit="个"
              :trend="1.2"
              trend-label="华东/华南/华北 3 活机房"
              :sparkline="[372, 376, 380, 382, 384, 386]"
            />
          </div>
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenMetricCard
              title="未闭环严重告警"
              :value="2"
              unit="条"
              :trend="12.5"
              trend-label="平均 MTTR 6.4 分钟"
              reverse-trend-color
              severity="danger"
            />
          </div>

          <div class="pg-screen-cell" style="grid-column: span 14">
            <ScreenChartCard
              ref="opsChartRef"
              title="网关吞吐量与响应延迟实时趋势"
              :data-source="opsDataSource"
              :echarts="echarts"
              height="100%"
              :build-option="
                (d) => ({
                  tooltip: { trigger: 'axis' },
                  legend: { right: 8, top: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 11 } },
                  grid: { left: 52, right: 44, top: 28, bottom: 26 },
                  xAxis: { type: 'category', data: d?.times ?? [] },
                  yAxis: [
                    { type: 'value', name: 'QPS' },
                    { type: 'value', name: 'ms', splitLine: { show: false } },
                  ],
                  series: [
                    { name: 'QPS', type: 'line', smooth: true, areaStyle: { opacity: 0.16 }, data: d?.qps ?? [] },
                    { name: 'P99 (ms)', type: 'bar', yAxisIndex: 1, barWidth: 14, data: d?.latency ?? [] },
                  ],
                })
              "
            />
          </div>

          <div class="pg-screen-cell" style="grid-column: span 10">
            <ScreenPanel title="实时告警事件流（悬停暂停）" :status="opsPanelStatus">
              <ScreenScrollBoard
                :columns="[
                  { prop: 'level', label: '级别', width: 78, badge: true },
                  { prop: 'service', label: '服务节点', width: 132 },
                  { prop: 'message', label: '事件摘要' },
                  { prop: 'time', label: '时间', width: 72, align: 'right' },
                ]"
                :data="opsAlerts"
                :visible-rows="5"
                @row-click="(row) => ElMessage.warning(`定位告警节点：${row.service}`)"
              />
            </ScreenPanel>
          </div>

          <!-- Row 3: Regional Watermarks + Slow Services Top 5 + Cluster Health Radar -->
          <div class="pg-screen-cell" style="grid-column: span 9">
            <ScreenChartCard
              ref="opsNodeChartRef"
              title="多机房 CPU 与内存水位分布"
              :data-source="opsDataSource"
              :echarts="echarts"
              height="100%"
              :build-option="
                (d) => ({
                  tooltip: { trigger: 'axis' },
                  legend: { right: 8, top: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 11 } },
                  grid: { left: 40, right: 16, top: 28, bottom: 24 },
                  xAxis: { type: 'category', data: ['华东 AZ-1', '华东 AZ-2', '华南 AZ-1', '华北灾备'] },
                  yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
                  series: [
                    { name: 'CPU %', type: 'bar', barWidth: 14, data: d?.cpu ?? [58, 72, 64, 49] },
                    { name: '内存 %', type: 'bar', barWidth: 14, data: d?.mem ?? [68, 84, 71, 61] },
                  ],
                })
              "
            />
          </div>

          <div class="pg-screen-cell" style="grid-column: span 8">
            <ScreenPanel title="核心服务 P99 延迟 Top 5" :status="opsPanelStatus">
              <ScreenRankBar
                :items="opsSlowServices"
                unit="ms"
                @select="(item) => ElMessage.info(`查看链路追踪：${item.label}`)"
              />
            </ScreenPanel>
          </div>

          <div class="pg-screen-cell" style="grid-column: span 7">
            <ScreenChartCard
              title="生产集群高可用健康度雷达"
              :option="opsRadarOption"
              :echarts="echarts"
              height="100%"
            />
          </div>
        </ScreenGrid>
      </template>
    </ScreenContainer>

    <!-- Scenario 3: Full 3-Row IOC Smart Park (GIS/3D Stage + 9-Ch Video Wall + Telemetry) -->
    <ScreenContainer
      v-else
      ref="iocContainerRef"
      :theme="screenTheme"
      :mode="scaleMode"
      :design-width="1920"
      :design-height="1080"
      :demo-mode="demoMode"
      height="calc(100vh - 185px)"
    >
      <template #default="{ toggleFullscreen }">
        <ScreenHeader
          title="IOC 智慧园区综合运营中心"
          subtitle="GIS / 3D 零重依赖适配协议 + 9 路多宫格安防视频墙 + 点位下钻联动"
          :variant="headerVariant"
          @fullscreen="toggleFullscreen"
        >
          <template #left>
            <ElTag size="small" effect="dark" type="primary">当前聚焦：{{ selectedZone }}</ElTag>
          </template>
        </ScreenHeader>

        <ScreenGrid :columns="24" :gap="14" :row-template="GRID_ROW_TEMPLATE">
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenMetricCard
              title="园区实时在园人数"
              :value="3482"
              unit="人"
              :trend="5.6"
              trend-label="访客预约 214 人"
              tile-mode
            />
          </div>
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenMetricCard
              title="今日综合能耗"
              :value="18420"
              unit="kWh"
              :trend="-3.2"
              trend-label="绿电光伏替代 28.4%"
              reverse-trend-color
              severity="success"
              :sparkline="[210, 198, 192, 189, 186, 184]"
            />
          </div>
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenMetricCard
              title="IoT 终端在线率"
              :value="99.4"
              :decimals="1"
              suffix="%"
              :trend="0.3"
              trend-label="接入设备 1,795 台"
              :sparkline="[98.8, 99.0, 99.1, 99.2, 99.3, 99.4]"
            />
          </div>
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenMetricCard
              title="安防待处置事件"
              :value="2"
              unit="件"
              :trend="-33.3"
              trend-label="值守巡检班组 4 组在线"
              reverse-trend-color
              severity="warning"
            />
          </div>

          <!-- Row 2: Building Energy Rank + Center Map Stage + 9-Channel Video Wall -->
          <div class="pg-screen-cell" style="grid-column: span 6">
            <ScreenPanel title="楼宇实时能耗排行（点击定位）" :status="demoMode ? 'demo' : 'live'">
              <ScreenRankBar
                :items="iocBuildingEnergy"
                unit="kWh"
                linkage-dimension="zone"
                @select="(item) => handleToggleZone(item.label)"
              />
            </ScreenPanel>
          </div>

          <div class="pg-screen-cell" style="grid-column: span 11">
            <ScreenPanel title="园区数字孪生与设备态势舞台（点击点位下钻）" :status="demoMode ? 'demo' : 'live'">
              <template #extra>
                <ElSwitch
                  v-model="useGeoAdapter"
                  size="small"
                  active-text="@vebk/screen-geo 矢量"
                />
              </template>
              <ScreenMapStage
                title="园区设备点位态势"
                :adapter="useGeoAdapter ? iocGeoAdapter : undefined"
                :data="useGeoAdapter ? iocGeoData : undefined"
                :points="iocPoints"
                height="100%"
                linkage-dimension="zone"
                @point-click="(pt) => handleToggleZone(pt.label)"
              >
                <template #legend>支持通过 @vebk/screen-geo 注入高德 / MapLibre / ECharts Geo / 离线矢量引擎</template>
              </ScreenMapStage>
            </ScreenPanel>
          </div>

          <div class="pg-screen-cell" style="grid-column: span 7">
            <ScreenPanel title="安防多宫格视频墙（1/4/9 路）" status="live">
              <ScreenVideoWall
                :streams="iocStreams"
                :adapter="iocVideoAdapter"
                :layout="4"
                @stream-click="(s) => ElMessage.info(`切换主画面：${s.title}`)"
              />
            </ScreenPanel>
          </div>

          <!-- Row 3: 24h Energy Curve + Security Events Scroll + IoT Device Distribution -->
          <div class="pg-screen-cell" style="grid-column: span 9">
            <ScreenChartCard
              title="24 小时分时负荷与光伏发电曲线"
              :option="iocEnergyOption"
              :echarts="echarts"
              height="100%"
            />
          </div>

          <div class="pg-screen-cell" style="grid-column: span 8">
            <ScreenPanel title="安防与消防实时事件流（悬停暂停）" status="live">
              <ScreenScrollBoard
                :columns="[
                  { prop: 'level', label: '级别', width: 72, badge: true },
                  { prop: 'zone', label: '区域', width: 96 },
                  { prop: 'event', label: '告警详情' },
                  { prop: 'time', label: '时间', width: 68, align: 'right' },
                ]"
                :data="iocSecurityEvents"
                :visible-rows="4"
                @row-click="(row) => (selectedZone = row.zone)"
              />
            </ScreenPanel>
          </div>

          <div class="pg-screen-cell" style="grid-column: span 7">
            <ScreenChartCard
              title="IoT 终端分类在线分布"
              :option="iocDevicePieOption"
              :echarts="echarts"
              height="100%"
            />
          </div>
        </ScreenGrid>
      </template>
    </ScreenContainer>
  </div>
</template>

<style scoped>
.pg-screen-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pg-screen-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
}

.pg-screen-bar-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.pg-screen-bar-right {
  margin-left: auto;
}

.pg-screen-cell {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
}

.pg-screen-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
