<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onErrorCaptured, onMounted, ref, shallowRef, watch } from 'vue'
import type { Component } from 'vue'
import { useData } from 'vitepress'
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
import {
  applyAutoEnter,
  applyTabIndent,
  getCursorLineColumn,
  highlightVueSfc,
  toggleLineComment,
} from './sfc-highlighter'

const activePresetId = ref(PLAYGROUND_PRESETS[0].id)
const sourceCode = ref(PLAYGROUND_PRESETS[0].code)
const previewWidth = ref<'100%' | '1024px' | '640px' | '390px'>('100%')

// Editor layout & readability preferences (theme follows VitePress global isDark automatically)
const { isDark } = useData()
const editorFontSize = ref(14)
const wordWrap = ref(false)
const editorExpanded = ref(false)
const splitRatio = ref(48)
const isResizingSplit = ref(false)

// Cursor state
const activeLine = ref(1)
const activeCol = ref(1)

const compiledComponent = shallowRef<Component | null>(null)
const compileError = ref<string | null>(null)
const runtimeError = ref<string | null>(null)
const compileMs = ref<number>(0)
const compilerReady = ref(false)
const renderKey = ref(0)

const workspaceRef = ref<HTMLDivElement | null>(null)
const editorRef = ref<HTMLTextAreaElement | null>(null)

let compileFn: ((source: string) => CompiledSfcResult) | null = null
let compileTimer: ReturnType<typeof setTimeout> | null = null
let styleEl: HTMLStyleElement | null = null

const lineCount = computed(() => Math.max(1, sourceCode.value.split('\n').length))
const editorLineHeight = computed(() => Math.round(editorFontSize.value * 1.65))
const highlightedHtml = computed(() => highlightVueSfc(sourceCode.value))

const activePreset = computed(
  () => PLAYGROUND_PRESETS.find((item) => item.id === activePresetId.value) ?? PLAYGROUND_PRESETS[0],
)

const workspaceStyle = computed(() => {
  if (editorExpanded.value) {
    return { gridTemplateColumns: '1fr' }
  }
  return {
    gridTemplateColumns: `minmax(320px, ${splitRatio.value}fr) 6px minmax(340px, ${100 - splitRatio.value}fr)`,
  }
})

const editorMetricsStyle = computed(() => ({
  '--pg-font-size': `${editorFontSize.value}px`,
  '--pg-line-height': `${editorLineHeight.value}px`,
}))

const activeLineTop = computed(() => (activeLine.value - 1) * editorLineHeight.value + 14)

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

function updateCursorMeta() {
  const el = editorRef.value
  if (!el) return
  const pos = getCursorLineColumn(sourceCode.value, el.selectionStart)
  activeLine.value = pos.line
  activeCol.value = pos.col
}

function applyEditResult(next: { code: string; selectionStart: number; selectionEnd: number }) {
  sourceCode.value = next.code
  void nextTick(() => {
    const el = editorRef.value
    if (!el) return
    el.focus()
    el.selectionStart = next.selectionStart
    el.selectionEnd = next.selectionEnd
    updateCursorMeta()
  })
}

const AUTO_PAIRS: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
  "'": "'",
  '"': '"',
  '`': '`',
}

