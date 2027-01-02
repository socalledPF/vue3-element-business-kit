<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import * as echarts from 'echarts'
import {
  ElButton,
  ElDialog,
  ElInput,
  ElMessage,
  ElRadioButton,
  ElRadioGroup,
  ElTag,
} from 'element-plus'
import {
  Back,
  CopyDocument,
  Document,
  Download,
  Monitor,
  Refresh,
  Upload,
} from '@element-plus/icons-vue'
import type { ScreenSchema } from '@vebk/screen'
import {
  DESIGNER_PRESET_TEMPLATES,
  ScreenDesigner,
  generateScreenSfc,
  parseScreenSchema,
  serializeScreenSchema,
  validateScreenSchema,
  type DesignerPresetTemplate,
  type ScreenDesignerExpose,
  type SfcCodegenMode,
} from '@vebk/screen-designer'
import { copyToClipboard, downloadBlob } from '@vebk/ui/utils'
import {
  aggregateVendingMetrics,
  buildVendingScreenDesignerSchema,
  useVendingScreenData,
} from '@/composables/useVendingScreenData'

const DRAFT_KEY = 'vo-screen-studio-draft'

const router = useRouter()
const designerRef = ref<ScreenDesignerExpose>()

// Fetch latest live backend snapshot once on entry + allow on-demand refresh
const { metrics, status, updatedAt, refresh } = useVendingScreenData({
  pollInterval: 0,
  immediate: true,
})

const studioSchema = ref<ScreenSchema>(
  buildVendingScreenDesignerSchema(aggregateVendingMetrics([], [], [], [], null)),
)
const initializedFromLive = ref(false)
const syncingSnapshot = ref(false)

watch(
  [metrics, status],
  ([nextMetrics, nextStatus]) => {
    if (!initializedFromLive.value && nextStatus === 'live') {
      const liveSchema = buildVendingScreenDesignerSchema(nextMetrics)
      const check = validateScreenSchema(liveSchema)
      if (check.valid && check.schema) {
        studioSchema.value = check.schema
        initializedFromLive.value = true
      }
    }
  },
  { immediate: true },
)

const studioTemplates = computed<DesignerPresetTemplate[]>(() => [
  {
    id: 'vending-ops-live-snapshot',
    name: 'VendingOps 实时快照模板',
    description: `基于云端实时业务快照预填充 (${metrics.value.totalCabinets} 台货柜 / ${metrics.value.totalPhotos} 份照片)`,
    schema: buildVendingScreenDesignerSchema(metrics.value),
  },
  ...DESIGNER_PRESET_TEMPLATES,
])

const lastSyncText = computed(() => {
  if (!updatedAt.value) return '尚未同步'
  return new Date(updatedAt.value).toLocaleTimeString('zh-CN', { hour12: false })
})

// SFC Codegen modal
const sfcDialogVisible = ref(false)
const sfcMode = ref<SfcCodegenMode>('components')
const sfcCode = computed(() => {
  const current = designerRef.value?.getSchema() ?? studioSchema.value
  return generateScreenSfc(current, {
    mode: sfcMode.value,
    includeCssImports: true,
    includeMockDataSources: false,
  })
})

// JSON Import / Export modal
const jsonDialogVisible = ref(false)
const jsonText = ref('')
const jsonErrors = ref<string[]>([])
const jsonWarnings = ref<string[]>([])

async function handleRefreshLiveSnapshot() {
  syncingSnapshot.value = true
  try {
    await refresh()
    const freshSchema = buildVendingScreenDesignerSchema(metrics.value)
    const validation = validateScreenSchema(freshSchema)
    if (!validation.valid || !validation.schema) {
      ElMessage.error(`快照 Schema 校验失败: ${validation.errors.join('; ')}`)
      return
    }
    studioSchema.value = validation.schema
    initializedFromLive.value = true
    ElMessage.success(
      `已同步最新实时快照 (${metrics.value.totalCabinets} 台货柜 | 满载率 ${metrics.value.avgFillRate}%)`,
    )
  } finally {
    syncingSnapshot.value = false
  }
}

function handleOpenSfcDialog() {
  sfcDialogVisible.value = true
}

async function handleCopySfc() {
  const ok = await copyToClipboard(sfcCode.value)
  if (ok) {
    ElMessage.success('已复制 Vue 3 SFC 代码到剪贴板')
  } else {
    ElMessage.warning('当前环境不支持自动写入剪贴板，请手动全选复制')
  }
}

function handleDownloadSfc() {
  const blob = new Blob([sfcCode.value], { type: 'text/plain;charset=utf-8' })
  downloadBlob(blob, 'VendingOpsCustomScreen.vue')
  ElMessage.success('已导出 VendingOpsCustomScreen.vue')
}

function handleOpenJsonDialog() {
  const current = designerRef.value?.getSchema() ?? studioSchema.value
  jsonText.value = serializeScreenSchema(current, true)
  const check = validateScreenSchema(current)
  jsonErrors.value = check.errors
  jsonWarnings.value = check.warnings
  jsonDialogVisible.value = true
}

async function handleCopyJson() {
  const ok = await copyToClipboard(jsonText.value)
  if (ok) {
    ElMessage.success('已复制 ScreenSchema JSON')
  }
}

function handleDownloadJson() {
  const blob = new Blob([jsonText.value], { type: 'application/json;charset=utf-8' })
  downloadBlob(blob, 'vending-ops-screen-schema.json')
  ElMessage.success('已导出 vending-ops-screen-schema.json')
}

