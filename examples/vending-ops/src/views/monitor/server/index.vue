<script setup lang="ts">
import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ElAlert,
  ElButton,
  ElCard,
  ElMessage,
  ElProgress,
  ElSwitch,
  ElTag,
} from 'element-plus'
import {
  Coin,
  Cpu,
  Download,
  Monitor,
  Odometer,
  Refresh,
} from '@element-plus/icons-vue'
import type { ProChart } from '@vebk/charts'
import type { ProDescriptionItem, ProTableColumn } from '@vebk/ui'
import { getServerInfo } from '@/api/monitor'
import { useThemeSingleton } from '@/composables/useThemeSingleton'
import type { ServerInfo, ServerSysFile } from '@/types/monitor'

const AUTO_REFRESH_INTERVAL_MS = 15_000
const MAX_HISTORY_SAMPLES = 12

const { primaryColor } = useThemeSingleton()

const loading = ref(false)
const serverInfo = ref<ServerInfo | null>(null)
const lastSampledAt = ref('')
const autoRefresh = ref(false)
const cpuHistory = ref<number[]>([])
const memHistory = ref<number[]>([])
const jvmHistory = ref<number[]>([])

const cpuChartRef = ref<InstanceType<typeof ProChart>>()
const usageChartRef = ref<InstanceType<typeof ProChart>>()

let activeController: AbortController | null = null
let refreshTimer: ReturnType<typeof setInterval> | null = null

const cpuTotalUsage = computed(() => {
  const cpu = serverInfo.value?.cpu
  if (!cpu) return 0
  return Number(Math.min(100, (Number(cpu.used) || 0) + (Number(cpu.sys) || 0)).toFixed(2))
})

const avgDiskUsage = computed(() => {
  const files = serverInfo.value?.sysFiles ?? []
  if (files.length === 0) return 0
  const sum = files.reduce((acc, item) => acc + (Number(item.usage) || 0), 0)
  return Number((sum / files.length).toFixed(2))
})

function pushSample(target: number[], nextVal: number): number[] {
  const next = [...target, nextVal]
  return next.length > MAX_HISTORY_SAMPLES ? next.slice(next.length - MAX_HISTORY_SAMPLES) : next
}

async function loadServerInfo(silent = false) {
  if (loading.value) return
  activeController?.abort()
  const controller = new AbortController()
  activeController = controller

  loading.value = true
  try {
    const res = await getServerInfo({
      silentError: silent,
      signal: controller.signal,
    })
    if (controller.signal.aborted) return
    if (res.data) {
      serverInfo.value = res.data
      const cpuPct = Number(
        Math.min(100, (Number(res.data.cpu?.used) || 0) + (Number(res.data.cpu?.sys) || 0)).toFixed(
          2,
        ),
      )
      const memPct = Number((res.data.mem?.usage ?? 0).toFixed(2))
      const jvmPct = Number((res.data.jvm?.usage ?? 0).toFixed(2))
      cpuHistory.value = pushSample(cpuHistory.value, cpuPct)
      memHistory.value = pushSample(memHistory.value, memPct)
      jvmHistory.value = pushSample(jvmHistory.value, jvmPct)
      lastSampledAt.value = new Date().toLocaleTimeString('zh-CN', { hour12: false })
    }
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') return
    if (!silent) {
      ElMessage.error('获取服务监控指标失败，请稍后重试')
    }
  } finally {
    if (activeController === controller) {
      loading.value = false
    }
  }
}

function stopAutoRefreshTimer() {
  if (refreshTimer) {
    clearInterval(refreshTimer)
    refreshTimer = null
  }
}

function startAutoRefreshTimer() {
  stopAutoRefreshTimer()
  refreshTimer = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
    void loadServerInfo(true)
  }, AUTO_REFRESH_INTERVAL_MS)
}

watch(autoRefresh, (enabled) => {
  if (enabled) {
    startAutoRefreshTimer()
    ElMessage.info('已开启 15 秒周期自动采样刷新')
  } else {
    stopAutoRefreshTimer()
  }
})

function resolveUsageColor(pct: number): string {
  if (pct >= 85) return '#dc2626'
  if (pct >= 65) return '#d97706'
  return primaryColor.value
}

