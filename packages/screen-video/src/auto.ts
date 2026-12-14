import { createFlvVideoAdapter } from './flv'
import type { FlvVideoAdapterOptions } from './flv'
import { createHlsVideoAdapter } from './hls'
import type { HlsVideoAdapterOptions } from './hls'
import { createReconnectScheduler } from './reconnect'
import type { BaseVideoAdapterOptions, VideoProtocol, VideoWallAdapter } from './types'
import {
  detectVideoProtocol,
  releaseVideoElement,
  safePlayVideo,
  updateVideoElementStatus,
} from './types'
import { createWebRtcVideoAdapter } from './webrtc'
import type { WebRtcVideoAdapterOptions } from './webrtc'

export function createNativeVideoAdapter(options: BaseVideoAdapterOptions = {}): VideoWallAdapter {
  const autoPlay = options.autoPlay !== false

  return {
    attach(videoEl, stream) {
      if (!stream.url) {
        updateVideoElementStatus(videoEl, stream, 'native', 'offline', options, 'Missing stream URL')
        return
      }
      const streamUrl = stream.url
      let disposed = false

      const scheduler = createReconnectScheduler(
        options.reconnect,
        (_attempt, _delay, reason) => {
          if (disposed) return
          updateVideoElementStatus(videoEl, stream, 'native', 'reconnecting', options, reason)
          videoEl.src = streamUrl
          videoEl.load?.()
          safePlayVideo(videoEl, autoPlay)
        },
        (reason) => {
          if (disposed) return
          updateVideoElementStatus(videoEl, stream, 'native', 'offline', options, reason)
        },
      )

      const onPlaying = () => {
        if (disposed) return
        scheduler.reset()
        updateVideoElementStatus(videoEl, stream, 'native', 'playing', options)
      }
      const onError = () => {
        if (disposed) return
        options.onError?.(stream, new Error('Native HTML5 video error'))
        updateVideoElementStatus(videoEl, stream, 'native', 'reconnecting', options, 'Video element error')
        scheduler.schedule('Video element error')
      }

      videoEl.addEventListener('playing', onPlaying)
      videoEl.addEventListener('error', onError)
      updateVideoElementStatus(videoEl, stream, 'native', 'connecting', options)
      videoEl.src = streamUrl
      safePlayVideo(videoEl, autoPlay)

      return () => {
        disposed = true
        scheduler.cancel()
        videoEl.removeEventListener('playing', onPlaying)
        videoEl.removeEventListener('error', onError)
        releaseVideoElement(videoEl, true)
      }
    },
  }
}

export interface AutoVideoAdapterOptions extends BaseVideoAdapterOptions {
  /** Force a single protocol instead of URL-based detection (default: 'auto') */
  protocol?: VideoProtocol
  /** Optional custom protocol resolver per stream */
  resolveProtocol?: (url: string) => Exclude<VideoProtocol, 'auto'>
  hls?: Omit<HlsVideoAdapterOptions, keyof BaseVideoAdapterOptions>
  flv?: Omit<FlvVideoAdapterOptions, keyof BaseVideoAdapterOptions>
  webrtc?: Omit<WebRtcVideoAdapterOptions, keyof BaseVideoAdapterOptions>
}

/**
 * Composite IOC video wall adapter routing each camera stream automatically
 * across HLS (.m3u8), HTTP-FLV (.flv), WebRTC (webrtc:// / whep://), and native HTML5 video.
 */
export function createAutoVideoAdapter(options: AutoVideoAdapterOptions = {}): VideoWallAdapter {
  const base: BaseVideoAdapterOptions = {
    autoPlay: options.autoPlay,
    reconnect: options.reconnect,
    offlinePoster: options.offlinePoster,
    onStatusChange: options.onStatusChange,
    onError: options.onError,
  }

  const hlsAdapter = createHlsVideoAdapter({ ...base, ...(options.hls ?? {}) })
  const flvAdapter = createFlvVideoAdapter({ ...base, ...(options.flv ?? {}) })
  const webrtcAdapter = createWebRtcVideoAdapter({ ...base, ...(options.webrtc ?? {}) })
  const nativeAdapter = createNativeVideoAdapter(base)

  return {
    attach(videoEl, stream) {
      if (!stream.url) {
        updateVideoElementStatus(videoEl, stream, 'native', 'offline', base, 'Missing stream URL')
        return
      }
      const resolved =
        options.protocol && options.protocol !== 'auto'
          ? options.protocol
          : options.resolveProtocol
            ? options.resolveProtocol(stream.url)
            : detectVideoProtocol(stream.url)

      if (resolved === 'hls') return hlsAdapter.attach(videoEl, stream)
      if (resolved === 'flv') return flvAdapter.attach(videoEl, stream)
      if (resolved === 'webrtc') return webrtcAdapter.attach(videoEl, stream)
      return nativeAdapter.attach(videoEl, stream)
    },
  }
}
