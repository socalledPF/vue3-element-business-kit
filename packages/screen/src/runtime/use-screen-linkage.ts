import type { InjectionKey, Ref } from 'vue'
import { getCurrentInstance, inject, onScopeDispose, provide, reactive, ref } from 'vue'
import type { Recordable } from '@vebk/utils'
import { deepClone } from '@vebk/utils'

export interface ScreenDrillEvent {
  sourceId: string
  dimension: string
  value: unknown
  label?: string
  timestamp: number
}

export type ScreenDrillHandler = (event: ScreenDrillEvent) => void

export interface ScreenLinkageContext {
  filters: Recordable
  demoMode: Ref<boolean>
  lastDrill: Ref<ScreenDrillEvent | null>
  setFilter: (key: string, value: unknown) => void
  setFilters: (patch: Recordable) => void
  resetFilters: () => void
  setDemoMode: (next: boolean) => void
  emitDrill: (
    payload: Omit<ScreenDrillEvent, 'timestamp'>,
    options?: { syncFilter?: boolean },
  ) => void
  onDrill: (handler: ScreenDrillHandler) => () => void
}

export const SCREEN_LINKAGE_KEY: InjectionKey<ScreenLinkageContext> = Symbol('VEBK_SCREEN_LINKAGE')

export function createScreenLinkageContext(
  initialFilters: Recordable = {},
  initialDemoMode = false,
): ScreenLinkageContext {
  const baseFilters = deepClone(initialFilters)
  const filters = reactive<Recordable>(deepClone(baseFilters))
  const demoMode = ref<boolean>(initialDemoMode)
  const lastDrill = ref<ScreenDrillEvent | null>(null)
  const listeners = new Set<ScreenDrillHandler>()

  function setFilter(key: string, value: unknown) {
    filters[key] = value
  }

  function setFilters(patch: Recordable) {
    Object.entries(patch).forEach(([k, v]) => {
      filters[k] = v
    })
  }

  function resetFilters() {
    Object.keys(filters).forEach((k) => {
      delete filters[k]
    })
    Object.assign(filters, deepClone(baseFilters))
    lastDrill.value = null
  }

  function setDemoMode(next: boolean) {
    demoMode.value = next
  }

  function emitDrill(
    payload: Omit<ScreenDrillEvent, 'timestamp'>,
    options: { syncFilter?: boolean } = {},
  ) {
    const evt: ScreenDrillEvent = {
      ...payload,
      timestamp: Date.now(),
    }
    lastDrill.value = evt
    if (options.syncFilter !== false && payload.dimension) {
      filters[payload.dimension] = payload.value
    }
    listeners.forEach((fn) => fn(evt))
  }

  function onDrill(handler: ScreenDrillHandler): () => void {
    listeners.add(handler)
    const off = () => {
      listeners.delete(handler)
    }
    if (getCurrentInstance()) {
      onScopeDispose(off)
    }
    return off
  }

  return {
    filters,
    demoMode,
    lastDrill,
    setFilter,
    setFilters,
    resetFilters,
    setDemoMode,
    emitDrill,
    onDrill,
  }
}

export function provideScreenLinkage(
  initialFilters: Recordable = {},
  initialDemoMode = false,
): ScreenLinkageContext {
  const ctx = createScreenLinkageContext(initialFilters, initialDemoMode)
  provide(SCREEN_LINKAGE_KEY, ctx)
  return ctx
}

const FALLBACK_LINKAGE_CONTEXT = createScreenLinkageContext()

export function useScreenLinkage(): ScreenLinkageContext {
  if (getCurrentInstance()) {
    return inject(SCREEN_LINKAGE_KEY, FALLBACK_LINKAGE_CONTEXT)
  }
  return FALLBACK_LINKAGE_CONTEXT
}
