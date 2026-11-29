import type { ComputedRef, Ref, ShallowRef } from 'vue'
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type { Recordable } from '@vebk/utils'
import { useScreenLinkage } from './use-screen-linkage'

export type ScreenDataStatus = 'idle' | 'loading' | 'live' | 'stale' | 'demo' | 'error'

export interface UseScreenDataReturn<TData = any> {
  data: ShallowRef<TData | undefined>
  status: Ref<ScreenDataStatus>
  error: ShallowRef<Error | null>
  updatedAt: Ref<number | null>
  paused: Ref<boolean>
  isDemo: ComputedRef<boolean>
  refresh: () => Promise<TData | undefined>
  start: () => void
  stop: () => void
}

export interface UseScreenDataOptions<TData = any> {
  fetcher?: (params: Recordable) => Promise<TData>
  initialData?: TData
  /** Polling interval in ms; 0 disables polling */
  pollInterval?: number
  /** Pause polling while browser tab is hidden to save bandwidth & prevent leaks */
  pauseWhenHidden?: boolean
  /** Optional WebSocket / SSE subscription adapter returning an unsubscribe callback */
  subscribe?: (
    onMessage: (incoming: TData) => void,
    onStatus: (connected: boolean) => void,
  ) => () => void
  /** Optional incremental merge strategy (e.g., prepend bounded alerts array) */
  merge?: (prev: TData | undefined, incoming: TData) => TData
  /** Fallback mock data when demoMode is active */
  mockData?: TData | (() => TData)
  /** Linkage filter keys that automatically trigger refresh on change */
  watchLinkageKeys?: string[]
  /** Override linkage demoMode locally */
  demoMode?: boolean
  /** Fetch immediately on setup (default true) */
  immediate?: boolean
}

export function useScreenData<TData = any>(
  options: UseScreenDataOptions<TData> = {},
): UseScreenDataReturn<TData> {
  const linkage = useScreenLinkage()

  const data = shallowRef<TData | undefined>(options.initialData)
  const status = ref<ScreenDataStatus>(options.initialData !== undefined ? 'live' : 'idle')
  const error = shallowRef<Error | null>(null)
  const updatedAt = ref<number | null>(options.initialData !== undefined ? Date.now() : null)
  const paused = ref(false)

  let requestSeq = 0
  let pollTimer: ReturnType<typeof setInterval> | null = null
  let unsubscribeStream: (() => void) | null = null

  const isDemo = computed(() =>
    options.demoMode !== undefined ? options.demoMode : linkage.demoMode.value,
  )

  function resolveMock(): TData | undefined {
    if (options.mockData === undefined) return undefined
    return typeof options.mockData === 'function'
      ? (options.mockData as () => TData)()
      : options.mockData
  }

  function applyIncoming(incoming: TData, nextStatus: ScreenDataStatus) {
    data.value = options.merge ? options.merge(data.value, incoming) : incoming
    status.value = nextStatus
    error.value = null
    updatedAt.value = Date.now()
  }

  function collectParams(): Recordable {
    if (!options.watchLinkageKeys?.length) {
      return { ...linkage.filters }
    }
    const picked: Recordable = {}
    for (const key of options.watchLinkageKeys) {
      picked[key] = linkage.filters[key]
    }
    return picked
  }

  async function refresh(): Promise<TData | undefined> {
    if (isDemo.value && options.mockData !== undefined) {
      const mocked = resolveMock()
      if (mocked !== undefined) {
        applyIncoming(mocked, 'demo')
      }
      return data.value
    }

    if (!options.fetcher) return data.value

    const seq = ++requestSeq
    if (data.value === undefined) {
      status.value = 'loading'
    }

    try {
      const result = await options.fetcher(collectParams())
      if (seq !== requestSeq) return data.value
      applyIncoming(result, 'live')
      return data.value
    } catch (err) {
      if (seq !== requestSeq) return data.value
      error.value = err instanceof Error ? err : new Error(String(err))
      // 7x24 fault tolerance: preserve last valid data as `stale` instead of blanking the screen
      status.value = data.value !== undefined ? 'stale' : 'error'
      return data.value
    }
  }

  function clearPolling() {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  function startPolling() {
    clearPolling()
    const interval = options.pollInterval ?? 0
    if (interval > 0 && !paused.value) {
      pollTimer = setInterval(() => {
        void refresh()
      }, interval)
    }
  }

  function stopStream() {
    if (unsubscribeStream) {
      unsubscribeStream()
      unsubscribeStream = null
    }
  }

  function startStream() {
    stopStream()
    if (!options.subscribe || isDemo.value) return
    unsubscribeStream = options.subscribe(
      (incoming) => {
        applyIncoming(incoming, 'live')
      },
      (connected) => {
        if (!connected && data.value !== undefined) {
          status.value = 'stale'
        } else if (connected && data.value !== undefined) {
          status.value = 'live'
        }
      },
    )
  }

  function start() {
    paused.value = false
    startPolling()
    startStream()
  }

  function stop() {
    paused.value = true
    clearPolling()
    stopStream()
  }

  function handleVisibilityChange() {
    if (options.pauseWhenHidden === false || typeof document === 'undefined') return
    if (document.visibilityState === 'hidden') {
      clearPolling()
    } else if (!paused.value) {
      void refresh()
      startPolling()
    }
  }

  if (typeof document !== 'undefined' && options.pauseWhenHidden !== false) {
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }

  watch(isDemo, () => {
    void refresh()
    if (isDemo.value) {
      stopStream()
    } else {
      startStream()
    }
  })

  if (options.watchLinkageKeys?.length) {
    watch(
      () => options.watchLinkageKeys!.map((k) => linkage.filters[k]),
      () => {
        void refresh()
      },
    )
  }

  if (options.immediate !== false) {
    void refresh()
  }
  start()

  onScopeDispose(() => {
    clearPolling()
    stopStream()
    if (typeof document !== 'undefined' && options.pauseWhenHidden !== false) {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  })

  return {
    data,
    status,
    error,
    updatedAt,
    paused,
    isDemo,
    refresh,
    start,
    stop,
  }
}
