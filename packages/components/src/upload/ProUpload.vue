<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { UploadFile, UploadFiles, UploadRawFile, UploadRequestOptions, UploadUserFile } from 'element-plus'
import { ElButton, ElIcon, ElImageViewer, ElMessage, ElMessageBox, ElUpload } from 'element-plus'
import { Plus, UploadFilled } from '@element-plus/icons-vue'
import { useGlobalConfig, useLocale, useNamespace } from '@vebk/hooks'
import { sanitizeUrl } from '@vebk/utils'
import type {
  ProUploadChunkProgress,
  ProUploadFileItem,
  ProUploadModelValue,
  ProUploadProps,
} from './types'
import { compressUploadImage, runChunkedUpload } from './upload-pipeline'

defineOptions({
  name: 'ProUpload',
})

const props = withDefaults(defineProps<ProUploadProps>(), {
  valueFormat: 'list',
  separator: ',',
  listType: 'text',
  maxSize: 10,
  multiple: false,
  disabled: false,
  readonly: false,
  showTip: true,
  beforeRemoveConfirm: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: ProUploadModelValue): void
  (e: 'change', files: ProUploadFileItem[]): void
  (e: 'success', file: ProUploadFileItem, files: ProUploadFileItem[]): void
  (e: 'error', error: Error, file: UploadFile): void
  (e: 'validation-error', payload: { reason: 'type' | 'size' | 'limit'; file?: File }): void
  (e: 'chunk-progress', payload: ProUploadChunkProgress): void
  (e: 'compress', payload: { original: File; compressed: File; ratio: number }): void
}>()

const ns = useNamespace('pro-upload')
const { t } = useLocale()
const globalConfig = useGlobalConfig()

const innerFileList = ref<UploadUserFile[]>([])
const previewVisible = ref(false)
const previewUrls = ref<string[]>([])
const previewIndex = ref(0)
const ownedObjectUrls = new Set<string>()
const activeAbortControllers = new Set<AbortController>()
let uidCounter = 0

function nextUid(): number {
  uidCounter += 1
  return Date.now() * 1000 + (uidCounter % 1000)
}

function revokeUnusedObjectUrls(activeFiles: UploadUserFile[]) {
  if (typeof URL === 'undefined' || !URL.revokeObjectURL || ownedObjectUrls.size === 0) return
  const activeUrls = new Set(activeFiles.map((f) => f.url).filter(Boolean))
  for (const blobUrl of Array.from(ownedObjectUrls)) {
    if (!activeUrls.has(blobUrl)) {
      URL.revokeObjectURL(blobUrl)
      ownedObjectUrls.delete(blobUrl)
    }
  }
}

onBeforeUnmount(() => {
  for (const ctrl of activeAbortControllers) {
    ctrl.abort()
  }
  activeAbortControllers.clear()
  if (typeof URL === 'undefined' || !URL.revokeObjectURL) return
  for (const blobUrl of ownedObjectUrls) {
    URL.revokeObjectURL(blobUrl)
  }
  ownedObjectUrls.clear()
})

function isImageUrl(url?: string, name?: string): boolean {
  const safe = sanitizeUrl(url)
  const target = `${safe ?? ''} ${name ?? ''}`.toLowerCase()
  if (/data:image\/svg\+xml/i.test(target) || /\.svg(\?|$|\s)/i.test(target)) {
    return false
  }
  return (
    target.startsWith('data:image/') ||
    /\.(png|jpe?g|gif|webp|bmp|ico|avif)(\?|$|\s)/.test(target)
  )
}

function getFileNameFromUrl(url: string): string {
  try {
    const clean = url.split('?')[0]
    const parts = clean.split('/')
    return decodeURIComponent(parts[parts.length - 1] || 'file')
  } catch {
    return 'file'
  }
}

function normalizeModelValue(val: ProUploadModelValue): UploadUserFile[] {
  if (!val) return []
  if (typeof val === 'string') {
    return val
      .split(props.separator)
      .map((item) => item.trim())
      .filter(Boolean)
      .map((url) => ({
        uid: nextUid(),
        name: getFileNameFromUrl(url),
        url,
        status: 'success' as const,
      }))
  }
  if (Array.isArray(val)) {
    return val
      .filter(Boolean)
      .map((item) => {
        if (typeof item === 'string') {
          return {
            uid: nextUid(),
            name: getFileNameFromUrl(item),
            url: item,
            status: 'success' as const,
          }
        }
        return {
          uid: typeof item.uid === 'number' ? item.uid : nextUid(),
          name: item.name || getFileNameFromUrl(item.url),
          url: item.url,
          status: item.status ?? ('success' as const),
        }
      })
  }
  return []
}

