<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ElButton,
  ElCard,
  ElCollapse,
  ElCollapseItem,
  ElInput,
  ElMessage,
  ElRadioButton,
  ElRadioGroup,
  ElTag,
} from 'element-plus'
import {
  ArrowRight,
  Coin,
  Collection,
  Connection,
  Cpu,
  Download,
  Refresh,
  Search,
} from '@element-plus/icons-vue'
import type { ProChart } from '@vebk/charts'
import type { ProDescriptionItem, ProTableColumn } from '@vebk/ui'
import { getCacheInfo } from '@/api/monitor'
import { useThemeSingleton } from '@/composables/useThemeSingleton'
import { useAuthStore } from '@/stores/auth'
import type { RouterVo } from '@/types/api'
import type { CacheMonitorInfo } from '@/types/monitor'

interface RedisInfoRow {
  key: string
  value: string
}

const router = useRouter()
const authStore = useAuthStore()
const { primaryColor } = useThemeSingleton()

const loading = ref(false)
const cacheInfo = ref<CacheMonitorInfo | null>(null)
const commandChartType = ref<'pie' | 'bar'>('pie')
const rawInfoKeyword = ref('')
const lastUpdatedAt = ref('')

const commandChartRef = ref<InstanceType<typeof ProChart>>()
const memoryChartRef = ref<InstanceType<typeof ProChart>>()

function findRoutePathByComponent(
  routers: RouterVo[],
  targetComponent: string,
  parentPath = '',
): string | null {
  for (const item of routers) {
    const fullPath = parentPath
      ? item.path.startsWith('/')
        ? item.path
        : `${parentPath.replace(/\/$/, '')}/${item.path}`.replace(/\/+/g, '/')
      : item.path.startsWith('/')
        ? item.path
        : `/${item.path}`
    const normalized = (item.component || '').trim().replace(/^\/+/, '').replace(/\.vue$/i, '')
    if (normalized === targetComponent) {
      return fullPath
    }
    if (item.children?.length) {
      const found = findRoutePathByComponent(item.children, targetComponent, fullPath)
      if (found) return found
    }
  }
  return null
}

const cacheListRoutePath = computed(
  () => findRoutePathByComponent(authStore.routers, 'monitor/cache/list') || '/monitor/cacheList',
)

const redisInfo = computed<Record<string, string>>(() => cacheInfo.value?.info ?? {})

