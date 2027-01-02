<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElButton, ElCard, ElEmpty, ElMessage, ElProgress, ElTag } from 'element-plus'
import {
  Box,
  Camera,
  Cpu,
  DataAnalysis,
  Download,
  Grid,
  Monitor,
  Refresh,
  UserFilled,
} from '@element-plus/icons-vue'
import type { ProChart } from '@vebk/charts'
import type { ProTimelineItem } from '@vebk/ui'
import { getServerInfo } from '@/api/monitor'
import { listCabinets, listInspectors, listPhotos } from '@/api/vending'
import { useThemeSingleton } from '@/composables/useThemeSingleton'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import type { ServerInfo } from '@/types/monitor'
import type { Cabinet, Inspector, Photo } from '@/types/vending'
import { resolveAssetUrl } from '@/utils/asset'

const router = useRouter()
const authStore = useAuthStore()
const appStore = useAppStore()
const dictStore = useDictStore()
const { primaryColor } = useThemeSingleton()

const loading = ref(false)
const cabinets = ref<Cabinet[]>([])
const cabinetTotal = ref(0)
const photos = ref<Photo[]>([])
const photoTotal = ref(0)
const inspectors = ref<Inspector[]>([])
const inspectorTotal = ref(0)
const serverInfo = ref<ServerInfo | null>(null)
const lastUpdated = ref('')

const areaChartRef = ref<InstanceType<typeof ProChart>>()
const statusChartRef = ref<InstanceType<typeof ProChart>>()

const canViewInspectors = computed(() => authStore.can('vending:inspector:list'))
const canViewServer = computed(() => authStore.can('monitor:server:list'))

const activeCabinetCount = computed(
  () => cabinets.value.filter((item) => item.status === '0').length,
)
const activeCabinetRate = computed(() =>
  cabinets.value.length > 0
    ? Number(((activeCabinetCount.value / cabinets.value.length) * 100).toFixed(1))
    : 0,
)

const pendingPhotoCount = computed(
  () => photos.value.filter((item) => item.reviewStatus === '0').length,
)
const approvedPhotoCount = computed(
  () => photos.value.filter((item) => item.reviewStatus === '1').length,
)
const rejectedPhotoCount = computed(
  () => photos.value.filter((item) => item.reviewStatus === '2').length,
)

const avgFillRate = computed(() => {
  if (photos.value.length === 0) return 0
  const sum = photos.value.reduce((acc, item) => acc + Number(item.fillRate || 0), 0)
  return Number((sum / photos.value.length).toFixed(1))
})

const avgConfidence = computed(() => {
  if (photos.value.length === 0) return 0
  const sum = photos.value.reduce((acc, item) => acc + Number(item.confidence || 0), 0)
  return Number((sum / photos.value.length).toFixed(1))
})

const areaAggregation = computed(() => {
  const areaMap = new Map<
    string,
    { cabinetCount: number; activeCount: number; slotSum: number; fillRates: number[] }
  >()

  const cabinetAreaByCode = new Map<string, string>()

  for (const cab of cabinets.value) {
    const area = cab.areaName || '未分区'
    cabinetAreaByCode.set(cab.cabinetCode, area)
    const entry = areaMap.get(area) ?? {
      cabinetCount: 0,
      activeCount: 0,
      slotSum: 0,
      fillRates: [],
    }
    entry.cabinetCount += 1
    if (cab.status === '0') entry.activeCount += 1
    entry.slotSum += Number(cab.slotCount || 0)
    areaMap.set(area, entry)
  }

  for (const photo of photos.value) {
    const area = cabinetAreaByCode.get(photo.cabinetCode)
    if (!area) continue
    const entry = areaMap.get(area)
    if (entry) {
      entry.fillRates.push(Number(photo.fillRate || 0))
    }
  }

  return Array.from(areaMap.entries()).map(([area, stats]) => ({
    area,
    cabinetCount: stats.cabinetCount,
    activeCount: stats.activeCount,
    avgFillRate:
      stats.fillRates.length > 0
        ? Number(
            (
              stats.fillRates.reduce((acc, val) => acc + val, 0) / stats.fillRates.length
            ).toFixed(1),
          )
        : 0,
  }))
})

const fillRateSparkline = computed(() =>
  photos.value
    .slice(0, 14)
    .reverse()
    .map((item) => Number(item.fillRate || 0)),
)