function toProItems(files: UploadUserFile[]): ProUploadFileItem[] {
  return files
    .filter((f) => Boolean(f.url))
    .map((f) => ({
      uid: f.uid,
      name: f.name,
      url: f.url as string,
      status: (f.status as ProUploadFileItem['status']) ?? 'success',
      percentage: f.percentage,
    }))
}

function formatModelOutput(items: ProUploadFileItem[]): ProUploadModelValue {
  if (props.valueFormat === 'urls') {
    return items.map((i) => i.url)
  }
  if (props.valueFormat === 'string') {
    return items.map((i) => i.url).join(props.separator)
  }
  return items
}

function syncEmit(files: UploadUserFile[]) {
  const items = toProItems(files)
  emit('update:modelValue', formatModelOutput(items))
  emit('change', items)
}

watch(
  () => props.modelValue,
  (next) => {
    const incoming = normalizeModelValue(next)
    const completedCurrentUrls = innerFileList.value
      .filter((f) => Boolean(f.url) && f.status !== 'uploading' && f.status !== 'ready')
      .map((f) => f.url)
      .join('|')
    const nextUrls = incoming.map((f) => f.url).join('|')
    if (completedCurrentUrls !== nextUrls) {
      const pendingItems = innerFileList.value.filter(
        (f) => f.status === 'uploading' || f.status === 'ready',
      )
      innerFileList.value = [...incoming, ...pendingItems]
      revokeUnusedObjectUrls(innerFileList.value)
    }
  },
  { immediate: true, deep: true },
)

const resolvedAction = computed(() => props.action ?? globalConfig.value.upload?.action ?? '#')

const resolvedHeaders = computed(() => {
  const globalHeaders = globalConfig.value.upload?.headers
  const base = typeof globalHeaders === 'function' ? globalHeaders() : (globalHeaders ?? {})
  return {
    ...base,
    ...(props.headers ?? {}),
  }
})

const resolvedRequest = computed(() => props.request ?? globalConfig.value.upload?.request)

const elListType = computed<'text' | 'picture' | 'picture-card'>(() => {
  if (props.listType === 'picture-card') return 'picture-card'
  if (props.listType === 'picture') return 'picture'
  return 'text'
})

const showFileList = computed(() => props.listType !== 'avatar')
const isDragMode = computed(() => props.listType === 'drag')
const avatarUrl = computed(() => innerFileList.value[innerFileList.value.length - 1]?.url ?? '')

const resolvedTip = computed(() => {
  if (!props.showTip) return ''
  if (props.tip) return props.tip
  if (!props.accept && !props.maxSize) return ''
  return t('proUpload.dragSubText', {
    accept: props.accept || '*',
    maxSize: props.maxSize,
  })
})

function matchesAccept(file: File, accept?: string): boolean {
  if (!accept) return true
  const rules = accept
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean)
  if (!rules.length) return true

  const fileName = file.name.toLowerCase()
  const mime = (file.type || '').toLowerCase()

  return rules.some((rule) => {
    if (rule === '*' || rule === '*/*') return true
    if (rule.startsWith('.')) {
      return fileName.endsWith(rule)
    }
    if (rule.endsWith('/*')) {
      return mime.startsWith(rule.slice(0, -1))
    }
    return mime === rule
  })
}

function handleBeforeUpload(rawFile: UploadRawFile): boolean | Promise<boolean | File> {
  if (props.accept && !matchesAccept(rawFile, props.accept)) {
    ElMessage.warning(t('proUpload.invalidType', { accept: props.accept }))
    emit('validation-error', { reason: 'type', file: rawFile })
    return false
  }

  if (!props.compressImage) {
    if (props.maxSize && rawFile.size / 1024 / 1024 > props.maxSize) {
      ElMessage.warning(t('proUpload.exceedSize', { maxSize: props.maxSize }))
      emit('validation-error', { reason: 'size', file: rawFile })
      return false
    }
    return true
  }

  return compressUploadImage(rawFile, props.compressImage).then((compressed) => {
    let targetFile: File = rawFile
    if (compressed !== rawFile) {
      ;(compressed as UploadRawFile).uid = rawFile.uid
      const ratio = rawFile.size > 0 ? Number((compressed.size / rawFile.size).toFixed(4)) : 1
      emit('compress', { original: rawFile, compressed, ratio })
      targetFile = compressed
    }
    if (props.maxSize && targetFile.size / 1024 / 1024 > props.maxSize) {
      ElMessage.warning(t('proUpload.exceedSize', { maxSize: props.maxSize }))
      emit('validation-error', { reason: 'size', file: targetFile })
      return false
    }
    return targetFile === rawFile ? true : targetFile
  })
}

