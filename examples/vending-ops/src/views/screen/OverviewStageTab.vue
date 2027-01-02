<script setup lang="ts">
import { computed, ref } from 'vue'
import * as echarts from 'echarts'
import { ElButton, ElTag } from 'element-plus'
import {
  useScreenLinkage,
  useScreenTheme,
  type ScreenDataStatus,
  type ScreenPanelVariant,
  type ScreenRankItem,
  type ScreenScrollColumn,
  type ScreenStageAdapter,
  type ScreenStageSlide,
} from '@vebk/screen'
import { createOfflineGeoAdapter, type GeoMarkerPoint } from '@vebk/screen-geo'
import {
  CANONICAL_AREAS,
  type VendingPhotoBoardRow,
  type VendingScreenMetrics,
} from '@/composables/useVendingScreenData'
import type { Inspector } from '@/types/vending'

const props = defineProps<{
  allMetrics: VendingScreenMetrics
  filteredMetrics: VendingScreenMetrics
  inspectors: Inspector[]
  canViewInspectors: boolean
  canViewRecognitions: boolean
  panelVariant: ScreenPanelVariant
  animated: boolean
  dataStatus: ScreenDataStatus
  updatedAt: number | null
  activeArea: string
  activeCabinetCode: string
}>()

const emit = defineEmits<{
  (e: 'preview-photo', row: VendingPhotoBoardRow): void
  (e: 'open-twin', cabinetCode: string): void
}>()

const linkage = useScreenLinkage()
const themeCtx = useScreenTheme()

const rankMode = ref<'area' | 'cabinet'>('area')

const rankItems = computed<ScreenRankItem[]>(() => {
  if (rankMode.value === 'area') {
    return props.allMetrics.areaRankList
  }
  const list = props.activeArea
    ? props.allMetrics.cabinetRankList.filter((item) => item.areaName === props.activeArea)
    : props.allMetrics.cabinetRankList
  return list.slice(0, 8)
})

const activeRankId = computed<string | null>(() => {
  if (rankMode.value === 'area') {
    return props.activeArea || null
  }
  return props.activeCabinetCode || null
})

function handleGeoPointSelect(point: GeoMarkerPoint) {
  const kind = point.meta?.kind
  if (kind === 'area') {
    const areaName = String(point.meta?.areaName ?? '')
    if (!areaName) return
    const nextArea = props.activeArea === areaName ? '' : areaName
    linkage.emitDrill({
      sourceId: 'vending-geo-map',
      dimension: 'area',
      value: nextArea,
      label: nextArea || undefined,
    })
    return
  }

  const code = String(point.meta?.cabinetCode ?? point.id)
  if (!code) return
  const nextCode = props.activeCabinetCode === code ? '' : code
  linkage.emitDrill({
    sourceId: 'vending-geo-map',
    dimension: 'cabinetCode',
    value: nextCode,
    label: nextCode || undefined,
  })
}

const geoAdapter = createOfflineGeoAdapter({
  badgeText: '@vebk/screen-geo 矢量拓扑',
  sourceId: 'vending-geo-map',
  onPointClick: handleGeoPointSelect,
}) as unknown as ScreenStageAdapter

function handleSelectAreaPill(area: string) {
  const nextArea = props.activeArea === area ? '' : area
  linkage.emitDrill({
    sourceId: 'vending-area-toolbar',
    dimension: 'area',
    value: nextArea,
    label: nextArea || undefined,
  })
}

function handleRankSelect(item: ScreenRankItem) {
  const id = String(item.id ?? '')
  if (!id) return
  if (rankMode.value === 'area') {
    const next = props.activeArea === id ? '' : id
    linkage.emitDrill({
      sourceId: 'vending-rank-bar',
      dimension: 'area',
      value: next,
      label: next || undefined,
    })
  } else {
    const next = props.activeCabinetCode === id ? '' : id
    linkage.emitDrill({
      sourceId: 'vending-rank-bar',
      dimension: 'cabinetCode',
      value: next,
      label: next || undefined,
    })
  }
}

