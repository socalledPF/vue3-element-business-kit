<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  createDomCanvasExportAdapter,
  createNativeSvgExportAdapter,
  createPdfExportAdapter,
  useScreenExport,
  type ScreenContainer,
  type ScreenHeaderVariant,
  type ScreenPanelVariant,
  type ScreenScaleMode,
  type ScreenThemeKey,
} from '@vebk/screen'
import {
  mountStreamDebuggerOverlay,
  type StreamDebuggerController,
  type StreamDebuggerOverlayHandle,
  type StreamDebuggerStats,
} from '@vebk/screen-3d'
import { downloadBlob } from '@vebk/ui/utils'
import type {
  VendingScreenMetrics,
  VendingScreenSnapshot,
} from '@/composables/useVendingScreenData'
import CommandCenterStage from './CommandCenterStage.vue'

const containerRef = ref<InstanceType<typeof ScreenContainer>>()
const debuggerHostRef = ref<HTMLElement>()

const scaleMode = ref<ScreenScaleMode>('responsive')
const screenTheme = ref<ScreenThemeKey>('cyber-dark')
const headerVariant = ref<ScreenHeaderVariant>('cyber-wing')
const panelVariant = ref<ScreenPanelVariant>('title-notch')
const animated = ref(false)
const debuggerHudVisible = ref(false)

const activeStreamController = shallowRef<StreamDebuggerController<VendingScreenSnapshot> | null>(
  null,
)
const latestMetrics = shallowRef<VendingScreenMetrics | null>(null)
let overlayHandle: StreamDebuggerOverlayHandle | null = null

const canvasSummaryAdapter = createDomCanvasExportAdapter(async (target, options) => {
  const width = 1600
  const height = 900
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  ctx.fillStyle = options.backgroundColor || '#050b18'
  ctx.fillRect(0, 0, width, height)

  ctx.strokeStyle = 'rgba(0, 229, 255, 0.35)'
  ctx.lineWidth = 2
  ctx.strokeRect(24, 24, width - 48, height - 48)

  ctx.fillStyle = '#e6f1ff'
  ctx.font = '700 32px Inter, "PingFang SC", sans-serif'
  ctx.fillText(options.title || 'VendingOps 智能货柜实时指挥大屏', 52, 82)

  ctx.fillStyle = '#8ba3c7'
  ctx.font = '400 16px Inter, "PingFang SC", sans-serif'
  ctx.fillText(
    `导出时间: ${new Date().toLocaleString('zh-CN', { hour12: false })} | 主题: ${screenTheme.value} | 适配: ${scaleMode.value}`,
    52,
    114,
  )

  const m = latestMetrics.value
  if (m) {
    const cards = [
      { label: '在网售货柜', value: `${m.totalCabinets} 台 (在线 ${m.activeCabinets})` },
      { label: '全网平均满载率', value: `${m.avgFillRate}%` },
      { label: 'AI 视觉平均置信度', value: `${m.avgConfidence}%` },
      { label: '待审核样本 / 活跃告警', value: `${m.pendingPhotos} 张 / ${m.alerts.length} 条` },
    ]
    cards.forEach((card, idx) => {
      const x = 52 + idx * 378
      const y = 142
      ctx.fillStyle = 'rgba(15, 34, 68, 0.9)'
      ctx.fillRect(x, y, 356, 102)
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)'
      ctx.strokeRect(x, y, 356, 102)

      ctx.fillStyle = '#8ba3c7'
      ctx.font = '500 15px Inter, "PingFang SC", sans-serif'
      ctx.fillText(card.label, x + 18, y + 34)

      ctx.fillStyle = '#00e5ff'
      ctx.font = '700 26px Inter, "PingFang SC", sans-serif'
      ctx.fillText(card.value, x + 18, y + 76)
    })

    // Regional breakdown summary
    ctx.fillStyle = '#e6f1ff'
    ctx.font = '600 18px Inter, "PingFang SC", sans-serif'
    ctx.fillText('片区运行指标快照', 52, 290)

    m.areaBreakdown.forEach((area, idx) => {
      const rowY = 326 + idx * 42
      ctx.fillStyle = 'rgba(11, 24, 49, 0.85)'
      ctx.fillRect(52, rowY - 24, 720, 34)
      ctx.fillStyle = '#e6f1ff'
      ctx.font = '600 15px Inter, "PingFang SC", sans-serif'
      ctx.fillText(
        `${area.areaName} | 货柜 ${area.cabinetCount} 台 | 满载率 ${area.avgFillRate}% | 置信度 ${area.avgConfidence}% | 待审 ${area.pendingPhotoCount}`,
        68,
        rowY - 2,
      )
    })
  }

  // Composite up to 2 visible chart/WebGL canvases from the live screen onto the right half
  const visibleCanvases = Array.from(target.querySelectorAll('canvas')).filter(
    (c) => c.width > 0 && c.height > 0,
  )
  visibleCanvases.slice(0, 2).forEach((srcCanvas, idx) => {
    try {
      ctx.drawImage(srcCanvas, 810, 278 + idx * 290, 738, 268)
    } catch {
      // Ignore cross-origin or WebGL preserveDrawingBuffer limitations
    }
  })

  return canvas
}, 'vending-canvas-report')

