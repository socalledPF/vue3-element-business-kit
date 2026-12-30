import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { ScreenContainer, ScreenMapStage } from '@vebk/screen'
import {
  createOffline3dStageAdapter,
  createStreamDebugger,
  createThreeStageAdapter,
  detectWebGLSupport,
  disposeThreeResources,
  mountStreamDebuggerOverlay,
  project3dHotspots,
  resolve3dThemeTokens,
  resolveInverseScale,
  version,
} from '../index'
import type { Screen3dHotspot, Screen3dStageContext, ThreeModuleLike } from '../index'

function createMockThree(): {
  mod: ThreeModuleLike
  spies: {
    render: ReturnType<typeof vi.fn>
    setSize: ReturnType<typeof vi.fn>
    disposeRenderer: ReturnType<typeof vi.fn>
    forceContextLoss: ReturnType<typeof vi.fn>
    disposeGeo: ReturnType<typeof vi.fn>
    disposeMat: ReturnType<typeof vi.fn>
    disposeTex: ReturnType<typeof vi.fn>
    lookAt: ReturnType<typeof vi.fn>
  }
} {
  const render = vi.fn()
  const setSize = vi.fn()
  const disposeRenderer = vi.fn()
  const forceContextLoss = vi.fn()
  const disposeGeo = vi.fn()
  const disposeMat = vi.fn()
  const disposeTex = vi.fn()
  const lookAt = vi.fn()

  class MockScene {
    children: any[] = []
    add(...items: any[]) {
      this.children.push(...items)
    }
    traverse(cb: (o: any) => void) {
      cb(this)
      for (const c of this.children) cb(c)
    }
    clear() {
      this.children = []
    }
  }

  class MockCamera {
    fov: number
    aspect: number
    position = {
      x: 0,
      y: 0,
      z: 0,
      set(x: number, y: number, z: number) {
        this.x = x
        this.y = y
        this.z = z
      },
    }
    constructor(fov = 45, aspect = 16 / 9) {
      this.fov = fov
      this.aspect = aspect
    }
    lookAt = lookAt
    updateProjectionMatrix = vi.fn()
  }

  class MockVector3 {
    constructor(
      public x = 0,
      public y = 0,
      public z = 0,
    ) {}
    project() {
      // Deterministic NDC projection mapping (-10..10) to (-0.5..0.5)
      this.x = this.x / 20
      this.y = this.y / 20
      this.z = this.z > 50 ? 1.5 : 0.2
      return this
    }
  }

  class MockRenderer {
    domElement = document.createElement('canvas')
    setPixelRatio = vi.fn()
    setSize = setSize
    setClearColor = vi.fn()
    render = render
    dispose = disposeRenderer
    forceContextLoss = forceContextLoss
  }

  const mod: ThreeModuleLike = {
    Scene: MockScene as any,
    PerspectiveCamera: MockCamera as any,
    WebGLRenderer: MockRenderer as any,
    Vector3: MockVector3 as any,
    AmbientLight: class {} as any,
    GridHelper: class {
      geometry = { dispose: disposeGeo }
      material = {
        map: { isTexture: true, dispose: disposeTex },
        normalMap: { isTexture: true, dispose: disposeTex },
        dispose: disposeMat,
      }
    } as any,
  }

  return {
    mod,
    spies: {
      render,
      setSize,
      disposeRenderer,
      forceContextLoss,
      disposeGeo,
      disposeMat,
      disposeTex,
      lookAt,
    },
  }
}

function createStageCtx(emitDrill = vi.fn()): Screen3dStageContext {
  return {
    scale: { scaleX: { value: 0.5 }, scaleY: { value: 0.5 } },
    theme: {
      key: 'cyber-dark',
      isDark: true,
      tokens: {
        '--vebk-screen-bg': '#050b18',
        '--vebk-screen-accent': '#00e5ff',
        '--vebk-screen-text': '#e6f1ff',
      },
    },
    linkage: { emitDrill },
  }
}

