import type { AppContext } from 'vue'
import {
  cloneVNode,
  defineComponent,
  getCurrentInstance,
  getCurrentScope,
  h,
  isVNode,
  onScopeDispose,
  ref,
  render,
} from 'vue'
import type { Recordable } from '@vebk/utils'
import { getInstalledAppContext } from '@vebk/utils'
import ProDialog from './ProDialog.vue'
import type { OpenProDialogOptions, ProModalResult } from './types'

function createInheritedContext(
  explicitContext?: AppContext | null,
  instanceProvides?: Record<PropertyKey, any>,
): AppContext | null {
  const base = explicitContext ?? getInstalledAppContext()
  if (!base) return null
  if (!instanceProvides) return base
  return {
    ...base,
    provides: Object.create(instanceProvides),
  }
}

interface InternalDialogHandle<TResult> {
  promise: Promise<ProModalResult<TResult>>
  dispose: () => void
}

function mountProDialog<TResult = any>(
  options: OpenProDialogOptions<TResult>,
  inheritedProvides?: Record<PropertyKey, any>,
): InternalDialogHandle<TResult> {
  if (typeof document === 'undefined') {
    return {
      promise: Promise.resolve({ confirmed: false }),
      dispose: () => {},
    }
  }

  let cleanupFn = () => {}

  const promise = new Promise<ProModalResult<TResult>>((resolve, reject) => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    let destroyed = false
    let settled = false
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null
    let finalResult: ProModalResult<TResult> = { confirmed: false }

    const cleanup = () => {
      if (fallbackTimer !== null) {
        clearTimeout(fallbackTimer)
        fallbackTimer = null
      }
      if (!destroyed) {
        destroyed = true
        try {
          render(null, container)
        } finally {
          container.remove()
        }
      }
      if (!settled) {
        settled = true
        resolve(finalResult)
      }
    }
    cleanupFn = cleanup

    const scheduleFallbackCleanup = () => {
      if (destroyed || fallbackTimer !== null) return
      fallbackTimer = setTimeout(cleanup, 350)
    }

    const { content, contentProps, appContext, onConfirm, ...dialogProps } = options

    const Wrapper = defineComponent({
      name: 'ProDialogImperativeHost',
      setup() {
        const visible = ref(true)

        const handleConfirm = async (values?: Recordable) => {
          if (onConfirm) {
            const res = await onConfirm(values)
            if (res === false) return false
            finalResult = { confirmed: true, data: res, values }
            return res
          }
          finalResult = { confirmed: true, values }
          return true
        }

        return () =>
          h(
            ProDialog,
            {
              ...dialogProps,
              modelValue: visible.value,
              'onUpdate:modelValue': (val: boolean) => {
                visible.value = val
                if (!val) scheduleFallbackCleanup()
              },
              onConfirm: handleConfirm,
              onClosed: cleanup,
            },
            content
              ? {
                  default: () => {
                    if (typeof content === 'string') return h('div', content)
                    if (isVNode(content)) return cloneVNode(content, contentProps ?? {})
                    return h(content, contentProps ?? {})
                  },
                }
              : undefined,
          )
      },
    })

    const vnode = h(Wrapper)
    const context = createInheritedContext(appContext, inheritedProvides)
    if (context) {
      vnode.appContext = context
    }
    try {
      render(vnode, container)
    } catch (err) {
      destroyed = true
      settled = true
      container.remove()
      reject(err)
    }
  })

  return { promise, dispose: () => cleanupFn() }
}

export function openProDialog<TResult = any>(
  options: OpenProDialogOptions<TResult>,
  inheritedProvides?: Record<PropertyKey, any>,
): Promise<ProModalResult<TResult>> {
  return mountProDialog(options, inheritedProvides).promise
}

export function useProDialog() {
  const instance = getCurrentInstance() as
    | ({ appContext: AppContext; provides?: Record<PropertyKey, any> } & Recordable)
    | null
  const activeDisposers = new Set<() => void>()

  if (getCurrentScope()) {
    onScopeDispose(() => {
      for (const dispose of Array.from(activeDisposers)) {
        dispose()
      }
      activeDisposers.clear()
    })
  }

  const open = <TResult = any>(
    options: OpenProDialogOptions<TResult>,
  ): Promise<ProModalResult<TResult>> => {
    const handle = mountProDialog(
      {
        ...options,
        appContext: options.appContext ?? instance?.appContext,
      },
      options.appContext ? undefined : instance?.provides,
    )
    activeDisposers.add(handle.dispose)
    handle.promise.finally(() => {
      activeDisposers.delete(handle.dispose)
    })
    return handle.promise
  }

  return {
    open,
  }
}
