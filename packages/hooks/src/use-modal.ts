import type { Ref } from 'vue'
import { ref, shallowRef } from 'vue'
import type { MaybePromise } from '@vebk/utils'

export interface UseModalOptions<TData = any> {
  initialVisible?: boolean
  onOpen?: (payload?: TData) => void
  onClose?: () => void
}

export interface UseModalReturn<TData = any> {
  visible: Ref<boolean>
  confirmLoading: Ref<boolean>
  payload: Ref<TData | undefined>
  open: (data?: TData) => void
  close: () => void
  setLoading: (loading: boolean) => void
  runConfirm: <TResult = void>(handler: () => MaybePromise<TResult>) => Promise<TResult | undefined>
}

export function useModal<TData = any>(
  options: UseModalOptions<TData> = {},
): UseModalReturn<TData> {
  const visible = ref(Boolean(options.initialVisible))
  const confirmLoading = ref(false)
  const payload = shallowRef<TData | undefined>(undefined)

  const open = (data?: TData) => {
    payload.value = data
    visible.value = true
    options.onOpen?.(data)
  }

  const close = () => {
    if (confirmLoading.value) return
    visible.value = false
    options.onClose?.()
  }

  const setLoading = (value: boolean) => {
    confirmLoading.value = value
  }

  const runConfirm = async <TResult = void>(
    handler: () => MaybePromise<TResult>,
  ): Promise<TResult | undefined> => {
    if (confirmLoading.value) return undefined
    confirmLoading.value = true
    try {
      const result = await handler()
      visible.value = false
      options.onClose?.()
      return result
    } finally {
      confirmLoading.value = false
    }
  }

  return {
    visible,
    confirmLoading,
    payload,
    open,
    close,
    setLoading,
    runConfirm,
  }
}