const confidenceSparkline = computed(() =>
  photos.value
    .slice(0, 14)
    .reverse()
    .map((item) => Number(item.confidence || 0)),
)

const areaCabinetSparkline = computed(() => areaAggregation.value.map((item) => item.cabinetCount))

const areaChartOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  legend: { top: 0, right: 0 },
  grid: { left: 48, right: 52, top: 38, bottom: 28 },
  xAxis: {
    type: 'category',
    data: areaAggregation.value.map((item) => item.area),
  },
  yAxis: [
    { type: 'value', name: '货柜数(台)', minInterval: 1 },
    { type: 'value', name: '平均满载率(%)', min: 0, max: 100 },
  ],
  series: [
    {
      name: '货柜数量',
      type: 'bar',
      barWidth: 26,
      itemStyle: { color: primaryColor.value, borderRadius: [5, 5, 0, 0] },
      data: areaAggregation.value.map((item) => item.cabinetCount),
    },
    {
      name: '平均满载率',
      type: 'line',
      yAxisIndex: 1,
      smooth: true,
      itemStyle: { color: '#0f9d58' },
      data: areaAggregation.value.map((item) => item.avgFillRate),
    },
  ],
}))

const statusChartOption = computed(() => {
  const typeCounts = new Map<string, number>()
  for (const cab of cabinets.value) {
    const label = dictStore.getDictLabel('vd_cabinet_type', cab.cabinetType, `类型${cab.cabinetType}`)
    typeCounts.set(label, (typeCounts.get(label) ?? 0) + 1)
  }

  return {
    tooltip: { trigger: 'item', formatter: '{a}<br/>{b}: {c} ({d}%)' },
    legend: { bottom: 0 },
    series: [
      {
        name: '照片审核状态',
        type: 'pie',
        radius: ['0%', '36%'],
        center: ['50%', '43%'],
        label: { show: false },
        data: [
          { value: pendingPhotoCount.value, name: '待审核', itemStyle: { color: '#d97706' } },
          { value: approvedPhotoCount.value, name: '已通过', itemStyle: { color: '#0f9d58' } },
          { value: rejectedPhotoCount.value, name: '已驳回', itemStyle: { color: '#dc2626' } },
        ],
      },
      {
        name: '货柜类型分布',
        type: 'pie',
        radius: ['50%', '68%'],
        center: ['50%', '43%'],
        itemStyle: { borderRadius: 4 },
        label: { fontSize: 12 },
        data: Array.from(typeCounts.entries()).map(([name, value], idx) => ({
          name,
          value,
          itemStyle: {
            color: [primaryColor.value, '#0891b2', '#6366f1', '#14b8a6'][idx % 4],
          },
        })),
      },
    ],
  }
})

const photoTimelineItems = computed<ProTimelineItem[]>(() =>
  photos.value.slice(0, 8).map((photo) => {
    const statusMap: Record<string, ProTimelineItem['status']> = {
      '0': 'pending',
      '1': 'approved',
      '2': 'rejected',
    }
    const statusLabel = dictStore.getDictLabel('vd_review_status', photo.reviewStatus)
    return {
      id: photo.photoId,
      title: `货柜 ${photo.cabinetCode} 陈列抓拍 #${photo.photoId}`,
      description: photo.rejectReason
        ? `驳回原因: ${photo.rejectReason}`
        : `识别商品 ${photo.productCount} 件, 满载率 ${photo.fillRate}%, AI 置信度 ${photo.confidence}%`,
      timestamp: photo.shotTime,
      operator: photo.reviewer || '视觉识别引擎',
      role: photo.reviewer ? '人工复核' : '自动上报',
      status: statusMap[photo.reviewStatus] ?? 'info',
      tag: statusLabel,
      tagType:
        photo.reviewStatus === '1'
          ? 'success'
          : photo.reviewStatus === '2'
            ? 'danger'
            : 'warning',
      meta: [
        { label: '满载率', value: `${photo.fillRate}%` },
        { label: '置信度', value: `${photo.confidence}%` },
        { label: '商品数', value: photo.productCount },
      ],
      attachments: photo.shelfImage
        ? [{ name: '查看货架原图', url: resolveAssetUrl(photo.shelfImage) }]
        : [],
    }
  }),
)

