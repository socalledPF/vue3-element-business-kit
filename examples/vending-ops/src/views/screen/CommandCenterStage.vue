<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ElButton,
  ElDialog,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElMessage,
  ElOption,
  ElPopover,
  ElSelect,
  ElSwitch,
  ElTag,
} from 'element-plus'
import {
  Back,
  Bell,
  Cpu,
  Download,
  Grid,
  Monitor,
  MuteNotification,
  Refresh,
  Setting,
} from '@element-plus/icons-vue'
import {
  provideScreenLinkage,
  useScreenAlert,
  useScreenTheme,
  type ScreenHeaderVariant,
  type ScreenPanelVariant,
  type ScreenScaleMode,
  type ScreenStageSlide,
  type ScreenThemeKey,
} from '@vebk/screen'
import type { StreamDebuggerController, StreamDebuggerStats } from '@vebk/screen-3d'
import { copyToClipboard } from '@vebk/ui/utils'
import {
  filterVendingSnapshotByLinkage,
  useVendingScreenData,
  type VendingPhotoBoardRow,
  type VendingScreenMetrics,
  type VendingScreenSnapshot,
} from '@/composables/useVendingScreenData'
import { useAuthStore } from '@/stores/auth'
import { resolveAssetUrl } from '@/utils/asset'
import DigitalTwinStageTab from './DigitalTwinStageTab.vue'
import OverviewStageTab from './OverviewStageTab.vue'
import VideoDiagnosticsStageTab from './VideoDiagnosticsStageTab.vue'

defineProps<{
  scaleMode: ScreenScaleMode
  headerVariant: ScreenHeaderVariant
  panelVariant: ScreenPanelVariant
  animated: boolean
  debuggerHudVisible: boolean
  exporting: boolean
  isFullscreen: boolean
}>()

const emit = defineEmits<{
  (e: 'update:scaleMode', val: ScreenScaleMode): void
  (e: 'update:theme', val: ScreenThemeKey): void
  (e: 'update:headerVariant', val: ScreenHeaderVariant): void
  (e: 'update:panelVariant', val: ScreenPanelVariant): void
  (e: 'update:animated', val: boolean): void
  (e: 'toggle-debugger-hud'): void
  (e: 'toggle-fullscreen'): void
  (e: 'export-report', format: 'png' | 'svg' | 'pdf'): void
  (e: 'stream-ready', controller: StreamDebuggerController<VendingScreenSnapshot>): void
  (e: 'stream-stats-change', stats: StreamDebuggerStats): void
  (e: 'metrics-change', metrics: VendingScreenMetrics): void
}>()

const router = useRouter()
const authStore = useAuthStore()

// Inject ScreenThemeContext provided by parent ScreenContainer
const themeCtx = useScreenTheme()

// Provide ScreenLinkageContext for the entire command center subtree
const linkage = provideScreenLinkage({ area: '', cabinetCode: '' }, false)

const activeTab = ref<'overview' | 'twin3d' | 'video'>('overview')
const previewDialogVisible = ref(false)
const previewPhoto = ref<VendingPhotoBoardRow | null>(null)

const HEADER_VARIANTS: Array<{ value: ScreenHeaderVariant; label: string }> = [
  { value: 'cyber-wing', label: '星舰飞翼 (cyber-wing)' },
  { value: 'tech', label: '科技冠顶 (tech)' },
  { value: 'bordered', label: '全景边框 (bordered)' },
  { value: 'minimal', label: '极简底线 (minimal)' },
  { value: 'arc-horizon', label: '弧光穹顶 (arc-horizon)' },
  { value: 'mecha-bracket', label: '机甲双轨 (mecha-bracket)' },
  { value: 'command-ribbon', label: '政企飘带 (command-ribbon)' },
  { value: 'pulse-wave', label: '脉冲频谱 (pulse-wave)' },
  { value: 'holo-crest', label: '全息冠顶 (holo-crest)' },
]

const PANEL_VARIANTS: Array<{ value: ScreenPanelVariant; label: string }> = [
  { value: 'title-notch', label: '斜切标题槽 (title-notch)' },
  { value: 'tech', label: '科技光角 (tech)' },
  { value: 'glass', label: '毛玻璃 (glass)' },
  { value: 'clean', label: '极简卡片 (clean)' },
  { value: 'chamfer-hud', label: '八角切角 (chamfer-hud)' },
  { value: 'scan-beam', label: '流光巡检 (scan-beam)' },
  { value: 'cyber-corners', label: '双层光角 (cyber-corners)' },
  { value: 'grid-blueprint', label: '蓝图准星 (grid-blueprint)' },
  { value: 'executive-ridge', label: '政企浮雕 (executive-ridge)' },
]

