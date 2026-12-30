import { detectWebGLSupport, disposeThreeResources, type ThreeDisposalStats } from './disposal'
import {
  create3dHotspotOverlay,
  project3dHotspots,
  type HotspotOverlayController,
} from './hotspots'
import {
  normalize3dStageData,
  resolve3dThemeTokens,
  type Projected3dHotspot,
  type Resolved3dTheme,
  type Screen3dCameraPreset,
  type Screen3dHotspot,
  type Screen3dStageAdapter,
  type Screen3dStageContext,
  type Screen3dStageData,
  type ThreeCameraLike,
  type ThreeModuleLike,
  type ThreeObject3DLike,
  type ThreeRendererLike,
} from './types'

export interface ThreeSceneBuildContext {
  three: ThreeModuleLike
  scene: ThreeObject3DLike
  camera: ThreeCameraLike
  renderer: ThreeRendererLike
  theme: Resolved3dTheme
  stage: Screen3dStageContext
}

export interface ThreeStageAdapterOptions {
  /** Optional injected Three.js namespace (avoids hard runtime dependency) */
  three?: ThreeModuleLike
  /** Optional async Three.js loader, e.g. `() => import('three')` */
  loadThree?: () => Promise<ThreeModuleLike>
  /** Named camera presets exposed as interactive view switcher pills */
  cameraPresets?: Screen3dCameraPreset[]
  /** Initial active camera preset id */
  initialCameraId?: string
  /** Initial 3D hotspots */
  hotspots?: Screen3dHotspot[]
  /** Custom scene construction callback when WebGL + Three.js are active */
  onBuildScene?: (ctx: ThreeSceneBuildContext) => void
  /** Callback when user clicks a projected 3D hotspot */
  onSelectHotspot?: (hotspot: Screen3dHotspot) => void
  /** Callback invoked after WebGL resources are disposed on unmount */
  onDispose?: (stats: ThreeDisposalStats) => void
  /** Linkage dimension emitted via ScreenLinkageContext on hotspot click */
  linkageDimension?: string
  sourceId?: string
  /** Show camera preset switcher bar inside the stage (default true when presets > 1) */
  showCameraSwitcher?: boolean
  /** Force static wireframe fallback (useful for low-power mode or deterministic previews) */
  forceFallback?: boolean
  /** Optional fallback title displayed in static wireframe mode */
  fallbackTitle?: string
}

const DEFAULT_CAMERA_PRESETS: Screen3dCameraPreset[] = [
  { id: 'overview', label: '全景俯瞰', position: [0, 14, 24], target: [0, 0, 0], fov: 45 },
  { id: 'north', label: '北翼视角', position: [14, 9, 16], target: [0, 1, 0], fov: 45 },
  { id: 'closeup', label: '核心机房', position: [6, 5, 10], target: [0, 1, 0], fov: 40 },
]

