<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ElButton,
  ElCard,
  ElEmpty,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElRadioButton,
  ElRadioGroup,
  ElTag,
  ElTooltip,
} from 'element-plus'
import {
  ArrowLeft,
  Delete,
  DocumentCopy,
  Refresh,
  Search,
} from '@element-plus/icons-vue'
import type { ProDescriptionItem } from '@vebk/ui'
import { copyToClipboard } from '@vebk/ui/utils'
import {
  clearCacheAll,
  clearCacheKey,
  clearCacheName,
  getCacheValue,
  listCacheKeys,
  listCacheNames,
} from '@/api/monitor'
import { useAuthStore } from '@/stores/auth'
import type { RouterVo } from '@/types/api'
import type { CacheNameItem, CacheValueItem } from '@/types/monitor'

const router = useRouter()
const authStore = useAuthStore()

const namesLoading = ref(false)
const keysLoading = ref(false)
const valueLoading = ref(false)
const clearingAll = ref(false)

const cacheNames = ref<CacheNameItem[]>([])
const nameKeyword = ref('')
const selectedGroup = ref<CacheNameItem | null>(null)

const cacheKeys = ref<string[]>([])
const keyKeyword = ref('')
const selectedKey = ref('')

const cacheValueDetail = ref<CacheValueItem | null>(null)
const viewFormatMode = ref<'pretty' | 'raw'>('pretty')

const canOperateCache = computed(() => authStore.can('monitor:cache:list'))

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

const cacheMonitorRoutePath = computed(
  () => findRoutePathByComponent(authStore.routers, 'monitor/cache/index') || '/monitor/cache',
)

const filteredGroups = computed(() => {
  const kw = nameKeyword.value.trim().toLowerCase()
  if (!kw) return cacheNames.value
  return cacheNames.value.filter(
    (item) =>
      item.cacheName.toLowerCase().includes(kw) || (item.remark || '').toLowerCase().includes(kw),
  )
})

const filteredKeys = computed(() => {
  const kw = keyKeyword.value.trim().toLowerCase()
  if (!kw) return cacheKeys.value
  return cacheKeys.value.filter((k) => k.toLowerCase().includes(kw))
})

function formatDisplayKey(fullKey: string): string {
  const prefix = selectedGroup.value?.cacheName || ''
  if (prefix && fullKey.startsWith(prefix) && fullKey.length > prefix.length) {
    return fullKey.slice(prefix.length)
  }
  return fullKey
}

const parsedValueInfo = computed(() => {
  const raw = cacheValueDetail.value?.cacheValue ?? ''
  if (!raw) {
    return { isJson: false, pretty: '', raw: '', byteSize: 0 }
  }
  const byteSize = new TextEncoder().encode(raw).length
  const trimmed = raw.trim()
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    try {
      const parsed = JSON.parse(trimmed)
      if (typeof parsed === 'string') {
        const inner = parsed.trim()
        if (
          (inner.startsWith('{') && inner.endsWith('}')) ||
          (inner.startsWith('[') && inner.endsWith(']'))
        ) {
          try {
            const innerParsed = JSON.parse(inner)
            return {
              isJson: true,
              pretty: JSON.stringify(innerParsed, null, 2),
              raw,
              byteSize,
            }
          } catch {
            // Fall through to plain string
          }
        }
      } else if (parsed !== null && typeof parsed === 'object') {
        return {
          isJson: true,
          pretty: JSON.stringify(parsed, null, 2),
          raw,
          byteSize,
        }
      }
    } catch {
      // Not valid JSON; display as plain text
    }
  }
  return { isJson: false, pretty: raw, raw, byteSize }
})

const displayedValueText = computed(() =>
  parsedValueInfo.value.isJson && viewFormatMode.value === 'pretty'
    ? parsedValueInfo.value.pretty
    : parsedValueInfo.value.raw,
)

const valueMetaItems: ProDescriptionItem[] = [
  { prop: 'cacheName', label: '缓存分组' },
  { prop: 'remark', label: '分组说明' },
  { prop: 'cacheKey', label: '完整键名', span: 2, copyable: true },
]

const valueMetaData = computed(() => ({
  cacheName: cacheValueDetail.value?.cacheName || selectedGroup.value?.cacheName || '-',
  remark: cacheValueDetail.value?.remark || selectedGroup.value?.remark || '-',
  cacheKey: cacheValueDetail.value?.cacheKey || selectedKey.value || '-',
}))