const SCALE_MODES: Array<{ value: ScreenScaleMode; label: string }> = [
  { value: 'responsive', label: '响应式铺满 (responsive)' },
  { value: 'fit', label: '16:9 等比缩放 (fit)' },
  { value: 'fill', label: '强铺满拉伸 (fill)' },
]

const canViewInspectors = computed(() => authStore.can('vending:inspector:list'))
const canViewRecognitions = computed(() => authStore.can('vending:recognition:list'))
const canViewServer = computed(() => authStore.can('monitor:server:list'))

const screenData = useVendingScreenData({
  pollInterval: 15_000,
  serverThrottleMs: 18_000,
})

const {
  snapshot,
  metrics: allMetrics,
  status: dataStatus,
  updatedAt,
  limitedPermissions,
  refresh,
  streamDebugger,
  streamStats,
  streamFrames,
  streamGaps,
  simulatedOffline,
  toggleSimulatedOffline,
  triggerGapBackfill,
  replayRecordedFrames,
  stopReplayFrames,
  clearRecordedFrames,
} = screenData

emit('stream-ready', streamDebugger)

watch(
  streamStats,
  (stats) => {
    emit('stream-stats-change', stats)
  },
  { immediate: true, deep: true },
)

const activeArea = computed(() => String(linkage.filters.area ?? ''))
const activeCabinetCode = computed(() => String(linkage.filters.cabinetCode ?? ''))
const hasActiveFilter = computed(() => Boolean(activeArea.value || activeCabinetCode.value))

// Keep area & cabinetCode linkage consistent on drill events
const offDrill = linkage.onDrill((event) => {
  if (event.dimension === 'area') {
    const nextArea = String(event.value ?? '')
    if (nextArea && activeCabinetCode.value) {
      const hit = allMetrics.value.venueNodes.find((v) => v.cabinetCode === activeCabinetCode.value)
      if (hit && hit.areaName !== nextArea) {
        linkage.setFilter('cabinetCode', '')
      }
    }
  } else if (event.dimension === 'cabinetCode') {
    const nextCode = String(event.value ?? '')
    if (nextCode) {
      const hit = allMetrics.value.venueNodes.find((v) => v.cabinetCode === nextCode)
      if (hit && activeArea.value && hit.areaName !== activeArea.value) {
        linkage.setFilter('area', hit.areaName)
      }
    }
  }
})

onBeforeUnmount(() => {
  offDrill()
})

const filteredMetrics = computed<VendingScreenMetrics>(() =>
  filterVendingSnapshotByLinkage(snapshot.value, {
    area: activeArea.value,
    cabinetCode: activeCabinetCode.value,
  }),
)

watch(
  filteredMetrics,
  (m) => {
    emit('metrics-change', m)
  },
  { immediate: true },
)

// Evaluate real threshold alerts via @vebk/screen useScreenAlert
const screenAlert = useScreenAlert({
  maxQueue: 24,
  dedupeWindowMs: 12_000,
  stickyMinLevel: 'critical',
  speech: { enabled: false, lang: 'zh-CN', minLevel: 'critical' },
})

watch(
  () => allMetrics.value.alerts,
  (nextAlerts) => {
    for (const item of nextAlerts) {
      screenAlert.push({
        id: item.id,
        title: item.title,
        message: item.message,
        level: item.level,
        source: item.source,
        dedupeKey: item.dedupeKey,
        timestamp: item.timestamp,
        meta: {
          areaName: item.areaName,
          cabinetCode: item.cabinetCode,
          category: item.category,
        },
      })
    }
  },
  { immediate: true },
)

const stageSlides = computed<ScreenStageSlide[]>(() => [
  {
    id: 'overview',
    code: '01',
    label: '全景运营总览',
    badge: `${filteredMetrics.value.totalCabinets}台`,
  },
  {
    id: 'twin3d',
    code: '02',
    label: '3D 货柜数字孪生',
    badge: `${filteredMetrics.value.hotspots3d.length}点位`,
  },
  {
    id: 'video',
    code: '03',
    label: '巡检画面墙 & 实时流诊断',
    badge: `${filteredMetrics.value.recentPhotoRows.length}样本`,
  },
])

const lastSyncText = computed(() => {
  if (!updatedAt.value) return '等待采样'
  return new Date(updatedAt.value).toLocaleTimeString('zh-CN', { hour12: false })
})

