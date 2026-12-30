export interface RecordedStreamFrame<T = any> {
  index: number
  seq?: number
  timestamp: number
  source: 'live' | 'backfill' | 'replay'
  payload: T
}

export interface StreamGapRange {
  fromSeq: number
  toSeq: number
  detectedAt: number
  recoveredCount?: number
}

export interface StreamDebuggerStats {
  connected: boolean
  recording: boolean
  replaying: boolean
  frameCount: number
  gapCount: number
  backfilledFrames: number
  lastSeq: number | null
}

export interface CreateStreamDebuggerOptions<T = any> {
  /** Maximum frames retained in the bounded ring buffer (default 500) */
  maxFrames?: number
  /** Extract monotonically increasing sequence ID from a stream message to detect gaps */
  getSeq?: (payload: T) => number | undefined
  /** Backfill callback invoked automatically when a sequence gap is detected or triggered manually */
  fetchGap?: (fromSeq: number, toSeq: number) => Promise<T[]> | T[]
  /** Optional listener invoked when stats or frames update */
  onChange?: (stats: StreamDebuggerStats) => void
}

export interface ReplayOptions<T = any> {
  /** Starting frame index in the recorded buffer (default 0) */
  fromIndex?: number
  /** Replay speed multiplier (default 1; higher = faster) */
  speed?: number
  /** Fixed interval in ms per frame when timestamps are identical or synthetic (default 120ms) */
  baseIntervalMs?: number
  /** Optional per-frame callback in addition to forwarding to active subscriber */
  onFrame?: (frame: RecordedStreamFrame<T>) => void
  /** Callback when replay completes */
  onComplete?: () => void
}

export type StreamSubscribeFn<T = any> = (
  onMessage: (payload: T) => void,
  onStatus: (connected: boolean) => void,
) => () => void

export interface StreamDebuggerController<T = any> {
  /** Wrap any useScreenData-compatible subscribe function with recording, gap backfill, and replay */
  wrapSubscribe: (upstream: StreamSubscribeFn<T>) => StreamSubscribeFn<T>
  /** Push a manual frame (helpful for local replay seeding or tests) */
  ingest: (payload: T, source?: 'live' | 'backfill' | 'replay') => Promise<void>
  /** Simulate an upstream disconnect (pauses live forwarding & notifies onStatus(false)) */
  simulateDisconnect: () => void
  /** Restore live forwarding & optionally backfill any missed sequences */
  simulateReconnect: () => void
  /** Explicitly trigger gap backfill for a missing sequence range */
  backfillRange: (fromSeq: number, toSeq: number) => Promise<number>
  /** Replay recorded frames at controlled speed */
  replay: (options?: ReplayOptions<T>) => void
  /** Stop any active replay timers */
  stopReplay: () => void
  /** Pause/resume frame recording */
  setRecording: (enabled: boolean) => void
  /** Clear buffered frames and gap history */
  clear: () => void
  getFrames: () => RecordedStreamFrame<T>[]
  getGaps: () => StreamGapRange[]
  getStats: () => StreamDebuggerStats
  exportFramesJson: () => string
  dispose: () => void
}

