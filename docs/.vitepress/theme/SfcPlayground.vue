<script setup lang="ts">
import { computed, onBeforeUnmount, onErrorCaptured, onMounted, ref, shallowRef, watch } from 'vue'
import type { Component } from 'vue'
import {
  ElAlert,
  ElButton,
  ElIcon,
  ElMessage,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElTag,
} from 'element-plus'
import { CopyDocument, RefreshRight, Share } from '@element-plus/icons-vue'
import type { ProUploadRequestOptions, VebkDictItem } from '@vebk/ui'
import { copyToClipboard, ProConfigProvider } from '@vebk/ui'
import {
  buildShareHash,
  extractCodeFromHash,
  PLAYGROUND_PRESETS,
} from './playground-presets'
import type { CompiledSfcResult } from './sfc-compiler'

const activePresetId = ref(PLAYGROUND_PRESETS[0].id)
const sourceCode = ref(PLAYGROUND_PRESETS[0].code)
const previewWidth = ref<'100%' | '1024px' | '640px' | '390px'>('100%')

const compiledComponent = shallowRef<Component | null>(null)
const compileError = ref<string | null>(null)
const runtimeError = ref<string | null>(null)
const compileMs = ref<number>(0)
const compilerReady = ref(false)
const renderKey = ref(0)

const editorRef = ref<HTMLTextAreaElement | null>(null)
const gutterRef = ref<HTMLDivElement | null>(null)

let compileFn: ((source: string) => CompiledSfcResult) | null = null
let compileTimer: ReturnType<typeof setTimeout> | null = null
let styleEl: HTMLStyleElement | null = null

const lineCount = computed(() => Math.max(1, sourceCode.value.split('\n').length))

const activePreset = computed(
  () => PLAYGROUND_PRESETS.find((item) => item.id === activePresetId.value) ?? PLAYGROUND_PRESETS[0],
)

const PLAYGROUND_DICTS: Record<string, VebkDictItem[]> = {
  user_status: [
    { label: '正常', value: 'active', tagType: 'success' },
    { label: '待审核', value: 'pending', tagType: 'warning' },
    { label: '已禁用', value: 'disabled', tagType: 'danger' },
  ],
  department: [
    { label: '技术研发', value: 'rd', tagType: 'primary' },
    { label: '产品规划', value: 'pm', tagType: 'success' },
    { label: '运营增长', value: 'ops', tagType: 'warning' },
  ],
}

async function playgroundDictRequest(dictType: string): Promise<VebkDictItem[]> {
  return PLAYGROUND_DICTS[dictType] ?? []
}

async function playgroundUploadRequest(options: ProUploadRequestOptions) {
  options.onProgress?.(100)
  return { url: `https://cdn.vebk.dev/mock/${options.file.name}`, name: options.file.name }
}

function applyScopedCss(css: string) {
  if (typeof document === 'undefined') return
  if (!styleEl) {
    styleEl = document.createElement('style')
    styleEl.setAttribute('data-vebk-playground-style', 'true')
    document.head.appendChild(styleEl)
  }
  styleEl.textContent = css
}

function runCompile() {
  if (!compileFn) return
  runtimeError.value = null
  const result = compileFn(sourceCode.value)
  compileMs.value = result.compileMs
  if (result.error) {
    compileError.value = result.error
    return
  }
  compileError.value = null
  applyScopedCss(result.css)
  compiledComponent.value = result.component
  renderKey.value += 1
}

function scheduleCompile() {
  if (compileTimer) clearTimeout(compileTimer)
  compileTimer = setTimeout(() => {
    runCompile()
  }, 180)
}

function handlePresetChange(presetId: string) {
  const found = PLAYGROUND_PRESETS.find((item) => item.id === presetId)
  if (!found) return
  activePresetId.value = found.id
  sourceCode.value = found.code
  if (typeof window !== 'undefined' && window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  runCompile()
}

function handleReset() {
  sourceCode.value = activePreset.value.code
  runCompile()
  ElMessage.success('已重置为当前示例初始代码')
}

async function handleCopyCode() {
  const ok = await copyToClipboard(sourceCode.value)
  if (ok) ElMessage.success('SFC 源码已复制')
  else ElMessage.error('复制失败，请手动复制')
}

async function handleShareLink() {
  if (typeof window === 'undefined') return
  const hash = buildShareHash(sourceCode.value)
  const shareUrl = `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${hash}`)
  const ok = await copyToClipboard(shareUrl)
  if (ok) {
    ElMessage.success('分享链接已复制到剪贴板，打开即可还原当前代码')
  } else {
    ElMessage.warning('已更新地址栏分享 Hash，请手动复制浏览器链接')
  }
}