const cpuChartOption = computed(() => {
  const cpu = serverInfo.value?.cpu
  if (!cpu) return null

  return {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c}% ({d}%)',
    },
    legend: {
      bottom: 4,
      icon: 'circle',
      itemWidth: 10,
      itemHeight: 10,
    },
    series: [
      {
        name: 'CPU 时间片构成',
        type: 'pie',
        radius: ['50%', '72%'],
        center: ['50%', '44%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderRadius: 6,
          borderWidth: 2,
          borderColor: 'transparent',
        },
        label: {
          show: true,
          formatter: '{b}\n{c}%',
          fontSize: 12,
        },
        data: [
          { value: Number(cpu.used || 0), name: '用户态使用', itemStyle: { color: primaryColor.value } },
          { value: Number(cpu.sys || 0), name: '系统态使用', itemStyle: { color: '#d97706' } },
          { value: Number(cpu.wait || 0), name: 'I/O 等待', itemStyle: { color: '#dc2626' } },
          { value: Number(cpu.free || 0), name: '当前空闲', itemStyle: { color: '#0f9d58' } },
        ],
      },
    ],
  }
})

const resourceBarOption = computed(() => {
  const info = serverInfo.value
  if (!info) return null

  const items = [
    { name: 'CPU 总使用率', value: cpuTotalUsage.value },
    { name: '系统物理内存', value: Number(info.mem.usage || 0) },
    { name: 'JVM 堆内存', value: Number(info.jvm.usage || 0) },
    { name: '磁盘平均占用', value: avgDiskUsage.value },
  ]

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const first = Array.isArray(params) ? params[0] : params
        if (!first) return ''
        return `${first.name}: ${first.value}%`
      },
    },
    grid: {
      left: 108,
      right: 48,
      top: 18,
      bottom: 24,
    },
    xAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: {
        formatter: '{value}%',
      },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: items.map((item) => item.name),
    },
    series: [
      {
        name: '使用率',
        type: 'bar',
        barWidth: 20,
        showBackground: true,
        backgroundStyle: {
          borderRadius: 6,
          color: 'rgba(148, 163, 184, 0.16)',
        },
        label: {
          show: true,
          position: 'right',
          formatter: '{c}%',
        },
        data: items.map((item) => ({
          value: item.value,
          itemStyle: {
            color: resolveUsageColor(item.value),
            borderRadius: 6,
          },
        })),
      },
    ],
  }
})

const hostDescItems: ProDescriptionItem[] = [
  { prop: 'computerName', label: '服务器名称' },
  { prop: 'computerIp', label: '服务器 IP', copyable: true },
  { prop: 'osName', label: '操作系统' },
  { prop: 'osArch', label: '系统架构' },
  { prop: 'userDir', label: '项目部署路径', span: 2, copyable: true },
]

const jvmDescItems: ProDescriptionItem[] = [
  { prop: 'name', label: 'JVM 名称' },
  { prop: 'version', label: 'Java 版本' },
  { prop: 'startTime', label: '启动时间' },
  { prop: 'runTime', label: '运行时长' },
  {
    prop: 'total',
    label: '当前占总内存',
    formatter: (val) => `${val ?? 0} MB`,
  },
  {
    prop: 'max',
    label: '最大可用内存',
    formatter: (val) => `${val ?? 0} MB`,
  },
  {
    prop: 'used',
    label: '已用堆内存',
    formatter: (val) => `${val ?? 0} MB`,
  },
  {
    prop: 'free',
    label: '剩余可用内存',
    formatter: (val) => `${val ?? 0} MB`,
  },
  { prop: 'home', label: 'JDK 安装路径', span: 2, copyable: true },
  { prop: 'inputArgs', label: 'JVM 运行参数', span: 2, slot: 'inputArgs' },
]

const diskColumns: ProTableColumn<ServerSysFile>[] = [
  {
    prop: 'dirName',
    label: '盘符路径',
    minWidth: 150,
  },
  {
    prop: 'sysTypeName',
    label: '文件系统',
    width: 130,
  },
  {
    prop: 'typeName',
    label: '盘符类型',
    minWidth: 160,
  },
  {
    prop: 'total',
    label: '总大小',
    width: 115,
    align: 'right',
  },
  {
    prop: 'free',
    label: '可用大小',
    width: 115,
    align: 'right',
  },
  {
    prop: 'used',
    label: '已用大小',
    width: 115,
    align: 'right',
  },
  {
    prop: 'usage',
    label: '已用百分比',
    minWidth: 220,
    render: ({ row }) =>
      h('div', { class: 'vo-disk-usage' }, [
        h(ElProgress, {
          percentage: Math.min(100, Number(row.usage || 0)),
          status: row.usage >= 85 ? 'exception' : row.usage >= 70 ? 'warning' : 'success',
          strokeWidth: 10,
          showText: false,
          class: 'vo-disk-progress',
        }),
        h('span', { class: 'vo-disk-pct tabular-nums' }, `${row.usage ?? 0}%`),
      ]),
  },
]