async function loadCacheNames(preserveSelection = true) {
  namesLoading.value = true
  try {
    const res = await listCacheNames()
    cacheNames.value = Array.isArray(res.data) ? res.data : []
    if (cacheNames.value.length === 0) {
      selectedGroup.value = null
      cacheKeys.value = []
      selectedKey.value = ''
      cacheValueDetail.value = null
      return
    }
    const prevName = preserveSelection ? selectedGroup.value?.cacheName : ''
    const nextGroup =
      cacheNames.value.find((item) => item.cacheName === prevName) ?? cacheNames.value[0]
    if (nextGroup) {
      await selectGroup(nextGroup)
    }
  } finally {
    namesLoading.value = false
  }
}

async function selectGroup(group: CacheNameItem) {
  selectedGroup.value = group
  selectedKey.value = ''
  cacheValueDetail.value = null
  keyKeyword.value = ''
  await loadKeysForSelectedGroup()
}

async function loadKeysForSelectedGroup() {
  const group = selectedGroup.value
  if (!group) {
    cacheKeys.value = []
    return
  }
  keysLoading.value = true
  try {
    const res = await listCacheKeys(group.cacheName)
    cacheKeys.value = Array.isArray(res.data) ? res.data : []
    if (selectedKey.value && !cacheKeys.value.includes(selectedKey.value)) {
      selectedKey.value = ''
      cacheValueDetail.value = null
    }
  } finally {
    keysLoading.value = false
  }
}

async function selectCacheKey(fullKey: string) {
  const group = selectedGroup.value
  if (!group) return
  selectedKey.value = fullKey
  valueLoading.value = true
  try {
    const res = await getCacheValue(group.cacheName, fullKey)
    cacheValueDetail.value = res.data ?? {
      cacheName: group.cacheName,
      cacheKey: fullKey,
      cacheValue: '',
      remark: group.remark,
    }
    viewFormatMode.value = 'pretty'
  } finally {
    valueLoading.value = false
  }
}

async function handleClearGroup(group: CacheNameItem) {
  if (!canOperateCache.value) return
  const extraHint =
    group.cacheName === 'login_tokens:'
      ? ' 注意: 清理 login_tokens: 将导致当前登录会话失效并需要重新登录。'
      : ''
  try {
    await ElMessageBox.confirm(
      `确认要清理缓存分组 "${group.remark || group.cacheName}" (${group.cacheName}) 下的所有键吗？${extraHint}`,
      '清理分组缓存确认',
      {
        type: 'warning',
        confirmButtonText: '确认清理',
        cancelButtonText: '取消',
      },
    )
  } catch {
    return
  }

  await clearCacheName(group.cacheName)
  ElMessage.success(`已清理缓存分组 ${group.cacheName}`)
  if (selectedGroup.value?.cacheName === group.cacheName) {
    selectedKey.value = ''
    cacheValueDetail.value = null
    await loadKeysForSelectedGroup()
  }
}

async function handleClearKey(fullKey: string) {
  if (!canOperateCache.value) return
  try {
    await ElMessageBox.confirm(
      `确认要删除缓存键 "${fullKey}" 吗？`,
      '删除缓存键确认',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
      },
    )
  } catch {
    return
  }

  await clearCacheKey(fullKey)
  ElMessage.success('缓存键已删除')
  if (selectedKey.value === fullKey) {
    selectedKey.value = ''
    cacheValueDetail.value = null
  }
  await loadKeysForSelectedGroup()
}

async function handleClearAll() {
  if (!canOperateCache.value || clearingAll.value) return
  try {
    await ElMessageBox.confirm(
      '确认要清理全部 Redis 业务缓存吗？该操作可能同时清除登录令牌并导致当前账号需要重新登录。',
      '清理全部缓存确认',
      {
        type: 'warning',
        confirmButtonText: '确认全部清理',
        cancelButtonText: '取消',
      },
    )
  } catch {
    return
  }

  clearingAll.value = true
  try {
    await clearCacheAll()
    ElMessage.success('已清理全部业务缓存')
    selectedKey.value = ''
    cacheValueDetail.value = null
    await loadKeysForSelectedGroup()
  } finally {
    clearingAll.value = false
  }
}

async function handleCopyValue() {
  if (!displayedValueText.value) return
  const ok = await copyToClipboard(displayedValueText.value)
  if (ok) {
    ElMessage.success('缓存内容已复制到剪贴板')
  }
}

async function handleCopyKey() {
  if (!selectedKey.value) return
  const ok = await copyToClipboard(selectedKey.value)
  if (ok) {
    ElMessage.success('缓存键名已复制到剪贴板')
  }
}