function handleExceed(files: File[]) {
  if (props.limit) {
    ElMessage.warning(t('proUpload.exceedLimit', { limit: props.limit }))
    emit('validation-error', { reason: 'limit', file: files[0] })
  }
}

async function handleHttpRequest(options: UploadRequestOptions) {
  const chunkCfg = props.chunked
  const chunkThreshold = chunkCfg ? (chunkCfg.threshold ?? chunkCfg.chunkSize ?? 2 * 1024 * 1024) : Infinity

  if (chunkCfg && options.file.size >= chunkThreshold) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined
    if (controller) activeAbortControllers.add(controller)
    try {
      const res = await runChunkedUpload(options.file, chunkCfg, {
        signal: controller?.signal,
        onProgress: (percent: number) => {
          options.onProgress?.({ percent } as any)
        },
        onChunkProgress: (payload) => {
          emit('chunk-progress', payload)
        },
      })
      options.onSuccess?.(res)
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      options.onError?.(error as any)
    } finally {
      if (controller) activeAbortControllers.delete(controller)
    }
    return
  }

  const customReq = resolvedRequest.value
  if (!customReq) {
    // Fallback local object URL preview when no backend endpoint is configured
    const url =
      typeof URL !== 'undefined' && URL.createObjectURL
        ? URL.createObjectURL(options.file)
        : `mock://${options.file.name}`
    if (url.startsWith('blob:')) {
      ownedObjectUrls.add(url)
    }
    options.onProgress?.({ percent: 100 } as any)
    options.onSuccess?.({ url, name: options.file.name })
    return
  }

  try {
    const res = await customReq({
      file: options.file,
      onProgress: (percent: number) => {
        options.onProgress?.({ percent } as any)
      },
    })
    options.onSuccess?.(res)
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err))
    options.onError?.(error as any)
  }
}

function resolveUploadedUrl(response: unknown, file: UploadFile): string {
  if (typeof response === 'string') return response
  if (props.extractUrl) return props.extractUrl(response)
  if (globalConfig.value.upload?.extractUrl) return globalConfig.value.upload.extractUrl(response)
  const record = response as Record<string, any> | null
  if (record?.url) return String(record.url)
  if (record?.data?.url) return String(record.data.url)
  return file.url ?? ''
}

function handleSuccess(response: unknown, uploadFile: UploadFile, uploadFiles: UploadFiles) {
  const url = resolveUploadedUrl(response, uploadFile)
  uploadFile.url = url
  uploadFile.status = 'success'

  const nextFiles =
    props.listType === 'avatar'
      ? [uploadFile]
      : uploadFiles.map((f) => (f.uid === uploadFile.uid ? { ...f, url, status: 'success' as const } : f))

  innerFileList.value = nextFiles
  revokeUnusedObjectUrls(nextFiles)
  syncEmit(nextFiles)
  const items = toProItems(nextFiles)
  const uploaded = items.find((i) => i.uid === uploadFile.uid) ?? {
    uid: uploadFile.uid,
    name: uploadFile.name,
    url,
    status: 'success',
  }
  emit('success', uploaded, items)
}

function handleError(error: Error, uploadFile: UploadFile) {
  ElMessage.error(error?.message || t('proUpload.uploadFailed'))
  emit('error', error, uploadFile)
}

async function handleBeforeRemove(): Promise<boolean> {
  if (!props.beforeRemoveConfirm) return true
  try {
    await ElMessageBox.confirm(t('proUpload.removeConfirm'), t('proActionBar.confirmTitle'), {
      type: 'warning',
      confirmButtonText: t('common.confirm'),
      cancelButtonText: t('common.cancel'),
    })
    return true
  } catch {
    return false
  }
}

