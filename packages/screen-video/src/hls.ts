import { createReconnectScheduler } from './reconnect'
import type { BaseVideoAdapterOptions, VideoWallAdapter } from './types'
import { releaseVideoElement, safePlayVideo, updateVideoElementStatus } from './types'

export interface HlsInstanceLike {
  loadSource: (url: string) => void
  attachMedia: (media: HTMLMediaElement) => void
  on: (event: string, listener: (...args: any[]) => void) => void
  off?: (event: string, listener: (...args: any[]) => void) => void
  startLoad?: () => void
  recoverMediaError?: () => void
  destroy: () => void
}

export interface HlsConstructorLike {
  new (config?: Record<string, unknown>): HlsInstanceLike
  isSupported: () => boolean
  Events?: {
    MANIFEST_PARSED?: string
    ERROR?: string
  }
  ErrorTypes?: {
    NETWORK_ERROR?: string
    MEDIA_ERROR?: string
  }
}

export interface HlsVideoAdapterOptions extends BaseVideoAdapterOptions {
  /** Optional injected Hls constructor (otherwise lazily imported from peerDependency `hls.js`) */
  Hls?: HlsConstructorLike
  /** Configuration passed directly to `new Hls(hlsConfig)` */
  hlsConfig?: Record<string, unknown>
}

async function resolveHlsConstructor(
  injected?: HlsConstructorLike,
): Promise<HlsConstructorLike | null> {
  if (injected) return injected
  try {
    const pkg = 'hls.js'
    const mod = (await import(/* @vite-ignore */ pkg)) as any
    const ctor = mod?.isSupported ? mod : mod?.default
    return typeof ctor === 'function' ? (ctor as HlsConstructorLike) : null
  } catch {
    return null
  }
}

export function createHlsVideoAdapter(options: HlsVideoAdapterOptions = {}): VideoWallAdapter {
  const autoPlay = options.autoPlay !== false

  return {
    attach(videoEl, stream) {
      if (!stream.url) {
        updateVideoElementStatus(videoEl, stream, 'hls', 'offline', options, 'Missing stream URL')
        return
      }
      const streamUrl = stream.url
      let disposed = false
      let hlsInstance: HlsInstanceLike | null = null
      let removeNativeListeners: (() => void) | null = null

      const cleanupPlayer = () => {
        if (removeNativeListeners) {
          removeNativeListeners()
          removeNativeListeners = null
        }
        if (hlsInstance) {
          try {
            hlsInstance.destroy()
          } catch {
            // Ignore hls.js destroy errors
          }
          hlsInstance = null
        }
      }

      const scheduler = createReconnectScheduler(
        options.reconnect,
        (_attempt, _delay, reason) => {
          if (disposed) return
          updateVideoElementStatus(videoEl, stream, 'hls', 'reconnecting', options, reason)
          void connect()
        },
        (reason) => {
          if (disposed) return
          cleanupPlayer()
          updateVideoElementStatus(videoEl, stream, 'hls', 'offline', options, reason)
        },
      )

      const connect = async () => {
        cleanupPlayer()
        if (disposed) return
        updateVideoElementStatus(videoEl, stream, 'hls', 'connecting', options)

        const HlsCtor = await resolveHlsConstructor(options.Hls)
        if (disposed) return

        if (HlsCtor && HlsCtor.isSupported()) {
          const hls = new HlsCtor({
            enableWorker: true,
            lowLatencyMode: true,
            ...(options.hlsConfig ?? {}),
          })
          hlsInstance = hls

          const manifestEvent = HlsCtor.Events?.MANIFEST_PARSED ?? 'hlsManifestParsed'
          const errorEvent = HlsCtor.Events?.ERROR ?? 'hlsError'
          const networkErr = HlsCtor.ErrorTypes?.NETWORK_ERROR ?? 'networkError'
          const mediaErr = HlsCtor.ErrorTypes?.MEDIA_ERROR ?? 'mediaError'

          hls.on(manifestEvent, () => {
            if (disposed) return
            scheduler.reset()
            updateVideoElementStatus(videoEl, stream, 'hls', 'playing', options)
            safePlayVideo(videoEl, autoPlay)
          })

          hls.on(errorEvent, (_event: unknown, data?: { fatal?: boolean; type?: string; details?: string }) => {
            if (disposed || !data?.fatal) return
            const detail = data.details ?? data.type ?? 'HLS fatal error'
            options.onError?.(stream, new Error(detail))
            if (data.type === mediaErr && hls.recoverMediaError) {
              hls.recoverMediaError()
              return
            }
            if (data.type === networkErr && hls.startLoad) {
              updateVideoElementStatus(videoEl, stream, 'hls', 'reconnecting', options, detail)
              const scheduled = scheduler.schedule(detail)
              if (scheduled === null) {
                cleanupPlayer()
              }
              return
            }
            updateVideoElementStatus(videoEl, stream, 'hls', 'reconnecting', options, detail)
            scheduler.schedule(detail)
          })

          hls.loadSource(streamUrl)
          hls.attachMedia(videoEl)
          return
        }

        // Native Safari HLS fallback
        if (
          typeof videoEl.canPlayType === 'function' &&
          videoEl.canPlayType('application/vnd.apple.mpegurl')
        ) {
          const onPlaying = () => {
            if (disposed) return
            scheduler.reset()
            updateVideoElementStatus(videoEl, stream, 'hls', 'playing', options)
          }
          const onErr = () => {
            if (disposed) return
            options.onError?.(stream, new Error('Native HLS playback error'))
            updateVideoElementStatus(videoEl, stream, 'hls', 'reconnecting', options, 'Native HLS error')
            scheduler.schedule('Native HLS error')
          }
          videoEl.addEventListener('playing', onPlaying)
          videoEl.addEventListener('error', onErr)
          removeNativeListeners = () => {
            videoEl.removeEventListener('playing', onPlaying)
            videoEl.removeEventListener('error', onErr)
          }
          videoEl.src = streamUrl
          safePlayVideo(videoEl, autoPlay)
          return
        }

        const missingErr = new Error('hls.js is not installed and browser lacks native HLS support')
        options.onError?.(stream, missingErr)
        updateVideoElementStatus(videoEl, stream, 'hls', 'offline', options, missingErr.message)
      }

      void connect()

      return () => {
        disposed = true
        scheduler.cancel()
        cleanupPlayer()
        releaseVideoElement(videoEl, true)
      }
    },
  }
}