const headerSubtitle = computed(() => {
  const m = filteredMetrics.value
  const scope = activeCabinetCode.value
    ? `聚焦货柜 ${activeCabinetCode.value}`
    : activeArea.value
      ? `聚焦片区 ${activeArea.value}`
      : '全网四大片区实时直连'
  return `${scope} | 货柜 ${m.totalCabinets} 台 | 满载率 ${m.avgFillRate}% | AI 置信度 ${m.avgConfidence}%`
})

function handleThemeSelect(next: ScreenThemeKey) {
  themeCtx.setTheme(next)
  emit('update:theme', next)
}

function handlePreviewPhoto(row: VendingPhotoBoardRow) {
  previewPhoto.value = row
  previewDialogVisible.value = true
}

function handleOpenTwin(cabinetCode: string) {
  linkage.setFilter('cabinetCode', cabinetCode)
  activeTab.value = 'twin3d'
  previewDialogVisible.value = false
}

async function handleManualRefresh() {
  await refresh()
  ElMessage.success('已同步云端最新业务快照')
}

async function handleTriggerBackfill() {
  const recovered = await triggerGapBackfill()
  if (recovered > 0) {
    ElMessage.success(`缺口补拉完成，已恢复 ${recovered} 帧真实快照`)
  } else {
    ElMessage.warning('当前未能补拉新帧，请检查网络或模拟断线状态')
  }
}

async function handleExportFramesJson() {
  const json = streamDebugger.exportFramesJson()
  const ok = await copyToClipboard(json)
  if (ok) {
    ElMessage.success(`已复制 ${streamStats.value.frameCount} 帧调试日志 JSON 到剪贴板`)
  } else {
    ElMessage.info('已生成流调试 JSON（当前浏览器环境限制剪贴板写入）')
  }
}

function handleExportCommand(command: string | number | object) {
  if (command === 'png' || command === 'svg' || command === 'pdf') {
    emit('export-report', command)
  }
}
</script>

