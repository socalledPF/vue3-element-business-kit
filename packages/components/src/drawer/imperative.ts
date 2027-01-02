import type { AppContext, ComponentInternalInstance, ComputedRef } from 'vue'
import {
  cloneVNode,
  defineComponent,
  getCurrentInstance,
  getCurrentScope,
  h,
  isVNode,
  onScopeDispose,
  provide,
  ref,
  render,
} from 'vue'
import {
  getDefaultGlobalConfig,
  resolveMountTarget,
  VEBK_CONFIG_CONTEXT_KEY,
} from '@vebk/hooks'
import type { VebkGlobalConfig, VebkMountTarget } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { getInstalledAppContext } from '@vebk/utils'
import {
  applyScopeIdToVNode,
  renderWithHostScope,
  resolveHostScope,
  VEBK_HOST_SCOPE_KEY,
} from '../shared/render-scope'
import type { HostScopeContext } from '../shared/render-scope'
import ProDrawer from './ProDrawer.vue'
import type { OpenProDrawerOptions, ProDrawerResult } from './types'

function resolveImperativeMountParent(
  explicitTarget?: VebkMountTarget,
  inheritedProvides?: Record<PropertyKey, any>,
  callerNode?: Node | null,
): HTMLElement | ShadowRoot {
  const fromExplicit = resolveMountTarget(explicitTarget)
  if (fromExplicit) return fromExplicit

  const providedRef = inheritedProvides?.[VEBK_CONFIG_CONTEXT_KEY as symbol] as
    | ComputedRef<VebkGlobalConfig>
    | undefined
  const configTarget =
    providedRef?.value?.overlay?.appendTo ?? getDefaultGlobalConfig().overlay?.appendTo
  const fromConfig = resolveMountTarget(configTarget)
  if (fromConfig) return fromConfig

  if (callerNode && typeof ShadowRoot !== 'undefined') {
    const rootNode = callerNode.getRootNode?.()
    if (rootNode instanceof ShadowRoot) {
      return rootNode
    }
  }

  return document.body
}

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

interface InternalDrawerHandle<TResult> {
  promise: Promise<ProDrawerResult<TResult>>
  dispose: () => void
}

function mountProDrawer<TResult = any>(
  options: OpenProDrawerOptions<TResult>,
  inheritedProvides?: Record<PropertyKey, any>,
  callerNode?: Node | null,
  callerHostScope?: HostScopeContext,
): InternalDrawerHandle<TResult> {
  if (typeof document === 'undefined') {
    return {
      promise: Promise.resolve({ confirmed: false }),
      dispose: () => {},
    }
  }

  let cleanupFn = () => {}

  const promise = new Promise<ProDrawerResult<TResult>>((resolve, reject) => {
    const hostParent = resolveImperativeMountParent(
      options.appendTo,
      inheritedProvides,
      callerNode,
    )
    const isScopedHost = hostParent !== document.body
    const container = document.createElement('div')
    container.setAttribute('data-vebk-overlay-host', 'drawer')
    hostParent.appendChild(container)

    let destroyed = false
    let settled = false
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null
    let finalResult: ProDrawerResult<TResult> = { confirmed: false }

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

    const { content, contentProps, appContext, onConfirm, appendTo: _appendTo, ...drawerProps } =
      options
    const resolvedAppendToBody = isScopedHost
      ? (drawerProps.appendToBody ?? false)
      : drawerProps.appendToBody

    const resolvedHostScope: HostScopeContext = callerHostScope?.scopeId
      ? callerHostScope
      : ((inheritedProvides?.[VEBK_HOST_SCOPE_KEY as symbol] as HostScopeContext | undefined) ?? {
          scopeId: null,
          instance: null,
        })

    const scopedFnContent =
      typeof content === 'function' && resolvedHostScope.scopeId
        ? Object.assign(
            (fnProps: Recordable, fnCtx: any) =>
              renderWithHostScope(
                () => (content as (...args: any[]) => any)(fnProps, fnCtx),
                resolvedHostScope,
              ),
            content,
          )
        : content

    const Wrapper = defineComponent({
      name: 'ProDrawerImperativeHost',
      setup() {
        if (resolvedHostScope.scopeId) {
          provide(VEBK_HOST_SCOPE_KEY, resolvedHostScope)
        }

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
            ProDrawer,
            {
              ...drawerProps,
              appendTo: undefined,
              appendToBody: resolvedAppendToBody,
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
                    if (typeof content === 'string') {
                      return renderWithHostScope(() => h('div', content), resolvedHostScope)
                    }
                    if (isVNode(content)) {
                      return applyScopeIdToVNode(
                        cloneVNode(content, contentProps ?? {}),
                        resolvedHostScope.scopeId,
                      )
                    }
                    return renderWithHostScope(
                      () => h(scopedFnContent as any, contentProps ?? {}),
                      resolvedHostScope,
                    )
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

export function openProDrawer<TResult = any>(
  options: OpenProDrawerOptions<TResult>,
  inheritedProvides?: Record<PropertyKey, any>,
): Promise<ProDrawerResult<TResult>> {
  const resolvedScope =
    (inheritedProvides?.[VEBK_HOST_SCOPE_KEY as symbol] as HostScopeContext | undefined) ??
    resolveHostScope(getCurrentInstance())
  return mountProDrawer(options, inheritedProvides, null, resolvedScope).promise
}

export function useProDrawer() {
  const instance = getCurrentInstance() as
    | (ComponentInternalInstance & { provides?: Record<PropertyKey, any> })
    | null
  const callerHostScope = resolveHostScope(instance)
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
    options: OpenProDrawerOptions<TResult>,
  ): Promise<ProDrawerResult<TResult>> => {
    const callerNode = (instance?.vnode?.el as Node | null | undefined) ?? null
    const handle = mountProDrawer(
      {
        ...options,
        appContext: options.appContext ?? instance?.appContext,
      },
      options.appContext ? undefined : instance?.provides,
      callerNode,
      callerHostScope,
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