function handleEditorKeydown(event: KeyboardEvent) {
  const el = editorRef.value
  if (!el) return

  const start = el.selectionStart
  const end = el.selectionEnd
  const isMod = event.ctrlKey || event.metaKey

  if (isMod && event.key.toLowerCase() === 's') {
    event.preventDefault()
    if (compileTimer) clearTimeout(compileTimer)
    runCompile()
    ElMessage.success('已立即编译预览')
    return
  }

  if (isMod && event.key === '/') {
    event.preventDefault()
    applyEditResult(toggleLineComment(sourceCode.value, start, end))
    return
  }

  if (event.key === 'Tab') {
    event.preventDefault()
    applyEditResult(applyTabIndent(sourceCode.value, start, end, event.shiftKey))
    return
  }

  if (event.key === 'Enter' && !isMod && !event.altKey) {
    event.preventDefault()
    applyEditResult(applyAutoEnter(sourceCode.value, start, end))
    return
  }

  if (event.key === 'Backspace' && start === end && start > 0) {
    const prev = sourceCode.value[start - 1]
    const next = sourceCode.value[start]
    if (AUTO_PAIRS[prev] && AUTO_PAIRS[prev] === next) {
      event.preventDefault()
      applyEditResult({
        code: `${sourceCode.value.slice(0, start - 1)}${sourceCode.value.slice(start + 1)}`,
        selectionStart: start - 1,
        selectionEnd: start - 1,
      })
      return
    }
  }

  if (!isMod && !event.altKey && AUTO_PAIRS[event.key]) {
    const closeChar = AUTO_PAIRS[event.key]
    if (start !== end) {
      event.preventDefault()
      const selected = sourceCode.value.slice(start, end)
      applyEditResult({
        code: `${sourceCode.value.slice(0, start)}${event.key}${selected}${closeChar}${sourceCode.value.slice(end)}`,
        selectionStart: start + 1,
        selectionEnd: end + 1,
      })
      return
    }
    const nextChar = sourceCode.value[start] ?? ''
    if (!nextChar || /[\s)\]},;>]/.test(nextChar)) {
      event.preventDefault()
      applyEditResult({
        code: `${sourceCode.value.slice(0, start)}${event.key}${closeChar}${sourceCode.value.slice(end)}`,
        selectionStart: start + 1,
        selectionEnd: start + 1,
      })
    }
  }
}

function adjustFontSize(delta: number) {
  editorFontSize.value = Math.min(18, Math.max(12, editorFontSize.value + delta))
}

// Resizable split divider between editor and preview
let stopSplitDrag: (() => void) | null = null

function startSplitResize(event: PointerEvent) {
  if (editorExpanded.value || !workspaceRef.value || event.button !== 0) return
  event.preventDefault()
  isResizingSplit.value = true
  const rect = workspaceRef.value.getBoundingClientRect()

  const onMove = (ev: PointerEvent) => {
    if (rect.width <= 0) return
    const pct = ((ev.clientX - rect.left) / rect.width) * 100
    splitRatio.value = Math.round(Math.min(72, Math.max(28, pct)))
  }

  const onUp = () => {
    isResizingSplit.value = false
    stopSplitDrag?.()
    stopSplitDrag = null
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  stopSplitDrag = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }
}

function resetSplitRatio() {
  splitRatio.value = 48
}