function goBackMonitor() {
  void router.push(cacheMonitorRoutePath.value)
}

onMounted(() => {
  void loadCacheNames(false)
})
</script>

<template>
  <ProPageLayout
    title="缓存列表"
    subtitle="三级联动检索 Redis 缓存分组、键名清单与 JSON / 文本内容预览，支持精细清理"
    :card-header="false"
  >
    <template #extra>
      <ElButton :icon="ArrowLeft" @click="goBackMonitor">返回缓存监控</ElButton>
      <ElButton :icon="Refresh" :loading="namesLoading" @click="loadCacheNames(true)">
        刷新列表
      </ElButton>
      <ElButton
        v-permission="'monitor:cache:list'"
        type="danger"
        plain
        :icon="Delete"
        :loading="clearingAll"
        @click="handleClearAll"
      >
        清理全部缓存
      </ElButton>
    </template>

    <ProSplitLayout
      left-title="缓存分组列表"
      :left-width="290"
      :min-left-width="230"
      :max-left-width="400"
      :card="true"
      class="vo-cache-split"
    >
      <template #left-extra>
        <ElButton
          link
          type="primary"
          size="small"
          :icon="Refresh"
          :loading="namesLoading"
          @click="loadCacheNames(true)"
        >
          刷新
        </ElButton>
      </template>

      <template #left>
        <div v-loading="namesLoading" class="vo-col-body">
          <ElInput
            v-model="nameKeyword"
            :prefix-icon="Search"
            placeholder="过滤缓存分组..."
            size="small"
            clearable
          />

          <div v-if="filteredGroups.length > 0" class="vo-item-list">
            <div
              v-for="group in filteredGroups"
              :key="group.cacheName"
              class="vo-group-item"
              :class="{ 'is-active': selectedGroup?.cacheName === group.cacheName }"
              role="button"
              tabindex="0"
              @click="selectGroup(group)"
              @keydown.enter="selectGroup(group)"
            >
              <div class="vo-group-info">
                <div class="vo-group-remark">{{ group.remark || group.cacheName }}</div>
                <div class="vo-group-name">{{ group.cacheName }}</div>
              </div>
              <ElTooltip content="清理该分组缓存" placement="top">
                <ElButton
                  v-permission="'monitor:cache:list'"
                  link
                  type="danger"
                  size="small"
                  :icon="Delete"
                  @click.stop="handleClearGroup(group)"
                />
              </ElTooltip>
            </div>
          </div>

          <ElEmpty v-else description="暂无匹配的缓存分组" :image-size="52" />
        </div>
      </template>

      <div class="vo-right-grid">
        <ElCard shadow="never" class="vo-pane-card">
          <template #header>
            <div class="vo-pane-head">
              <div class="vo-pane-title-wrap">
                <span class="vo-pane-title">键名列表</span>
                <ElTag v-if="selectedGroup" size="small" effect="plain" class="tabular-nums">
                  {{ filteredKeys.length }} / {{ cacheKeys.length }}
                </ElTag>
              </div>
              <ElButton
                link
                type="primary"
                size="small"
                :icon="Refresh"
                :disabled="!selectedGroup"
                :loading="keysLoading"
                @click="loadKeysForSelectedGroup"
              >
                刷新键名
              </ElButton>
            </div>
          </template>

          <div v-loading="keysLoading" class="vo-col-body">
            <ElInput
              v-model="keyKeyword"
              :prefix-icon="Search"
              placeholder="按键名关键字检索..."
              size="small"
              clearable
              :disabled="!selectedGroup"
            />

            <div v-if="filteredKeys.length > 0" class="vo-item-list">
              <div
                v-for="fullKey in filteredKeys"
                :key="fullKey"
                class="vo-key-item"
                :class="{ 'is-active': selectedKey === fullKey }"
                role="button"
                tabindex="0"
                @click="selectCacheKey(fullKey)"
                @keydown.enter="selectCacheKey(fullKey)"
              >
                <ElTooltip :content="fullKey" placement="top" :show-after="400">
                  <span class="vo-key-text">{{ formatDisplayKey(fullKey) }}</span>
                </ElTooltip>
                <ElTooltip content="删除此缓存键" placement="top">
                  <ElButton
                    v-permission="'monitor:cache:list'"
                    link
                    type="danger"
                    size="small"
                    :icon="Delete"
                    @click.stop="handleClearKey(fullKey)"
                  />
                </ElTooltip>
              </div>
            </div>

            <ElEmpty
              v-else
              :description="selectedGroup ? '当前分组下暂无缓存键' : '请先在左侧选择缓存分组'"
              :image-size="56"
            />
          </div>
        </ElCard>

        <ElCard shadow="never" class="vo-pane-card">
          <template #header>
            <div class="vo-pane-head">
              <div class="vo-pane-title-wrap">
                <span class="vo-pane-title">缓存内容查看器</span>
                <ElTag
                  v-if="cacheValueDetail"
                  size="small"
                  :type="parsedValueInfo.isJson ? 'success' : 'info'"
                  effect="plain"
                >
                  {{ parsedValueInfo.isJson ? 'JSON' : '纯文本' }}
                </ElTag>
                <ElTag
                  v-if="cacheValueDetail"
                  size="small"
                  type="info"
                  effect="plain"
                  class="tabular-nums"
                >
                  {{ parsedValueInfo.byteSize }} B
                </ElTag>
              </div>

              <div v-if="cacheValueDetail" class="vo-viewer-actions">
                <ElRadioGroup
                  v-if="parsedValueInfo.isJson"
                  v-model="viewFormatMode"
                  size="small"
                >
                  <ElRadioButton value="pretty">格式化</ElRadioButton>
                  <ElRadioButton value="raw">原文</ElRadioButton>
                </ElRadioGroup>
                <ElButton
                  link
                  type="primary"
                  size="small"
                  :icon="DocumentCopy"
                  @click="handleCopyKey"
                >
                  复制键名
                </ElButton>
                <ElButton
                  link
                  type="primary"
                  size="small"
                  :icon="DocumentCopy"
                  :disabled="!displayedValueText"
                  @click="handleCopyValue"
                >
                  复制内容
                </ElButton>
                <ElButton
                  v-permission="'monitor:cache:list'"
                  link
                  type="danger"
                  size="small"
                  :icon="Delete"
                  :disabled="!selectedKey"
                  @click="handleClearKey(selectedKey)"
                >
                  删除
                </ElButton>
              </div>
            </div>
          </template>

          <div v-loading="valueLoading" class="vo-viewer-body">
            <template v-if="cacheValueDetail">
              <ProDescriptions
                :data="valueMetaData"
                :items="valueMetaItems"
                :column="2"
                size="small"
                border
                :card="false"
              />

              <pre class="vo-code-viewer"><code>{{ displayedValueText || '(空字符串)' }}</code></pre>
            </template>

            <ElEmpty
              v-else
              description="请在中间列点击任意缓存键查看实时内容"
              :image-size="64"
            />
          </div>
        </ElCard>
      </div>
    </ProSplitLayout>
  </ProPageLayout>