const sortedCommandStats = computed(() => {
  const raw = cacheInfo.value?.commandStats ?? []
  return [...raw]
    .map((item) => ({
      name: item.name,
      value: Number(item.value) || 0,
    }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
})

const topCommandStats = computed(() => sortedCommandStats.value.slice(0, 12))

const parsedMemoryMetrics = computed(() => {
  const info = redisInfo.value
  const toMb = (raw?: string) => {
    const bytes = Number(raw || 0)
    if (!Number.isFinite(bytes) || bytes <= 0) return 0
    return Number((bytes / (1024 * 1024)).toFixed(2))
  }

  return [
    { name: '已分配内存', value: toMb(info.used_memory), color: primaryColor.value },
    { name: '常驻集 (RSS)', value: toMb(info.used_memory_rss), color: '#0891b2' },
    { name: '历史峰值内存', value: toMb(info.used_memory_peak), color: '#d97706' },
    { name: '数据集内存', value: toMb(info.used_memory_dataset), color: '#0f9d58' },
  ]
})

const hitRatioLabel = computed(() => {
  const hits = Number(redisInfo.value.keyspace_hits || 0)
  const misses = Number(redisInfo.value.keyspace_misses || 0)
  const total = hits + misses
  if (total <= 0) return '-'
  return `${((hits / total) * 100).toFixed(2)}%`
})

const commandChartOption = computed(() => {
  if (topCommandStats.value.length === 0) return null

  const palette = [
    primaryColor.value,
    '#0891b2',
    '#0f9d58',
    '#d97706',
    '#6366f1',
    '#ec4899',
    '#14b8a6',
    '#f97316',
    '#8b5cf6',
    '#06b6d4',
    '#84cc16',
    '#ef4444',
  ]

  if (commandChartType.value === 'bar') {
    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      grid: { left: 76, right: 36, top: 18, bottom: 26 },
      xAxis: { type: 'value', name: '调用次数' },
      yAxis: {
        type: 'category',
        inverse: true,
        data: topCommandStats.value.map((item) => item.name),
      },
      series: [
        {
          name: '执行次数',
          type: 'bar',
          barWidth: 16,
          data: topCommandStats.value.map((item, idx) => ({
            value: item.value,
            itemStyle: {
              color: palette[idx % palette.length],
              borderRadius: [0, 5, 5, 0],
            },
          })),
        },
      ],
    }
  }

  return {
    tooltip: {
      trigger: 'item',
      formatter: '{a}<br/>{b}: {c} 次 ({d}%)',
    },
    legend: {
      type: 'scroll',
      bottom: 0,
    },
    series: [
      {
        name: '命令执行统计',
        type: 'pie',
        roseType: 'radius',
        radius: ['22%', '68%'],
        center: ['50%', '43%'],
        itemStyle: { borderRadius: 5 },
        label: { fontSize: 12 },
        data: topCommandStats.value.map((item, idx) => ({
          name: item.name,
          value: item.value,
          itemStyle: { color: palette[idx % palette.length] },
        })),
      },
    ],
  }
})

const memoryChartOption = computed(() => {
  if (!cacheInfo.value) return null
  const items = parsedMemoryMetrics.value

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params: any) => {
        const first = Array.isArray(params) ? params[0] : params
        if (!first) return ''
        return `${first.name}: ${first.value} MB`
      },
    },
    grid: { left: 56, right: 24, top: 32, bottom: 32 },
    xAxis: {
      type: 'category',
      data: items.map((item) => item.name),
    },
    yAxis: {
      type: 'value',
      name: '容量 (MB)',
    },
    series: [
      {
        name: '内存占用',
        type: 'bar',
        barWidth: 32,
        label: {
          show: true,
          position: 'top',
          formatter: '{c} MB',
        },
        data: items.map((item) => ({
          value: item.value,
          itemStyle: {
            color: item.color,
            borderRadius: [6, 6, 0, 0],
          },
        })),
      },
    ],
  }
})

const coreInfoData = computed(() => {
  const info = redisInfo.value
  return {
    redis_version: info.redis_version || '-',
    redis_mode:
      info.redis_mode === 'standalone'
        ? '单机 (standalone)'
        : info.redis_mode === 'cluster'
          ? '集群 (cluster)'
          : info.redis_mode || '-',
    tcp_port: info.tcp_port || '-',
    connected_clients: info.connected_clients || '0',
    uptime_in_days: info.uptime_in_days ? `${info.uptime_in_days} 天` : '-',
    used_memory_human: info.used_memory_human || '-',
    used_memory_peak_human: info.used_memory_peak_human || '-',
    maxmemory_human:
      info.maxmemory_human && info.maxmemory_human !== '0B' ? info.maxmemory_human : '不限制',
    used_cpu_user_children: info.used_cpu_user_children
      ? `${Number(info.used_cpu_user_children).toFixed(2)}`
      : '-',
    aof_enabled: info.aof_enabled === '1' ? '已开启' : '未开启',
    rdb_last_bgsave_status: info.rdb_last_bgsave_status || '-',
    dbSize: cacheInfo.value?.dbSize ?? 0,
    instantaneous_input_kbps: `${info.instantaneous_input_kbps || '0'} kps`,
    instantaneous_output_kbps: `${info.instantaneous_output_kbps || '0'} kps`,
    hitRatio: hitRatioLabel.value,
    os: info.os || '-',
  }
})

const coreInfoItems: ProDescriptionItem[] = [
  { prop: 'redis_version', label: 'Redis 版本' },
  { prop: 'redis_mode', label: '运行模式' },
  { prop: 'tcp_port', label: '监听端口' },
  { prop: 'connected_clients', label: '客户端数' },
  { prop: 'uptime_in_days', label: '运行时长' },
  { prop: 'used_memory_human', label: '已用内存' },
  { prop: 'used_memory_peak_human', label: '内存峰值' },
  { prop: 'maxmemory_human', label: '内存上限' },
  { prop: 'used_cpu_user_children', label: '使用 CPU' },
  { prop: 'aof_enabled', label: 'AOF 是否开启' },
  { prop: 'rdb_last_bgsave_status', label: 'RDB 是否成功' },
  { prop: 'dbSize', label: 'Key 总数' },
  { prop: 'instantaneous_input_kbps', label: '网络入口速率' },
  { prop: 'instantaneous_output_kbps', label: '网络出口速率' },
  { prop: 'hitRatio', label: '缓存命中率' },
  { prop: 'os', label: '宿主操作系统', span: 3 },
]

