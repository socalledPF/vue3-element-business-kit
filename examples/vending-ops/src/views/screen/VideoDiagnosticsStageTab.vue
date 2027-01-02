<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ElButton, ElInput, ElInputNumber, ElMessage, ElSwitch, ElTag } from 'element-plus'
import {
  useScreenTheme,
  type ScreenDataStatus,
  type ScreenPanelVariant,
  type ScreenVideoAdapter,
  type ScreenVideoStream,
} from '@vebk/screen'
import {
  createAutoVideoAdapter,
  detectVideoProtocol,
  normalizeReconnectPolicy,
  type VideoReconnectPolicy,
  type VideoStreamLike,
  type VideoStreamStatus,
} from '@vebk/screen-video'
import type {
  RecordedStreamFrame,
  StreamDebuggerStats,
  StreamGapRange,
} from '@vebk/screen-3d'
import type {
  VendingPhotoBoardRow,
  VendingScreenMetrics,
  VendingScreenSnapshot,
} from '@/composables/useVendingScreenData'
import { resolveAssetUrl } from '@/utils/asset'

interface ConfigurableChannel {
  id: string
  title: string
  location: string
  url: string
  poster: string
  offline: boolean
  runtimeStatus: VideoStreamStatus
  detail: string
}

const props = defineProps<{
  filteredMetrics: VendingScreenMetrics
  canViewServer: boolean
  panelVariant: ScreenPanelVariant
  animated: boolean
  dataStatus: ScreenDataStatus
  updatedAt: number | null
  streamStats: StreamDebuggerStats
  streamFrames: RecordedStreamFrame<VendingScreenSnapshot>[]
  streamGaps: StreamGapRange[]
  simulatedOffline: boolean
}>()

const emit = defineEmits<{
  (e: 'preview-photo', row: VendingPhotoBoardRow): void
  (e: 'open-twin', cabinetCode: string): void
  (e: 'toggle-offline'): void
  (e: 'trigger-backfill'): void
  (e: 'replay-frames'): void
  (e: 'stop-replay'): void
  (e: 'clear-frames'): void
  (e: 'export-frames-json'): void
}>()

const themeCtx = useScreenTheme()

const videoLayout = ref<1 | 4 | 9>(4)
const activeChannelId = ref('ch-1')

const reconnectPolicy = reactive<Required<VideoReconnectPolicy>>({
  enabled: true,
  maxRetries: 4,
  baseDelayMs: 1500,
  maxDelayMs: 15000,
  backoffFactor: 2,
})

const channels = ref<ConfigurableChannel[]>([
  {
    id: 'ch-1',
    title: 'CH-01 巡检测试通道',
    location: '未绑定流地址 (支持 HLS / WebRTC / FLV / MP4)',
    url: '',
    poster: '',
    offline: false,
    runtimeStatus: 'offline',
    detail: '等待输入测试流地址',
  },
  {
    id: 'ch-2',
    title: 'CH-02 巡检测试通道',
    location: '未绑定流地址',
    url: '',
    poster: '',
    offline: false,
    runtimeStatus: 'offline',
    detail: '等待输入测试流地址',
  },
  {
    id: 'ch-3',
    title: 'CH-03 巡检测试通道',
    location: '未绑定流地址',
    url: '',
    poster: '',
    offline: false,
    runtimeStatus: 'offline',
    detail: '等待输入测试流地址',
  },
  {
    id: 'ch-4',
    title: 'CH-04 巡检测试通道',
    location: '未绑定流地址',
    url: '',
    poster: '',
    offline: false,
    runtimeStatus: 'offline',
    detail: '等待输入测试流地址',
  },
])

// Sync real cabinet names & shelf poster images into channel slots without overwriting user URLs
watch(
  () => props.filteredMetrics.venueNodes,
  (venues) => {
    channels.value.forEach((ch, idx) => {
      const venue = venues[idx]
      if (!venue) return
      ch.title = `CH-0${idx + 1} ${venue.cabinetCode}`
      ch.location = `${venue.areaName} | ${venue.cabinetName}`
      ch.poster = resolveAssetUrl(venue.latestShelfImage)
    })
  },
  { immediate: true },
)

const activeChannel = computed(
  () => channels.value.find((c) => c.id === activeChannelId.value) ?? channels.value[0],
)

const detectedProtocol = computed(() =>
  activeChannel.value.url.trim() ? detectVideoProtocol(activeChannel.value.url.trim()) : 'idle',
)

const normalizedPolicy = computed(() => normalizeReconnectPolicy(reconnectPolicy))

