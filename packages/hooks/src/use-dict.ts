import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, ref, toValue, watch } from 'vue'
import type { DictTagType, VebkDictItem } from './context'
import { useGlobalConfig } from './context'

interface DictCacheEntry {
  data: VebkDictItem[]
  expiresAt: number
}

const dictCache = new Map<string, DictCacheEntry>()
const inFlightRequests = new Map<string, Promise<VebkDictItem[]>>()

export interface UseDictOptions {
  staticOptions?: MaybeRefOrGetter<VebkDictItem[] | undefined>
  request?: (dictType: string) => Promise<VebkDictItem[]>
  cacheTtl?: number
  immediate?: boolean
}

export interface UseDictReturn {
  options: Ref<VebkDictItem[]>
  map: ComputedRef<Map<string, VebkDictItem>>
  loading: Ref<boolean>
  error: Ref<Error | null>
  getItem: (value: unknown) => VebkDictItem | undefined
  getLabel: (value: unknown, fallback?: string) => string
  getTagType: (value: unknown) => DictTagType | undefined
  refresh: (force?: boolean) => Promise<VebkDictItem[]>
}

export function clearDictCache(dictType?: string): void {
  if (dictType) {
    dictCache.delete(dictType)
    inFlightRequests.delete(dictType)
  } else {
    dictCache.clear()
    inFlightRequests.clear()
  }
}

async function fetchDictWithCache(
  dictType: string,
  fetcher: (type: string) => Promise<VebkDictItem[]>,
  cacheTtl: number,
  force = false,
): Promise<VebkDictItem[]> {
  const now = Date.now()
  if (!force) {
    const cached = dictCache.get(dictType)
    if (cached && (cacheTtl <= 0 || cached.expiresAt > now)) {
      return cached.data
    }
    const pending = inFlightRequests.get(dictType)
    if (pending) {
      return pending
    }
  }

  const promise = fetcher(dictType)
    .then((items) => {
      const normalized = Array.isArray(items) ? items : []
      dictCache.set(dictType, {
        data: normalized,
        expiresAt: cacheTtl > 0 ? Date.now() + cacheTtl : Number.POSITIVE_INFINITY,
      })
      return normalized
    })
    .finally(() => {
      inFlightRequests.delete(dictType)
    })

  inFlightRequests.set(dictType, promise)
  return promise
}

export async function preloadDicts(
  dictTypes: string[],
  fetcher: (dictType: string) => Promise<VebkDictItem[]>,
  cacheTtl = 5 * 60 * 1000,
): Promise<Record<string, VebkDictItem[]>> {
  const unique = Array.from(new Set(dictTypes.filter(Boolean)))
  const entries = await Promise.all(
    unique.map(async (type) => [type, await fetchDictWithCache(type, fetcher, cacheTtl)] as const),
  )
  return Object.fromEntries(entries)
}

export function useDict(
  dictType: MaybeRefOrGetter<string | undefined>,
  options: UseDictOptions = {},
): UseDictReturn {
  const globalConfig = useGlobalConfig()
  const items = ref<VebkDictItem[]>([])
  const loading = ref(false)
  const error = ref<Error | null>(null)

  const resolvedOptions = computed<VebkDictItem[]>(() => {
    const staticList = toValue(options.staticOptions)
    if (staticList && staticList.length >= 0) {
      return staticList
    }
    return items.value
  })

  const map = computed(() => {
    const record = new Map<string, VebkDictItem>()
    for (const item of resolvedOptions.value) {
      record.set(String(item.value), item)
    }
    return record
  })

  const refresh = async (force = false): Promise<VebkDictItem[]> => {
    const staticList = toValue(options.staticOptions)
    if (staticList) {
      items.value = staticList
      return staticList
    }

    const type = toValue(dictType)
    if (!type) {
      items.value = []
      return []
    }

    const fetcher = options.request ?? globalConfig.value.dict?.request
    if (!fetcher) {
      items.value = []
      return []
    }

    const ttl = options.cacheTtl ?? globalConfig.value.dict?.cacheTtl ?? 5 * 60 * 1000
    loading.value = true
    error.value = null

    try {
      const result = await fetchDictWithCache(type, fetcher, ttl, force)
      items.value = result
      return result
    } catch (err) {
      error.value = err instanceof Error ? err : new Error(String(err))
      return []
    } finally {
      loading.value = false
    }
  }

  watch(
    [() => toValue(dictType), () => toValue(options.staticOptions)],
    () => {
      if (options.immediate !== false) {
        void refresh(false)
      }
    },
    { immediate: options.immediate !== false },
  )

  const getItem = (value: unknown): VebkDictItem | undefined => {
    if (value === null || value === undefined || value === '') return undefined
    return map.value.get(String(value))
  }

  const getLabel = (value: unknown, fallback?: string): string => {
    const found = getItem(value)
    if (found) return found.label
    if (value === null || value === undefined || value === '') {
      return fallback ?? globalConfig.value.emptyText ?? '-'
    }
    return fallback ?? String(value)
  }

  const getTagType = (value: unknown): DictTagType | undefined => {
    return getItem(value)?.tagType
  }

  return {
    options: resolvedOptions as unknown as Ref<VebkDictItem[]>,
    map,
    loading,
    error,
    getItem,
    getLabel,
    getTagType,
    refresh,
  }
}