function buildWireframeFallbackSvg(theme: Resolved3dTheme, title: string, activeCamLabel: string): string {
  const safeTitle = title.replace(/[<>&"]/g, '')
  const safeCam = activeCamLabel.replace(/[<>&"]/g, '')
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block;">`,
    `<rect width="800" height="450" fill="${theme.background}" />`,
    `<g stroke="${theme.gridLine}" stroke-width="1" fill="none">`,
    `<polygon points="400,90 710,225 400,360 90,225" />`,
    `<polygon points="400,135 620,225 400,315 180,225" />`,
    `<line x1="245" y1="158" x2="555" y2="292" />`,
    `<line x1="555" y1="158" x2="245" y2="292" />`,
    `</g>`,
    `<g stroke="${theme.accent}" stroke-width="1.5" fill="none" opacity="0.72">`,
    `<polygon points="400,145 480,180 480,245 400,280 320,245 320,180" />`,
    `<line x1="400" y1="145" x2="400" y2="280" />`,
    `<line x1="320" y1="180" x2="400" y2="215" />`,
    `<line x1="480" y1="180" x2="400" y2="215" />`,
    `</g>`,
    `<text x="20" y="32" fill="${theme.textMuted}" font-family="sans-serif" font-size="13">${safeTitle} | ${safeCam} (Static 3D Fallback)</text>`,
    `</svg>`,
  ].join('')
}

export function createThreeStageAdapter(
  options: ThreeStageAdapterOptions = {},
): Screen3dStageAdapter {
  const presets = options.cameraPresets?.length ? options.cameraPresets : DEFAULT_CAMERA_PRESETS
  let activePreset: Screen3dCameraPreset =
    presets.find((p) => p.id === options.initialCameraId) ?? presets[0]

  let containerEl: HTMLElement | null = null
  let stageCtx: Screen3dStageContext | null = null
  let threeMod: ThreeModuleLike | null = options.three ?? null
  let scene: ThreeObject3DLike | null = null
  let camera: ThreeCameraLike | null = null
  let renderer: ThreeRendererLike | null = null
  let hotspotOverlay: HotspotOverlayController | null = null
  let fallbackWrap: HTMLElement | null = null
  let cameraBarEl: HTMLElement | null = null
  let fallbackMode = false
  let disposed = false
  let currentHotspots: Screen3dHotspot[] = options.hotspots ? [...options.hotspots] : []
  let latestProjected: Projected3dHotspot[] = []

  function getViewportSize(): { width: number; height: number } {
    if (!containerEl) return { width: 800, height: 450 }
    const rect =
      typeof containerEl.getBoundingClientRect === 'function'
        ? containerEl.getBoundingClientRect()
        : null
    return {
      width: Math.max(1, Math.round(rect?.width || containerEl.clientWidth || 800)),
      height: Math.max(1, Math.round(rect?.height || containerEl.clientHeight || 450)),
    }
  }

  function applyCameraPresetToCamera(preset: Screen3dCameraPreset) {
    if (!camera) return
    if (camera.position?.set) {
      camera.position.set(preset.position[0], preset.position[1], preset.position[2])
    } else if (camera.position) {
      camera.position.x = preset.position[0]
      camera.position.y = preset.position[1]
      camera.position.z = preset.position[2]
    }
    if (typeof preset.fov === 'number' && typeof camera.fov === 'number') {
      camera.fov = preset.fov
    }
    camera.lookAt?.(preset.target[0], preset.target[1], preset.target[2])
    camera.updateProjectionMatrix?.()
  }

  function renderFrame() {
    if (disposed || !containerEl || !stageCtx) return
    const theme = resolve3dThemeTokens(stageCtx.theme)
    const { width, height } = getViewportSize()

    if (!fallbackMode && renderer && scene && camera) {
      renderer.setClearColor?.(theme.background, 1)
      renderer.render?.(scene, camera)
    } else if (fallbackWrap) {
      fallbackWrap.innerHTML = buildWireframeFallbackSvg(
        theme,
        options.fallbackTitle ?? '3D 数字孪生舞台',
        activePreset.label,
      )
    }

    latestProjected = project3dHotspots(currentHotspots, {
      camera,
      three: threeMod,
      cameraPosition: activePreset.position,
      cameraTarget: activePreset.target,
      fov: activePreset.fov ?? 45,
      viewportWidth: width,
      viewportHeight: height,
      scale: stageCtx.scale,
    })

    hotspotOverlay?.render(latestProjected, theme)
    updateCameraBarStyles(theme)
  }

  function updateCameraBarStyles(theme: Resolved3dTheme) {
    if (!cameraBarEl) return
    const buttons = cameraBarEl.querySelectorAll('button[data-3d-camera-id]')
    buttons.forEach((el) => {
      const btn = el as HTMLButtonElement
      const isActive = btn.getAttribute('data-3d-camera-id') === activePreset.id
      btn.style.borderColor = isActive ? theme.accent : theme.gridLine
      btn.style.color = isActive ? theme.accent : theme.textMuted
      btn.style.background = theme.surface
      btn.setAttribute('aria-pressed', String(isActive))
    })
  }

  function mountCameraBar(container: HTMLElement, theme: Resolved3dTheme) {
    const show = options.showCameraSwitcher ?? presets.length > 1
    if (!show || presets.length <= 1) return

    const bar = container.ownerDocument.createElement('div')
    bar.setAttribute('data-screen-3d-cameras', 'true')
    bar.style.position = 'absolute'
    bar.style.left = '12px'
    bar.style.bottom = '12px'
    bar.style.zIndex = '5'
    bar.style.display = 'flex'
    bar.style.flexWrap = 'wrap'
    bar.style.gap = '6px'

    for (const preset of presets) {
      const btn = container.ownerDocument.createElement('button')
      btn.type = 'button'
      btn.textContent = preset.label
      btn.setAttribute('data-3d-camera-id', preset.id)
      btn.style.padding = '4px 10px'
      btn.style.borderRadius = '4px'
      btn.style.border = `1px solid ${theme.gridLine}`
      btn.style.fontSize = '12px'
      btn.style.cursor = 'pointer'
      btn.addEventListener('click', () => {
        setCameraPreset(preset.id)
      })
      bar.appendChild(btn)
    }

    container.appendChild(bar)
    cameraBarEl = bar
  }

  function setCameraPreset(presetId: string): boolean {
    const next = presets.find((p) => p.id === presetId)
    if (!next) return false
    activePreset = next
    applyCameraPresetToCamera(next)
    renderFrame()
    return true
  }

  async function mount(container: HTMLElement, ctx: Screen3dStageContext): Promise<void> {
    if (typeof document === 'undefined') return
    disposed = false
    containerEl = container
    stageCtx = ctx

    if (getComputedStyleSafe(container) === 'static') {
      container.style.position = 'relative'
    }

    const theme = resolve3dThemeTokens(ctx.theme)
    const { width, height } = getViewportSize()

    const canUseWebGL = !options.forceFallback && detectWebGLSupport(container.ownerDocument)
    if (canUseWebGL && !threeMod && typeof options.loadThree === 'function') {
      try {
        threeMod = await options.loadThree()
      } catch {
        threeMod = null
      }
    }

    if (disposed) return

    if (canUseWebGL && threeMod) {
      try {
        fallbackMode = false
        scene = new threeMod.Scene()
        camera = new threeMod.PerspectiveCamera(
          activePreset.fov ?? 45,
          width / height,
          0.1,
          2000,
        )
        renderer = new threeMod.WebGLRenderer({ antialias: true, alpha: true })
        renderer.setPixelRatio?.(
          typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
        )
        renderer.setSize?.(width, height, false)
        renderer.setClearColor?.(theme.background, 1)

        if (renderer.domElement) {
          renderer.domElement.setAttribute('data-screen-3d-canvas', 'true')
          renderer.domElement.style.width = '100%'
          renderer.domElement.style.height = '100%'
          renderer.domElement.style.display = 'block'
          container.appendChild(renderer.domElement)
        }

        if (threeMod.AmbientLight) {
          scene.add?.(new threeMod.AmbientLight('#ffffff', 0.8))
        }
        if (threeMod.GridHelper) {
          scene.add?.(new threeMod.GridHelper(32, 16, theme.accent, theme.gridLine))
        }

        applyCameraPresetToCamera(activePreset)
        options.onBuildScene?.({
          three: threeMod,
          scene,
          camera,
          renderer,
          theme,
          stage: ctx,
        })
      } catch {
        disposeThreeResources(scene, renderer)
        scene = null
        camera = null
        renderer = null
        fallbackMode = true
      }
    } else {
      fallbackMode = true
    }

    if (fallbackMode) {
      fallbackWrap = container.ownerDocument.createElement('div')
      fallbackWrap.setAttribute('data-screen-3d-fallback', 'true')
      fallbackWrap.style.position = 'absolute'
      fallbackWrap.style.inset = '0'
      container.appendChild(fallbackWrap)
    }

    hotspotOverlay = create3dHotspotOverlay(container, {
      linkage: ctx.linkage,
      linkageDimension: options.linkageDimension,
      sourceId: options.sourceId,
      onSelect: options.onSelectHotspot,
    })

    mountCameraBar(container, theme)
    renderFrame()
  }

  function update(data: Screen3dStageData | Screen3dHotspot[] | undefined, ctx: Screen3dStageContext) {
    stageCtx = ctx
    const normalized = normalize3dStageData(data)
    if (normalized.hotspots) {
      currentHotspots = normalized.hotspots
    }
    if (normalized.activeCameraId && normalized.activeCameraId !== activePreset.id) {
      const next = presets.find((p) => p.id === normalized.activeCameraId)
      if (next) {
        activePreset = next
        applyCameraPresetToCamera(next)
      }
    }
    renderFrame()
  }

  function resize() {
    if (disposed || !containerEl) return
    const { width, height } = getViewportSize()
    if (camera) {
      camera.aspect = width / height
      camera.updateProjectionMatrix?.()
    }
    renderer?.setSize?.(width, height, false)
    renderFrame()
  }

  function dispose() {
    disposed = true
    const stats = disposeThreeResources(scene, renderer)
    scene = null
    camera = null
    renderer = null
    hotspotOverlay?.dispose()
    hotspotOverlay = null
    fallbackWrap?.parentNode?.removeChild(fallbackWrap)
    fallbackWrap = null
    cameraBarEl?.parentNode?.removeChild(cameraBarEl)
    cameraBarEl = null
    containerEl = null
    latestProjected = []
    options.onDispose?.(stats)
  }

  return {
    mount,
    update,
    resize,
    dispose,
    setCameraPreset,
    getProjectedHotspots: () => [...latestProjected],
    isFallbackMode: () => fallbackMode,
  }
}

function getComputedStyleSafe(el: HTMLElement): string {
  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return el.style.position || 'static'
  }
  try {
    return window.getComputedStyle(el).position || 'static'
  } catch {
    return 'static'
  }
}

/**
 * Convenience alias explicitly forcing the zero-WebGL isometric wireframe digital-twin stage.
 */
export function createOffline3dStageAdapter(
  options: Omit<ThreeStageAdapterOptions, 'forceFallback'> = {},
): Screen3dStageAdapter {
  return createThreeStageAdapter({
    ...options,
    forceFallback: true,
  })
}
