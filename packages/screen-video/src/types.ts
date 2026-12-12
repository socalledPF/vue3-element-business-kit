export type VideoProtocol = 'auto' | 'hls' | 'flv' | 'webrtc' | 'native'

export type VideoStreamStatus = 'connecting' | 'playing' | 'reconnecting' | 'offline' | 'error'

export interface VideoStreamLike {
  id: string
  title: string
  url?: string
  status?: 'online' | 'offline' | 'reconnecting'
  location?: string
  poster?: string
}

/**
 * Structurally compatible with `@vebk/screen` `ScreenVideoAdapter`.
 */
export interface VideoWallAdapter {
  attach: (videoEl: HTMLVideoElement, stream: VideoStreamLike) => void | (() => void)
}

export interface VideoReconnectPolicy {
  /** Enable automatic exponential-backoff reconnection (default: true) */
  enabled?: boolean
  /** Max reconnect attempts before transitioning to offline (default: 5) */
  maxRetries?: number
  /** Initial reconnect delay in ms (default: 1500) */
  baseDelayMs?: number
  /** Max reconnect delay cap in ms (default: 30000) */
  maxDelayMs?: number
  /** Exponential multiplier per attempt (default: 2) */
  backoffFactor?: number
}

export interface BaseVideoAdapterOptions {
  /** Auto-call `videoEl.play()` on attach / manifest ready (default: true) */
  autoPlay?: boolean
  /** Exponential backoff reconnection configuration */
  reconnect?: boolean | VideoReconnectPolicy
  /** Optional offline poster image set when stream enters offline state */
  offlinePoster?: string
  /** Lifecycle status callback */
  onStatusChange?: (stream: VideoStreamLike, status: VideoStreamStatus, detail?: string) => void
  /** Error callback */
  onError?: (stream: VideoStreamLike, error: Error) => void
}

export function detectVideoProtocol(url?: string): Exclude<VideoProtocol, 'auto'> {
  if (!url) return 'native'
  const lower = url.trim().toLowerCase()
  if (lower.startsWith('webrtc://') || lower.startsWith('whep://') || lower.includes('/whep')) {
    return 'webrtc'
  }
  const clean = lower.split('?')[0].split('#')[0]
  if (clean.endsWith('.m3u8')) return 'hls'
  if (clean.endsWith('.flv')) return 'flv'
  return 'native'
}

export function updateVideoElementStatus(
  videoEl: HTMLVideoElement,
  stream: VideoStreamLike,
  protocol: Exclude<VideoProtocol, 'auto'>,
  status: VideoStreamStatus,
  options: Pick<BaseVideoAdapterOptions, 'onStatusChange' | 'offlinePoster'>,
  detail?: string,
) {
  videoEl.setAttribute('data-vebk-video-protocol', protocol)
  videoEl.setAttribute('data-vebk-video-status', status)
  if (status === 'offline' && options.offlinePoster && !videoEl.poster) {
    videoEl.poster = options.offlinePoster
  }
  options.onStatusChange?.(stream, status, detail)
}

export function safePlayVideo(videoEl: HTMLVideoElement, autoPlay = true) {
  if (!autoPlay || typeof videoEl.play !== 'function') return
  try {
    const res = videoEl.play()
    if (res && typeof (res as Promise<void>).catch === 'function') {
      ;(res as Promise<void>).catch(() => {
        // Ignore browser autoplay policy rejections
      })
    }
  } catch {
    // Ignore synchronous play errors in headless DOM
  }
}
