import type { ComputedRef, Ref } from 'vue'
import { computed, onScopeDispose, ref } from 'vue'
import type { Recordable } from '@vebk/utils'

export type ScreenAlertLevel = 'info' | 'warning' | 'danger' | 'critical'

export interface ScreenAlertItem {
  id: string
  title: string
  message?: string
  level: ScreenAlertLevel
  source?: string
  timestamp: number
  acknowledged: boolean
  dedupeKey: string
  meta?: Recordable
}

export interface ScreenAlertInput {
  id?: string
  title: string
  message?: string
  level?: ScreenAlertLevel
  source?: string
  timestamp?: number
  dedupeKey?: string
  meta?: Recordable
}

export interface ScreenAlertSpeechOptions {
  /** Opt-in Web Speech voice broadcast; muted (false) by default for 7x24 quiet operation */
  enabled?: boolean
  lang?: string
  rate?: number
  pitch?: number
  volume?: number
  /** Minimum severity level eligible for voice broadcast (default 'warning') */
  minLevel?: ScreenAlertLevel
  /** Custom spoken text builder */
  formatText?: (alert: ScreenAlertItem) => string
  /** Optional custom speaker adapter (useful for native TTS bridges or deterministic tests) */
  speak?: (text: string, alert: ScreenAlertItem) => void
}

export interface UseScreenAlertOptions {
  /** Maximum active alerts kept in the queue (default 20) */
  maxQueue?: number
  /** Duplicate suppression window in ms per dedupeKey (default 5000) */
  dedupeWindowMs?: number
  /** Auto-dismiss delay in ms for non-sticky alerts; 0 disables auto-dismiss (default 0) */
  autoDismissMs?: number
  /** Alerts at or above this level stay sticky even when autoDismissMs > 0 (default 'critical') */
  stickyMinLevel?: ScreenAlertLevel
  /** Opt-in speech synthesis settings (muted by default) */
  speech?: ScreenAlertSpeechOptions
  /** Callback fired whenever a new non-deduped alert enters the queue */
  onPush?: (alert: ScreenAlertItem) => void
}

export interface UseScreenAlertReturn {
  alerts: Ref<ScreenAlertItem[]>
  activeAlert: ComputedRef<ScreenAlertItem | null>
  unreadCount: ComputedRef<number>
  countsByLevel: ComputedRef<Record<ScreenAlertLevel, number>>
  muted: Ref<boolean>
  speechSupported: ComputedRef<boolean>
  push: (input: ScreenAlertInput) => ScreenAlertItem | null
  acknowledge: (id: string) => void
  acknowledgeAll: () => void
  dismiss: (id: string) => void
  clear: () => void
  setMuted: (next: boolean) => void
  toggleMute: () => boolean
  stopSpeech: () => void
}

const ALERT_LEVEL_WEIGHT: Record<ScreenAlertLevel, number> = {
  info: 1,
  warning: 2,
  danger: 3,
  critical: 4,
}

const ALERT_LEVEL_LABEL: Record<ScreenAlertLevel, string> = {
  info: '提示',
  warning: '预警',
  danger: '高危告警',
  critical: '紧急告警',
}

function getLevelWeight(level: ScreenAlertLevel): number {
  return ALERT_LEVEL_WEIGHT[level] ?? 1
}

function defaultFormatSpeech(alert: ScreenAlertItem): string {
  const prefix = ALERT_LEVEL_LABEL[alert.level] ?? '告警'
  const sourcePart = alert.source ? `${alert.source}，` : ''
  const msgPart = alert.message ? `，${alert.message}` : ''
  return `${prefix}：${sourcePart}${alert.title}${msgPart}`
}