function handleAdapterStatus(
  stream: VideoStreamLike,
  status: VideoStreamStatus,
  detail?: string,
) {
  const ch = channels.value.find((item) => item.id === stream.id)
  if (!ch) return
  ch.runtimeStatus = status
  ch.detail = detail || status
}

const videoAdapter = computed<ScreenVideoAdapter>(() =>
  createAutoVideoAdapter({
    autoPlay: true,
    reconnect: {
      enabled: reconnectPolicy.enabled,
      maxRetries: reconnectPolicy.maxRetries,
      baseDelayMs: reconnectPolicy.baseDelayMs,
      maxDelayMs: reconnectPolicy.maxDelayMs,
      backoffFactor: reconnectPolicy.backoffFactor,
    },
    onStatusChange: handleAdapterStatus,
    onError: (stream, err) => {
      handleAdapterStatus(stream, 'error', err.message)
    },
  }),
)

const videoStreams = computed<ScreenVideoStream[]>(() =>
  channels.value.map((ch) => {
    let status: ScreenVideoStream['status'] = 'online'
    if (ch.offline) {
      status = 'offline'
    } else if (ch.runtimeStatus === 'reconnecting') {
      status = 'reconnecting'
    } else if (ch.runtimeStatus === 'error') {
      status = 'offline'
    }
    return {
      id: ch.id,
      title: ch.title,
      url: ch.url.trim() || undefined,
      poster: ch.poster || undefined,
      location: ch.location,
      status,
    }
  }),
)

function handleStreamTileClick(stream: ScreenVideoStream) {
  activeChannelId.value = stream.id
}

function handleApplyUrlFeedback() {
  const ch = activeChannel.value
  if (!ch.url.trim()) {
    ch.runtimeStatus = 'offline'
    ch.detail = '已清空流地址'
    return
  }
  const proto = detectVideoProtocol(ch.url.trim())
  ch.offline = false
  ch.runtimeStatus = 'connecting'
  ch.detail = `正在以 ${proto.toUpperCase()} 协议接入`
  ElMessage.info(`${ch.title} 已切换协议: ${proto.toUpperCase()}`)
}

const serverHealthOption = computed(() => {
  const health = props.filteredMetrics.serverHealth
  const textMuted = themeCtx.theme.value.tokens['--vebk-screen-text-muted'] || '#8ba3c7'
  const borderColor = themeCtx.theme.value.tokens['--vebk-screen-border'] || 'rgba(56,189,248,0.28)'
  if (!health) return null

  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 74, right: 34, top: 18, bottom: 22 },
    xAxis: {
      type: 'value',
      min: 0,
      max: 100,
      axisLabel: { color: textMuted, fontSize: 10, formatter: '{value}%' },
      splitLine: { lineStyle: { color: borderColor, type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      data: ['最高磁盘', 'JVM 堆', '系统内存', 'CPU 综合'],
      axisLabel: { color: textMuted, fontSize: 11 },
      axisLine: { lineStyle: { color: borderColor } },
    },
    series: [
      {
        name: '资源水位',
        type: 'bar',
        barWidth: 16,
        label: { show: true, position: 'right', formatter: '{c}%', color: textMuted, fontSize: 11 },
        data: [
          {
            value: health.maxDiskUsage,
            itemStyle: {
              color: health.maxDiskUsage > 85 ? '#ef4444' : '#38bdf8',
              borderRadius: [0, 5, 5, 0],
            },
          },
          {
            value: health.jvmUsage,
            itemStyle: {
              color: health.jvmUsage > 85 ? '#f59e0b' : '#22c55e',
              borderRadius: [0, 5, 5, 0],
            },
          },
          {
            value: health.memUsage,
            itemStyle: {
              color: health.memUsage > 85 ? '#ef4444' : '#3b82f6',
              borderRadius: [0, 5, 5, 0],
            },
          },
          {
            value: health.cpuUsage,
            itemStyle: {
              color: health.cpuUsage > 85 ? '#ef4444' : '#00e5ff',
              borderRadius: [0, 5, 5, 0],
            },
          },
        ],
      },
    ],
  }
})

const recentFrames = computed(() => [...props.streamFrames].reverse().slice(0, 6))

function formatFrameTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('zh-CN', { hour12: false })
}
</script>