const overviewChartOption = computed(() => {
  const areas = props.filteredMetrics.areaBreakdown
  const colors = themeCtx.theme.value.chartColors
  const textMuted = themeCtx.theme.value.tokens['--vebk-screen-text-muted'] || '#8ba3c7'
  const borderColor = themeCtx.theme.value.tokens['--vebk-screen-border'] || 'rgba(56,189,248,0.28)'

  return {
    tooltip: { trigger: 'axis' },
    legend: {
      top: 0,
      left: 4,
      itemWidth: 10,
      itemHeight: 8,
      textStyle: { color: textMuted, fontSize: 11 },
      data: ['货柜数', '平均满载率'],
    },
    grid: { left: 36, right: '42%', top: 34, bottom: 26 },
    xAxis: {
      type: 'category',
      data: areas.map((a) => a.areaName),
      axisLabel: { color: textMuted, fontSize: 11 },
      axisLine: { lineStyle: { color: borderColor } },
    },
    yAxis: [
      {
        type: 'value',
        minInterval: 1,
        axisLabel: { color: textMuted, fontSize: 10 },
        splitLine: { lineStyle: { color: borderColor, type: 'dashed' } },
      },
      {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { color: textMuted, fontSize: 10, formatter: '{value}%' },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: '货柜数',
        type: 'bar',
        barWidth: 16,
        itemStyle: { color: colors[1] || '#3b82f6', borderRadius: [4, 4, 0, 0] },
        data: areas.map((a) => a.cabinetCount),
      },
      {
        name: '平均满载率',
        type: 'line',
        yAxisIndex: 1,
        smooth: true,
        symbolSize: 6,
        itemStyle: { color: colors[0] || '#00e5ff' },
        data: areas.map((a) => a.avgFillRate),
      },
      {
        name: '照片审核占比',
        type: 'pie',
        radius: ['36%', '58%'],
        center: ['80%', '55%'],
        tooltip: { trigger: 'item', formatter: '{b}: {c} 张 ({d}%)' },
        label: {
          show: true,
          position: 'outside',
          formatter: '{b}\n{d}%',
          fontSize: 10,
          color: textMuted,
        },
        labelLine: { length: 6, length2: 6 },
        itemStyle: { borderRadius: 3 },
        data: [
          {
            name: '已通过',
            value: props.filteredMetrics.approvedPhotos,
            itemStyle: { color: '#22c55e' },
          },
          {
            name: '待审核',
            value: props.filteredMetrics.pendingPhotos,
            itemStyle: { color: '#f59e0b' },
          },
          {
            name: '已驳回',
            value: props.filteredMetrics.rejectedPhotos,
            itemStyle: { color: '#ef4444' },
          },
        ],
      },
    ],
  }
})

function handleOverviewChartClick(params: { seriesType?: string; name?: string }) {
  if (params.seriesType === 'pie' || !params.name) return
  const area = String(params.name)
  const nextArea = props.activeArea === area ? '' : area
  linkage.emitDrill({
    sourceId: 'vending-overview-chart',
    dimension: 'area',
    value: nextArea,
    label: nextArea || undefined,
  })
}

const carouselSlides = computed<ScreenStageSlide[]>(() => [
  {
    id: 'inspectors',
    code: '01',
    label: '巡检员片区覆盖',
    badge: props.canViewInspectors ? `${props.filteredMetrics.totalInspectors}人` : '受限',
  },
  {
    id: 'thresholds',
    code: '02',
    label: 'AI 识别阈值策略',
    badge: props.canViewRecognitions ? `${props.filteredMetrics.recognitionSummary.length}类` : '受限',
  },
])

const filteredInspectors = computed(() => {
  if (!props.activeArea) return props.inspectors
  return props.inspectors.filter((ins) => ins.areaName === props.activeArea)
})

const photoBoardColumns: ScreenScrollColumn[] = [
  { prop: 'severityLabel', label: '态势', width: 92, badge: true, align: 'center' },
  { prop: 'cabinetCode', label: '货柜编码', width: 112 },
  { prop: 'areaName', label: '片区', width: 68, align: 'center' },
  { prop: 'cabinetName', label: '点位名称' },
  { prop: 'fillRateText', label: '满载率', width: 76, align: 'right' },
  { prop: 'confidenceText', label: '置信度', width: 76, align: 'right' },
  { prop: 'productCount', label: '商品数', width: 66, align: 'right' },
  { prop: 'shortTime', label: '抓拍时间', width: 108, align: 'right' },
]

function handleBoardRowClick(row: Record<string, any>) {
  const typed = row as VendingPhotoBoardRow
  emit('preview-photo', typed)
}