const { exporting, exportImage, exportPdf, exportReport } = useScreenExport(
  containerRef,
  canvasSummaryAdapter,
)

function disposeOverlay() {
  if (overlayHandle) {
    overlayHandle.dispose()
    overlayHandle = null
  }
}

async function syncDebuggerOverlay() {
  disposeOverlay()
  if (!debuggerHudVisible.value || !activeStreamController.value) return
  await nextTick()
  if (!debuggerHostRef.value) return
  overlayHandle = mountStreamDebuggerOverlay(debuggerHostRef.value, activeStreamController.value, {
    title: 'VendingOps Stream Debugger (Dev HUD)',
  })
}

watch(debuggerHudVisible, () => {
  void syncDebuggerOverlay()
})

function handleStreamReady(controller: StreamDebuggerController<VendingScreenSnapshot>) {
  activeStreamController.value = controller
  if (debuggerHudVisible.value) {
    void syncDebuggerOverlay()
  }
}

function handleStreamStatsChange(_stats: StreamDebuggerStats) {
  overlayHandle?.update()
}

function handleMetricsChange(metrics: VendingScreenMetrics) {
  latestMetrics.value = metrics
}

async function handleExportReport(format: 'png' | 'svg' | 'pdf') {
  const title = 'VendingOps 智能货柜实时指挥大屏报告'
  try {
    if (format === 'png') {
      await exportImage(
        {
          format: 'png',
          filename: 'vending-ops-command-center',
          title,
        },
        canvasSummaryAdapter,
      )
      ElMessage.success('已导出大屏高清 PNG 截图报告')
      return
    }

    if (format === 'svg') {
      const result = await exportReport(
        {
          format: 'png',
          filename: 'vending-ops-command-center',
          title,
          download: false,
        },
        createNativeSvgExportAdapter(),
      )
      if (result.blob) {
        downloadBlob(result.blob, 'vending-ops-command-center.svg')
      }
      ElMessage.success('已导出大屏原生 SVG 简报')
      return
    }

    await exportPdf(
      {
        filename: 'vending-ops-command-center',
        title,
      },
      createPdfExportAdapter({ imageAdapter: canvasSummaryAdapter }),
    )
    ElMessage.success('已触发大屏 PDF 报告打印导出')
  } catch (err) {
    const msg = err instanceof Error ? err.message : '报告导出失败'
    ElMessage.error(msg)
  }
}

onBeforeUnmount(() => {
  disposeOverlay()
})
</script>

<template>
  <div class="vo-command-page">
    <ScreenContainer
      ref="containerRef"
      :mode="scaleMode"
      :theme="screenTheme"
      :design-width="1920"
      :design-height="1080"
      :demo-mode="false"
      height="100vh"
      show-grid-bg
    >
      <template #default="{ toggleFullscreen, isFullscreen }">
        <CommandCenterStage
          v-model:scale-mode="scaleMode"
          v-model:header-variant="headerVariant"
          v-model:panel-variant="panelVariant"
          v-model:animated="animated"
          :debugger-hud-visible="debuggerHudVisible"
          :exporting="exporting"
          :is-fullscreen="isFullscreen"
          @update:theme="screenTheme = $event"
          @toggle-debugger-hud="debuggerHudVisible = !debuggerHudVisible"
          @toggle-fullscreen="toggleFullscreen"
          @export-report="handleExportReport"
          @stream-ready="handleStreamReady"
          @stream-stats-change="handleStreamStatsChange"
          @metrics-change="handleMetricsChange"
        />
      </template>

      <template #overlay>
        <div
          v-show="debuggerHudVisible"
          ref="debuggerHostRef"
          class="vo-debugger-overlay-host"
        />
      </template>
    </ScreenContainer>
  </div>
</template>

<style scoped>
.vo-command-page {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background-color: #050b18;
}

.vo-debugger-overlay-host {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.vo-debugger-overlay-host :deep([data-screen-stream-debugger]) {
  pointer-events: auto;
  box-shadow: 0 14px 36px rgb(0 0 0 / 50%);
}
</style>
