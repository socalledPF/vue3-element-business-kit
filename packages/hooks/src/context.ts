import type { ComputedRef, InjectionKey } from 'vue'
import { computed, getCurrentInstance, inject, ref } from 'vue'
import type { VebkLocale } from '@vebk/locale'
import { zhCn } from '@vebk/locale'
import type { ComponentSize, DeepPartial, MaybePromise, Recordable } from '@vebk/utils'
import { deepMerge } from '@vebk/utils'

export type DictTagType = 'primary' | 'success' | 'info' | 'warning' | 'danger'

export interface VebkDictItem {
  label: string
  value: string | number | boolean
  tagType?: DictTagType
  color?: string
  disabled?: boolean
  raw?: Recordable
}

export interface VebkTableConfig {
  pageField?: string
  pageSizeField?: string
  listField?: string
  totalField?: string
  defaultPageSize?: number
  pageSizes?: number[]
  transformResponse?: <T = any>(response: unknown) => { list: T[]; total: number }
}

export interface VebkDictConfig {
  request?: (dictType: string) => Promise<VebkDictItem[]>
  cacheTtl?: number
}

export interface VebkPermissionConfig {
  hasPermission?: (code: string | string[], mode?: 'some' | 'every') => boolean
}

export interface ProUploadRequestOptions {
  file: File
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}

export interface ProUploadResponse {
  url: string
  name?: string
  uid?: string | number
  raw?: unknown
}

export interface VebkUploadConfig {
  request?: (options: ProUploadRequestOptions) => MaybePromise<ProUploadResponse | string>
  action?: string
  headers?: Record<string, string> | (() => Record<string, string>)
  extractUrl?: (response: unknown) => string
}

export interface VebkGlobalConfig {
  locale: VebkLocale
  size: ComponentSize
  emptyText: string
  table: Required<Pick<VebkTableConfig, 'pageField' | 'pageSizeField' | 'listField' | 'totalField' | 'defaultPageSize' | 'pageSizes'>> &
    Pick<VebkTableConfig, 'transformResponse'>
  dict: VebkDictConfig
  permission: VebkPermissionConfig
  upload: VebkUploadConfig
}

export type VebkGlobalConfigInput = DeepPartial<VebkGlobalConfig>

export const DEFAULT_GLOBAL_CONFIG: VebkGlobalConfig = {
  locale: zhCn,
  size: 'default',
  emptyText: '-',
  table: {
    pageField: 'page',
    pageSizeField: 'pageSize',
    listField: 'list',
    totalField: 'total',
    defaultPageSize: 20,
    pageSizes: [10, 20, 50, 100],
  },
  dict: {
    cacheTtl: 5 * 60 * 1000,
  },
  permission: {},
  upload: {},
}

const fallbackConfigRef = ref<VebkGlobalConfig>(DEFAULT_GLOBAL_CONFIG)

export function setDefaultGlobalConfig(config?: VebkGlobalConfigInput): void {
  fallbackConfigRef.value = mergeGlobalConfig(DEFAULT_GLOBAL_CONFIG, config)
}

export function getDefaultGlobalConfig(): VebkGlobalConfig {
  return fallbackConfigRef.value
}

export function mergeGlobalConfig(
  base: VebkGlobalConfig,
  override?: VebkGlobalConfigInput,
): VebkGlobalConfig {
  if (!override) return base
  const merged = deepMerge(base as Recordable, override as Recordable) as VebkGlobalConfig
  // Preserve function references cleanly (locale uses deepMerge so partial overrides work)
  if (override.table?.transformResponse) {
    merged.table.transformResponse = override.table.transformResponse
  }
  if (override.dict?.request) {
    merged.dict.request = override.dict.request
  }
  if (override.permission?.hasPermission) {
    merged.permission.hasPermission = override.permission.hasPermission
  }
  if (override.upload?.request) {
    merged.upload.request = override.upload.request
  }
  if (override.upload?.headers) {
    merged.upload.headers = override.upload.headers
  }
  if (override.upload?.extractUrl) {
    merged.upload.extractUrl = override.upload.extractUrl
  }
  return merged
}

export const VEBK_CONFIG_CONTEXT_KEY: InjectionKey<ComputedRef<VebkGlobalConfig>> = Symbol.for(
  'vebk.config.context',
) as InjectionKey<ComputedRef<VebkGlobalConfig>>

export function useGlobalConfig(): ComputedRef<VebkGlobalConfig> {
  if (getCurrentInstance()) {
    return inject(
      VEBK_CONFIG_CONTEXT_KEY,
      () => computed(() => fallbackConfigRef.value),
      true,
    )
  }
  return computed(() => fallbackConfigRef.value)
}
