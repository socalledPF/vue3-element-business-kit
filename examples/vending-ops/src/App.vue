<script setup lang="ts">
import { computed } from 'vue'
import elEn from 'element-plus/es/locale/lang/en'
import elZhCn from 'element-plus/es/locale/lang/zh-cn'
import { en, zhCn } from '@vebk/ui'
import type { ProUploadRequestOptions, ProUploadResponse, VebkTableConfig } from '@vebk/ui'
import { uploadCommonFile } from '@/api/common'
import { useThemeSingleton } from '@/composables/useThemeSingleton'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import { resolveAssetUrl } from '@/utils/asset'

const appStore = useAppStore()
const authStore = useAuthStore()
const dictStore = useDictStore()
const { componentSize } = useThemeSingleton()

const activeLocale = computed(() => (appStore.lang === 'zh-cn' ? zhCn : en))
const activeElLocale = computed(() => (appStore.lang === 'zh-cn' ? elZhCn : elEn))

const permissionConfig = computed(() => ({
  hasPermission: (code: string | string[], mode?: 'some' | 'every') => authStore.can(code, mode),
}))

const dictConfig = {
  request: (dictType: string) => dictStore.fetchDict(dictType),
}

const uploadConfig = {
  request: async (options: ProUploadRequestOptions): Promise<ProUploadResponse> => {
    options.onProgress?.(30)
    const res = await uploadCommonFile(options.file, { signal: options.signal })
    options.onProgress?.(100)
    return {
      url: resolveAssetUrl(res.fileName),
      name: res.originalFilename || options.file.name,
      raw: res,
    }
  },
}

const tableConfig: VebkTableConfig = {
  pageField: 'pageNum',
  pageSizeField: 'pageSize',
  listField: 'rows',
  totalField: 'total',
  defaultPageSize: 10,
  pageSizes: [10, 20, 50, 100],
  transformResponse: <T = any>(response: unknown): { list: T[]; total: number } => {
    if (Array.isArray(response)) {
      return { list: response as T[], total: response.length }
    }
    const obj = (response ?? {}) as Record<string, unknown>
    const rawList = obj.list ?? obj.rows ?? obj.data
    const list = Array.isArray(rawList) ? (rawList as T[]) : []
    const rawTotal = obj.total
    const parsedTotal = typeof rawTotal === 'number' ? rawTotal : Number(rawTotal)
    return {
      list,
      total: Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : list.length,
    }
  },
}
</script>

<template>
  <ProConfigProvider
    :locale="activeLocale"
    :el-locale="activeElLocale"
    :size="componentSize"
    :table="tableConfig"
    :dict="dictConfig"
    :permission="permissionConfig"
    :upload="uploadConfig"
  >
    <RouterView />
  </ProConfigProvider>
</template>
