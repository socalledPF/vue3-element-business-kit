import {
  cloneVNode,
  getCurrentInstance,
  inject,
  isVNode,
  popScopeId,
  pushScopeId,
  withCtx,
} from 'vue'
import type { ComponentInternalInstance, InjectionKey, VNode } from 'vue'

export interface HostScopeContext {
  scopeId: string | null
  instance: ComponentInternalInstance | null
}

export const VEBK_HOST_SCOPE_KEY: InjectionKey<HostScopeContext> = Symbol('VEBK_HOST_SCOPE_KEY')

const EMPTY_HOST_SCOPE: HostScopeContext = Object.freeze({
  scopeId: null,
  instance: null,
})

function getOwnScopeId(instance: ComponentInternalInstance | null | undefined): string | null {
  if (!instance) return null
  const scopeId = (instance.type as Record<string, unknown> | null)?.__scopeId
  return typeof scopeId === 'string' && scopeId.length > 0 ? scopeId : null
}

function getVNodeScopeId(instance: ComponentInternalInstance | null | undefined): string | null {
  const scopeId = instance?.vnode?.scopeId
  return typeof scopeId === 'string' && scopeId.length > 0 ? scopeId : null
}

function findMatchingScopeInstance(
  start: ComponentInternalInstance | null,
  scopeId: string,
): ComponentInternalInstance | null {
  let ancestor: ComponentInternalInstance | null = start
  while (ancestor) {
    if (getOwnScopeId(ancestor) === scopeId) {
      return ancestor
    }
    ancestor = ancestor.parent
  }
  return null
}

function readInjectedHostScope(
  explicitInstance?: ComponentInternalInstance | null,
): HostScopeContext | null {
  const current = getCurrentInstance()
  if (current && (!explicitInstance || explicitInstance === current)) {
    return inject(VEBK_HOST_SCOPE_KEY, null)
  }
  const provides = (
    explicitInstance as (ComponentInternalInstance & { provides?: Record<PropertyKey, unknown> }) | null
  )?.provides
  const provided = provides?.[VEBK_HOST_SCOPE_KEY as symbol] as HostScopeContext | undefined
  return provided ?? null
}

export function resolveHostScope(instance?: ComponentInternalInstance | null): HostScopeContext {
  const injected = readInjectedHostScope(instance)
  let cur: ComponentInternalInstance | null = instance ?? getCurrentInstance()

  while (cur) {
    const ownScopeId = getOwnScopeId(cur)
    if (ownScopeId) {
      return {
        scopeId: ownScopeId,
        instance: cur,
      }
    }

    const vnodeScopeId = getVNodeScopeId(cur)
    if (vnodeScopeId) {
      const matchingInstance =
        findMatchingScopeInstance(cur, vnodeScopeId) ??
        (injected?.scopeId === vnodeScopeId ? injected.instance : null)
      return {
        scopeId: vnodeScopeId,
        instance: matchingInstance,
      }
    }

    cur = cur.parent
  }

  if (injected?.scopeId) {
    return injected
  }

  return EMPTY_HOST_SCOPE
}

export function applyScopeIdToVNode<T>(node: T, scopeId: string | null): T {
  if (!scopeId || node == null || typeof node !== 'object') {
    return node
  }

  if (Array.isArray(node)) {
    return node.map((child) => applyScopeIdToVNode(child, scopeId)) as unknown as T
  }

  if (isVNode(node)) {
    if (node.scopeId && node.scopeId !== scopeId) {
      return node
    }
    const target: VNode = Object.isExtensible(node) ? node : cloneVNode(node)
    if (!target.scopeId) {
      ;(target as { scopeId: string | null }).scopeId = scopeId
    }
    if (Array.isArray(target.children)) {
      for (let i = 0; i < target.children.length; i += 1) {
        const child = target.children[i]
        const next = applyScopeIdToVNode(child, scopeId)
        if (next !== child) {
          if (target !== node || Object.isFrozen(target.children)) {
            target.children = target.children.map((item, idx) =>
              idx < i ? item : idx === i ? next : applyScopeIdToVNode(item, scopeId),
            )
            break
          }
          target.children[i] = next
        }
      }
    }
    return target as unknown as T
  }

  return node
}

export function renderWithHostScope<T>(fn: () => T, hostScope: HostScopeContext): T {
  if (!hostScope.scopeId) {
    return fn()
  }

  if (hostScope.instance && getOwnScopeId(hostScope.instance) === hostScope.scopeId) {
    const wrapped = withCtx(() => fn(), hostScope.instance)
    return applyScopeIdToVNode(wrapped(), hostScope.scopeId)
  }

  try {
    pushScopeId(hostScope.scopeId)
    return applyScopeIdToVNode(fn(), hostScope.scopeId)
  } finally {
    popScopeId()
  }
}