const pageSubtitle = computed(() => {
  const base = '基于 OSHI 实时采集云端主机 CPU、内存、JVM 与磁盘文件系统指标（单次采样约 1 秒）'
  return lastSampledAt.value ? `${base} | 最近采样 ${lastSampledAt.value}` : base
})

function exportChart(refInst: InstanceType<typeof ProChart> | undefined, filename: string) {
  refInst?.exportImage(filename)
  ElMessage.success(`已导出 ${filename}`)
}

onMounted(() => {
  void loadServerInfo()
})

onBeforeUnmount(() => {
  stopAutoRefreshTimer()
  activeController?.abort()
})
</script>

<template>
  <ProPageLayout
    title="服务监控"
    :subtitle="pageSubtitle"
    :card-header="false"
  >
    <template #extra>
      <div class="vo-server-controls">
        <div class="vo-auto-refresh-toggle">
          <span class="vo-auto-refresh-label">自动刷新 (15s)</span>
          <ElSwitch v-model="autoRefresh" />
        </div>
        <ElButton
          type="primary"
          :icon="Refresh"
          :loading="loading"
          @click="loadServerInfo(false)"
        >
          {{ loading ? '正在采样 (约1秒)...' : '立即采样刷新' }}
        </ElButton>
      </div>
    </template>

    <div class="vo-server-stack">
      <ElAlert
        v-if="loading && !serverInfo"
        type="info"
        show-icon
        :closable="false"
        title="正在通过 OSHI 采集云端服务器 1 秒窗口 CPU 时间片及内存快照，请稍候..."
      />

      <div class="vo-kpi-grid">
        <ProStatCard
          title="CPU 总使用率"
          :value="cpuTotalUsage / 100"
          value-type="percent"
          :precision="2"
          :description="
            serverInfo
              ? `用户 ${serverInfo.cpu.used}% | 系统 ${serverInfo.cpu.sys}%`
              : '等待采样...'
          "
          :icon="Cpu"
          :sparkline="cpuHistory.length ? cpuHistory : undefined"
          sparkline-type="area"
          :sparkline-color="resolveUsageColor(cpuTotalUsage)"
          :loading="loading && !serverInfo"
        />

        <ProStatCard
          title="系统内存使用率"
          :value="(serverInfo?.mem.usage ?? 0) / 100"
          value-type="percent"
          :precision="2"
          :description="
            serverInfo
              ? `已用 ${serverInfo.mem.used} GB / 总计 ${serverInfo.mem.total} GB`
              : '等待采样...'
          "
          :icon="Odometer"
          :sparkline="memHistory.length ? memHistory : undefined"
          sparkline-type="area"
          sparkline-color="#0891b2"
          :loading="loading && !serverInfo"
        />

        <ProStatCard
          title="JVM 堆内存使用率"
          :value="(serverInfo?.jvm.usage ?? 0) / 100"
          value-type="percent"
          :precision="2"
          :description="
            serverInfo
              ? `已用 ${serverInfo.jvm.used} MB / 当前 ${serverInfo.jvm.total} MB`
              : '等待采样...'
          "
          :icon="Coin"
          :sparkline="jvmHistory.length ? jvmHistory : undefined"
          sparkline-type="line"
          sparkline-color="#0f9d58"
          :loading="loading && !serverInfo"
        />

        <ProStatCard
          title="CPU 逻辑核心数"
          :value="serverInfo?.cpu.cpuNum ?? 0"
          value-type="number"
          suffix="核"
          :description="
            serverInfo
              ? `空闲 ${serverInfo.cpu.free}% | I/O 等待 ${serverInfo.cpu.wait}%`
              : '等待采样...'
          "
          :icon="Monitor"
          :loading="loading && !serverInfo"
        />
      </div>

      <div class="vo-chart-grid">
        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>CPU 时间片构成分析</span>
              <ElButton
                link
                type="primary"
                size="small"
                :icon="Download"
                :disabled="!serverInfo"
                @click="exportChart(cpuChartRef, 'server-cpu-breakdown.png')"
              >
                导出 PNG
              </ElButton>
            </div>
          </template>

          <ProChart
            ref="cpuChartRef"
            :option="cpuChartOption"
            :height="270"
            :loading="loading"
            :empty="!loading && !serverInfo"
          />

          <div v-if="serverInfo" class="vo-cpu-strip">
            <div class="vo-cpu-pill">
              <span class="vo-cpu-pill-label">用户态</span>
              <span class="vo-cpu-pill-val tabular-nums">{{ serverInfo.cpu.used }}%</span>
            </div>
            <div class="vo-cpu-pill">
              <span class="vo-cpu-pill-label">系统态</span>
              <span class="vo-cpu-pill-val tabular-nums">{{ serverInfo.cpu.sys }}%</span>
            </div>
            <div class="vo-cpu-pill">
              <span class="vo-cpu-pill-label">I/O 等待</span>
              <span class="vo-cpu-pill-val tabular-nums">{{ serverInfo.cpu.wait }}%</span>
            </div>
            <div class="vo-cpu-pill">
              <span class="vo-cpu-pill-label">空闲率</span>
              <span class="vo-cpu-pill-val tabular-nums">{{ serverInfo.cpu.free }}%</span>
            </div>
          </div>
        </ElCard>

        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>计算、内存与存储资源水位</span>
              <ElButton
                link
                type="primary"
                size="small"
                :icon="Download"
                :disabled="!serverInfo"
                @click="exportChart(usageChartRef, 'server-resource-usage.png')"
              >
                导出 PNG
              </ElButton>
            </div>
          </template>

          <ProChart
            ref="usageChartRef"
            :option="resourceBarOption"
            :height="270"
            :loading="loading"
            :empty="!loading && !serverInfo"
          />

          <div v-if="serverInfo" class="vo-mem-strip">
            <ElTag size="small" effect="plain" class="tabular-nums">
              物理内存剩余 {{ serverInfo.mem.free }} GB
            </ElTag>
            <ElTag size="small" type="success" effect="plain" class="tabular-nums">
              JVM 剩余 {{ serverInfo.jvm.free }} MB
            </ElTag>
            <ElTag size="small" type="info" effect="plain" class="tabular-nums">
              挂载磁盘 {{ serverInfo.sysFiles.length }} 个
            </ElTag>
          </div>
        </ElCard>
      </div>

      <div class="vo-info-grid">
        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>服务器主机信息</span>
              <ElTag v-if="serverInfo" size="small" type="success" effect="plain">
                {{ serverInfo.sys.osArch }}
              </ElTag>
            </div>
          </template>

          <ProDescriptions
            :data="serverInfo?.sys ?? {}"
            :items="hostDescItems"
            :column="2"
            border
            :card="false"
          />
        </ElCard>

        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>Java 虚拟机 (JVM) 运行信息</span>
              <ElTag v-if="serverInfo" size="small" type="primary" effect="plain">
                JDK {{ serverInfo.jvm.version }}
              </ElTag>
            </div>
          </template>

          <ProDescriptions
            :data="serverInfo?.jvm ?? {}"
            :items="jvmDescItems"
            :column="2"
            border
            :card="false"
          >
            <template #inputArgs="{ value }">
              <pre class="vo-jvm-args"><code>{{ value || '-' }}</code></pre>
            </template>
          </ProDescriptions>
        </ElCard>
      </div>

      <ProTable
        title="磁盘与文件系统状态"
        :subtitle="serverInfo ? `共挂载 ${serverInfo.sysFiles.length} 个文件系统` : ''"
        :columns="diskColumns"
        :data="serverInfo?.sysFiles ?? []"
        row-key="dirName"
        :search="false"
        :pagination="false"
        :toolbar="{ refresh: false, density: true, columnSetting: true, fullscreen: true }"
        stripe
        border
      />
    </div>
  </ProPageLayout>
