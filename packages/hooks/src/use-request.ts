import type { Ref } from 'vue'
import { onScopeDispose, ref, shallowRef } from 'vue'

export interface UseRequestOptions<TData, TParams extends any[]> {
  immediate?: boolean
  defaultParams?: TParams
  initialData?: TData
  debounceMs?: number
  retryCount?: number
  retryIntervalMs?: number
  onBefore?: (params: TParams) => void
  onSuccess?: (data: TData, params: TParams) => void
  onError?: (error: Error, params: TParams) => void
  onFinally?: (params: TParams, data?: TData, error?: Error) => void
}

export interface UseRequestReturn<TData, TParams extends any[]> {
  data: Ref<TData | undefined>
  loading: Ref<boolean>
  error: Ref<Error | null>
  params: Ref<TParams | undefined>
  run: (...args: TParams) => void
  runAsync: (...args: TParams) => Promise<TData>
  refresh: () => Promise<TData | undefined>
  cancel: () => void
  mutate: (nextData: TData | ((prev: TData | undefined) => TData)) => void
}

export function useRequest<TData = any, TParams extends any[] = any[]>(
  service: (...args: TParams) => Promise<TData>,
  options: UseRequestOptions<TData, TParams> = {},
): UseRequestReturn<TData, TParams> {
  const {
    immediate = false,
    defaultParams,
    initialData,
    debounceMs = 0,
    retryCount = 0,
    retryIntervalMs = 300,
    onBefore,
    onSuccess,
    onError,
    onFinally,
  } = options

  const data = shallowRef<TData | undefined>(initialData) as Ref<TData | undefined>
  const loading = ref(false)
  const error = shallowRef<Error | null>(null)
  const params = shallowRef<TParams | undefined>(defaultParams) as Ref<TParams | undefined>

  let latestRequestId = 0
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let pendingDebounceReject: ((reason?: unknown) => void) | null = null
  const retryTimers = new Set<ReturnType<typeof setTimeout>>()

  const clearDebounce = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
    if (pendingDebounceReject) {
      const reject = pendingDebounceReject
      pendingDebounceReject = null
      reject(new Error('Request cancelled'))
    }
  }

  const clearRetryTimers = () => {
    for (const timer of retryTimers) {
      clearTimeout(timer)
    }
    retryTimers.clear()
  }

  const cancellableSleep = (ms: number): Promise<void> => {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        retryTimers.delete(timer)
        resolve()
      }, ms)
      retryTimers.add(timer)
    })
  }

  const execute = async (...args: TParams): Promise<TData> => {
    const requestId = ++latestRequestId
    params.value = args
    loading.value = true
    error.value = null

    try {
      onBefore?.(args)
    } catch (beforeErr) {
      if (requestId === latestRequestId) {
        loading.value = false
      }
      throw beforeErr
    }

    let attempt = 0
    let succeededResult: TData
    while (true) {
      try {
        const result = await service(...args)
        if (requestId !== latestRequestId) {
          return result
        }
        succeededResult = result
        break
      } catch (err) {
        if (requestId !== latestRequestId) {
          throw err
        }
        if (attempt < retryCount) {
          attempt += 1
          await cancellableSleep(retryIntervalMs)
          if (requestId !== latestRequestId) {
            throw err
          }
          continue
        }
        const normalizedError = err instanceof Error ? err : new Error(String(err))
        error.value = normalizedError
        loading.value = false
        onError?.(normalizedError, args)
        onFinally?.(args, undefined, normalizedError)
        throw normalizedError
      }
    }

    data.value = succeededResult
    loading.value = false
    try {
      onSuccess?.(succeededResult, args)
    } finally {
      onFinally?.(args, succeededResult, undefined)
    }
    return succeededResult
  }

  const runAsync = (...args: TParams): Promise<TData> => {
    clearDebounce()
    if (debounceMs > 0) {
      return new Promise<TData>((resolve, reject) => {
        pendingDebounceReject = reject
        debounceTimer = setTimeout(() => {
          debounceTimer = null
          pendingDebounceReject = null
          execute(...args).then(resolve, reject)
        }, debounceMs)
      })
    }
    return execute(...args)
  }

  const run = (...args: TParams): void => {
    runAsync(...args).catch(() => {
      // Handled via error ref and onError callback
    })
  }

  const refresh = async (): Promise<TData | undefined> => {
    const currentParams = (params.value ?? defaultParams ?? ([] as unknown as TParams)) as TParams
    return runAsync(...currentParams)
  }

  const cancel = (): void => {
    clearDebounce()
    clearRetryTimers()
    latestRequestId += 1
    loading.value = false
  }

  const mutate = (nextData: TData | ((prev: TData | undefined) => TData)): void => {
    if (typeof nextData === 'function') {
      data.value = (nextData as (prev: TData | undefined) => TData)(data.value)
    } else {
      data.value = nextData
    }
  }

  onScopeDispose(() => {
    cancel()
  })

  if (immediate) {
    const initArgs = (defaultParams ?? ([] as unknown as TParams)) as TParams
    run(...initArgs)
  }

  return {
    data,
    loading,
    error,
    params,
    run,
    runAsync,
    refresh,
    cancel,
    mutate,
  }
}
