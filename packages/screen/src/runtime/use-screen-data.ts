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
  let pollTimer: ReturnType<typeof setTimeout> | null = null
  let unsubscribeStream: (() => void) | null = null
  let streamToken = 0
  let disposed = false
  let lastSource: 'none' | 'demo' | 'live' = options.initialData !== undefined ? 'live' : 'none'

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
    const incomingSource = nextStatus === 'demo' ? 'demo' : 'live'
    const prev = lastSource === incomingSource ? data.value : undefined
    data.value = options.merge ? options.merge(prev, incoming) : incoming
    lastSource = incomingSource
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

  function isHiddenPaused(): boolean {
    return (
      options.pauseWhenHidden !== false &&
      typeof document !== 'undefined' &&
      document.visibilityState === 'hidden'
    )
  }

  function clearPolling() {
    if (pollTimer) {
      clearTimeout(pollTimer)
      pollTimer = null
    }
  }

  function scheduleNextPoll() {
    clearPolling()
    const interval = options.pollInterval ?? 0
    if (disposed || paused.value || interval <= 0 || isHiddenPaused()) return
    pollTimer = setTimeout(() => {
      pollTimer = null
      if (disposed || paused.value || isHiddenPaused()) return
      void refresh()
    }, interval)
  }

  async function refresh(): Promise<TData | undefined> {
    if (disposed) return data.value
    clearPolling()
    const seq = ++requestSeq

    if (isDemo.value) {
      if (options.mockData !== undefined) {
        try {
          const mocked = resolveMock()
          if (!disposed && seq === requestSeq && mocked !== undefined) {
            applyIncoming(mocked, 'demo')
          }
        } catch (err) {
          if (!disposed && seq === requestSeq) {
            error.value = err instanceof Error ? err : new Error(String(err))
            status.value = data.value !== undefined ? 'stale' : 'error'
          }
        }
      } else if (data.value !== undefined) {
        status.value = 'demo'
      }
      scheduleNextPoll()
      return data.value
    }

    if (!options.fetcher) {
      scheduleNextPoll()
      return data.value
    }

    if (data.value === undefined) {
      status.value = 'loading'
    }

    try {
      const result = await options.fetcher(collectParams())
      if (disposed || seq !== requestSeq) return data.value
      applyIncoming(result, 'live')
      return data.value
    } catch (err) {
      if (disposed || seq !== requestSeq) return data.value
      error.value = err instanceof Error ? err : new Error(String(err))
      // 7x24 fault tolerance: preserve last valid data as `stale` instead of blanking the screen
      status.value = data.value !== undefined ? 'stale' : 'error'
      return data.value
    } finally {
      if (!disposed && seq === requestSeq) {
        scheduleNextPoll()
      }
    }
  }

  function stopStream() {
    streamToken += 1
    if (unsubscribeStream) {
      const fn = unsubscribeStream
      unsubscribeStream = null
      try {
        fn()
      } catch {
        // Ignore stream cleanup failures during reconnect/unmount
      }
    }
  }

  function startStream() {
    stopStream()
    if (disposed || paused.value || !options.subscribe || isDemo.value) return
    const token = ++streamToken
    unsubscribeStream = options.subscribe(
      (incoming) => {
        if (disposed || token !== streamToken || paused.value || isDemo.value) return
        try {
          applyIncoming(incoming, 'live')
        } catch (err) {
          error.value = err instanceof Error ? err : new Error(String(err))
          status.value = data.value !== undefined ? 'stale' : 'error'
        }
      },
      (connected) => {
        if (disposed || token !== streamToken || paused.value || isDemo.value) return
        if (!connected) {
          status.value = data.value !== undefined ? 'stale' : 'error'
        } else if (data.value !== undefined) {
          status.value = 'live'
        }
      },
    )
  }

  function start() {
    if (disposed) return
    paused.value = false
    scheduleNextPoll()
    startStream()
  }

  function stop() {
    paused.value = true
    requestSeq += 1
    clearPolling()
    stopStream()
  }

  function handleVisibilityChange() {
    if (disposed || options.pauseWhenHidden === false || typeof document === 'undefined') return
    if (document.visibilityState === 'hidden') {
      clearPolling()
    } else if (!paused.value && (options.pollInterval ?? 0) > 0) {
      void refresh()
    }
  }

  if (typeof document !== 'undefined' && options.pauseWhenHidden !== false) {
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }

  watch(isDemo, () => {
    if (disposed) return
    if (isDemo.value) {
      stopStream()
    } else if (!paused.value) {
      startStream()
    }
    if (!paused.value) {
      void refresh()
    }
  })

  if (options.watchLinkageKeys?.length) {
    watch(
      () => options.watchLinkageKeys!.map((k) => linkage.filters[k]),
      () => {
        if (!disposed && !paused.value) {
          void refresh()
        }
      },
    )
  }

  if (typeof window !== 'undefined') {
    startStream()
    if (options.immediate !== false) {
      void refresh()
    } else {
      scheduleNextPoll()
    }
  }

  onScopeDispose(() => {
    disposed = true
    requestSeq += 1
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
