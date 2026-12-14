import { createReconnectScheduler } from './reconnect'
import type { BaseVideoAdapterOptions, VideoStreamLike, VideoWallAdapter } from './types'
import {
  releaseVideoElement,
  safePlayVideo,
  stopMediaStreamTracks,
  updateVideoElementStatus,
} from './types'

export interface PeerConnectionLike {
  connectionState?: string
  ontrack: ((event: { streams?: MediaStream[] }) => void) | null
  onconnectionstatechange: (() => void) | null
  addTransceiver?: (kind: string, init?: Record<string, unknown>) => unknown
  createOffer: () => Promise<{ type?: string; sdp?: string }>
  setLocalDescription: (desc: { type?: string; sdp?: string }) => Promise<void>
  setRemoteDescription: (desc: { type: string; sdp: string }) => Promise<void>
  close: () => void
}

export type PeerConnectionConstructorLike = new (
  config?: RTCConfiguration,
) => PeerConnectionLike

export interface WebRtcVideoAdapterOptions extends BaseVideoAdapterOptions {
  /** Custom ICE server configuration */
  iceServers?: RTCIceServer[]
  /** Extra headers sent on default WHEP SDP POST requests (e.g. Authorization) */
  headers?: Record<string, string>
  /** Custom SDP offer/answer signaling hook (for SRS / ZLMediaKit / custom gateways) */
  negotiate?: (
    offerSdp: string,
    stream: VideoStreamLike,
    signal: AbortSignal,
  ) => Promise<string>
  /** Optional RTCPeerConnection override (useful for unit tests) */
  PeerConnection?: PeerConnectionConstructorLike
}

async function defaultWhepNegotiate(
  url: string,
  offerSdp: string,
  headers: Record<string, string> | undefined,
  signal: AbortSignal,
): Promise<string> {
  const endpoint = url.replace(/^whep:\/\//i, 'https://').replace(/^webrtc:\/\//i, 'https://')
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/sdp',
      ...(headers ?? {}),
    },
    body: offerSdp,
    signal,
  })
  if (!res.ok) {
    throw new Error(`WHEP signaling failed with HTTP ${res.status}`)
  }
  return res.text()
}

export function createWebRtcVideoAdapter(options: WebRtcVideoAdapterOptions = {}): VideoWallAdapter {
  const autoPlay = options.autoPlay !== false

  return {
    attach(videoEl, stream) {
      if (!stream.url) {
        updateVideoElementStatus(videoEl, stream, 'webrtc', 'offline', options, 'Missing stream URL')
        return
      }
      const streamUrl = stream.url
      const PcCtor: PeerConnectionConstructorLike | undefined =
        options.PeerConnection ??
        (typeof RTCPeerConnection !== 'undefined'
          ? (RTCPeerConnection as unknown as PeerConnectionConstructorLike)
          : undefined)

      if (!PcCtor) {
        const err = new Error('RTCPeerConnection is unavailable in this environment')
        options.onError?.(stream, err)
        updateVideoElementStatus(videoEl, stream, 'webrtc', 'offline', options, err.message)
        return
      }

      let disposed = false
      let pc: PeerConnectionLike | null = null
      let abortCtrl: AbortController | null = null
      let activeStream: MediaStream | null = null

      const cleanupPeer = (flushDecoder = false) => {
        if (abortCtrl) {
          abortCtrl.abort()
          abortCtrl = null
        }
        if (activeStream) {
          stopMediaStreamTracks(activeStream)
          activeStream = null
        }
        if (pc) {
          pc.ontrack = null
          pc.onconnectionstatechange = null
          try {
            pc.close()
          } catch {
            // Ignore peer close errors
          }
          pc = null
        }
        releaseVideoElement(videoEl, flushDecoder)
      }

      const scheduler = createReconnectScheduler(
        options.reconnect,
        (_attempt, _delay, reason) => {
          if (disposed) return
          updateVideoElementStatus(videoEl, stream, 'webrtc', 'reconnecting', options, reason)
          void connect()
        },
        (reason) => {
          if (disposed) return
          cleanupPeer()
          updateVideoElementStatus(videoEl, stream, 'webrtc', 'offline', options, reason)
        },
      )

      const connect = async () => {
        cleanupPeer()
        if (disposed) return
        updateVideoElementStatus(videoEl, stream, 'webrtc', 'connecting', options)

        const ctrl = new AbortController()
        abortCtrl = ctrl

        try {
          const peer = new PcCtor(
            options.iceServers ? { iceServers: options.iceServers } : undefined,
          )
          pc = peer

          peer.addTransceiver?.('video', { direction: 'recvonly' })
          peer.addTransceiver?.('audio', { direction: 'recvonly' })

          peer.ontrack = (event) => {
            if (disposed) return
            const mediaStream = event.streams?.[0]
            if (mediaStream) {
              if (activeStream && activeStream !== mediaStream) {
                stopMediaStreamTracks(activeStream)
              }
              activeStream = mediaStream
              ;(videoEl as any).srcObject = mediaStream
              safePlayVideo(videoEl, autoPlay)
            }
          }

          peer.onconnectionstatechange = () => {
            if (disposed) return
            const state = peer.connectionState
            if (state === 'connected') {
              scheduler.reset()
              updateVideoElementStatus(videoEl, stream, 'webrtc', 'playing', options)
            } else if (state === 'disconnected' || state === 'failed') {
              const reason = `WebRTC ICE state: ${state}`
              options.onError?.(stream, new Error(reason))
              updateVideoElementStatus(videoEl, stream, 'webrtc', 'reconnecting', options, reason)
              scheduler.schedule(reason)
            }
          }

          const offer = await peer.createOffer()
          if (disposed) return
          await peer.setLocalDescription(offer)
          if (disposed) return

          const answerSdp = options.negotiate
            ? await options.negotiate(offer.sdp ?? '', stream, ctrl.signal)
            : await defaultWhepNegotiate(streamUrl, offer.sdp ?? '', options.headers, ctrl.signal)
          if (disposed) return

          await peer.setRemoteDescription({ type: 'answer', sdp: answerSdp })
        } catch (err) {
          if (disposed || ctrl.signal.aborted) return
          const normalized = err instanceof Error ? err : new Error(String(err))
          options.onError?.(stream, normalized)
          updateVideoElementStatus(videoEl, stream, 'webrtc', 'reconnecting', options, normalized.message)
          scheduler.schedule(normalized.message)
        }
      }

      void connect()

      return () => {
        disposed = true
        scheduler.cancel()
        cleanupPeer(true)
      }
    },
  }
}
