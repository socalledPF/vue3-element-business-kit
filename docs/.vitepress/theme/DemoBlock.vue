<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { Component } from 'vue'
import { withBase } from 'vitepress'
import { ElButton, ElIcon, ElMessage } from 'element-plus'
import { CopyDocument, Document, VideoPlay } from '@element-plus/icons-vue'
import type { ProUploadRequestOptions, VebkDictItem } from '@vebk/ui'
import { copyToClipboard, ProConfigProvider } from '@vebk/ui'
import { buildShareHash } from './playground-presets'

const props = defineProps<{
  path: string
  description?: string
  rawSource?: string
}>()

const exampleModules = import.meta.glob<{ default: Component }>('../../examples/**/*.vue', {
  eager: true,
})

function safeDecode(raw?: string): string {
  if (!raw) return ''
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

const decodedPath = computed(() => safeDecode(props.path))

const demoComponent = computed<Component | null>(() => {
  const key = `../../examples/${decodedPath.value}.vue`
  return exampleModules[key]?.default ?? null
})

const decodedDescription = computed(() => safeDecode(props.description))
const decodedSource = computed(() => safeDecode(props.rawSource))

const showSource = ref(false)
const mockBlobUrls = new Set<string>()

onBeforeUnmount(() => {
  if (typeof URL === 'undefined' || !URL.revokeObjectURL) return
  for (const url of mockBlobUrls) {
    URL.revokeObjectURL(url)
  }
  mockBlobUrls.clear()
})

const DOCS_DICTS: Record<string, VebkDictItem[]> = {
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

async function docsMockDict(dictType: string): Promise<VebkDictItem[]> {
  return DOCS_DICTS[dictType] ?? []
}

async function docsMockUpload(options: ProUploadRequestOptions) {
  options.onProgress?.(100)
  const url =
    typeof URL !== 'undefined' && URL.createObjectURL
      ? URL.createObjectURL(options.file)
      : `https://cdn.vebk.dev/${options.file.name}`
  if (url.startsWith('blob:')) {
    mockBlobUrls.add(url)
  }
  return { url, name: options.file.name }
}

async function handleCopy() {
  const ok = await copyToClipboard(decodedSource.value)
  if (ok) {
    ElMessage.success('示例代码已复制')
  } else {
    ElMessage.error('复制失败，请手动复制')
  }
}

function handleOpenPlayground() {
  if (typeof window === 'undefined' || !decodedSource.value) return
  const targetUrl = `${withBase('/playground')}${buildShareHash(decodedSource.value)}`
  window.open(targetUrl, '_blank', 'noopener,noreferrer')
}
</script>

<template>
  <div class="vebk-demo-block">
    <div v-if="decodedDescription" class="vebk-demo-block__desc">
      {{ decodedDescription }}
    </div>

    <div class="vebk-demo-block__preview">
      <ClientOnly>
        <ProConfigProvider
          :dict="{ request: docsMockDict }"
          :upload="{ request: docsMockUpload }"
        >
          <component :is="demoComponent" v-if="demoComponent" />
          <div v-else class="vebk-demo-block__missing">未找到示例组件: {{ props.path }}</div>
        </ProConfigProvider>
      </ClientOnly>
    </div>

    <div class="vebk-demo-block__actions">
      <ElButton v-if="decodedSource" link size="small" @click="handleOpenPlayground">
        <ElIcon><VideoPlay /></ElIcon>
        <span>在 Playground 中演练</span>
      </ElButton>
      <ElButton link size="small" @click="handleCopy">
        <ElIcon><CopyDocument /></ElIcon>
        <span>复制源码</span>
      </ElButton>
      <ElButton link size="small" type="primary" @click="showSource = !showSource">
        <ElIcon><Document /></ElIcon>
        <span>{{ showSource ? '隐藏源码' : '查看源码' }}</span>
      </ElButton>
    </div>

    <div v-if="showSource" class="vebk-demo-block__source">
      <slot name="source" />
    </div>
  </div>
</template>

<style scoped>
.vebk-demo-block {
  margin: 16px 0 24px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--vp-c-bg);
}

.vebk-demo-block__desc {
  padding: 12px 16px;
  font-size: 13px;
  color: var(--vp-c-text-2);
  border-bottom: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-soft);
}

.vebk-demo-block__preview {
  padding: 20px;
}

.vebk-demo-block__actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding: 8px 16px;
  border-top: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-soft);
}

.vebk-demo-block__actions :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.vebk-demo-block__source {
  border-top: 1px solid var(--vp-c-divider);
}

.vebk-demo-block__source :deep(div[class*='language-']) {
  margin: 0;
  border-radius: 0;
}

.vebk-demo-block__missing {
  color: var(--el-color-danger);
  font-size: 13px;
}
</style>