function handleApplyJson() {
  const res = parseScreenSchema(jsonText.value)
  jsonErrors.value = res.errors
  jsonWarnings.value = res.warnings
  if (!res.valid || !res.schema) {
    ElMessage.error(res.errors[0] || 'Schema JSON 校验失败')
    return
  }
  studioSchema.value = res.schema
  jsonDialogVisible.value = false
  ElMessage.success('已校验并导入 ScreenSchema 到画布')
}
</script>

<template>
  <div class="vo-studio-page">
    <header class="vo-studio-topbar">
      <div class="vo-studio-left">
        <ElButton size="small" :icon="Back" @click="router.push('/dashboard')">
          返回运维总览
        </ElButton>
        <ElButton size="small" type="primary" plain :icon="Monitor" @click="router.push('/screen')">
          前往指挥大屏
        </ElButton>
        <div class="vo-studio-brand">
          <strong>VendingOps 大屏可视化设计器</strong>
          <span>@vebk/screen-designer | 草稿自动保存 ({{ DRAFT_KEY }})</span>
        </div>
      </div>

      <div class="vo-studio-right">
        <ElTag
          size="small"
          effect="dark"
          :type="status === 'live' ? 'success' : status === 'loading' ? 'info' : 'warning'"
        >
          实时快照 {{ lastSyncText }} | {{ metrics.totalCabinets }} 台货柜
        </ElTag>

        <ElButton
          size="small"
          type="primary"
          :icon="Refresh"
          :loading="syncingSnapshot || status === 'loading'"
          @click="handleRefreshLiveSnapshot"
        >
          刷新实时快照
        </ElButton>

        <ElButton size="small" :icon="Upload" @click="handleOpenJsonDialog">
          JSON 导入/导出
        </ElButton>

        <ElButton size="small" type="success" plain :icon="Document" @click="handleOpenSfcDialog">
          生成 Vue 3 SFC
        </ElButton>
      </div>
    </header>

    <main class="vo-studio-canvas">
      <ScreenDesigner
        ref="designerRef"
        v-model="studioSchema"
        :echarts="echarts"
        :templates="studioTemplates"
        :draft-key="DRAFT_KEY"
        :demo-mode="false"
        height="calc(100vh - 54px)"
      />
    </main>

    <!-- Vue 3 SFC Codegen Dialog -->
    <ElDialog
      v-model="sfcDialogVisible"
      title="生成 Vue 3 SFC 大屏代码 (generateScreenSfc)"
      width="820px"
      append-to-body
    >
      <div class="vo-code-modal">
        <div class="vo-code-toolbar">
          <ElRadioGroup v-model="sfcMode" size="small">
            <ElRadioButton value="components">Pro-Code 组件树 (components)</ElRadioButton>
            <ElRadioButton value="renderer">Schema 渲染器 (renderer)</ElRadioButton>
          </ElRadioGroup>
          <div class="vo-code-actions">
            <ElButton size="small" :icon="CopyDocument" @click="handleCopySfc">复制代码</ElButton>
            <ElButton size="small" type="primary" :icon="Download" @click="handleDownloadSfc">
              下载 .vue 文件
            </ElButton>
          </div>
        </div>

        <ElInput
          :model-value="sfcCode"
          type="textarea"
          :rows="18"
          readonly
          class="vo-mono-textarea"
        />
      </div>
    </ElDialog>

    <!-- JSON Schema Import / Export Dialog -->
    <ElDialog
      v-model="jsonDialogVisible"
      title="ScreenSchema JSON 导入与导出"
      width="760px"
      append-to-body
    >
      <div class="vo-code-modal">
        <div class="vo-code-toolbar">
          <span class="vo-json-hint">支持编辑或粘贴合法的 ScreenSchema JSON 并实时校验导入画布</span>
          <div class="vo-code-actions">
            <ElButton size="small" :icon="CopyDocument" @click="handleCopyJson">复制 JSON</ElButton>
            <ElButton size="small" :icon="Download" @click="handleDownloadJson">下载 JSON</ElButton>
            <ElButton size="small" type="primary" @click="handleApplyJson">校验并应用</ElButton>
          </div>
        </div>

        <div v-if="jsonErrors.length > 0" class="vo-json-feedback is-error">
          <div v-for="(err, idx) in jsonErrors" :key="idx">{{ err }}</div>
        </div>
        <div v-else-if="jsonWarnings.length > 0" class="vo-json-feedback is-warn">
          <div v-for="(warn, idx) in jsonWarnings" :key="idx">{{ warn }}</div>
        </div>

        <ElInput v-model="jsonText" type="textarea" :rows="18" class="vo-mono-textarea" />
      </div>
    </ElDialog>
  </div>
</template>

<style scoped>
.vo-studio-page {
  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background-color: #090f1d;
  color: #e2e8f0;
}

.vo-studio-topbar {
  height: 54px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 14px;
  background-color: #0f172a;
  border-bottom: 1px solid #1e293b;
}

.vo-studio-left,
.vo-studio-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.vo-studio-brand {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  margin-left: 4px;
}

.vo-studio-brand strong {
  font-size: 14px;
  color: #f8fafc;
}

.vo-studio-brand span {
  font-size: 11px;
  color: #94a3b8;
}

.vo-studio-canvas {
  flex: 1;
  min-height: 0;
  width: 100%;
}

.vo-code-modal {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vo-code-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.vo-code-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.vo-json-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.vo-json-feedback {
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.5;
}

.vo-json-feedback.is-error {
  background-color: rgb(239 68 68 / 12%);
  border: 1px solid rgb(239 68 68 / 45%);
  color: #ef4444;
}

.vo-json-feedback.is-warn {
  background-color: rgb(245 158 11 / 12%);
  border: 1px solid rgb(245 158 11 / 45%);
  color: #d97706;
}

.vo-mono-textarea :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
}
</style>