const quickEntries = computed(() => {
  const entries = [
    {
      title: '货柜台账管理',
      desc: '查看全网售货柜运行状态、区域分布、导入导出与合同效期',
      path: '/vending/cabinet',
      perm: 'vending:cabinet:list',
    },
    {
      title: '陈列照片复核工作台',
      desc: `当前有 ${pendingPhotoCount.value} 张待审核陈列照片，支持原子批量审核`,
      path: '/vending/photo',
      perm: 'vending:photo:list',
    },
    {
      title: 'AI 识别参数配置',
      desc: '按货柜类型精细调优置信度阈值、告警满载率与抓拍周期',
      path: '/vending/recognition',
      perm: 'vending:recognition:list',
    },
    {
      title: '巡检员档案管理',
      desc: '管理片区巡检团队、头像上传与批量 Excel 导入导出',
      path: '/vending/inspector',
      perm: 'vending:inspector:list',
    },
    {
      title: '实时指挥大屏',
      desc: '全屏多维监测、区域地图联动、视频墙与 3D 货柜数字孪生',
      path: '/screen',
      perm: '',
    },
    {
      title: '大屏可视化设计器',
      desc: '低代码自由画布拖拽编排、主题定制与 Vue SFC 代码导出',
      path: '/screen-studio',
      perm: '',
    },
  ]
  return entries.filter((item) => !item.perm || authStore.can(item.perm))
})

async function loadDashboardData() {
  loading.value = true
  try {
    await Promise.all([
      dictStore.fetchDict('vd_cabinet_type'),
      dictStore.fetchDict('vd_review_status'),
      dictStore.fetchDict('sys_normal_disable'),
      dictStore.fetchDict('sys_notice_type'),
    ])

    const tasks: Array<Promise<void>> = [
      listCabinets({ pageNum: 1, pageSize: 100 }, { silentError: true }).then((res) => {
        cabinets.value = res.rows ?? []
        cabinetTotal.value = res.total ?? cabinets.value.length
      }),
      listPhotos({ pageNum: 1, pageSize: 200 }, { silentError: true }).then((res) => {
        photos.value = res.rows ?? []
        photoTotal.value = res.total ?? photos.value.length
      }),
      appStore.fetchTopNotices(),
    ]

    if (canViewInspectors.value) {
      tasks.push(
        listInspectors({ pageNum: 1, pageSize: 100 }, { silentError: true }).then((res) => {
          inspectors.value = res.rows ?? []
          inspectorTotal.value = res.total ?? inspectors.value.length
        }),
      )
    }

    if (canViewServer.value) {
      tasks.push(
        getServerInfo({ silentError: true }).then((res) => {
          serverInfo.value = res.data ?? null
        }),
      )
    }

    await Promise.allSettled(tasks)
    lastUpdated.value = new Date().toLocaleTimeString('zh-CN', { hour12: false })
  } finally {
    loading.value = false
  }
}

function handleExportAreaPng() {
  areaChartRef.value?.exportImage('vending-ops-area-metrics.png')
  ElMessage.success('已导出区域运维指标图 PNG')
}

const dashboardSubtitle = computed(() => {
  const base = `实时直连云端业务数据 | 售货柜 ${cabinetTotal.value} 台 | 陈列样本 ${photoTotal.value} 份`
  return lastUpdated.value ? `${base} | 最近刷新 ${lastUpdated.value}` : base
})

onMounted(() => {
  void loadDashboardData()
})
</script>