function handleAlertJump(cabinetCode?: string, areaName?: string) {
  if (cabinetCode) {
    linkage.emitDrill({
      sourceId: 'vending-alert-list',
      dimension: 'cabinetCode',
      value: cabinetCode,
      label: cabinetCode,
    })
  } else if (areaName) {
    linkage.emitDrill({
      sourceId: 'vending-alert-list',
      dimension: 'area',
      value: areaName,
      label: areaName,
    })
  }
}

const fillSeverity = computed<'normal' | 'success' | 'warning' | 'danger'>(() => {
  if (props.filteredMetrics.totalPhotos === 0) return 'normal'
  if (props.filteredMetrics.avgFillRate < 35) return 'danger'
  if (props.filteredMetrics.avgFillRate < 55) return 'warning'
  return 'success'
})

const pendingSeverity = computed<'normal' | 'success' | 'warning' | 'danger'>(() => {
  if (props.filteredMetrics.pendingPhotos >= 15) return 'danger'
  if (props.filteredMetrics.pendingPhotos >= 5) return 'warning'
  return 'success'
})
</script>

<template>
  <ScreenGrid :columns="24" :gap="12" row-template="minmax(490px, 1.45fr) minmax(240px, 0.85fr)">
    <!-- Left Column: KPIs + ScreenNumberFlip + ScreenRankBar -->
    <div class="vo-col-stack" style="grid-column: span 6">
      <div class="vo-hero-flip-card">
        <div class="vo-hero-flip-head">
          <ScreenDecoration
            type="section-title"
            variant="slash-flag"
            title="在网货柜与货道总容"
            :subtitle="`${filteredMetrics.activeCabinets}/${filteredMetrics.totalCabinets} 在线`"
            :animated="animated"
          />
        </div>
        <div class="vo-hero-flip-row">
          <div class="vo-flip-block">
            <span class="vo-flip-label">在网售货柜</span>
            <ScreenNumberFlip
              :value="filteredMetrics.totalCabinets"
              suffix=" 台"
              tile-mode
            />
          </div>
          <div class="vo-flip-divider" />
          <div class="vo-flip-block">
            <span class="vo-flip-label">货道容量</span>
            <ScreenNumberFlip
              :value="filteredMetrics.totalSlots"
              suffix=" 格"
            />
          </div>
        </div>
      </div>

      <div class="vo-mini-kpi-pair">
        <ScreenMetricCard
          title="平均满载率"
          :value="filteredMetrics.avgFillRate"
          :decimals="1"
          unit="%"
          :trend="filteredMetrics.avgConfidence"
          :trend-label="`AI 置信度 ${filteredMetrics.avgConfidence}%`"
          :sparkline="filteredMetrics.fillRateTrend"
          :severity="fillSeverity"
        />
        <ScreenMetricCard
          title="待审核样本"
          :value="filteredMetrics.pendingPhotos"
          unit="张"
          :trend="
            filteredMetrics.totalPhotos > 0
              ? Number(((filteredMetrics.pendingPhotos / filteredMetrics.totalPhotos) * 100).toFixed(1))
              : 0
          "
          :trend-label="`通过 ${filteredMetrics.approvedPhotos} | 驳回 ${filteredMetrics.rejectedPhotos}`"
          reverse-trend-color
          :sparkline="[
            filteredMetrics.approvedPhotos,
            filteredMetrics.rejectedPhotos,
            filteredMetrics.pendingPhotos,
          ]"
          :severity="pendingSeverity"
        />
      </div>

      <ScreenPanel
        class="vo-flex-panel"
        :title="rankMode === 'area' ? '片区平均满载率排行' : '货柜满载率排行'"
        subtitle="点击下钻"
        :variant="panelVariant"
        :animated="animated"
        :status="dataStatus"
      >
        <template #extra>
          <div class="vo-seg-switch">
            <button
              type="button"
              class="vo-seg-btn"
              :class="{ 'is-active': rankMode === 'area' }"
              @click="rankMode = 'area'"
            >
              片区
            </button>
            <button
              type="button"
              class="vo-seg-btn"
              :class="{ 'is-active': rankMode === 'cabinet' }"
              @click="rankMode = 'cabinet'"
            >
              货柜
            </button>
          </div>
        </template>

        <ScreenRankBar
          :items="rankItems"
          :max="100"
          unit="%"
          :active-id="activeRankId"
          clickable
          @select="handleRankSelect"
        />
      </ScreenPanel>
    </div>

    <!-- Center Column: ScreenMapStage + @vebk/screen-geo createOfflineGeoAdapter -->
    <div class="vo-col-stack" style="grid-column: span 11">
      <ScreenPanel
        class="vo-flex-panel"
        title="片区拓扑与货柜点位态势图"
        :subtitle="activeCabinetCode ? `聚焦货柜 ${activeCabinetCode}` : activeArea ? `聚焦片区 ${activeArea}` : '四大片区实时联动'"
        :variant="panelVariant"
        :animated="animated"
        :status="dataStatus"
        :updated-at="updatedAt"
        expandable
      >
        <ScreenMapStage
          title="VendingOps 区域运营拓扑"
          :adapter="geoAdapter"
          :data="allMetrics.geoStageData"
          height="100%"
          linkage-dimension="area"
          source-id="vending-geo-map"
        >
          <template #toolbar>
            <div class="vo-map-pills">
              <button
                type="button"
                class="vo-map-pill"
                :class="{ 'is-active': !activeArea && !activeCabinetCode }"
                @click="linkage.resetFilters()"
              >
                全网
              </button>
              <button
                v-for="area in CANONICAL_AREAS"
                :key="area"
                type="button"
                class="vo-map-pill"
                :class="{ 'is-active': activeArea === area }"
                @click="handleSelectAreaPill(area)"
              >
                {{ area }}
              </button>
              <button
                v-if="activeCabinetCode"
                type="button"
                class="vo-map-pill is-accent"
                @click="emit('open-twin', activeCabinetCode)"
              >
                查看 3D 孪生
              </button>
            </div>
          </template>

          <template #legend>
            <div class="vo-map-legend">
              <span class="vo-legend-item"><i class="is-ok" /> 正常</span>
              <span class="vo-legend-item"><i class="is-warn" /> 补货/复核预警</span>
              <span class="vo-legend-item"><i class="is-crit" /> 严重缺货</span>
              <span class="vo-legend-sep">|</span>
              <span>点位 {{ allMetrics.venueNodes.length }} 台</span>
            </div>
          </template>
        </ScreenMapStage>
      </ScreenPanel>
    </div>

    <!-- Right Column: ScreenChartCard + ScreenCarousel -->
    <div class="vo-col-stack" style="grid-column: span 7">
      <div class="vo-right-chart-slot">
        <ScreenChartCard
          title="满载率分布与审核占比"
          subtitle="点击柱形联动片区"
          :variant="panelVariant"
          :animated="animated"
          :echarts="echarts"
          :option="overviewChartOption"
          height="100%"
          source-id="vending-overview-chart"
          @chart-click="handleOverviewChartClick"
        />
      </div>

      <ScreenPanel
        class="vo-right-carousel-panel"
        title="巡检覆盖与 AI 识别策略"
        :variant="panelVariant"
        :animated="animated"
        :body-padding="8"
      >
        <ScreenCarousel
          class="vo-compact-carousel"
          :slides="carouselSlides"
          :interval="9000"
          autoplay
          show-controls
          show-indicators
          show-progress
        >
          <template #slide-inspectors>
            <div v-if="!canViewInspectors" class="vo-perm-hint">
              当前账号暂无 <code>vending:inspector:list</code> 权限，已自动省略巡检员接口请求。
            </div>
            <div v-else class="vo-carousel-body">
              <div class="vo-inspector-areas">
                <div
                  v-for="area in filteredMetrics.areaBreakdown"
                  :key="area.areaName"
                  class="vo-inspector-area-chip"
                >
                  <span class="vo-chip-name">{{ area.areaName }}</span>
                  <strong class="tabular-nums">{{ area.activeInspectorCount }} / {{ area.inspectorCount }}</strong>
                  <span class="vo-chip-sub">在岗</span>
                </div>
              </div>
              <div v-if="filteredInspectors.length > 0" class="vo-inspector-list">
                <div
                  v-for="ins in filteredInspectors.slice(0, 4)"
                  :key="ins.inspectorId"
                  class="vo-inspector-row"
                >
                  <span class="vo-ins-name">{{ ins.inspectorName }}</span>
                  <span class="vo-ins-code">{{ ins.inspectorCode }}</span>
                  <ElTag size="small" effect="plain" :type="ins.status === '0' ? 'success' : 'info'">
                    {{ ins.areaName }}
                  </ElTag>
                </div>
              </div>
              <div v-else class="vo-perm-hint">当前筛选片区暂无巡检员记录</div>
            </div>
          </template>

          <template #slide-thresholds>
            <div v-if="!canViewRecognitions" class="vo-perm-hint">
              当前账号暂无 <code>vending:recognition:list</code> 权限，采用系统默认告警边界评估。
            </div>
            <div v-else class="vo-carousel-body">
              <div
                v-for="rec in filteredMetrics.recognitionSummary"
                :key="rec.recognitionId"
                class="vo-rec-row"
              >
                <div class="vo-rec-head">
                  <strong>{{ rec.label }}</strong>
                  <span class="vo-rec-cap">抓拍周期 {{ rec.captureInterval }}s</span>
                </div>
                <div class="vo-rec-metrics tabular-nums">
                  <span>缺货告警 &lt; {{ rec.fillAlertRate }}%</span>
                  <span>补货预警 &lt; {{ rec.fillWarnRate }}%</span>
                  <span>复核线 &lt; {{ rec.reviewBelow }}%</span>
                </div>
              </div>
              <div v-if="filteredMetrics.recognitionSummary.length === 0" class="vo-perm-hint">
                暂未获取到识别策略配置
              </div>
            </div>
          </template>
        </ScreenCarousel>
      </ScreenPanel>
    </div>

    <!-- Bottom Row Left+Center: ScreenScrollBoard (Live Photos Stream) -->
    <div style="grid-column: span 17; min-height: 0">
      <ScreenPanel
        title="实时陈列抓拍照片流"
        :subtitle="`共 ${filteredMetrics.recentPhotoRows.length} 条记录 | 点击行预览货架原图`"
        :variant="panelVariant"
        :animated="animated"
        :status="dataStatus"
        :updated-at="updatedAt"
        expandable
      >
        <ScreenScrollBoard
          :columns="photoBoardColumns"
          :data="filteredMetrics.recentPhotoRows"
          :visible-rows="5"
          :row-height="36"
          auto-scroll
          pause-on-hover
          empty-text="当前筛选条件下暂无陈列抓拍记录"
          @row-click="handleBoardRowClick"
        />
      </ScreenPanel>
    </div>

    <!-- Bottom Row Right: AI Pedestal + Live Threshold Alerts -->
    <div style="grid-column: span 7; min-height: 0">
      <ScreenPanel
        title="视觉质检与阈值告警"
        :subtitle="`${filteredMetrics.alerts.length} 条活跃告警`"
        :variant="panelVariant"
        :animated="animated"
      >
        <div class="vo-alert-panel-grid">
          <div class="vo-pedestal-box">
            <ScreenDecoration
              type="kpi-pedestal"
              :value="filteredMetrics.avgConfidence"
              unit="%"
              title="AI 置信度"
              :subtitle="`在线率 ${filteredMetrics.activeCabinetRate}%`"
              :animated="animated"
            />
          </div>

          <div class="vo-alert-feed">
            <template v-if="filteredMetrics.alerts.length > 0">
              <button
                v-for="item in filteredMetrics.alerts.slice(0, 4)"
                :key="item.id"
                type="button"
                class="vo-alert-row"
                :class="`is-${item.level}`"
                @click="handleAlertJump(item.cabinetCode, item.areaName)"
              >
                <span class="vo-alert-dot" />
                <span class="vo-alert-text">{{ item.title }}</span>
              </button>
            </template>
            <div v-else class="vo-alert-ok">
              <span>当前区间全部货柜满载率与置信度均符合策略阈值</span>
              <ElButton
                v-if="activeArea || activeCabinetCode"
                link
                type="primary"
                size="small"
                @click="linkage.resetFilters()"
              >
                查看全网
              </ElButton>
            </div>
          </div>
        </div>
      </ScreenPanel>
    </div>
  </ScreenGrid>