export function createStreamDebugger<T = any>(
  options: CreateStreamDebuggerOptions<T> = {},
): StreamDebuggerController<T> {
  const maxFrames = Math.max(10, Math.floor(options.maxFrames ?? 500))

  const frames: RecordedStreamFrame<T>[] = []
  const gaps: StreamGapRange[] = []
  let frameCounter = 0
  let lastSeq: number | null = null
  let connected = false
  let simulatedOffline = false
  let recording = true
  let replaying = false
  let backfilledFrames = 0
  let disposed = false

  let activeOnMessage: ((payload: T) => void) | null = null
  let activeOnStatus: ((connected: boolean) => void) | null = null
  let replayTimer: ReturnType<typeof setTimeout> | null = null

  function getStats(): StreamDebuggerStats {
    return {
      connected: connected && !simulatedOffline,
      recording,
      replaying,
      frameCount: frames.length,
      gapCount: gaps.length,
      backfilledFrames,
      lastSeq,
    }
  }

  function notifyChange() {
    options.onChange?.(getStats())
  }

  function recordFrame(payload: T, source: 'live' | 'backfill' | 'replay', seq?: number) {
    if (!recording && source === 'live') return
    frameCounter += 1
    frames.push({
      index: frameCounter,
      seq,
      timestamp: Date.now(),
      source,
      payload,
    })
    if (frames.length > maxFrames) {
      frames.splice(0, frames.length - maxFrames)
    }
  }

  async function backfillRange(fromSeq: number, toSeq: number): Promise<number> {
    if (disposed || toSeq < fromSeq || typeof options.fetchGap !== 'function') return 0
    const gapRecord: StreamGapRange = {
      fromSeq,
      toSeq,
      detectedAt: Date.now(),
      recoveredCount: 0,
    }
    gaps.push(gapRecord)

    try {
      const recovered = (await options.fetchGap(fromSeq, toSeq)) ?? []
      let count = 0
      for (const item of recovered) {
        if (disposed) break
        const seq = options.getSeq?.(item)
        recordFrame(item, 'backfill', seq)
        activeOnMessage?.(item)
        count += 1
        backfilledFrames += 1
        if (typeof seq === 'number' && (lastSeq === null || seq > lastSeq)) {
          lastSeq = seq
        }
      }
      gapRecord.recoveredCount = count
      notifyChange()
      return count
    } catch {
      notifyChange()
      return 0
    }
  }

  async function ingest(payload: T, source: 'live' | 'backfill' | 'replay' = 'live'): Promise<void> {
    if (disposed) return
    if (source === 'live' && simulatedOffline) return

    const seq = options.getSeq?.(payload)
    if (
      source === 'live' &&
      typeof seq === 'number' &&
      lastSeq !== null &&
      seq > lastSeq + 1
    ) {
      await backfillRange(lastSeq + 1, seq - 1)
    }

    if (typeof seq === 'number' && (lastSeq === null || seq > lastSeq)) {
      lastSeq = seq
    }

    recordFrame(payload, source, seq)
    activeOnMessage?.(payload)
    notifyChange()
  }

  function wrapSubscribe(upstream: StreamSubscribeFn<T>): StreamSubscribeFn<T> {
    return (onMessage, onStatus) => {
      activeOnMessage = onMessage
      activeOnStatus = onStatus
      const unsub = upstream(
        (payload) => {
          void ingest(payload, 'live')
        },
        (nextConnected) => {
          connected = nextConnected
          if (!simulatedOffline) {
            onStatus(nextConnected)
          }
          notifyChange()
        },
      )
      return () => {
        if (activeOnMessage === onMessage) activeOnMessage = null
        if (activeOnStatus === onStatus) activeOnStatus = null
        connected = false
        unsub()
        notifyChange()
      }
    }
  }

  function simulateDisconnect() {
    simulatedOffline = true
    activeOnStatus?.(false)
    notifyChange()
  }

  function simulateReconnect() {
    simulatedOffline = false
    activeOnStatus?.(connected || true)
    notifyChange()
  }

  function stopReplay() {
    if (replayTimer) {
      clearTimeout(replayTimer)
      replayTimer = null
    }
    if (replaying) {
      replaying = false
      notifyChange()
    }
  }

  function replay(replayOpts: ReplayOptions<T> = {}) {
    stopReplay()
    if (disposed || frames.length === 0) {
      replayOpts.onComplete?.()
      return
    }
    const snapshot = frames.slice(Math.max(0, replayOpts.fromIndex ?? 0))
    if (snapshot.length === 0) {
      replayOpts.onComplete?.()
      return
    }

    const speed = Math.max(0.25, Math.min(16, replayOpts.speed ?? 1))
    const stepMs = Math.max(10, Math.round((replayOpts.baseIntervalMs ?? 120) / speed))
    let cursor = 0
    replaying = true
    notifyChange()

    const tick = () => {
      if (disposed || !replaying || cursor >= snapshot.length) {
        replaying = false
        replayTimer = null
        notifyChange()
        replayOpts.onComplete?.()
        return
      }
      const frame = snapshot[cursor++]
      const replayFrame: RecordedStreamFrame<T> = { ...frame, source: 'replay' }
      activeOnMessage?.(frame.payload)
      replayOpts.onFrame?.(replayFrame)
      notifyChange()
      if (cursor < snapshot.length) {
        replayTimer = setTimeout(tick, stepMs)
      } else {
        replaying = false
        replayTimer = null
        notifyChange()
        replayOpts.onComplete?.()
      }
    }

    tick()
  }

  function setRecording(enabled: boolean) {
    recording = Boolean(enabled)
    notifyChange()
  }

  function clear() {
    stopReplay()
    frames.length = 0
    gaps.length = 0
    lastSeq = null
    backfilledFrames = 0
    notifyChange()
  }

  function dispose() {
    disposed = true
    stopReplay()
    activeOnMessage = null
    activeOnStatus = null
    frames.length = 0
    gaps.length = 0
  }

  return {
    wrapSubscribe,
    ingest,
    simulateDisconnect,
    simulateReconnect,
    backfillRange,
    replay,
    stopReplay,
    setRecording,
    clear,
    getFrames: () => [...frames],
    getGaps: () => [...gaps],
    getStats,
    exportFramesJson: () => JSON.stringify({ stats: getStats(), gaps, frames }, null, 2),
    dispose,
  }
}