function handlePresetChange(presetId: string) {
  const found = PLAYGROUND_PRESETS.find((item) => item.id === presetId)
  if (!found) return
  activePresetId.value = found.id
  sourceCode.value = found.code
  activeLine.value = 1
  activeCol.value = 1
  if (typeof window !== 'undefined' && window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
  runCompile()
}

function handleReset() {
  sourceCode.value = activePreset.value.code
  activeLine.value = 1
  activeCol.value = 1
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
  stopSplitDrag?.()
  stopSplitDrag = null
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
  <div class="vebk-playground" :class="{ 'is-resizing': isResizingSplit }">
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

    <div ref="workspaceRef" class="vebk-playground__workspace" :style="workspaceStyle">
      <section
        class="vebk-playground__editor-pane"
        :class="{ 'is-dark': isDark }"
        aria-label="SFC 源码编辑器"
      >
        <div class="vebk-playground__pane-head vebk-playground__pane-head--editor">
          <div class="vebk-playground__editor-file">
            <span class="vebk-playground__file-dot" />
            <span>Playground.vue</span>
          </div>
          <div class="vebk-playground__editor-tools">
            <button
              type="button"
              class="vebk-playground__tool-btn"
              :class="{ 'is-active': wordWrap }"
              title="切换长行自动换行"
              @click="wordWrap = !wordWrap"
            >
              自动换行
            </button>
            <span class="vebk-playground__font-ctrl" role="group" aria-label="编辑器字号">
              <button
                type="button"
                class="vebk-playground__tool-btn"
                title="缩小字号"
                :disabled="editorFontSize <= 12"
                @click="adjustFontSize(-1)"
              >
                A-
              </button>
              <span class="vebk-playground__font-size">{{ editorFontSize }}px</span>
              <button
                type="button"
                class="vebk-playground__tool-btn"
                title="放大字号"
                :disabled="editorFontSize >= 18"
                @click="adjustFontSize(1)"
              >
                A+
              </button>
            </span>
            <button
              type="button"
              class="vebk-playground__tool-btn"
              :class="{ 'is-active': editorExpanded }"
              title="放大代码区专注编辑或恢复双栏预览"
              @click="editorExpanded = !editorExpanded"
            >
              {{ editorExpanded ? '恢复双栏' : '全宽编辑' }}
            </button>
          </div>
        </div>

        <div
          class="vebk-playground__editor-body"
          :class="{ 'is-wrap': wordWrap }"
          :style="editorMetricsStyle"
        >
          <div class="vebk-playground__editor-inner">
            <div class="vebk-playground__gutter" aria-hidden="true">
              <div
                v-for="n in lineCount"
                :key="n"
                class="vebk-playground__line-num"
                :class="{ 'is-active': n === activeLine }"
              >
                {{ n }}
              </div>
            </div>

            <div class="vebk-playground__stack">
              <div
                v-if="!wordWrap"
                class="vebk-playground__active-line"
                aria-hidden="true"
                :style="{ top: `${activeLineTop}px` }"
              />
              <pre
                class="vebk-playground__highlight"
                aria-hidden="true"
                v-html="highlightedHtml"
              />
              <textarea
                ref="editorRef"
                v-model="sourceCode"
                class="vebk-playground__textarea"
                aria-label="Vue SFC 源码输入框"
                spellcheck="false"
                autocomplete="off"
                autocapitalize="off"
                @keydown="handleEditorKeydown"
                @keyup="updateCursorMeta"
                @click="updateCursorMeta"
                @select="updateCursorMeta"
                @input="updateCursorMeta"
              />
            </div>
          </div>
        </div>

        <div class="vebk-playground__statusbar">
          <span>行 {{ activeLine }}, 列 {{ activeCol }} | 共 {{ lineCount }} 行</span>
          <span class="vebk-playground__status-tips">
            Tab / Shift+Tab 缩进 | Ctrl+/ 注释 | Ctrl+S 立即编译
          </span>
        </div>
      </section>

      <div
        v-if="!editorExpanded"
        class="vebk-playground__splitter"
        role="separator"
        aria-orientation="vertical"
        aria-label="拖拽调节代码区与预览区宽度（双击复位）"
        title="拖拽调节左右宽度，双击复位"
        @pointerdown="startSplitResize"
        @dblclick="resetSplitRatio"
      />

      <section
        v-if="!editorExpanded"
        class="vebk-playground__preview-pane"
        aria-label="实时预览区"
      >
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

.vebk-playground.is-resizing {
  user-select: none;
  cursor: col-resize;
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
}

.vebk-playground__editor-pane,
.vebk-playground__preview-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

/* Unified high-contrast editor palette synced with VitePress global light/dark mode */
.vebk-playground__editor-pane {
  --pg-bg: #fff;
  --pg-head-bg: #f8fafc;
  --pg-gutter-bg: #f8fafc;
  --pg-border: var(--vp-c-divider, #e2e8f0);
  --pg-text: #0f172a;
  --pg-muted: #475569;
  --pg-line-num: #94a3b8;
  --pg-line-num-active: #2563eb;
  --pg-active-line: rgb(37 99 235 / 6%);
  --pg-caret: #2563eb;
  --pg-selection: rgb(37 99 235 / 20%);
  --pg-btn-bg: #fff;
  --pg-btn-hover: rgb(37 99 235 / 10%);
  --pg-tok-keyword: #7c3aed;
  --pg-tok-fn: #1d4ed8;
  --pg-tok-type: #b45309;
  --pg-tok-string: #15803d;
  --pg-tok-number: #c2410c;
  --pg-tok-comment: #64748b;
  --pg-tok-tag: #be185d;
  --pg-tok-attr: #0369a1;
  --pg-tok-directive: #2563eb;
  --pg-tok-mustache: #a16207;
  --pg-tok-punct: #475569;
}

.vebk-playground__editor-pane.is-dark {
  --pg-bg: #161820;
  --pg-head-bg: #1c1f29;
  --pg-gutter-bg: #13151d;
  --pg-border: var(--vp-c-divider, rgb(148 163 184 / 20%));
  --pg-text: #f1f5f9;
  --pg-muted: #94a3b8;
  --pg-line-num: #64748b;
  --pg-line-num-active: #38bdf8;
  --pg-active-line: rgb(56 189 248 / 11%);
  --pg-caret: #38bdf8;
  --pg-selection: rgb(56 189 248 / 32%);
  --pg-btn-bg: rgb(255 255 255 / 6%);
  --pg-btn-hover: rgb(56 189 248 / 18%);
  --pg-tok-keyword: #c084fc;
  --pg-tok-fn: #60a5fa;
  --pg-tok-type: #fbbf24;
  --pg-tok-string: #86efac;
  --pg-tok-number: #fb923c;
  --pg-tok-comment: #8596ae;
  --pg-tok-tag: #f472b6;
  --pg-tok-attr: #93c5fd;
  --pg-tok-directive: #38bdf8;
  --pg-tok-mustache: #fde047;
  --pg-tok-punct: #94a3b8;
}

.vebk-playground__pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--vp-c-text-2);
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-alt);
}