describe('@vebk/screen-3d digital-twin adapter, WebGL disposal & stream debugger', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('disposes all Three.js geometries, multi-materials, textures, and WebGL renderer without leaks', () => {
    expect(version).toBe('1.0.0')

    const geoDispose = vi.fn()
    const matDisposeA = vi.fn()
    const matDisposeB = vi.fn()
    const texDispose1 = vi.fn()
    const texDispose2 = vi.fn()
    const rendererDispose = vi.fn()
    const forceLoss = vi.fn()

    const sharedGeo = { dispose: geoDispose }
    const sharedTex = { isTexture: true, dispose: texDispose1 }
    const scene = {
      children: [
        {
          geometry: sharedGeo,
          material: [
            { map: sharedTex, roughnessMap: { isTexture: true, dispose: texDispose2 }, dispose: matDisposeA },
            { map: sharedTex, dispose: matDisposeB },
          ],
        },
        // Duplicate geometry reference must be disposed only once
        { geometry: sharedGeo },
      ],
      clear: vi.fn(),
    }

    const canvas = document.createElement('canvas')
    document.body.appendChild(canvas)

    const stats = disposeThreeResources(scene, {
      domElement: canvas,
      dispose: rendererDispose,
      forceContextLoss: forceLoss,
    })

    expect(stats).toEqual({
      geometries: 1,
      materials: 2,
      textures: 2,
      rendererDisposed: true,
    })
    expect(geoDispose).toHaveBeenCalledTimes(1)
    expect(matDisposeA).toHaveBeenCalledTimes(1)
    expect(matDisposeB).toHaveBeenCalledTimes(1)
    expect(texDispose1).toHaveBeenCalledTimes(1)
    expect(texDispose2).toHaveBeenCalledTimes(1)
    expect(rendererDispose).toHaveBeenCalledTimes(1)
    expect(forceLoss).toHaveBeenCalledTimes(1)
    expect(canvas.parentNode).toBeNull()
  })

  it('projects 3D hotspots to anti-scaled 2D coordinates, clips out-of-frustum points, and handles theme tokens', () => {
    expect(resolveInverseScale({ scaleX: { value: 0.5 }, scaleY: { value: 0.5 } })).toBe(2)
    expect(resolve3dThemeTokens({ isDark: false }).accent).toBe('#2563eb')

    const hotspots: Screen3dHotspot[] = [
      { id: 'h-center', label: '主变电站', position: [0, 0, 0], value: '620 kW', severity: 'success' },
      { id: 'h-behind', label: '背面裁剪点', position: [0, 0, 999], severity: 'warning' },
    ]
    const projected = project3dHotspots(hotspots, {
      cameraPosition: [0, 10, 20],
      cameraTarget: [0, 0, 0],
      fov: 45,
      viewportWidth: 1000,
      viewportHeight: 500,
      scale: { scaleX: { value: 0.5 }, scaleY: { value: 0.5 } },
    })

    expect(projected[0].visible).toBe(true)
    expect(projected[0].inverseScale).toBe(2)
    expect(projected[0].percentX).toBeCloseTo(50, 1)
    expect(projected[1].visible).toBe(false)
  })

  it('mounts Three.js stage adapter inside WebGL-capable environment, switches camera presets, emits hotspot drill, and disposes cleanly', async () => {
    // Stub canvas WebGL context probe to simulate WebGL-capable GPU
    const origGetContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = vi.fn((type: string) => {
      if (type === 'webgl2' || type === 'webgl') {
        return { getExtension: vi.fn(() => ({ loseContext: vi.fn() })) } as any
      }
      return null
    })

    try {
      expect(detectWebGLSupport()).toBe(true)
      const { mod, spies } = createMockThree()
      const emitDrill = vi.fn()
      const onSelect = vi.fn()
      const onDispose = vi.fn()

      const adapter = createThreeStageAdapter({
        three: mod,
        linkageDimension: 'building',
        sourceId: 'twin-3d',
        onSelectHotspot: onSelect,
        onDispose,
        hotspots: [
          { id: 'b-1', label: 'A 栋主控楼', position: [2, 2, 0], value: '正常', severity: 'success' },
          { id: 'b-far', label: '超出视锥', position: [0, 0, 100] },
        ],
      })

      const host = document.createElement('div')
      document.body.appendChild(host)
      const ctx = createStageCtx(emitDrill)

      await adapter.mount(host, ctx)
      expect(adapter.isFallbackMode?.()).toBe(false)
      expect(host.querySelector('[data-screen-3d-canvas]')).not.toBeNull()
      expect(spies.render).toHaveBeenCalledTimes(1)

      // Anti-scaled hotspot button renders and triggers drill linkage
      const hotspotBtn = host.querySelector('[data-3d-hotspot-id="b-1"]') as HTMLButtonElement
      expect(hotspotBtn).not.toBeNull()
      expect(hotspotBtn.style.transform).toContain('scale(2)')
      expect(host.querySelector('[data-3d-hotspot-id="b-far"]')).toBeNull()
      hotspotBtn.click()
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(emitDrill).toHaveBeenCalledWith(
        expect.objectContaining({ sourceId: 'twin-3d', dimension: 'building', value: 'b-1' }),
      )

      // Camera preset switch updates camera & re-renders
      expect(adapter.setCameraPreset?.('closeup')).toBe(true)
      expect(adapter.setCameraPreset?.('unknown')).toBe(false)
      expect(spies.lookAt).toHaveBeenCalled()

      // Resize & update work smoothly
      adapter.resize?.()
      expect(spies.setSize).toHaveBeenCalled()
      adapter.update?.(
        {
          activeCameraId: 'north',
          hotspots: [{ id: 'b-2', label: 'B 栋智算中心', position: [-2, 1, 0], severity: 'warning' }],
        },
        ctx,
      )
      expect(host.querySelector('[data-3d-hotspot-id="b-2"]')).not.toBeNull()

      // Dispose frees Geometry, Material, Textures & WebGLRenderer
      adapter.dispose?.()
      expect(spies.disposeGeo).toHaveBeenCalledTimes(1)
      expect(spies.disposeMat).toHaveBeenCalledTimes(1)
      expect(spies.disposeTex).toHaveBeenCalledTimes(2)
      expect(spies.disposeRenderer).toHaveBeenCalledTimes(1)
      expect(spies.forceContextLoss).toHaveBeenCalledTimes(1)
      expect(onDispose).toHaveBeenCalledWith(
        expect.objectContaining({ geometries: 1, materials: 1, textures: 2, rendererDisposed: true }),
      )
    } finally {
      HTMLCanvasElement.prototype.getContext = origGetContext
    }
  })

  it('gracefully falls back to static isometric SVG 3D stage inside ScreenMapStage when WebGL is unavailable', async () => {
    // Happy-dom has no WebGL context by default -> detectWebGLSupport() returns false
    expect(detectWebGLSupport()).toBe(false)

    const adapter = createOffline3dStageAdapter({
      fallbackTitle: '智慧园区 3D 孪生',
      hotspots: [{ id: 'gate', label: '南门主通道', position: [0, 0, 0], value: 'ONLINE' }],
    })

    const wrapper = mount(ScreenContainer, {
      props: { mode: 'responsive', theme: 'cyber-dark', height: 520 },
      slots: {
        default: () =>
          h(ScreenMapStage, {
            title: '3D 孪生舞台',
            adapter: adapter as any,
            height: 360,
            data: {
              hotspots: [
                { id: 'tower-1', label: '1# 冷却塔', position: [1, 1, 0], value: '42°C', severity: 'warning' },
              ],
            },
          }),
      },
    })

    await vi.waitFor(() =>
      expect(wrapper.find('[data-screen-3d-fallback]').exists()).toBe(true),
    )
    expect(adapter.isFallbackMode?.()).toBe(true)
    expect(wrapper.find('[data-3d-hotspot-id="tower-1"]').exists()).toBe(true)
    expect(wrapper.find('[data-screen-3d-cameras]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('createStreamDebugger detects sequence gaps, backfills missed frames, simulates disconnect, replays at speed, and mounts dev overlay cleanly', async () => {
    vi.useFakeTimers()

    interface TelemetryMsg {
      seq: number
      temp: number
    }

    const received: TelemetryMsg[] = []
    const statuses: boolean[] = []
    const fetchGap = vi.fn(async (fromSeq: number, toSeq: number) => {
      const missed: TelemetryMsg[] = []
      for (let s = fromSeq; s <= toSeq; s++) {
        missed.push({ seq: s, temp: 20 + s })
      }
      return missed
    })

    const dbg = createStreamDebugger<TelemetryMsg>({
      maxFrames: 100,
      getSeq: (m) => m.seq,
      fetchGap,
    })

    let pushUpstream!: (msg: TelemetryMsg) => void
    let pushStatus!: (ok: boolean) => void
    const unsubUpstream = vi.fn()

    const wrapped = dbg.wrapSubscribe((onMsg, onStatus) => {
      pushUpstream = onMsg
      pushStatus = onStatus
      return unsubUpstream
    })

    const unsub = wrapped(
      (m) => received.push(m),
      (ok) => statuses.push(ok),
    )

    pushStatus(true)
    pushUpstream({ seq: 1, temp: 21 })
    await Promise.resolve()

    // Sequence jump 1 -> 4 triggers automatic gap backfill for [2, 3]
    pushUpstream({ seq: 4, temp: 24 })
    await vi.waitFor(() => expect(received.map((m) => m.seq)).toEqual([1, 2, 3, 4]))
    expect(fetchGap).toHaveBeenCalledWith(2, 3)
    expect(dbg.getStats().gapCount).toBe(1)
    expect(dbg.getStats().backfilledFrames).toBe(2)

    // Simulate disconnect drops live messages until reconnect
    dbg.simulateDisconnect()
    expect(statuses.at(-1)).toBe(false)
    pushUpstream({ seq: 5, temp: 25 })
    await Promise.resolve()
    expect(received).toHaveLength(4)

    dbg.simulateReconnect()
    expect(statuses.at(-1)).toBe(true)

    // Replay buffered frames at 4x speed
    const replayedSeqs: number[] = []
    const onComplete = vi.fn()
    dbg.replay({
      speed: 4,
      baseIntervalMs: 80,
      onFrame: (frame) => replayedSeqs.push(frame.payload.seq),
      onComplete,
    })
    await vi.advanceTimersByTimeAsync(500)
    expect(replayedSeqs).toEqual([1, 2, 3, 4])
    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(dbg.exportFramesJson()).toContain('"backfilledFrames": 2')

    // Mount and interact with isolated dev overlay inside container
    const host = document.createElement('div')
    document.body.appendChild(host)
    const overlay = mountStreamDebuggerOverlay(host, dbg, { title: 'WS 调试器' })
    expect(host.querySelector('[data-screen-stream-debugger]')?.textContent).toContain('Frames: 4')
    ;(host.querySelector('[data-stream-debug-action="clear"]') as HTMLButtonElement).click()
    expect(dbg.getStats().frameCount).toBe(0)
    overlay.dispose()
    expect(host.querySelector('[data-screen-stream-debugger]')).toBeNull()

    unsub()
    expect(unsubUpstream).toHaveBeenCalledTimes(1)
    dbg.dispose()
  })
})