<template>
  <ProPageLayout
    :title="`运维总览 - 欢迎回来，${authStore.displayName}`"
    :subtitle="dashboardSubtitle"
    :card-header="false"
  >
    <template #extra>
      <ElButton :icon="Refresh" :loading="loading" @click="loadDashboardData">刷新实时数据</ElButton>
      <ElButton :icon="Grid" @click="router.push('/screen-studio')">大屏设计器</ElButton>
      <ElButton type="primary" :icon="Monitor" @click="router.push('/screen')">进入指挥大屏</ElButton>
    </template>

    <div class="vo-dash-stack">
      <div class="vo-kpi-grid">
        <ProStatCard
          title="在网售货柜总数"
          :value="cabinetTotal"
          value-type="number"
          suffix="台"
          :trend="activeCabinetRate"
          :trend-label="`正常运行 ${activeCabinetCount} 台`"
          :icon="Box"
          :sparkline="areaCabinetSparkline.length ? areaCabinetSparkline : [0]"
          sparkline-type="bar"
          :loading="loading && cabinetTotal === 0"
          clickable
          @click="router.push('/vending/cabinet')"
        />

        <ProStatCard
          title="待审核陈列照片"
          :value="pendingPhotoCount"
          value-type="number"
          suffix="张"
          :trend="photoTotal > 0 ? Number(((pendingPhotoCount / photoTotal) * 100).toFixed(1)) : 0"
          :trend-label="`总样本 ${photoTotal} 张`"
          reverse-trend-color
          :icon="Camera"
          :sparkline="[approvedPhotoCount, rejectedPhotoCount, pendingPhotoCount]"
          sparkline-type="area"
          sparkline-color="#d97706"
          :loading="loading && photoTotal === 0"
          clickable
          @click="router.push('/vending/photo')"
        />

        <ProStatCard
          title="货柜平均满载率"
          :value="avgFillRate / 100"
          value-type="percent"
          :precision="1"
          :trend="avgConfidence"
          :trend-label="`AI 置信度 ${avgConfidence}%`"
          :icon="DataAnalysis"
          :sparkline="fillRateSparkline.length ? fillRateSparkline : [0]"
          sparkline-type="area"
          sparkline-color="#0f9d58"
          :loading="loading && photos.length === 0"
        />

        <ProStatCard
          v-if="canViewInspectors"
          title="在岗巡检团队"
          :value="inspectorTotal"
          value-type="number"
          suffix="人"
          :trend="
            inspectors.length > 0
              ? Number(
                  (
                    (inspectors.filter((item) => item.status === '0').length / inspectors.length) *
                    100
                  ).toFixed(1),
                )
              : 0
          "
          trend-label="在岗正常率"
          :icon="UserFilled"
          :sparkline="[4, 8, 12, 16, 20, inspectorTotal]"
          sparkline-type="line"
          :loading="loading && inspectorTotal === 0"
          clickable
          @click="router.push('/vending/inspector')"
        />

        <ProStatCard
          v-else
          title="AI 视觉平均置信度"
          :value="avgConfidence / 100"
          value-type="percent"
          :precision="1"
          :trend="approvedPhotoCount"
          :trend-label="`已复核通过 ${approvedPhotoCount} 张`"
          :icon="Cpu"
          :sparkline="confidenceSparkline.length ? confidenceSparkline : [0]"
          sparkline-type="line"
          :loading="loading && photos.length === 0"
        />
      </div>

      <div class="vo-chart-grid">
        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>各片区货柜部署规模与平均满载率</span>
              <ElButton link type="primary" size="small" :icon="Download" @click="handleExportAreaPng">
                导出 PNG
              </ElButton>
            </div>
          </template>
          <ProChart
            ref="areaChartRef"
            :option="areaChartOption"
            :height="280"
            :loading="loading && cabinets.length === 0"
            :empty="!loading && areaAggregation.length === 0"
          />
        </ElCard>

        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>货柜类型结构与照片审核占比</span>
            </div>
          </template>
          <ProChart
            ref="statusChartRef"
            :option="statusChartOption"
            :height="280"
            :loading="loading && cabinets.length === 0"
            :empty="!loading && cabinets.length === 0"
          />
        </ElCard>
      </div>

      <div class="vo-bottom-grid">
        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>最新陈列抓拍与审核动态</span>
              <ElButton link type="primary" size="small" @click="router.push('/vending/photo')">
                查看全部照片
              </ElButton>
            </div>
          </template>

          <ProTimeline
            :items="photoTimelineItems"
            :max-visible="5"
            show-filter
            compact
            :card="false"
            empty-text="暂无陈列抓拍记录"
          />
        </ElCard>

        <div class="vo-side-stack">
          <ElCard v-if="canViewServer && serverInfo" shadow="never" class="vo-card">
            <template #header>
              <div class="vo-card-head">
                <span>云端主机实时健康度</span>
                <ElTag size="small" type="success">{{ serverInfo.sys.osName }}</ElTag>
              </div>
            </template>

            <div class="vo-server-metrics">
              <div class="vo-server-row">
                <div class="vo-server-meta">
                  <span>CPU 利用率 ({{ serverInfo.cpu.cpuNum }} 核)</span>
                  <span class="tabular-nums">
                    {{ Number((serverInfo.cpu.used + serverInfo.cpu.sys).toFixed(1)) }}%
                  </span>
                </div>
                <ElProgress
                  :percentage="Math.min(100, Number((serverInfo.cpu.used + serverInfo.cpu.sys).toFixed(1)))"
                  :show-text="false"
                />
              </div>

              <div class="vo-server-row">
                <div class="vo-server-meta">
                  <span>系统内存 ({{ serverInfo.mem.used }} / {{ serverInfo.mem.total }} GB)</span>
                  <span class="tabular-nums">{{ serverInfo.mem.usage }}%</span>
                </div>
                <ElProgress
                  :percentage="Math.min(100, serverInfo.mem.usage)"
                  :status="serverInfo.mem.usage > 85 ? 'exception' : undefined"
                  :show-text="false"
                />
              </div>

              <div class="vo-server-row">
                <div class="vo-server-meta">
                  <span>JVM 堆内存 ({{ serverInfo.jvm.used }} / {{ serverInfo.jvm.total }} MB)</span>
                  <span class="tabular-nums">{{ serverInfo.jvm.usage }}%</span>
                </div>
                <ElProgress
                  :percentage="Math.min(100, serverInfo.jvm.usage)"
                  color="#0f9d58"
                  :show-text="false"
                />
              </div>

              <div class="vo-server-foot">
                <span>运行时长: {{ serverInfo.jvm.runTime }}</span>
                <span>JDK {{ serverInfo.jvm.version }}</span>
              </div>
            </div>
          </ElCard>

          <ElCard shadow="never" class="vo-card">
            <template #header>
              <div class="vo-card-head">
                <span>系统通知公告</span>
                <span class="vo-card-sub">未读 {{ appStore.unreadCount }} 条</span>
              </div>
            </template>

            <div v-if="appStore.notices.length > 0" class="vo-dash-notices">
              <div
                v-for="item in appStore.notices"
                :key="item.noticeId"
                class="vo-dash-notice-item"
              >
                <div class="vo-dash-notice-main">
                  <ProDictTag :value="item.noticeType" dict-type="sys_notice_type" />
                  <span class="vo-dash-notice-title">{{ item.noticeTitle }}</span>
                </div>
                <span class="vo-dash-notice-time tabular-nums">{{ item.createTime }}</span>
              </div>
            </div>
            <ElEmpty v-else description="暂无公告" :image-size="48" />
          </ElCard>

          <ElCard shadow="never" class="vo-card">
            <template #header>
              <div class="vo-card-head">
                <span>核心功能快捷导航</span>
              </div>
            </template>

            <div class="vo-quick-grid">
              <button
                v-for="entry in quickEntries"
                :key="entry.path"
                type="button"
                class="vo-quick-item"
                @click="router.push(entry.path)"
              >
                <div class="vo-quick-title">{{ entry.title }}</div>
                <div class="vo-quick-desc">{{ entry.desc }}</div>
              </button>
            </div>
          </ElCard>
        </div>
      </div>
    </div>
  </ProPageLayout>