<template>
  <div class="vo-stage-root">
    <!-- Top ScreenHeader with 9 SVG variants, navigation, theme, export & debugger HUD controls -->
    <ScreenHeader
      title="VendingOps 智能货柜实时指挥大屏"
      :subtitle="headerSubtitle"
      :variant="headerVariant"
      :animated="animated"
      show-clock
      show-fullscreen
      :show-demo-badge="false"
      @fullscreen="emit('toggle-fullscreen')"
    >
      <template #left>
        <div class="vo-header-left-tools">
          <ElButton size="small" :icon="Back" @click="router.push('/dashboard')">
            运维后台
          </ElButton>
          <ElButton size="small" :icon="Grid" @click="router.push('/screen-studio')">
            设计器
          </ElButton>
          <ScreenDecoration
            type="status-badge"
            :variant="dataStatus === 'live' ? 'live' : 'stale'"
            :title="dataStatus === 'live' ? '云端实时' : dataStatus === 'loading' ? '加载中' : '数据延迟'"
            :subtitle="lastSyncText"
            :animated="animated"
          />
        </div>
      </template>

      <template #right>
        <div class="vo-header-right-tools">
          <ElPopover placement="bottom-end" :width="336" trigger="click">
            <template #reference>
              <ElButton size="small" :icon="Setting">大屏外观</ElButton>
            </template>

            <div class="vo-appearance-pop">
              <div class="vo-pop-row">
                <span>大屏主题 (useScreenTheme)</span>
                <ElSelect
                  :model-value="themeCtx.themeKey.value"
                  size="small"
                  style="width: 172px"
                  @update:model-value="handleThemeSelect"
                >
                  <ElOption
                    v-for="item in themeCtx.themes"
                    :key="item.key"
                    :label="item.name"
                    :value="item.key"
                  />
                </ElSelect>
              </div>

              <div class="vo-pop-row">
                <span>缩放适配 (ScreenContainer)</span>
                <ElSelect
                  :model-value="scaleMode"
                  size="small"
                  style="width: 172px"
                  @update:model-value="(val: ScreenScaleMode) => emit('update:scaleMode', val)"
                >
                  <ElOption
                    v-for="item in SCALE_MODES"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </ElSelect>
              </div>

              <div class="vo-pop-row">
                <span>顶栏样式 (9 种 SVG)</span>
                <ElSelect
                  :model-value="headerVariant"
                  size="small"
                  style="width: 172px"
                  @update:model-value="(val: ScreenHeaderVariant) => emit('update:headerVariant', val)"
                >
                  <ElOption
                    v-for="item in HEADER_VARIANTS"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </ElSelect>
              </div>

              <div class="vo-pop-row">
                <span>面板边框 (9 种 SVG)</span>
                <ElSelect
                  :model-value="panelVariant"
                  size="small"
                  style="width: 172px"
                  @update:model-value="(val: ScreenPanelVariant) => emit('update:panelVariant', val)"
                >
                  <ElOption
                    v-for="item in PANEL_VARIANTS"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </ElSelect>
              </div>

              <div class="vo-pop-row">
                <span>边框流光动效</span>
                <ElSwitch
                  :model-value="animated"
                  size="small"
                  @update:model-value="(val: string | number | boolean) => emit('update:animated', Boolean(val))"
                />
              </div>
            </div>
          </ElPopover>

          <ElDropdown trigger="click" @command="handleExportCommand">
            <ElButton size="small" :icon="Download" :loading="exporting">导出报告</ElButton>
            <template #dropdown>
              <ElDropdownMenu>
                <ElDropdownItem command="png">导出高清截图 (PNG)</ElDropdownItem>
                <ElDropdownItem command="svg">导出矢量简报 (SVG)</ElDropdownItem>
                <ElDropdownItem command="pdf">打印 / 导出 PDF 报告</ElDropdownItem>
              </ElDropdownMenu>
            </template>
          </ElDropdown>

          <ElButton
            size="small"
            :type="debuggerHudVisible ? 'warning' : 'default'"
            :icon="Cpu"
            @click="emit('toggle-debugger-hud')"
          >
            流调试 HUD
          </ElButton>

          <ElButton
            size="small"
            :icon="Refresh"
            :loading="dataStatus === 'loading'"
            @click="handleManualRefresh"
          />
        </div>
      </template>
    </ScreenHeader>

    <!-- Live Alert Strip + Cross-Filter Linkage Pill + Permission Guard Notice -->
    <div class="vo-status-ribbon">
      <div class="vo-ribbon-left">
        <div
          v-if="screenAlert.activeAlert.value"
          class="vo-live-alert-pill"
          :class="`is-${screenAlert.activeAlert.value.level}`"
        >
          <span class="vo-alert-pulse" />
          <strong class="vo-alert-level">
            {{ screenAlert.activeAlert.value.level.toUpperCase() }}
          </strong>
          <span class="vo-alert-msg">
            {{ screenAlert.activeAlert.value.title }}
            <template v-if="screenAlert.activeAlert.value.message">
              - {{ screenAlert.activeAlert.value.message }}
            </template>
          </span>
          <button
            type="button"
            class="vo-ribbon-btn"
            @click="screenAlert.acknowledge(screenAlert.activeAlert.value.id)"
          >
            确认
          </button>
          <button
            v-if="screenAlert.unreadCount.value > 1"
            type="button"
            class="vo-ribbon-btn"
            @click="screenAlert.acknowledgeAll()"
          >
            全部已读 ({{ screenAlert.unreadCount.value }})
          </button>
        </div>

        <div v-else class="vo-live-alert-pill is-normal">
          <ScreenDecoration
            type="status-badge"
            variant="fps"
            title="全链路阈值正常"
            :subtitle="`帧 #${streamStats.lastSeq ?? 0}`"
          />
        </div>
      </div>

      <div class="vo-ribbon-right">
        <div v-if="hasActiveFilter" class="vo-filter-pill">
          <span>联动筛选:</span>
          <ElTag v-if="activeArea" size="small" type="primary" effect="dark">
            片区 {{ activeArea }}
          </ElTag>
          <ElTag v-if="activeCabinetCode" size="small" type="warning" effect="dark">
            货柜 {{ activeCabinetCode }}
          </ElTag>
          <button type="button" class="vo-ribbon-btn is-reset" @click="linkage.resetFilters()">
            重置联动
          </button>
        </div>

        <ElPopover
          v-if="limitedPermissions.length > 0"
          placement="bottom-end"
          :width="300"
          trigger="hover"
        >
          <template #reference>
            <ElTag size="small" type="info" effect="plain">
              按权限精简 {{ limitedPermissions.length }} 项接口
            </ElTag>
          </template>
          <div class="vo-limited-list">
            <div class="vo-limited-title">RBAC 权限保护生效 (零 403 报错)</div>
            <div v-for="item in limitedPermissions" :key="item.permission" class="vo-limited-item">
              <strong>{{ item.resource }}</strong>
              <span>{{ item.reason }}</span>
            </div>
          </div>
        </ElPopover>

        <button
          type="button"
          class="vo-ribbon-icon-btn"
          :title="screenAlert.muted.value ? '开启语音播报' : '静音告警播报'"
          @click="screenAlert.toggleMute()"
        >
          <component :is="screenAlert.muted.value ? MuteNotification : Bell" class="vo-tiny-icon" />
          <span>{{ screenAlert.muted.value ? '静音' : '播报' }}</span>
        </button>
      </div>
    </div>

    <!-- 3-Stage ScreenTabStage -->
    <ScreenTabStage
      v-model="activeTab"
      class="vo-main-tab-stage"
      title="指挥视角"
      variant="tech"
      :slides="stageSlides"
      :autoplay="false"
      keep-alive
      :show-play-toggle="true"
    >
      <template #extra>
        <div class="vo-tab-extra-chips tabular-nums">
          <span>规模模式: {{ scaleMode }}</span>
          <span>主题: {{ themeCtx.theme.value.name }}</span>
        </div>
      </template>

      <template #slide-overview>
        <OverviewStageTab
          :all-metrics="allMetrics"
          :filtered-metrics="filteredMetrics"
          :inspectors="snapshot?.inspectors ?? []"
          :can-view-inspectors="canViewInspectors"
          :can-view-recognitions="canViewRecognitions"
          :panel-variant="panelVariant"
          :animated="animated"
          :data-status="dataStatus"
          :updated-at="updatedAt"
          :active-area="activeArea"
          :active-cabinet-code="activeCabinetCode"
          @preview-photo="handlePreviewPhoto"
          @open-twin="handleOpenTwin"
        />
      </template>

      <template #slide-twin3d>
        <DigitalTwinStageTab
          :all-metrics="allMetrics"
          :panel-variant="panelVariant"
          :animated="animated"
          :data-status="dataStatus"
          :updated-at="updatedAt"
          :active-area="activeArea"
          :active-cabinet-code="activeCabinetCode"
          @preview-photo="handlePreviewPhoto"
        />
      </template>

      <template #slide-video>
        <VideoDiagnosticsStageTab
          :filtered-metrics="filteredMetrics"
          :can-view-server="canViewServer"
          :panel-variant="panelVariant"
          :animated="animated"
          :data-status="dataStatus"
          :updated-at="updatedAt"
          :stream-stats="streamStats"
          :stream-frames="streamFrames"
          :stream-gaps="streamGaps"
          :simulated-offline="simulatedOffline"
          @preview-photo="handlePreviewPhoto"
          @open-twin="handleOpenTwin"
          @toggle-offline="toggleSimulatedOffline"
          @trigger-backfill="handleTriggerBackfill"
          @replay-frames="replayRecordedFrames(2)"
          @stop-replay="stopReplayFrames"
          @clear-frames="clearRecordedFrames"
          @export-frames-json="handleExportFramesJson"
        />
      </template>
    </ScreenTabStage>

    <!-- Shelf Photo Inspection Preview Modal -->
    <ElDialog
      v-model="previewDialogVisible"
      :title="previewPhoto ? `货柜 ${previewPhoto.cabinetCode} 实景陈列抓拍 #${previewPhoto.photoId}` : '货架抓拍预览'"
      width="680px"
      append-to-body
    >
      <div v-if="previewPhoto" class="vo-preview-dialog">
        <div class="vo-preview-img-box">
          <img
            v-if="previewPhoto.shelfImage"
            :src="resolveAssetUrl(previewPhoto.shelfImage)"
            :alt="`${previewPhoto.cabinetCode} 货架图`"
            class="vo-preview-img"
          />
          <div v-else class="vo-preview-empty">暂无货架原图</div>
        </div>

        <div class="vo-preview-meta tabular-nums">
          <div class="vo-pm-item">
            <span>所属片区</span>
            <strong>{{ previewPhoto.areaName }}</strong>
          </div>
          <div class="vo-pm-item">
            <span>点位名称</span>
            <strong>{{ previewPhoto.cabinetName }}</strong>
          </div>
          <div class="vo-pm-item">
            <span>满载率</span>
            <strong>{{ previewPhoto.fillRateText }}</strong>
          </div>
          <div class="vo-pm-item">
            <span>AI 置信度</span>
            <strong>{{ previewPhoto.confidenceText }}</strong>
          </div>
          <div class="vo-pm-item">
            <span>识别商品数</span>
            <strong>{{ previewPhoto.productCount }} 件</strong>
          </div>
          <div class="vo-pm-item">
            <span>审核状态</span>
            <strong>{{ previewPhoto.reviewStatusLabel }}</strong>
          </div>
          <div class="vo-pm-item">
            <span>抓拍时间</span>
            <strong>{{ previewPhoto.shotTime }}</strong>
          </div>
          <div v-if="previewPhoto.rejectReason" class="vo-pm-item is-full">
            <span>驳回原因</span>
            <strong>{{ previewPhoto.rejectReason }}</strong>
          </div>
        </div>

        <div class="vo-preview-actions">
          <ElButton @click="previewDialogVisible = false">关闭</ElButton>
          <ElButton
            type="primary"
            :icon="Monitor"
            @click="handleOpenTwin(previewPhoto.cabinetCode)"
          >
            定位至 3D 货柜数字孪生
          </ElButton>
        </div>
      </div>
    </ElDialog>
  </div>