const rawInfoRows = computed<RedisInfoRow[]>(() => {
  const keyword = rawInfoKeyword.value.trim().toLowerCase()
  return Object.entries(redisInfo.value)
    .map(([key, value]) => ({ key, value: String(value ?? '') }))
    .filter((row) => {
      if (!keyword) return true
      return row.key.toLowerCase().includes(keyword) || row.value.toLowerCase().includes(keyword)
    })
    .sort((a, b) => a.key.localeCompare(b.key))
})

const rawInfoColumns: ProTableColumn<RedisInfoRow>[] = [
  {
    prop: 'key',
    label: 'INFO 参数名',
    minWidth: 220,
    copyable: true,
  },
  {
    prop: 'value',
    label: '参数值',
    minWidth: 260,
    copyable: true,
  },
]

const pageSubtitle = computed(() => {
  const base = '实时监控 Redis 缓存实例运行状态、内存结构、命令执行频率与网络吞吐'
  return lastUpdatedAt.value ? `${base} | 最近刷新 ${lastUpdatedAt.value}` : base
})

async function loadCacheMonitor() {
  loading.value = true
  try {
    const res = await getCacheInfo()
    cacheInfo.value = res.data ?? null
    lastUpdatedAt.value = new Date().toLocaleTimeString('zh-CN', { hour12: false })
  } finally {
    loading.value = false
  }
}

function handleExportChart(refInst: InstanceType<typeof ProChart> | undefined, filename: string) {
  refInst?.exportImage(filename)
  ElMessage.success(`已导出 ${filename}`)
}

function goToCacheList() {
  void router.push(cacheListRoutePath.value)
}

onMounted(() => {
  void loadCacheMonitor()
})
</script>