</template>

<style scoped>
.vo-dash-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vo-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.vo-chart-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 14px;
}

.vo-bottom-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.vo-side-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-card {
  border-color: var(--vo-border);
}

.vo-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
}

.vo-card-sub {
  font-size: 12px;
  font-weight: 400;
  color: var(--vo-ink-muted);
}

.vo-server-metrics {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vo-server-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.vo-server-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--vo-ink-secondary);
}

.vo-server-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 8px;
  border-top: 1px solid var(--vo-border);
  font-size: 11px;
  color: var(--vo-ink-muted);
}

.vo-dash-notices {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vo-dash-notice-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--vo-border);
}

.vo-dash-notice-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.vo-dash-notice-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.vo-dash-notice-title {
  font-size: 13px;
  color: var(--vo-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-dash-notice-time {
  font-size: 11px;
  color: var(--vo-ink-muted);
  flex-shrink: 0;
}

.vo-quick-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.vo-quick-item {
  width: 100%;
  padding: 12px;
  border-radius: 7px;
  border: 1px solid var(--vo-border);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.vo-quick-item:hover {
  border-color: var(--el-color-primary-light-5);
  background-color: var(--el-color-primary-light-9);
}

.vo-quick-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--vo-ink);
  margin-bottom: 4px;
}

.vo-quick-desc {
  font-size: 11px;
  color: var(--vo-ink-muted);
  line-height: 1.45;
}

@media (max-width: 1200px) {
  .vo-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .vo-chart-grid,
  .vo-bottom-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .vo-kpi-grid,
  .vo-quick-grid {
    grid-template-columns: 1fr;
  }
}
</style>