</template>

<style scoped>
.vo-stage-root {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  width: 100%;
  height: 100%;
  gap: 8px;
}

.vo-header-left-tools,
.vo-header-right-tools {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: nowrap;
}

.vo-appearance-pop {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vo-pop-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}

.vo-status-ribbon {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 12px;
  border-radius: 6px;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-surface);
  flex-shrink: 0;
  min-height: 36px;
}

.vo-ribbon-left,
.vo-ribbon-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.vo-live-alert-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  min-width: 0;
}

.vo-alert-pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background-color: var(--vebk-screen-warning);
}

.vo-live-alert-pill.is-critical .vo-alert-pulse,
.vo-live-alert-pill.is-danger .vo-alert-pulse {
  background-color: var(--vebk-screen-danger);
}

.vo-alert-level {
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  color: var(--vebk-screen-warning);
  flex-shrink: 0;
}

.vo-live-alert-pill.is-critical .vo-alert-level,
.vo-live-alert-pill.is-danger .vo-alert-level {
  color: var(--vebk-screen-danger);
}

.vo-alert-msg {
  color: var(--vebk-screen-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--vebk-screen-border-strong, var(--vebk-screen-accent));
  background-color: var(--vebk-screen-accent-soft);
  font-size: 11px;
  color: var(--vebk-screen-text);
}

