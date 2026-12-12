import type { VideoReconnectPolicy } from './types'

export interface NormalizedReconnectPolicy {
  enabled: boolean
  maxRetries: number
  baseDelayMs: number
  maxDelayMs: number
  backoffFactor: number
}

export function normalizeReconnectPolicy(
  input?: boolean | VideoReconnectPolicy,
): NormalizedReconnectPolicy {
  if (input === false) {
    return { enabled: false, maxRetries: 0, baseDelayMs: 1500, maxDelayMs: 30000, backoffFactor: 2 }
  }
  const cfg: VideoReconnectPolicy = typeof input === 'object' && input ? input : {}
  return {
    enabled: cfg.enabled !== false,
    maxRetries: Math.max(0, cfg.maxRetries ?? 5),
    baseDelayMs: Math.max(50, cfg.baseDelayMs ?? 1500),
    maxDelayMs: Math.max(50, cfg.maxDelayMs ?? 30000),
    backoffFactor: Math.max(1, cfg.backoffFactor ?? 2),
  }
}

export interface ReconnectScheduler {
  /** Schedule next retry; returns delay ms or null if disabled / exhausted */
  schedule: (reason?: string) => number | null
  /** Reset attempt counter after healthy playback resumes */
  reset: () => void
  /** Cancel pending timer permanently */
  cancel: () => void
  /** Current retry count */
  getAttempts: () => number
}

export function createReconnectScheduler(
  policyInput: boolean | VideoReconnectPolicy | undefined,
  onRetry: (attempt: number, delayMs: number, reason?: string) => void,
  onExhausted?: (reason?: string) => void,
): ReconnectScheduler {
  const policy = normalizeReconnectPolicy(policyInput)
  let attempts = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  let cancelled = false

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  return {
    schedule(reason?: string) {
      if (cancelled || !policy.enabled || attempts >= policy.maxRetries) {
        if (!cancelled) onExhausted?.(reason)
        return null
      }
      clearTimer()
      const delayMs = Math.min(
        policy.maxDelayMs,
        Math.round(policy.baseDelayMs * Math.pow(policy.backoffFactor, attempts)),
      )
      attempts += 1
      const currentAttempt = attempts
      timer = setTimeout(() => {
        timer = null
        if (!cancelled) {
          onRetry(currentAttempt, delayMs, reason)
        }
      }, delayMs)
      return delayMs
    },
    reset() {
      attempts = 0
      clearTimer()
    },
    cancel() {
      cancelled = true
      clearTimer()
    },
    getAttempts() {
      return attempts
    },
  }
}