function handleEditorKeydown(event: KeyboardEvent) {
  if (event.key !== 'Tab' || !editorRef.value) return
  event.preventDefault()
  const el = editorRef.value
  const start = el.selectionStart
  const end = el.selectionEnd
  sourceCode.value = `${sourceCode.value.slice(0, start)}  ${sourceCode.value.slice(end)}`
  requestAnimationFrame(() => {
    el.selectionStart = start + 2
    el.selectionEnd = start + 2
  })
}

function syncGutterScroll() {
  if (editorRef.value && gutterRef.value) {
    gutterRef.value.scrollTop = editorRef.value.scrollTop
  }
}

function loadFromLocationHash() {
  if (typeof window === 'undefined') return
  const decoded = extractCodeFromHash(window.location.hash)
  if (decoded) {
    sourceCode.value = decoded
    return
  }
  const params = new URLSearchParams(window.location.search)
  const presetParam = params.get('preset')
  if (presetParam) {
    const found = PLAYGROUND_PRESETS.find((item) => item.id === presetParam)
    if (found) {
      activePresetId.value = found.id
      sourceCode.value = found.code
    }
  }
}

function handleHashChange() {
  const decoded = extractCodeFromHash(window.location.hash)
  if (decoded && decoded !== sourceCode.value) {
    sourceCode.value = decoded
    runCompile()
  }
}

watch(sourceCode, () => {
  if (compilerReady.value) {
    scheduleCompile()
  }
})

onErrorCaptured((err) => {
  runtimeError.value = err instanceof Error ? err.message : String(err)
  return false
})

onMounted(async () => {
  loadFromLocationHash()
  window.addEventListener('hashchange', handleHashChange)
  const mod = await import('./sfc-compiler')
  compileFn = mod.compilePlaygroundSfc
  compilerReady.value = true
  runCompile()
})

onBeforeUnmount(() => {
  if (compileTimer) clearTimeout(compileTimer)
  if (typeof window !== 'undefined') {
    window.removeEventListener('hashchange', handleHashChange)
  }
  if (styleEl && styleEl.parentNode) {
    styleEl.parentNode.removeChild(styleEl)
    styleEl = null
  }
})
</script>

