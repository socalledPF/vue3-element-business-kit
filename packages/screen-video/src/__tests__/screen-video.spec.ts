import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ScreenVideoWall } from '@vebk/screen'
import {
  createAutoVideoAdapter,
  createFlvVideoAdapter,
  createHlsVideoAdapter,
  createReconnectScheduler,
  createWebRtcVideoAdapter,
  detectVideoProtocol,
} from '../index'
import type {
  FlvModuleLike,
  HlsConstructorLike,
  PeerConnectionLike,
  VideoStreamStatus,
} from '../index'

describe('@vebk/screen-video', () => {
  it('detectVideoProtocol classifies HLS, FLV, WebRTC/WHEP, and native URLs accurately', () => {
    expect(detectVideoProtocol('https://live.example.com/cam1/index.m3u8?token=abc')).toBe('hls')
    expect(detectVideoProtocol('https://live.example.com/cam2.flv?auth=1')).toBe('flv')
    expect(detectVideoProtocol('webrtc://rtc.example.com/live/cam3')).toBe('webrtc')
    expect(detectVideoProtocol('https://rtc.example.com/whep/cam4')).toBe('webrtc')
    expect(detectVideoProtocol('https://cdn.example.com/demo.mp4')).toBe('native')
    expect(detectVideoProtocol(undefined)).toBe('native')
  })

  it('createReconnectScheduler applies exponential backoff, reset, exhaustion, and cancel', async () => {
    vi.useFakeTimers()
    try {
      const retries: Array<[number, number]> = []
      const exhausted = vi.fn()
      const scheduler = createReconnectScheduler(
        { baseDelayMs: 100, maxDelayMs: 300, backoffFactor: 2, maxRetries: 2 },
        (attempt, delay) => retries.push([attempt, delay]),
        exhausted,
      )

      expect(scheduler.schedule('net-1')).toBe(100)
      await vi.advanceTimersByTimeAsync(100)
      expect(retries).toEqual([[1, 100]])

      expect(scheduler.schedule('net-2')).toBe(200)
      await vi.advanceTimersByTimeAsync(200)
      expect(retries).toEqual([
        [1, 100],
        [2, 200],
      ])

      // Exceeds maxRetries -> calls onExhausted
      expect(scheduler.schedule('net-3')).toBeNull()
      expect(exhausted).toHaveBeenCalledTimes(1)

      // Reset allows fresh retries and cancel prevents firing
      scheduler.reset()
      expect(scheduler.schedule('after-reset')).toBe(100)
      scheduler.cancel()
      await vi.advanceTimersByTimeAsync(500)
      expect(retries).toHaveLength(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('createHlsVideoAdapter handles hls.js playback, fatal error reconnect, Safari native HLS, and offline fallback', async () => {
    vi.useFakeTimers()
    try {
      const listeners: Record<string, (...args: any[]) => void> = {}
      const destroySpy = vi.fn()
      const recoverSpy = vi.fn()
      const loadSourceSpy = vi.fn()
      const attachMediaSpy = vi.fn()

      class MockHls {
        static isSupported = () => true
        static Events = { MANIFEST_PARSED: 'hlsManifestParsed', ERROR: 'hlsError' }
        static ErrorTypes = { NETWORK_ERROR: 'networkError', MEDIA_ERROR: 'mediaError' }
        loadSource = loadSourceSpy
        attachMedia = attachMediaSpy
        recoverMediaError = recoverSpy
        startLoad = vi.fn()
        destroy = destroySpy
        on(ev: string, fn: (...args: any[]) => void) {
          listeners[ev] = fn
        }
      }

      const statuses: VideoStreamStatus[] = []
      const adapter = createHlsVideoAdapter({
        Hls: MockHls as unknown as HlsConstructorLike,
        reconnect: { baseDelayMs: 80, maxRetries: 2 },
        onStatusChange: (_s, st) => statuses.push(st),
      })

      const videoEl = document.createElement('video')
      const loadSpy = vi.spyOn(videoEl, 'load').mockImplementation(() => {})
      const cleanup = adapter.attach(videoEl, {
        id: 'cam-hls',
        title: 'HLS Cam',
        url: 'https://live.example.com/cam1.m3u8',
      })

      await Promise.resolve()
      await Promise.resolve()
      expect(loadSourceSpy).toHaveBeenCalledTimes(1)
      expect(attachMediaSpy).toHaveBeenCalledWith(videoEl)

      // Manifest parsed -> playing
      listeners.hlsManifestParsed?.()
      expect(videoEl.getAttribute('data-vebk-video-status')).toBe('playing')
      expect(statuses).toContain('playing')

      // Fatal media error -> recoverMediaError
      listeners.hlsError?.('hlsError', { fatal: true, type: 'mediaError', details: 'decode' })
      expect(recoverSpy).toHaveBeenCalledTimes(1)

      // Fatal network error -> schedules reconnect & rebuilds player
      listeners.hlsError?.('hlsError', { fatal: true, type: 'networkError', details: 'timeout' })
      expect(videoEl.getAttribute('data-vebk-video-status')).toBe('reconnecting')
      await vi.advanceTimersByTimeAsync(100)
      expect(loadSourceSpy).toHaveBeenCalledTimes(2)

      cleanup?.()
      expect(destroySpy).toHaveBeenCalled()
      expect(loadSpy).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }

    // Missing hls.js & no native HLS -> offline status without throwing
    const offlineEl = document.createElement('video')
    vi.spyOn(offlineEl, 'canPlayType').mockReturnValue('')
    const offlineErrors: string[] = []
    const fallbackAdapter = createHlsVideoAdapter({
      onError: (_s, err) => offlineErrors.push(err.message),
    })
    const offCleanup = fallbackAdapter.attach(offlineEl, {
      id: 'cam-off',
      title: 'Offline HLS',
      url: 'https://live.example.com/offline.m3u8',
    })
    await vi.waitFor(() => {
      expect(offlineEl.getAttribute('data-vebk-video-status')).toBe('offline')
    })
    expect(offlineErrors.length).toBeGreaterThan(0)
    offCleanup?.()
  })

  it('createFlvVideoAdapter handles flv.js lifecycle, error reconnect, and missing engine offline fallback', async () => {
    vi.useFakeTimers()
    try {
      const errorListeners: Array<(t: string, d: string) => void> = []
      const playerMock = {
        attachMediaElement: vi.fn(),
        load: vi.fn(),
        play: vi.fn(() => Promise.resolve()),
        pause: vi.fn(),
        unload: vi.fn(),
        detachMediaElement: vi.fn(),
        destroy: vi.fn(),
        on: vi.fn((_ev: string, fn: (t: string, d: string) => void) => errorListeners.push(fn)),
      }
      const flvMod: FlvModuleLike = {
        isSupported: () => true,
        createPlayer: vi.fn(() => playerMock),
        Events: { ERROR: 'error' },
      }

      const adapter = createFlvVideoAdapter({
        flvjs: flvMod,
        reconnect: { baseDelayMs: 60, maxRetries: 1 },
      })
      const videoEl = document.createElement('video')
      const loadSpy = vi.spyOn(videoEl, 'load').mockImplementation(() => {})
      const cleanup = adapter.attach(videoEl, {
        id: 'cam-flv',
        title: 'FLV Cam',
        url: 'https://live.example.com/cam2.flv',
      })

      for (let i = 0; i < 4; i++) await Promise.resolve()
      expect(flvMod.createPlayer).toHaveBeenCalledTimes(1)
      videoEl.dispatchEvent(new Event('playing'))
      expect(videoEl.getAttribute('data-vebk-video-status')).toBe('playing')

      // Trigger FLV stream error -> reconnects after 60ms
      errorListeners[0]?.('NetworkError', 'EOF')
      expect(videoEl.getAttribute('data-vebk-video-status')).toBe('reconnecting')
      await vi.advanceTimersByTimeAsync(70)
      expect(flvMod.createPlayer).toHaveBeenCalledTimes(2)

      cleanup?.()
      expect(playerMock.destroy).toHaveBeenCalled()
      expect(loadSpy).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }

    // Missing flv.js -> offline fallback
    const offlineEl = document.createElement('video')
    const missingFlv = createFlvVideoAdapter()
    const offCleanup = missingFlv.attach(offlineEl, {
      id: 'cam-flv-off',
      title: 'Offline FLV',
      url: 'https://live.example.com/off.flv',
    })
    await vi.waitFor(() => {
      expect(offlineEl.getAttribute('data-vebk-video-status')).toBe('offline')
    })
    offCleanup?.()
  })

  it('createWebRtcVideoAdapter negotiates SDP, binds remote MediaStream, reconnects on ICE fail, and cleans up', async () => {
    vi.useFakeTimers()
    try {
      const peers: PeerConnectionLike[] = []
      const closeSpy = vi.fn()

      class MockPeerConnection implements PeerConnectionLike {
        connectionState = 'new'
        ontrack: ((event: { streams?: MediaStream[] }) => void) | null = null
        onconnectionstatechange: (() => void) | null = null
        addTransceiver = vi.fn()
        createOffer = vi.fn(async () => ({ type: 'offer', sdp: 'v=0-offer' }))
        setLocalDescription = vi.fn(async () => {})
        setRemoteDescription = vi.fn(async () => {})
        close = closeSpy
        constructor() {
          peers.push(this)
        }
      }

      const negotiateSpy = vi.fn(async () => 'v=0-answer')
      const adapter = createWebRtcVideoAdapter({
        PeerConnection: MockPeerConnection,
        negotiate: negotiateSpy,
        reconnect: { baseDelayMs: 80, maxRetries: 2 },
      })

      const videoEl = document.createElement('video')
      const loadSpy = vi.spyOn(videoEl, 'load').mockImplementation(() => {})
      const cleanup = adapter.attach(videoEl, {
        id: 'cam-rtc',
        title: 'WebRTC Cam',
        url: 'webrtc://rtc.example.com/live/cam3',
      })

      for (let i = 0; i < 6; i++) await Promise.resolve()
      expect(negotiateSpy).toHaveBeenCalledTimes(1)
      const trackStopSpy = vi.fn()
      const fakeStream = new MediaStream()
      ;(fakeStream as unknown as { getTracks: () => Array<{ stop: () => void }> }).getTracks = () => [
        { stop: trackStopSpy },
      ]
      peers[0].ontrack?.({ streams: [fakeStream] })
      expect(videoEl.srcObject).toBe(fakeStream)

      peers[0].connectionState = 'connected'
      peers[0].onconnectionstatechange?.()
      expect(videoEl.getAttribute('data-vebk-video-status')).toBe('playing')

      // ICE failure triggers backoff reconnect and stops previous MediaStream tracks
      peers[0].connectionState = 'failed'
      peers[0].onconnectionstatechange?.()
      expect(videoEl.getAttribute('data-vebk-video-status')).toBe('reconnecting')

      await vi.advanceTimersByTimeAsync(100)
      for (let i = 0; i < 6; i++) await Promise.resolve()
      expect(negotiateSpy).toHaveBeenCalledTimes(2)
      expect(trackStopSpy).toHaveBeenCalled()

      cleanup?.()
      expect(closeSpy).toHaveBeenCalled()
      expect(videoEl.srcObject).toBeNull()
      expect(loadSpy).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('createAutoVideoAdapter routes mixed HLS / FLV / WebRTC / native streams inside ScreenVideoWall', async () => {
    const hlsAttach = vi.fn()
    const flvCreate = vi.fn(() => ({
      attachMediaElement: vi.fn(),
      load: vi.fn(),
      play: vi.fn(() => Promise.resolve()),
      destroy: vi.fn(),
    }))
    const rtcNegotiate = vi.fn(async () => 'v=0-ans')

    class MockHls {
      static isSupported = () => true
      loadSource = vi.fn()
      attachMedia = hlsAttach
      on = vi.fn()
      destroy = vi.fn()
    }
    class MockPc implements PeerConnectionLike {
      ontrack = null
      onconnectionstatechange = null
      createOffer = vi.fn(async () => ({ type: 'offer', sdp: 'v=0' }))
      setLocalDescription = vi.fn(async () => {})
      setRemoteDescription = vi.fn(async () => {})
      close = vi.fn()
    }

    const autoAdapter = createAutoVideoAdapter({
      hls: { Hls: MockHls as unknown as HlsConstructorLike },
      flv: { flvjs: { isSupported: () => true, createPlayer: flvCreate } },
      webrtc: { PeerConnection: MockPc, negotiate: rtcNegotiate },
    })

    const wrapper = mount(ScreenVideoWall, {
      props: {
        layout: 4,
        adapter: autoAdapter,
        streams: [
          { id: 'c1', title: 'CAM-HLS', url: 'https://live.example.com/1.m3u8', status: 'online' },
          { id: 'c2', title: 'CAM-FLV', url: 'https://live.example.com/2.flv', status: 'online' },
          { id: 'c3', title: 'CAM-RTC', url: 'webrtc://rtc.example.com/3', status: 'online' },
          { id: 'c4', title: 'CAM-MP4', url: 'https://cdn.example.com/4.mp4', status: 'online' },
        ],
      },
    })

    await nextTick()
    await vi.waitFor(() => {
      expect(hlsAttach).toHaveBeenCalledTimes(1)
      expect(flvCreate).toHaveBeenCalledTimes(1)
      expect(rtcNegotiate).toHaveBeenCalledTimes(1)
    })

    const videos = wrapper.findAll('video')
    expect(videos).toHaveLength(4)
    expect(videos[3].attributes('data-vebk-video-protocol')).toBe('native')
    wrapper.unmount()
  })
})