<template>
  <ScreenGrid :columns="24" :gap="12" row-template="minmax(380px, 1.15fr) minmax(270px, 0.9fr)">
    <!-- Top Left: @vebk/screen-video Multi-Channel Stream Wall & Protocol Test Bench -->
    <div style="grid-column: span 14; min-height: 0">
      <ScreenPanel
        title="多通道视频墙与协议诊断台"
        subtitle="@vebk/screen-video createAutoVideoAdapter"
        :variant="panelVariant"
        :animated="animated"
        :status="dataStatus"
        expandable
      >
        <div class="vo-video-workspace">
          <div class="vo-wall-slot">
            <ScreenVideoWall
              v-model:layout="videoLayout"
              :streams="videoStreams"
              :adapter="videoAdapter"
              muted
              show-layout-switch
              @stream-click="handleStreamTileClick"
            />
          </div>

          <div class="vo-channel-config">
            <div class="vo-channel-tabs">
              <button
                v-for="ch in channels"
                :key="ch.id"
                type="button"
                class="vo-ch-btn"
                :class="{ 'is-active': activeChannelId === ch.id }"
                @click="activeChannelId = ch.id"
              >
                <span>{{ ch.id.toUpperCase() }}</span>
                <span class="vo-ch-state" :class="`is-${ch.offline ? 'offline' : ch.runtimeStatus}`">
                  {{ ch.offline ? '离线' : ch.runtimeStatus }}
                </span>
              </button>
            </div>

            <div class="vo-channel-url-row">
              <ElInput
                v-model="activeChannel.url"
                size="small"
                clearable
                placeholder="输入真实流地址 (.m3u8 / webrtc:// / whep:// / .flv / .mp4)"
                @keyup.enter="handleApplyUrlFeedback"
              />
              <ElButton size="small" type="primary" @click="handleApplyUrlFeedback">接入测试</ElButton>
              <ElSwitch
                v-model="activeChannel.offline"
                size="small"
                active-text="模拟离线"
                inactive-text="在线"
              />
            </div>

            <div class="vo-policy-row tabular-nums">
              <span>协议识别: <strong>{{ detectedProtocol.toUpperCase() }}</strong></span>
              <span>状态: <strong>{{ activeChannel.detail }}</strong></span>
              <span class="vo-policy-ctrl">
                重连上限
                <ElInputNumber
                  v-model="reconnectPolicy.maxRetries"
                  size="small"
                  :min="0"
                  :max="12"
                  controls-position="right"
                  style="width: 72px"
                />
              </span>
              <span class="vo-policy-ctrl">
                退避基数(ms)
                <ElInputNumber
                  v-model="reconnectPolicy.baseDelayMs"
                  size="small"
                  :min="500"
                  :max="10000"
                  :step="500"
                  controls-position="right"
                  style="width: 96px"
                />
              </span>
              <span>退避倍率: x{{ normalizedPolicy.backoffFactor }}</span>
            </div>
          </div>
        </div>
      </ScreenPanel>
    </div>

    <!-- Top Right: Live OSHI Server Health ScreenChartCard (permission guarded) -->
    <div style="grid-column: span 10; min-height: 0">
      <ScreenChartCard
        v-if="canViewServer && filteredMetrics.serverHealth && serverHealthOption"
        title="云端主机 OSHI 实时健康度"
        :subtitle="`${filteredMetrics.serverHealth.osName} | ${filteredMetrics.serverHealth.cpuNum}核 | 运行 ${filteredMetrics.serverHealth.runTime}`"
        :variant="panelVariant"
        :animated="animated"
        :echarts="echarts"
        :option="serverHealthOption"
        height="100%"
      >
        <template #extra>
          <ElTag
            size="small"
            effect="dark"
            :type="filteredMetrics.serverHealth.cpuUsage > 85 ? 'danger' : 'success'"
          >
            CPU {{ filteredMetrics.serverHealth.cpuUsage }}% | MEM
            {{ filteredMetrics.serverHealth.memUsage }}%
          </ElTag>
        </template>
      </ScreenChartCard>

      <ScreenPanel
        v-else
        title="云端主机 OSHI 实时健康度"
        subtitle="/monitor/server (节流 >= 18s)"
        :variant="panelVariant"
        :animated="animated"
      >
        <div class="vo-server-notice">
          <template v-if="!canViewServer">
            <strong>主机监控接口已按 RBAC 权限静默跳过</strong>
            <p>
              当前登录账号未授予 <code>monitor:server:list</code> 权限，大屏已自动省略
              <code>/monitor/server</code> 轮询，零 403 报错刷屏。
            </p>
          </template>
          <template v-else>
            <strong>正在采样云端 OSHI 主机指标...</strong>
            <p>已启用 >=18 秒节流保护，避免 OSHI 1 秒 CPU 采样阻塞业务轮询。</p>
          </template>
        </div>
      </ScreenPanel>
    </div>

    <!-- Bottom Left: Real Shelf Inspection Photo Cards from /vending/photo/list -->
    <div style="grid-column: span 14; min-height: 0">
      <ScreenPanel
        title="实景货架巡检抓拍墙"
        :subtitle="`来自 /vending/photo/list | 当前展示 ${Math.min(8, filteredMetrics.recentPhotoRows.length)} / ${filteredMetrics.recentPhotoRows.length} 份`"
        :variant="panelVariant"
        :animated="animated"
        :status="dataStatus"
        :updated-at="updatedAt"
      >
        <div v-if="filteredMetrics.recentPhotoRows.length > 0" class="vo-photo-wall-grid">
          <div
            v-for="row in filteredMetrics.recentPhotoRows.slice(0, 8)"
            :key="row.photoId"
            class="vo-photo-card"
            role="button"
            tabindex="0"
            @click="emit('preview-photo', row)"
            @keydown.enter.prevent="emit('preview-photo', row)"
          >
            <div class="vo-photo-thumb-wrap">
              <img
                v-if="row.shelfImage"
                :src="resolveAssetUrl(row.shelfImage)"
                :alt="`${row.cabinetCode} 货架图`"
                class="vo-photo-thumb"
              />
              <span class="vo-photo-badge" :class="`is-status-${row.reviewStatus}`">
                {{ row.reviewStatusLabel }}
              </span>
            </div>
            <div class="vo-photo-info">
              <div class="vo-photo-title">
                <strong>{{ row.cabinetCode }}</strong>
                <span>{{ row.areaName }}</span>
              </div>
              <div class="vo-photo-sub tabular-nums">
                <span>满载 {{ row.fillRateText }}</span>
                <span>置信 {{ row.confidenceText }}</span>
                <button
                  type="button"
                  class="vo-link-twin"
                  @click.stop="emit('open-twin', row.cabinetCode)"
                >
                  3D
                </button>
              </div>
            </div>
          </div>
        </div>
        <div v-else class="vo-server-notice">当前筛选条件下暂无陈列抓拍样本</div>
      </ScreenPanel>
    </div>

    <!-- Bottom Right: Stream Debugger Live Telemetry & Replay Panel -->
    <div style="grid-column: span 10; min-height: 0">
      <ScreenPanel
        title="实时轮询流诊断与帧回放"
        subtitle="@vebk/screen-3d createStreamDebugger"
        :variant="panelVariant"
        :animated="animated"
      >
        <template #extra>
          <ElTag size="small" effect="dark" :type="streamStats.connected ? 'success' : 'warning'">
            {{ streamStats.replaying ? 'REPLAY' : streamStats.connected ? 'LIVE' : 'SIM-OFFLINE' }}
          </ElTag>
        </template>

        <div class="vo-dbg-wrap">
          <div class="vo-dbg-kpis tabular-nums">
            <span>录制帧: <strong>{{ streamStats.frameCount }}</strong></span>
            <span>末次序号: <strong>#{{ streamStats.lastSeq ?? '--' }}</strong></span>
            <span>缺口/补拉: <strong>{{ streamStats.gapCount }} / {{ streamStats.backfilledFrames }}</strong></span>
          </div>

          <div class="vo-dbg-actions">
            <ElButton
              size="small"
              :type="simulatedOffline ? 'success' : 'warning'"
              plain
              @click="emit('toggle-offline')"
            >
              {{ simulatedOffline ? '恢复重连' : '模拟断线' }}
            </ElButton>
            <ElButton size="small" plain @click="emit('trigger-backfill')">缺口补拉</ElButton>
            <ElButton
              v-if="!streamStats.replaying"
              size="small"
              type="primary"
              plain
              :disabled="streamStats.frameCount === 0"
              @click="emit('replay-frames')"
            >
              2x 帧回放
            </ElButton>
            <ElButton v-else size="small" type="danger" plain @click="emit('stop-replay')">
              停止回放
            </ElButton>
            <ElButton size="small" plain @click="emit('export-frames-json')">复制帧 JSON</ElButton>
            <ElButton size="small" plain @click="emit('clear-frames')">清空</ElButton>
          </div>

          <div class="vo-dbg-frames tabular-nums">
            <div v-for="frame in recentFrames" :key="`${frame.index}-${frame.timestamp}`" class="vo-frame-row">
              <span class="vo-frame-seq">#{{ frame.seq ?? frame.index }}</span>
              <span class="vo-frame-src" :class="`is-${frame.source}`">{{ frame.source }}</span>
              <span class="vo-frame-meta">
                货柜 {{ frame.payload.cabinets.length }} | 照片 {{ frame.payload.photos.length }}
              </span>
              <span class="vo-frame-ts">{{ formatFrameTime(frame.timestamp) }}</span>
            </div>
            <div v-if="recentFrames.length === 0" class="vo-frame-empty">
              等待首个真实业务轮询帧入队...
            </div>
          </div>
        </div>
      </ScreenPanel>
    </div>
  </ScreenGrid>