export interface StreamDebuggerOverlayHandle {
  update: () => void
  dispose: () => void
  element: HTMLElement
}

/**
 * Mounts an isolated dev-only floating HUD panel inside a host container (Shadow DOM / micro-frontend safe)
 * to inspect recorded stream frames, simulate disconnects, and trigger frame replay.
 */
export function mountStreamDebuggerOverlay<T = any>(
  container: HTMLElement,
  controller: StreamDebuggerController<T>,
  options: { title?: string } = {},
): StreamDebuggerOverlayHandle {
  const doc = container.ownerDocument
  const panel = doc.createElement('aside')
  panel.setAttribute('data-screen-stream-debugger', 'true')
  panel.style.position = 'absolute'
  panel.style.right = '12px'
  panel.style.bottom = '12px'
  panel.style.zIndex = '40'
  panel.style.minWidth = '250px'
  panel.style.padding = '10px 12px'
  panel.style.borderRadius = '6px'
  panel.style.border = '1px solid var(--vebk-screen-border-strong, rgb(0 229 255 / 55%))'
  panel.style.background = 'var(--vebk-screen-surface-elevated, rgb(10 20 42 / 94%))'
  panel.style.color = 'var(--vebk-screen-text, #e6f1ff)'
  panel.style.fontSize = '12px'
  panel.style.fontFamily = 'ui-monospace, SFMono-Regular, Consolas, monospace'

  const header = doc.createElement('div')
  header.style.display = 'flex'
  header.style.justifyContent = 'space-between'
  header.style.marginBottom = '6px'
  header.style.fontWeight = '700'
  header.textContent = options.title ?? 'Stream Debugger (Dev)'

  const metaEl = doc.createElement('div')
  metaEl.setAttribute('data-stream-debugger-meta', 'true')
  metaEl.style.marginBottom = '8px'
  metaEl.style.color = 'var(--vebk-screen-text-muted, #8ba3c7)'

  const btnBar = doc.createElement('div')
  btnBar.style.display = 'flex'
  btnBar.style.flexWrap = 'wrap'
  btnBar.style.gap = '6px'

  const makeBtn = (label: string, action: string, onClick: () => void) => {
    const btn = doc.createElement('button')
    btn.type = 'button'
    btn.textContent = label
    btn.setAttribute('data-stream-debug-action', action)
    btn.style.padding = '3px 8px'
    btn.style.borderRadius = '4px'
    btn.style.border = '1px solid var(--vebk-screen-border, rgb(56 189 248 / 35%))'
    btn.style.background = 'transparent'
    btn.style.color = 'inherit'
    btn.style.cursor = 'pointer'
    btn.style.fontSize = '11px'
    btn.addEventListener('click', () => {
      onClick()
      update()
    })
    return btn
  }

  let offline = false
  btnBar.appendChild(
    makeBtn('断线/重连', 'toggle-offline', () => {
      offline = !offline
      if (offline) controller.simulateDisconnect()
      else controller.simulateReconnect()
    }),
  )
  btnBar.appendChild(
    makeBtn('回放', 'replay', () => {
      controller.replay({ speed: 2 })
    }),
  )
  btnBar.appendChild(
    makeBtn('清空', 'clear', () => {
      controller.clear()
    }),
  )

  panel.appendChild(header)
  panel.appendChild(metaEl)
  panel.appendChild(btnBar)
  container.appendChild(panel)

  function update() {
    const s = controller.getStats()
    metaEl.textContent = `Frames: ${s.frameCount} | Gaps: ${s.gapCount} | Backfill: ${s.backfilledFrames} | ${s.connected ? 'ONLINE' : 'OFFLINE'}`
  }

  update()

  return {
    update,
    dispose: () => {
      panel.parentNode?.removeChild(panel)
    },
    element: panel,
  }
}