</template>

<style scoped>
.vo-col-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}

.vo-flex-panel {
  flex: 1;
  min-height: 0;
}

.vo-hero-flip-card {
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.vo-hero-flip-head {
  width: 100%;
}

.vo-hero-flip-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.vo-flip-block {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.vo-flip-label {
  font-size: 11px;
  color: var(--vebk-screen-text-muted);
}

.vo-flip-divider {
  width: 1px;
  height: 36px;
  background-color: var(--vebk-screen-border);
}

.vo-mini-kpi-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  flex-shrink: 0;
}

.vo-seg-switch {
  display: inline-flex;
  border: 1px solid var(--vebk-screen-border);
  border-radius: 4px;
  overflow: hidden;
}

.vo-seg-btn {
  padding: 2px 8px;
  border: none;
  background: transparent;
  color: var(--vebk-screen-text-muted);
  font-size: 11px;
  cursor: pointer;
}

.vo-seg-btn.is-active {
  background-color: var(--vebk-screen-accent-soft);
  color: var(--vebk-screen-accent);
  font-weight: 600;
}

.vo-map-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.vo-map-pill {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-surface-elevated);
  color: var(--vebk-screen-text-muted);
  font-size: 11px;
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background-color 0.16s ease;
}

.vo-map-pill:hover,
.vo-map-pill.is-active {
  border-color: var(--vebk-screen-accent);
  background-color: var(--vebk-screen-accent-soft);
  color: var(--vebk-screen-text);
}

