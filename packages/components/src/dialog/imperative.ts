import type { AppContext } from 'vue'
import { defineComponent, getCurrentInstance, h, isVNode, ref, render } from 'vue'
import type { Recordable } from '@vebk/utils'
import { getInstalledAppContext } from '@vebk/utils'
import ProDialog from './ProDialog.vue'
import type { OpenProDialogOptions, ProModalResult } from './types'

function createInheritedContext(
  explicitContext?: AppContext | null,
  instanceProvides?: Record<PropertyKey, any>,
): AppContext | null {
  const base = explicitContext ?? getInstalledAppContext()
  if (!base && !instanceProvides) return null
  if (!base) return null
  if (!instanceProvides) return base
  return {
    ...base,
    provides: Object.create(instanceProvides),
  }
}

export function openProDialog<TResult = any>(
  options: OpenProDialogOptions<TResult>,
  inheritedProvides?: Record<PropertyKey, any>,
): Promise<ProModalResult<TResult>> {
  return new Promise((resolve) => {
    const container = document.createElement('div')
    document.body.appendChild(container)

    let settled = false
    let finalResult: ProModalResult<TResult> = { confirmed: false }

    const cleanup = () => {
      render(null, container)
      container.remove()
      if (!settled) {
        settled = true
        resolve(finalResult)
      }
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
              },
              onConfirm: handleConfirm,
              onClosed: cleanup,
            },
            content
              ? {
                  default: () => {
                    if (typeof content === 'string') return h('div', content)
                    if (isVNode(content)) return content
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
    render(vnode, container)
  })
}

export function useProDialog() {
  const instance = getCurrentInstance() as
    | ({ appContext: AppContext; provides?: Record<PropertyKey, any> } & Recordable)
    | null

  const open = <TResult = any>(
    options: OpenProDialogOptions<TResult>,
  ): Promise<ProModalResult<TResult>> => {
    return openProDialog(
      {
        ...options,
        appContext: options.appContext ?? instance?.appContext,
      },
      instance?.provides,
    )
  }

  return {
    open,
  }
}
