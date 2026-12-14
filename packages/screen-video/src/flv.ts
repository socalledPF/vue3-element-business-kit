import { createReconnectScheduler } from './reconnect'
import type { BaseVideoAdapterOptions, VideoWallAdapter } from './types'
import { releaseVideoElement, safePlayVideo, updateVideoElementStatus } from './types'

export interface FlvPlayerLike {
  attachMediaElement: (el: HTMLMediaElement) => void
  load: () => void
  play?: () => Promise<void> | void
  pause?: () => void
  unload?: () => void
  detachMediaElement?: () => void
  destroy: () => void
  on?: (event: string, listener: (...args: any[]) => void) => void
}

export interface FlvModuleLike {
  isSupported: () => boolean
  createPlayer: (
    mediaDataSource: Record<string, unknown>,
    config?: Record<string, unknown>,
  ) => FlvPlayerLike
  Events?: {
    ERROR?: string
    LOADING_COMPLETE?: string
  }
}

export interface FlvVideoAdapterOptions extends BaseVideoAdapterOptions {
  /** Optional injected `flv.js` or `mpegts.js` compatible module */
  flvjs?: FlvModuleLike
  /** Treat stream as live low-latency feed (default: true) */
  isLive?: boolean
  hasAudio?: boolean
  hasVideo?: boolean
  /** Extra player config forwarded to `flvjs.createPlayer(source, flvConfig)` */
  flvConfig?: Record<string, unknown>
}

async function resolveFlvModule(injected?: FlvModuleLike): Promise<FlvModuleLike | null> {
  if (injected) return injected
  try {
    const pkg = 'flv.js'
    const mod = (await import(/* @vite-ignore */ pkg)) as any
    const lib = mod?.createPlayer ? mod : mod?.default
    return lib?.createPlayer ? (lib as FlvModuleLike) : null
  } catch {
    return null
  }
}

export function createFlvVideoAdapter(options: FlvVideoAdapterOptions = {}): VideoWallAdapter {
  const autoPlay = options.autoPlay !== false

  return {
    attach(videoEl, stream) {
      if (!stream.url) {
        updateVideoElementStatus(videoEl, stream, 'flv', 'offline', options, 'Missing stream URL')
        return
      }
      const streamUrl = stream.url
      let disposed = false
      let player: FlvPlayerLike | null = null
      let removePlayingListener: (() => void) | null = null

      const cleanupPlayer = () => {
        if (removePlayingListener) {
          removePlayingListener()
          removePlayingListener = null
        }
        if (player) {
          try {
            player.pause?.()
            player.unload?.()
            player.detachMediaElement?.()
            player.destroy()
          } catch {
            // Ignore flv.js destroy errors
          }
          player = null
        }
      }

      const scheduler = createReconnectScheduler(
        options.reconnect,
        (_attempt, _delay, reason) => {
          if (disposed) return
          updateVideoElementStatus(videoEl, stream, 'flv', 'reconnecting', options, reason)
          void connect()
        },
        (reason) => {
          if (disposed) return
          cleanupPlayer()
          updateVideoElementStatus(videoEl, stream, 'flv', 'offline', options, reason)
        },
      )

      const connect = async () => {
        cleanupPlayer()
        if (disposed) return
        updateVideoElementStatus(videoEl, stream, 'flv', 'connecting', options)

        const flvMod = await resolveFlvModule(options.flvjs)
        if (disposed) return

        if (!flvMod || !flvMod.isSupported()) {
          const err = new Error('flv.js is not installed or MediaSource is unsupported')
          options.onError?.(stream, err)
          updateVideoElementStatus(videoEl, stream, 'flv', 'offline', options, err.message)
          return
        }

        const inst = flvMod.createPlayer(
          {
            type: 'flv',
            url: streamUrl,
            isLive: options.isLive !== false,
            hasAudio: options.hasAudio ?? true,
            hasVideo: options.hasVideo ?? true,
          },
          {
            enableStashBuffer: false,
            ...(options.flvConfig ?? {}),
          },
        )
        player = inst

        const onPlaying = () => {
          if (disposed) return
          scheduler.reset()
          updateVideoElementStatus(videoEl, stream, 'flv', 'playing', options)
        }
        videoEl.addEventListener('playing', onPlaying)
        removePlayingListener = () => videoEl.removeEventListener('playing', onPlaying)

        const errorEvent = flvMod.Events?.ERROR ?? 'error'
        inst.on?.(errorEvent, (errType: unknown, errDetail: unknown) => {
          if (disposed) return
          const msg = `${String(errType ?? 'FLV_ERROR')}: ${String(errDetail ?? 'stream error')}`
          options.onError?.(stream, new Error(msg))
          updateVideoElementStatus(videoEl, stream, 'flv', 'reconnecting', options, msg)
          scheduler.schedule(msg)
        })

        inst.attachMediaElement(videoEl)
        inst.load()
        if (autoPlay) {
          if (inst.play) {
            try {
              const p = inst.play()
              if (p && typeof p.catch === 'function') p.catch(() => {})
            } catch {
              // Ignore autoplay rejection
            }
          } else {
            safePlayVideo(videoEl, true)
          }
        }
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