.vo-map-pill.is-accent {
  border-color: var(--vebk-screen-accent);
  color: var(--vebk-screen-accent);
  font-weight: 600;
}

.vo-map-legend {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px;
  border-radius: 999px;
  background-color: var(--vebk-screen-surface-elevated);
  border: 1px solid var(--vebk-screen-border);
  color: var(--vebk-screen-text-muted);
  font-size: 11px;
}

.vo-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.vo-legend-item i {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.vo-legend-item i.is-ok {
  background-color: var(--vebk-screen-accent);
}

.vo-legend-item i.is-warn {
  background-color: var(--vebk-screen-warning);
}

.vo-legend-item i.is-crit {
  background-color: var(--vebk-screen-danger);
}

.vo-legend-sep {
  opacity: 0.45;
}

.vo-right-chart-slot {
  flex: 1.15;
  min-height: 230px;
}

.vo-right-carousel-panel {
  flex: 1;
  min-height: 215px;
}

.vo-compact-carousel {
  min-height: 0 !important;
  height: 100%;
  background: transparent;
}

.vo-carousel-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 4px 2px;
  height: 100%;
  overflow-y: auto;
}

.vo-inspector-areas {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.vo-inspector-area-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-accent-soft);
  font-size: 12px;
}

.vo-chip-name {
  color: var(--vebk-screen-text);
  font-weight: 600;
}