.vo-ribbon-btn {
  padding: 2px 8px;
  border-radius: 4px;
  border: 1px solid var(--vebk-screen-border);
  background: transparent;
  color: var(--vebk-screen-accent);
  font-size: 11px;
  cursor: pointer;
  flex-shrink: 0;
}

.vo-ribbon-btn:hover {
  background-color: var(--vebk-screen-accent-soft);
}

.vo-ribbon-btn.is-reset {
  border-color: var(--vebk-screen-accent);
  font-weight: 600;
}

.vo-ribbon-icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 4px;
  border: 1px solid var(--vebk-screen-border);
  background: transparent;
  color: var(--vebk-screen-text-muted);
  font-size: 11px;
  cursor: pointer;
}

.vo-ribbon-icon-btn:hover {
  border-color: var(--vebk-screen-accent);
  color: var(--vebk-screen-accent);
}

.vo-tiny-icon {
  width: 13px;
  height: 13px;
}

.vo-limited-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.vo-limited-title {
  font-weight: 700;
  padding-bottom: 4px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.vo-limited-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
}

.vo-main-tab-stage {
  flex: 1;
  min-height: 0;
  background-color: transparent !important;
  border: 1px solid var(--vebk-screen-border);
}

.vo-main-tab-stage :deep(.vebk-screen-tab-stage__body) {
  padding: 10px;
}

.vo-tab-extra-chips {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: var(--vebk-screen-text-muted);
}

.vo-preview-dialog {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-preview-img-box {
  width: 100%;
  min-height: 240px;
  max-height: 360px;
  border-radius: 8px;
  overflow: hidden;
  background-color: #0b1426;
  display: flex;
  align-items: center;
  justify-content: center;
}

.vo-preview-img {
  max-width: 100%;
  max-height: 360px;
  object-fit: contain;
  display: block;
}

.vo-preview-empty {
  color: #94a3b8;
  font-size: 13px;
}

.vo-preview-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
  font-size: 13px;
}

.vo-pm-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 6px;
  border-bottom: 1px dashed var(--el-border-color-lighter);
}

.vo-pm-item.is-full {
  grid-column: span 2;
}

.vo-pm-item span {
  color: var(--el-text-color-secondary);
}

.vo-preview-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
