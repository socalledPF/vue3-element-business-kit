import type { ComputedRef, MaybeRefOrGetter, Ref } from 'vue'
import { computed, onScopeDispose, ref, toValue, watch } from 'vue'
import type { DictTagType, VebkDictItem } from './context'
import { useGlobalConfig } from './context'

interface DictCacheEntry {
  data: VebkDictItem[]
  expiresAt: number
}

interface DictCacheBucket {
  cache: Map<string, DictCacheEntry>
  inFlight: Map<string, Promise<VebkDictItem[]>>
  generations: Map<string, number>
}

const defaultBucket: DictCacheBucket = {
  cache: new Map(),
  inFlight: new Map(),
  generations: new Map(),
}
const fetcherBuckets = new WeakMap<(type: string) => Promise<VebkDictItem[]>, DictCacheBucket>()
const allCustomBuckets = new Set<DictCacheBucket>()

function getBucket(fetcher?: (type: string) => Promise<VebkDictItem[]>, isolated = false): DictCacheBucket {
  if (!isolated || !fetcher) return defaultBucket
  let bucket = fetcherBuckets.get(fetcher)
  if (!bucket) {
    bucket = { cache: new Map(), inFlight: new Map(), generations: new Map() }
    fetcherBuckets.set(fetcher, bucket)
    allCustomBuckets.add(bucket)
  }
  return bucket
}

function clearBucket(bucket: DictCacheBucket, dictType?: string) {
  if (dictType) {
    bucket.generations.set(dictType, (bucket.generations.get(dictType) ?? 0) + 1)
    bucket.cache.delete(dictType)
    bucket.inFlight.delete(dictType)
  } else {
    for (const key of new Set([...bucket.cache.keys(), ...bucket.inFlight.keys()])) {
      bucket.generations.set(key, (bucket.generations.get(key) ?? 0) + 1)
    }
    bucket.cache.clear()
    bucket.inFlight.clear()
  }
}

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
  clearBucket(defaultBucket, dictType)
  for (const bucket of allCustomBuckets) {
    clearBucket(bucket, dictType)
  }
}

async function fetchDictWithCache(
  dictType: string,
  fetcher: (type: string) => Promise<VebkDictItem[]>,
  cacheTtl: number,
  force = false,
  isolated = false,
): Promise<VebkDictItem[]> {
  const bucket = getBucket(fetcher, isolated)
  const now = Date.now()
  if (!force) {
    if (cacheTtl > 0) {
      const cached = bucket.cache.get(dictType)
      if (cached && cached.expiresAt > now) {
        return cached.data
      }
    }
    const pending = bucket.inFlight.get(dictType)
    if (pending) {
      return pending
    }
  }

  const gen = (bucket.generations.get(dictType) ?? 0) + 1
  bucket.generations.set(dictType, gen)

  const promise = fetcher(dictType)
    .then((items) => {
      const normalized = Array.isArray(items) ? items : []
      if (bucket.generations.get(dictType) === gen && cacheTtl > 0) {
        bucket.cache.set(dictType, {
          data: normalized,
          expiresAt: Date.now() + cacheTtl,
        })
      }
      return normalized
    })
    .finally(() => {
      if (bucket.inFlight.get(dictType) === promise) {
        bucket.inFlight.delete(dictType)
      }
    })

  bucket.inFlight.set(dictType, promise)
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
  let latestReqId = 0

  const hasExplicitStatic = (staticList: VebkDictItem[] | undefined): staticList is VebkDictItem[] => {
    if (!staticList) return false
    if (staticList.length > 0) return true
    return !toValue(dictType)
  }

  const resolvedOptions = computed<VebkDictItem[]>(() => {
    const staticList = toValue(options.staticOptions)
    if (hasExplicitStatic(staticList)) {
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
    if (hasExplicitStatic(staticList)) {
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

    const reqId = ++latestReqId
    const ttl = options.cacheTtl ?? globalConfig.value.dict?.cacheTtl ?? 5 * 60 * 1000
    loading.value = true
    error.value = null

    try {
      const result = await fetchDictWithCache(type, fetcher, ttl, force, Boolean(options.request))
      if (reqId !== latestReqId) return items.value
      items.value = result
      return result
    } catch (err) {
      if (reqId !== latestReqId) return items.value
      error.value = err instanceof Error ? err : new Error(String(err))
      return []
    } finally {
      if (reqId === latestReqId) {
        loading.value = false
      }
    }
  }

  onScopeDispose(() => {
    latestReqId += 1
  })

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