.vo-chip-sub {
  font-size: 11px;
  color: var(--vebk-screen-text-muted);
}

.vo-inspector-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.vo-inspector-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 8px;
  border-radius: 5px;
  background-color: rgb(255 255 255 / 3%);
  border: 1px solid var(--vebk-screen-border);
  font-size: 12px;
}

.vo-ins-name {
  font-weight: 600;
  color: var(--vebk-screen-text);
}

.vo-ins-code {
  color: var(--vebk-screen-text-muted);
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
}

.vo-rec-row {
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--vebk-screen-border);
  background-color: rgb(255 255 255 / 3%);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.vo-rec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--vebk-screen-text);
}

.vo-rec-cap {
  font-size: 11px;
  color: var(--vebk-screen-accent);
}

.vo-rec-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--vebk-screen-text-muted);
}

.vo-perm-hint {
  height: 100%;
  min-height: 100px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 12px;
  font-size: 12px;
  color: var(--vebk-screen-text-muted);
  line-height: 1.5;
}

.vo-alert-panel-grid {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr);
  gap: 10px;
  height: 100%;
  align-items: center;
}

.vo-pedestal-box {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.vo-alert-feed {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.vo-alert-row {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 6px 8px;
  border-radius: 5px;
  border: 1px solid var(--vebk-screen-border);
  background-color: var(--vebk-screen-surface-elevated);
  color: var(--vebk-screen-text);
  font-size: 11px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s ease;
}

.vo-alert-row:hover {
  border-color: var(--vebk-screen-accent);
}

.vo-alert-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background-color: var(--vebk-screen-accent);
}

.vo-alert-row.is-critical .vo-alert-dot,
.vo-alert-row.is-danger .vo-alert-dot {
  background-color: var(--vebk-screen-danger);
}

.vo-alert-row.is-warning .vo-alert-dot {
  background-color: var(--vebk-screen-warning);
}

.vo-alert-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-alert-ok {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  font-size: 12px;
  color: var(--vebk-screen-success);
  line-height: 1.5;
}
</style>