function handleRemove(_file: UploadFile, uploadFiles: UploadFiles) {
  innerFileList.value = [...uploadFiles]
  revokeUnusedObjectUrls(innerFileList.value)
  syncEmit(uploadFiles)
}

function openPreview(targetUrl?: string, targetName?: string) {
  const safeTarget = sanitizeUrl(targetUrl)
  const targetIsImage = targetUrl ? isImageUrl(targetUrl, targetName) : true
  if (targetUrl && !targetIsImage) {
    if (safeTarget && typeof window !== 'undefined') {
      window.open(safeTarget, '_blank', 'noopener,noreferrer')
    }
    return
  }
  const imageItems = innerFileList.value
    .filter((f) => Boolean(f.url) && isImageUrl(f.url, f.name))
    .map((f) => sanitizeUrl(f.url))
    .filter((u): u is string => Boolean(u))
  if (!imageItems.length) {
    if (safeTarget && typeof window !== 'undefined') {
      window.open(safeTarget, '_blank', 'noopener,noreferrer')
    }
    return
  }
  previewUrls.value = imageItems
  const idx = safeTarget ? imageItems.indexOf(safeTarget) : 0
  previewIndex.value = idx >= 0 ? idx : 0
  previewVisible.value = true
}

function handlePreview(file: UploadFile) {
  openPreview(file.url, file.name)
}
</script>

<template>
  <div :class="ns.b()">
    <template v-if="props.readonly">
      <div v-if="innerFileList.length" :class="ns.e('readonly-list')">
        <template v-for="item in innerFileList" :key="item.uid ?? item.url">
          <img
            v-if="isImageUrl(item.url, item.name)"
            :src="sanitizeUrl(item.url)"
            :alt="item.name"
            :class="ns.e('readonly-thumb')"
            @click="openPreview(item.url, item.name)"
          />
          <a
            v-else
            :href="sanitizeUrl(item.url)"
            target="_blank"
            rel="noopener noreferrer"
            :class="ns.e('readonly-link')"
          >
            {{ item.name }}
          </a>
        </template>
      </div>
      <span v-else class="vebk-empty-text">{{ globalConfig.emptyText }}</span>
    </template>

    <ElUpload
      v-else
      v-model:file-list="innerFileList"
      :action="resolvedAction"
      :headers="resolvedHeaders"
      :accept="props.accept"
      :limit="props.listType === 'avatar' ? undefined : props.limit"
      :multiple="props.listType === 'avatar' ? false : props.multiple"
      :disabled="props.disabled"
      :drag="isDragMode"
      :list-type="elListType"
      :show-file-list="showFileList"
      :before-upload="handleBeforeUpload"
      :before-remove="handleBeforeRemove"
      :http-request="
        props.chunked || resolvedRequest || resolvedAction === '#' ? handleHttpRequest : undefined
      "
      :on-exceed="handleExceed"
      :on-success="handleSuccess"
      :on-error="handleError"
      :on-remove="handleRemove"
      :on-preview="handlePreview"
    >
      <slot>
        <div v-if="props.listType === 'avatar'" :class="ns.e('avatar-box')">
          <img v-if="avatarUrl" :src="avatarUrl" alt="avatar" :class="ns.e('avatar-img')" />
          <div v-else :class="ns.e('avatar-placeholder')">
            <ElIcon :size="20"><Plus /></ElIcon>
            <span>{{ props.uploadText ?? t('proUpload.uploadText') }}</span>
          </div>
        </div>

        <div v-else-if="props.listType === 'drag'" :class="ns.e('drag-inner')">
          <ElIcon :class="ns.e('drag-icon')"><UploadFilled /></ElIcon>
          <div :class="ns.e('drag-title')">{{ props.uploadText ?? t('proUpload.dragText') }}</div>
          <div v-if="resolvedTip" :class="ns.e('drag-sub')">{{ resolvedTip }}</div>
        </div>

        <ElIcon v-else-if="props.listType === 'picture-card'" :size="22">
          <Plus />
        </ElIcon>

        <ElButton v-else type="primary" :disabled="props.disabled">
          {{ props.uploadText ?? t('proUpload.uploadText') }}
        </ElButton>
      </slot>

      <template v-if="resolvedTip && props.listType !== 'drag'" #tip>
        <div :class="ns.e('tip')">{{ resolvedTip }}</div>
      </template>
    </ElUpload>

    <ElImageViewer
      v-if="previewVisible"
      :url-list="previewUrls"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />
  </div>
</template>