</template>

<style scoped>
.vo-video-workspace {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  min-height: 0;
}

.vo-wall-slot {
  flex: 1;
  min-height: 190px;
}

.vo-channel-config {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-surface-elevated);
  flex-shrink: 0;
}

.vo-channel-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.vo-ch-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 4px;
  border: 1px solid var(--vebk-screen-border);
  background: transparent;
  color: var(--vebk-screen-text-muted);
  font-size: 11px;
  cursor: pointer;
}

.vo-ch-btn.is-active {
  border-color: var(--vebk-screen-accent);
  background-color: var(--vebk-screen-accent-soft);
  color: var(--vebk-screen-text);
}

.vo-ch-state {
  font-size: 10px;
  text-transform: uppercase;
}

.vo-ch-state.is-playing {
  color: var(--vebk-screen-success);
}

.vo-ch-state.is-reconnecting,
.vo-ch-state.is-connecting {
  color: var(--vebk-screen-warning);
}

.vo-ch-state.is-error,
.vo-ch-state.is-offline {
  color: var(--vebk-screen-text-muted);
}

.vo-channel-url-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.vo-policy-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: var(--vebk-screen-text-muted);
}

.vo-policy-row strong {
  color: var(--vebk-screen-accent);
}

.vo-policy-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.vo-server-notice {
  height: 100%;
  min-height: 140px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  padding: 16px;
  font-size: 12px;
  color: var(--vebk-screen-text-muted);
}