</template>

<style scoped>
.vo-server-controls {
  display: flex;
  align-items: center;
  gap: 14px;
}

.vo-auto-refresh-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.vo-auto-refresh-label {
  font-size: 13px;
  color: var(--vo-ink-secondary);
}

.vo-server-stack {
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.vo-info-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
  gap: 14px;
  align-items: start;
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

.vo-cpu-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--vo-border);
}

.vo-cpu-pill {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px;
  border-radius: 6px;
  background-color: var(--el-fill-color-light);
}

.vo-cpu-pill-label {
  font-size: 11px;
  color: var(--vo-ink-muted);
}

.vo-cpu-pill-val {
  font-size: 13px;
  font-weight: 600;
  color: var(--vo-ink);
}

.vo-mem-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--vo-border);
}

.vo-jvm-args {
  margin: 0;
  max-height: 92px;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--vo-ink-secondary);
}

@media (max-width: 1200px) {
  .vo-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .vo-chart-grid,
  .vo-info-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .vo-kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<style>
.vo-disk-usage {
  display: flex;
  align-items: center;
  gap: 10px;
}

.vo-disk-progress {
  flex: 1;
}

.vo-disk-pct {
  width: 48px;
  text-align: right;
  font-size: 12px;
  font-weight: 600;
  color: var(--vo-ink);
}
</style>