export function useScreenAlert(options: UseScreenAlertOptions = {}): UseScreenAlertReturn {
  const maxQueue = Math.max(1, Math.floor(options.maxQueue ?? 20))
  const dedupeWindowMs = Math.max(0, options.dedupeWindowMs ?? 5000)
  const autoDismissMs = Math.max(0, options.autoDismissMs ?? 0)
  const stickyMinLevel: ScreenAlertLevel = options.stickyMinLevel ?? 'critical'
  const speechOpts = options.speech ?? {}
  const minSpeechLevel: ScreenAlertLevel = speechOpts.minLevel ?? 'warning'

  const alerts = ref<ScreenAlertItem[]>([])
  // Quiet by default unless explicitly opted in via speech.enabled === true
  const muted = ref<boolean>(speechOpts.enabled !== true)

  const recentKeys = new Map<string, number>()
  const dismissTimers = new Map<string, ReturnType<typeof setTimeout>>()
  let seq = 0
  let disposed = false

  const speechSupported = computed(() => {
    if (typeof speechOpts.speak === 'function') return true
    return (
      typeof window !== 'undefined' &&
      typeof window.speechSynthesis !== 'undefined' &&
      typeof SpeechSynthesisUtterance !== 'undefined'
    )
  })

  const unreadCount = computed(() => alerts.value.filter((item) => !item.acknowledged).length)

  const countsByLevel = computed<Record<ScreenAlertLevel, number>>(() => {
    const counts: Record<ScreenAlertLevel, number> = {
      info: 0,
      warning: 0,
      danger: 0,
      critical: 0,
    }
    for (const item of alerts.value) {
      counts[item.level] = (counts[item.level] ?? 0) + 1
    }
    return counts
  })

  const activeAlert = computed<ScreenAlertItem | null>(() => {
    let best: ScreenAlertItem | null = null
    for (const item of alerts.value) {
      if (item.acknowledged) continue
      if (!best) {
        best = item
        continue
      }
      const wDiff = getLevelWeight(item.level) - getLevelWeight(best.level)
      if (wDiff > 0 || (wDiff === 0 && item.timestamp > best.timestamp)) {
        best = item
      }
    }
    return best
  })

  function clearDismissTimer(id: string) {
    const timer = dismissTimers.get(id)
    if (timer) {
      clearTimeout(timer)
      dismissTimers.delete(id)
    }
  }

  function clearAllTimers() {
    for (const timer of dismissTimers.values()) {
      clearTimeout(timer)
    }
    dismissTimers.clear()
  }

  function stopSpeech() {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        // Ignore browser speech synthesis cancellation failures
      }
    }
  }

  function speakAlert(alert: ScreenAlertItem) {
    if (disposed || muted.value) return
    if (getLevelWeight(alert.level) < getLevelWeight(minSpeechLevel)) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return

    const text = speechOpts.formatText
      ? speechOpts.formatText(alert)
      : defaultFormatSpeech(alert)
    if (!text.trim()) return

    if (typeof speechOpts.speak === 'function') {
      try {
        speechOpts.speak(text, alert)
      } catch {
        // Isolate custom speech adapter errors
      }
      return
    }

    if (
      typeof window === 'undefined' ||
      typeof window.speechSynthesis === 'undefined' ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      return
    }

    try {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = speechOpts.lang ?? 'zh-CN'
      utterance.rate = speechOpts.rate ?? 1
      utterance.pitch = speechOpts.pitch ?? 1
      utterance.volume = speechOpts.volume ?? 1
      window.speechSynthesis.speak(utterance)
    } catch {
      // Ignore autoplay/policy blocks in browsers
    }
  }

  function dismiss(id: string) {
    clearDismissTimer(id)
    const next = alerts.value.filter((item) => item.id !== id)
    if (next.length !== alerts.value.length) {
      alerts.value = next
    }
  }

  function push(input: ScreenAlertInput): ScreenAlertItem | null {
    if (disposed) return null
    const now = typeof input.timestamp === 'number' ? input.timestamp : Date.now()
    const level: ScreenAlertLevel = input.level ?? 'warning'
    const title = input.title?.trim() || '系统告警'
    const dedupeKey = input.dedupeKey ?? `${level}:${input.source ?? ''}:${title}:${input.message ?? ''}`

    if (dedupeWindowMs > 0) {
      const lastTs = recentKeys.get(dedupeKey)
      if (lastTs !== undefined && now - lastTs < dedupeWindowMs) {
        return null
      }
      recentKeys.set(dedupeKey, now)
      // Prune stale dedupe entries periodically to prevent unbounded growth in 7x24 sessions
      if (recentKeys.size > maxQueue * 4) {
        for (const [k, ts] of recentKeys.entries()) {
          if (now - ts >= dedupeWindowMs) {
            recentKeys.delete(k)
          }
        }
      }
    }

    seq += 1
    const item: ScreenAlertItem = {
      id: input.id ?? `alert-${now}-${seq}`,
      title,
      message: input.message,
      level,
      source: input.source,
      timestamp: now,
      acknowledged: false,
      dedupeKey,
      meta: input.meta,
    }

    const nextQueue = [item, ...alerts.value.filter((existing) => existing.id !== item.id)]
    if (nextQueue.length > maxQueue) {
      const evicted = nextQueue.slice(maxQueue)
      for (const old of evicted) {
        clearDismissTimer(old.id)
      }
      alerts.value = nextQueue.slice(0, maxQueue)
    } else {
      alerts.value = nextQueue
    }

    if (autoDismissMs > 0 && getLevelWeight(level) < getLevelWeight(stickyMinLevel)) {
      clearDismissTimer(item.id)
      const timer = setTimeout(() => {
        dismissTimers.delete(item.id)
        dismiss(item.id)
      }, autoDismissMs)
      dismissTimers.set(item.id, timer)
    }

    options.onPush?.(item)
    speakAlert(item)
    return item
  }

  function acknowledge(id: string) {
    let changed = false
    const next = alerts.value.map((item) => {
      if (item.id === id && !item.acknowledged) {
        changed = true
        return { ...item, acknowledged: true }
      }
      return item
    })
    if (changed) {
      alerts.value = next
    }
  }

  function acknowledgeAll() {
    if (!alerts.value.some((item) => !item.acknowledged)) return
    alerts.value = alerts.value.map((item) =>
      item.acknowledged ? item : { ...item, acknowledged: true },
    )
  }

  function clear() {
    clearAllTimers()
    recentKeys.clear()
    alerts.value = []
    stopSpeech()
  }

  function setMuted(next: boolean) {
    muted.value = Boolean(next)
    if (muted.value) {
      stopSpeech()
    }
  }

  function toggleMute(): boolean {
    setMuted(!muted.value)
    return muted.value
  }

  onScopeDispose(() => {
    disposed = true
    clearAllTimers()
    recentKeys.clear()
    stopSpeech()
  })

  return {
    alerts,
    activeAlert,
    unreadCount,
    countsByLevel,
    muted,
    speechSupported,
    push,
    acknowledge,
    acknowledgeAll,
    dismiss,
    clear,
    setMuted,
    toggleMute,
    stopSpeech,
  }
}