</template>

<style scoped>
.vo-cache-split {
  min-height: 620px;
}

.vo-col-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
}

.vo-item-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 520px;
  overflow-y: auto;
  padding-right: 2px;
}

.vo-group-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 6px;
  border: 1px solid var(--vo-border);
  background-color: transparent;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.vo-group-item:hover {
  border-color: var(--el-color-primary-light-5);
  background-color: var(--el-fill-color-light);
}

.vo-group-item.is-active {
  border-color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.vo-group-info {
  min-width: 0;
  flex: 1;
}

.vo-group-remark {
  font-size: 13px;
  font-weight: 600;
  color: var(--vo-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-group-name {
  margin-top: 2px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  color: var(--vo-ink-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-right-grid {
  display: grid;
  grid-template-columns: minmax(250px, 0.9fr) minmax(320px, 1.45fr);
  gap: 14px;
  height: 100%;
  align-items: stretch;
}

.vo-pane-card {
  border-color: var(--vo-border);
  display: flex;
  flex-direction: column;
}

.vo-pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.vo-pane-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.vo-pane-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--vo-ink);
}

.vo-key-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 6px;
  border: 1px solid transparent;
  background-color: var(--el-fill-color-lighter);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.vo-key-item:hover {
  border-color: var(--el-color-primary-light-5);
  background-color: var(--el-fill-color-light);
}

.vo-key-item.is-active {
  border-color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.vo-key-text {
  flex: 1;
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  color: var(--vo-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vo-viewer-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vo-viewer-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 460px;
}

.vo-code-viewer {
  margin: 0;
  padding: 14px;
  flex: 1;
  min-height: 360px;
  max-height: 500px;
  overflow: auto;
  border-radius: 8px;
  border: 1px solid var(--vo-border);
  background-color: var(--el-fill-color-light);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--vo-ink);
}

@media (max-width: 1100px) {
  .vo-right-grid {
    grid-template-columns: 1fr;
  }
}
</style>