.vebk-playground__pane-head--editor {
  background: var(--pg-head-bg);
  color: var(--pg-text);
  border-bottom-color: var(--pg-border);
}

.vebk-playground__editor-file {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  white-space: nowrap;
}

.vebk-playground__file-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #22c55e;
}

.vebk-playground__editor-tools {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.vebk-playground__font-ctrl {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.vebk-playground__font-size {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--pg-muted);
  min-width: 30px;
  text-align: center;
}

.vebk-playground__tool-btn {
  padding: 3px 8px;
  border: 1px solid var(--pg-border);
  border-radius: 5px;
  background: var(--pg-btn-bg);
  color: var(--pg-text);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.vebk-playground__tool-btn:hover:not(:disabled) {
  background: var(--pg-btn-hover);
  border-color: var(--pg-caret);
}

.vebk-playground__tool-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.vebk-playground__tool-btn.is-active {
  background: var(--pg-btn-hover);
  border-color: var(--pg-caret);
  color: var(--pg-caret);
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
  overflow: auto;
  background: var(--pg-bg);
  color: var(--pg-text);
}

.vebk-playground__editor-inner {
  display: flex;
  min-height: 100%;
  min-width: 100%;
  width: max-content;
}

.vebk-playground__editor-body.is-wrap .vebk-playground__editor-inner {
  width: 100%;
}

.vebk-playground__gutter {
  position: sticky;
  left: 0;
  z-index: 4;
  width: 52px;
  flex: none;
  padding: 14px 10px 40px 0;
  text-align: right;
  user-select: none;
  background: var(--pg-gutter-bg);
  font-family: var(--vp-font-family-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  font-size: var(--pg-font-size, 14px);
  line-height: var(--pg-line-height, 23px);
  color: var(--pg-line-num);
  border-right: 1px solid var(--pg-border);
}

.vebk-playground__line-num {
  height: var(--pg-line-height, 23px);
  font-variant-numeric: tabular-nums;
}

.vebk-playground__line-num.is-active {
  color: var(--pg-line-num-active);
  font-weight: 700;
}

.vebk-playground__stack {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 100%;
  display: grid;
}

.vebk-playground__editor-body.is-wrap .vebk-playground__stack {
  grid-template-columns: minmax(0, 1fr);
}

.vebk-playground__active-line {
  position: absolute;
  left: 0;
  right: 0;
  height: var(--pg-line-height, 23px);
  background: var(--pg-active-line);
  pointer-events: none;
  z-index: 1;
}

.vebk-playground__highlight,
.vebk-playground__textarea {
  grid-area: 1 / 1;
  margin: 0;
  padding: 14px 24px 40px 16px;
  border: 0;
  font-family: var(--vp-font-family-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  font-size: var(--pg-font-size, 14px);
  font-weight: 400;
  line-height: var(--pg-line-height, 23px);
  letter-spacing: 0;
  font-variant-ligatures: none;
  tab-size: 2;
  white-space: pre;
  box-sizing: border-box;
}

.vebk-playground__editor-body.is-wrap .vebk-playground__highlight,
.vebk-playground__editor-body.is-wrap .vebk-playground__textarea {
  white-space: pre-wrap;
  overflow-wrap: break-word;
  word-break: break-word;
  padding-right: 16px;
}

.vebk-playground__highlight {
  z-index: 2;
  min-height: 100%;
  pointer-events: none;
  background: transparent;
  color: var(--pg-text);
}

.vebk-playground__textarea {
  z-index: 3;
  width: 100%;
  height: 100%;
  outline: none;
  resize: none;
  overflow: hidden;
  background: transparent;
  color: transparent;
  -webkit-text-fill-color: transparent;
  caret-color: var(--pg-caret);
}

.vebk-playground__textarea::selection {
  background: var(--pg-selection);
}

/* Color-only syntax tokens (zero font-weight/style drift against textarea caret) */
.vebk-playground__highlight :deep(.vebk-tok-keyword) {
  color: var(--pg-tok-keyword);
}

.vebk-playground__highlight :deep(.vebk-tok-fn) {
  color: var(--pg-tok-fn);
}

.vebk-playground__highlight :deep(.vebk-tok-type) {
  color: var(--pg-tok-type);
}

.vebk-playground__highlight :deep(.vebk-tok-string) {
  color: var(--pg-tok-string);
}

.vebk-playground__highlight :deep(.vebk-tok-number) {
  color: var(--pg-tok-number);
}

.vebk-playground__highlight :deep(.vebk-tok-comment) {
  color: var(--pg-tok-comment);
}

.vebk-playground__highlight :deep(.vebk-tok-tag) {
  color: var(--pg-tok-tag);
}

.vebk-playground__highlight :deep(.vebk-tok-attr) {
  color: var(--pg-tok-attr);
}

.vebk-playground__highlight :deep(.vebk-tok-directive) {
  color: var(--pg-tok-directive);
}

.vebk-playground__highlight :deep(.vebk-tok-mustache) {
  color: var(--pg-tok-mustache);
}

.vebk-playground__highlight :deep(.vebk-tok-punct) {
  color: var(--pg-tok-punct);
}

.vebk-playground__statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 5px 14px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  background: var(--pg-head-bg);
  color: var(--pg-muted);
  border-top: 1px solid var(--pg-border);
}

.vebk-playground__status-tips {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vebk-playground__splitter {
  width: 6px;
  cursor: col-resize;
  background: var(--vp-c-divider);
  transition: background-color 0.15s ease;
}

.vebk-playground__splitter:hover {
  background: var(--vp-c-brand-1, #3b82f6);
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
    grid-template-columns: 1fr !important;
  }

  .vebk-playground__splitter {
    display: none;
  }

  .vebk-playground__editor-pane {
    height: 440px;
    border-bottom: 1px solid var(--vp-c-divider);
  }
}
</style>
