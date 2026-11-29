import type { MaybeRefOrGetter, Ref } from 'vue'
import { isRef, onScopeDispose, ref, toValue, watch } from 'vue'
import type { Recordable } from '@vebk/utils'
import { deepClone, isPlainObject } from '@vebk/utils'

export interface UseFormDraftOptions<T extends Recordable = Recordable> {
  storage?: 'local' | 'session'
  debounceMs?: number
  ttlMs?: number
  autoSave?: boolean
  onRestore?: (data: Partial<T>) => void
}

interface StoredDraftEnvelope<T> {
  data: T
  updatedAt: number
  expiresAt: number
}

export interface UseFormDraftReturn<T extends Recordable = Recordable> {
  hasDraft: Ref<boolean>
  draftUpdatedAt: Ref<number | null>
  saveDraft: () => void
  restoreDraft: () => Partial<T> | null
  clearDraft: () => void
}

function getStorage(type: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return type === 'session' ? window.sessionStorage : window.localStorage
  } catch {
    return null
  }
}

export function useFormDraft<T extends Recordable = Recordable>(
  storageKey: MaybeRefOrGetter<string | undefined>,
  model: T | Ref<T>,
  options: UseFormDraftOptions<T> = {},
): UseFormDraftReturn<T> {
  const {
    storage: storageType = 'local',
    debounceMs = 400,
    ttlMs = 24 * 60 * 60 * 1000,
    autoSave = true,
    onRestore,
  } = options

  const hasDraft = ref(false)
  const draftUpdatedAt = ref<number | null>(null)
  let pendingDraft: Partial<T> | null = null
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let suppressTimer: ReturnType<typeof setTimeout> | null = null
  let suppressSave = false

  const getFullKey = (): string | null => {
    const raw = toValue(storageKey)
    return raw ? `vebk:form-draft:${raw}` : null
  }

  const readStoredDraft = (): StoredDraftEnvelope<Partial<T>> | null => {
    const fullKey = getFullKey()
    const store = getStorage(storageType)
    if (!fullKey || !store) return null
    try {
      const text = store.getItem(fullKey)
      if (!text) return null
      const parsed = JSON.parse(text) as StoredDraftEnvelope<Partial<T>>
      if (!parsed || typeof parsed !== 'object' || !isPlainObject(parsed.data)) return null
      if (parsed.expiresAt && parsed.expiresAt < Date.now()) {
        store.removeItem(fullKey)
        return null
      }
      return parsed
    } catch {
      return null
    }
  }

  const syncDraftState = () => {
    const stored = readStoredDraft()
    if (stored) {
      hasDraft.value = true
      draftUpdatedAt.value = stored.updatedAt
      pendingDraft = stored.data
    } else {
      hasDraft.value = false
      draftUpdatedAt.value = null
      pendingDraft = null
    }
  }

  const clearTimer = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
  }

  const saveDraft = () => {
    const fullKey = getFullKey()
    const store = getStorage(storageType)
    if (!fullKey || !store) return
    const target = isRef(model) ? model.value : model
    const now = Date.now()
    try {
      const envelope: StoredDraftEnvelope<T> = {
        data: deepClone(target),
        updatedAt: now,
        expiresAt: ttlMs > 0 ? now + ttlMs : 0,
      }
      store.setItem(fullKey, JSON.stringify(envelope))
      draftUpdatedAt.value = now
    } catch {
      // Ignore storage quota or serialization exceptions
    }
  }

  const clearDraft = () => {
    clearTimer()
    const fullKey = getFullKey()
    const store = getStorage(storageType)
    if (fullKey && store) {
      try {
        store.removeItem(fullKey)
      } catch {
        // Ignore storage errors
      }
    }
    hasDraft.value = false
    draftUpdatedAt.value = null
    pendingDraft = null
  }

  const restoreDraft = (): Partial<T> | null => {
    clearTimer()
    const stored = pendingDraft ?? readStoredDraft()?.data ?? null
    if (!stored || !isPlainObject(stored)) {
      hasDraft.value = false
      return null
    }
    const cloned = deepClone(stored)
    suppressSave = true
    const target = isRef(model) ? model.value : model
    Object.assign(target, cloned)
    hasDraft.value = false
    pendingDraft = null
    onRestore?.(cloned)
    if (suppressTimer) {
      clearTimeout(suppressTimer)
    }
    suppressTimer = setTimeout(() => {
      suppressTimer = null
      suppressSave = false
    }, 0)
    return cloned
  }

  watch(
    () => toValue(storageKey),
    () => {
      clearTimer()
      syncDraftState()
    },
    { immediate: true },
  )

  if (autoSave) {
    watch(
      () => (isRef(model) ? model.value : model),
      () => {
        if (suppressSave || !getFullKey()) return
        clearTimer()
        if (debounceMs <= 0) {
          saveDraft()
          return
        }
        debounceTimer = setTimeout(() => {
          debounceTimer = null
          saveDraft()
        }, debounceMs)
      },
      { deep: true },
    )
  }

  onScopeDispose(() => {
    clearTimer()
    if (suppressTimer) {
      clearTimeout(suppressTimer)
      suppressTimer = null
    }
  })

  return {
    hasDraft,
    draftUpdatedAt,
    saveDraft,
    restoreDraft,
    clearDraft,
  }
}