<template>
  <div class="vebk-playground">
    <div class="vebk-playground__toolbar">
      <div class="vebk-playground__toolbar-left">
        <span class="vebk-playground__title">@vebk/ui SFC Playground</span>
        <ElSelect
          :model-value="activePresetId"
          size="small"
          style="width: 280px"
          @update:model-value="(val) => handlePresetChange(String(val))"
        >
          <ElOption
            v-for="item in PLAYGROUND_PRESETS"
            :key="item.id"
            :label="`[${item.category}] ${item.title}`"
            :value="item.id"
          />
        </ElSelect>
        <ElTag v-if="compilerReady" size="small" type="success" effect="plain">
          零 CDN 实时编译 {{ compileMs }}ms
        </ElTag>
      </div>

      <div class="vebk-playground__toolbar-right">
        <ElRadioGroup v-model="previewWidth" size="small" aria-label="预览容器宽度">
          <ElRadioButton value="100%">自适应</ElRadioButton>
          <ElRadioButton value="1024px">1024px</ElRadioButton>
          <ElRadioButton value="640px">640px</ElRadioButton>
          <ElRadioButton value="390px">390px</ElRadioButton>
        </ElRadioGroup>

        <ElButton size="small" @click="handleReset">
          <ElIcon><RefreshRight /></ElIcon>
          <span>重置</span>
        </ElButton>
        <ElButton size="small" @click="handleCopyCode">
          <ElIcon><CopyDocument /></ElIcon>
          <span>复制源码</span>
        </ElButton>
        <ElButton size="small" type="primary" @click="handleShareLink">
          <ElIcon><Share /></ElIcon>
          <span>分享链接</span>
        </ElButton>
      </div>
    </div>

    <div class="vebk-playground__workspace">
      <section class="vebk-playground__editor-pane" aria-label="SFC 源码编辑器">
        <div class="vebk-playground__pane-head">
          <span>Playground.vue</span>
          <span class="vebk-playground__hint">支持 vue / element-plus / @vebk/ui / @vebk/ui/utils / @vebk/charts / @vebk/screen / echarts</span>
        </div>
        <div class="vebk-playground__editor-body">
          <div ref="gutterRef" class="vebk-playground__gutter" aria-hidden="true">
            <div v-for="n in lineCount" :key="n" class="vebk-playground__line-num">{{ n }}</div>
          </div>
          <textarea
            ref="editorRef"
            v-model="sourceCode"
            class="vebk-playground__textarea"
            spellcheck="false"
            autocomplete="off"
            autocapitalize="off"
            @keydown="handleEditorKeydown"
            @scroll="syncGutterScroll"
          />
        </div>
      </section>

      <section class="vebk-playground__preview-pane" aria-label="实时预览区">
        <div class="vebk-playground__pane-head">
          <span>实时预览（宽度：{{ previewWidth }}）</span>
          <span class="vebk-playground__hint">{{ activePreset.description }}</span>
        </div>

        <div class="vebk-playground__preview-scroll">
          <ElAlert
            v-if="compileError"
            type="error"
            :closable="false"
            title="编译错误"
            :description="compileError"
            style="margin-bottom: 12px; white-space: pre-wrap"
          />
          <ElAlert
            v-if="runtimeError"
            type="warning"
            :closable="false"
            title="运行时异常"
            :description="runtimeError"
            style="margin-bottom: 12px; white-space: pre-wrap"
          />

          <div
            class="vebk-playground__preview-canvas"
            :style="{ width: previewWidth, maxWidth: '100%' }"
          >
            <ProConfigProvider
              :dict="{ request: playgroundDictRequest }"
              :upload="{ request: playgroundUploadRequest }"
            >
              <component :is="compiledComponent" v-if="compiledComponent" :key="renderKey" />
              <div v-else-if="!compilerReady" class="vebk-playground__loading">
                正在初始化浏览器端 Vue 3 SFC 编译器...
              </div>
            </ProConfigProvider>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.vebk-playground {
  display: flex;
  flex-direction: column;
  height: calc(100vh - var(--vp-nav-height, 64px));
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}

.vebk-playground__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
}

.vebk-playground__toolbar-left,
.vebk-playground__toolbar-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.vebk-playground__title {
  font-weight: 700;
  font-size: 14px;
  margin-right: 4px;
}

.vebk-playground__toolbar :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.vebk-playground__workspace {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(340px, 1fr) minmax(360px, 1.15fr);
}

.vebk-playground__editor-pane,
.vebk-playground__preview-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.vebk-playground__editor-pane {
  border-right: 1px solid var(--vp-c-divider);
}

.vebk-playground__pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-2);
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-alt);
}

.vebk-playground__hint {
  font-weight: 400;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vebk-playground__editor-body {
  flex: 1;
  min-height: 0;
  display: flex;
  background: var(--vp-code-block-bg, #161618);
}

.vebk-playground__gutter {
  width: 46px;
  flex: none;
  padding: 14px 8px 14px 0;
  overflow: hidden;
  text-align: right;
  user-select: none;
  font-family: var(--vp-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 13px;
  line-height: 1.6;
  color: rgb(160 174 192 / 55%);
  border-right: 1px solid rgb(255 255 255 / 8%);
}

.vebk-playground__line-num {
  height: 20.8px;
}

.vebk-playground__textarea {
  flex: 1;
  width: 100%;
  height: 100%;
  padding: 14px;
  border: 0;
  outline: none;
  resize: none;
  background: transparent;
  color: #e2e8f0;
  font-family: var(--vp-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 13px;
  line-height: 1.6;
  tab-size: 2;
  white-space: pre;
  overflow: auto;
}

.vebk-playground__preview-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;
  background: var(--el-bg-color-page);
}

.vebk-playground__preview-canvas {
  margin: 0 auto;
  padding: 16px;
  border-radius: 10px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  transition: width 0.2s ease;
}

.vebk-playground__loading {
  padding: 36px 0;
  text-align: center;
  color: var(--vp-c-text-2);
  font-size: 13px;
}

@media (width <= 960px) {
  .vebk-playground {
    height: auto;
    min-height: calc(100vh - var(--vp-nav-height, 64px));
  }

  .vebk-playground__workspace {
    grid-template-columns: 1fr;
  }

  .vebk-playground__editor-pane {
    height: 380px;
    border-right: 0;
    border-bottom: 1px solid var(--vp-c-divider);
  }
}
</style>