<template>
  <ProPageLayout
    title="缓存监控"
    :subtitle="pageSubtitle"
    :card-header="false"
  >
    <template #extra>
      <ElButton :icon="Refresh" :loading="loading" @click="loadCacheMonitor">刷新数据</ElButton>
      <ElButton type="primary" :icon="ArrowRight" @click="goToCacheList">
        进入缓存列表浏览器
      </ElButton>
    </template>

    <div class="vo-cache-stack">
      <div class="vo-kpi-grid">
        <ProStatCard
          title="Redis 版本"
          :value="redisInfo.redis_version || '-'"
          value-type="raw"
          :description="`模式: ${redisInfo.redis_mode || '-'} | 端口: ${redisInfo.tcp_port || '-'}`"
          :icon="Cpu"
          :loading="loading && !cacheInfo"
        />

        <ProStatCard
          title="当前连接客户端"
          :value="Number(redisInfo.connected_clients || 0)"
          value-type="number"
          suffix="个"
          :description="`连续运行 ${redisInfo.uptime_in_days || 0} 天 | 命中率 ${hitRatioLabel}`"
          :icon="Connection"
          :loading="loading && !cacheInfo"
        />

        <ProStatCard
          title="已使用内存"
          :value="redisInfo.used_memory_human || '-'"
          value-type="raw"
          :description="`峰值: ${redisInfo.used_memory_peak_human || '-'} | 上限: ${coreInfoData.maxmemory_human}`"
          :icon="Coin"
          :loading="loading && !cacheInfo"
        />

        <ProStatCard
          title="缓存 Key 总量 (dbSize)"
          :value="cacheInfo?.dbSize ?? 0"
          value-type="number"
          suffix="个"
          :description="`AOF: ${coreInfoData.aof_enabled} | RDB: ${redisInfo.rdb_last_bgsave_status || '-'}`"
          :icon="Collection"
          clickable
          :loading="loading && !cacheInfo"
          @click="goToCacheList"
        />
      </div>

      <div class="vo-chart-grid">
        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>命令执行统计 (Top {{ topCommandStats.length }})</span>
              <div class="vo-card-tools">
                <ElRadioGroup v-model="commandChartType" size="small">
                  <ElRadioButton value="pie">玫瑰图</ElRadioButton>
                  <ElRadioButton value="bar">柱状图</ElRadioButton>
                </ElRadioGroup>
                <ElButton
                  link
                  type="primary"
                  size="small"
                  :icon="Download"
                  :disabled="!commandChartOption"
                  @click="handleExportChart(commandChartRef, 'redis-command-stats.png')"
                >
                  导出 PNG
                </ElButton>
              </div>
            </div>
          </template>

          <ProChart
            ref="commandChartRef"
            :option="commandChartOption"
            :height="300"
            :loading="loading"
            :empty="!loading && topCommandStats.length === 0"
          />
        </ElCard>

        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>内存分布与实时网络吞吐</span>
              <ElButton
                link
                type="primary"
                size="small"
                :icon="Download"
                :disabled="!memoryChartOption"
                @click="handleExportChart(memoryChartRef, 'redis-memory-stats.png')"
              >
                导出 PNG
              </ElButton>
            </div>
          </template>

          <ProChart
            ref="memoryChartRef"
            :option="memoryChartOption"
            :height="252"
            :loading="loading"
            :empty="!loading && !cacheInfo"
          />

          <div v-if="cacheInfo" class="vo-net-strip">
            <ElTag size="small" type="primary" effect="plain" class="tabular-nums">
              网络入口: {{ redisInfo.instantaneous_input_kbps || '0' }} kps
            </ElTag>
            <ElTag size="small" type="success" effect="plain" class="tabular-nums">
              网络出口: {{ redisInfo.instantaneous_output_kbps || '0' }} kps
            </ElTag>
            <ElTag size="small" type="info" effect="plain" class="tabular-nums">
              累计命中: {{ redisInfo.keyspace_hits || '0' }} / 未命中: {{ redisInfo.keyspace_misses || '0' }}
            </ElTag>
          </div>
        </ElCard>
      </div>

      <ElCard shadow="never" class="vo-card">
        <template #header>
          <div class="vo-card-head">
            <span>Redis 核心运行参数</span>
            <ElTag size="small" effect="plain" class="tabular-nums">
              共采集 {{ Object.keys(redisInfo).length }} 项 INFO 指标
            </ElTag>
          </div>
        </template>

        <ProDescriptions
          :data="coreInfoData"
          :items="coreInfoItems"
          :column="3"
          border
          :card="false"
        />

        <div class="vo-raw-collapse">
          <ElCollapse>
            <ElCollapseItem title="展开查看完整 Redis INFO 原始元数据" name="raw">
              <div class="vo-raw-filter">
                <ElInput
                  v-model="rawInfoKeyword"
                  :prefix-icon="Search"
                  placeholder="按参数名或参数值过滤，例如 memory / rdb / client..."
                  clearable
                  style="max-width: 360px"
                />
                <span class="vo-raw-count tabular-nums">
                  匹配 {{ rawInfoRows.length }} / {{ Object.keys(redisInfo).length }} 项
                </span>
              </div>

              <ProTable
                :columns="rawInfoColumns"
                :data="rawInfoRows"
                row-key="key"
                :search="false"
                :card="false"
                :show-toolbar="false"
                :pagination="{ currentPage: 1, pageSize: 15, pageSizes: [15, 30, 50, 100] }"
                stripe
                border
              />
            </ElCollapseItem>
          </ElCollapse>
        </div>
      </ElCard>
    </div>
  </ProPageLayout>
</template>

<style scoped>
.vo-cache-stack {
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

.vo-card {
  border-color: var(--vo-border);
}

.vo-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
}

.vo-card-tools {
  display: flex;
  align-items: center;
  gap: 10px;
}

.vo-net-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--vo-border);
}

.vo-raw-collapse {
  margin-top: 16px;
}

.vo-raw-filter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.vo-raw-count {
  font-size: 12px;
  color: var(--vo-ink-muted);
}

@media (max-width: 1200px) {
  .vo-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .vo-chart-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .vo-kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