.vo-server-notice strong {
  color: var(--vebk-screen-text);
  font-size: 13px;
}

.vo-server-notice p {
  margin: 0;
  max-width: 420px;
  line-height: 1.55;
}

.vo-photo-wall-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  height: 100%;
  overflow-y: auto;
}

.vo-photo-card {
  display: flex;
  flex-direction: column;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-surface-elevated);
  cursor: pointer;
  transition: border-color 0.16s ease;
}

.vo-photo-card:hover {
  border-color: var(--vebk-screen-accent);
}

.vo-photo-thumb-wrap {
  position: relative;
  height: 76px;
  background-color: #0b1426;
}

.vo-photo-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.vo-photo-badge {
  position: absolute;
  top: 4px;
  right: 4px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  background-color: rgb(15 23 42 / 86%);
  color: #e2e8f0;
}

.vo-photo-badge.is-status-0 {
  color: var(--vebk-screen-warning);
}

.vo-photo-badge.is-status-1 {
  color: var(--vebk-screen-success);
}

.vo-photo-badge.is-status-2 {
  color: var(--vebk-screen-danger);
}

.vo-photo-info {
  padding: 5px 7px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.vo-photo-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--vebk-screen-text);
}

.vo-photo-title span {
  color: var(--vebk-screen-text-muted);
}

.vo-photo-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  color: var(--vebk-screen-text-muted);
}

.vo-link-twin {
  padding: 0 5px;
  border-radius: 3px;
  border: 1px solid var(--vebk-screen-border);
  background: transparent;
  color: var(--vebk-screen-accent);
  font-size: 10px;
  cursor: pointer;
}

.vo-dbg-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  min-height: 0;
}

.vo-dbg-kpis {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--vebk-screen-text-muted);
}

.vo-dbg-kpis strong {
  color: var(--vebk-screen-accent);
}

.vo-dbg-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.vo-dbg-frames {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11px;
}

.vo-frame-row {
  display: grid;
  grid-template-columns: 44px 66px minmax(0, 1fr) 68px;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 4px;
  border: 1px solid var(--vebk-screen-border);
  background-color: rgb(255 255 255 / 3%);
}

.vo-frame-seq {
  color: var(--vebk-screen-accent);
  font-weight: 700;
}

.vo-frame-src {
  text-transform: uppercase;
  font-size: 10px;
  font-weight: 600;
}

.vo-frame-src.is-live {
  color: var(--vebk-screen-success);
}

.vo-frame-src.is-backfill {
  color: var(--vebk-screen-warning);
}

.vo-frame-src.is-replay {
  color: var(--vebk-screen-accent);
}

.vo-frame-meta {
  color: var(--vebk-screen-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-frame-ts {
  color: var(--vebk-screen-text-muted);
  text-align: right;
}

.vo-frame-empty {
  padding: 16px;
  text-align: center;
  color: var(--vebk-screen-text-muted);
}
</style>
