import type {
  Projected3dHotspot,
  Resolved3dTheme,
  Screen3dHotspot,
  Screen3dLinkageLike,
  Screen3dScaleContextLike,
  ThreeCameraLike,
  ThreeModuleLike,
  Vec3Tuple,
} from './types'

export function resolveInverseScale(scale?: Screen3dScaleContextLike): number {
  if (!scale) return 1
  const sx = typeof scale.scaleX === 'number' ? scale.scaleX : scale.scaleX?.value ?? 1
  const sy = typeof scale.scaleY === 'number' ? scale.scaleY : scale.scaleY?.value ?? 1
  const minScale = Math.min(sx || 1, sy || 1)
  if (!Number.isFinite(minScale) || minScale <= 0) return 1
  return Number(Math.min(2.5, Math.max(0.5, 1 / minScale)).toFixed(3))
}

function fallbackProjectPoint(
  pos: Vec3Tuple,
  cameraPosition: Vec3Tuple,
  cameraTarget: Vec3Tuple,
  fovDeg: number,
  aspect: number,
): { x: number; y: number; z: number } {
  // Simple right-handed pinhole camera projection for offline/mock cameras
  const fx = cameraTarget[0] - cameraPosition[0]
  const fy = cameraTarget[1] - cameraPosition[1]
  const fz = cameraTarget[2] - cameraPosition[2]
  const fLen = Math.hypot(fx, fy, fz) || 1
  const fwd: Vec3Tuple = [fx / fLen, fy / fLen, fz / fLen]

  // right = normalize(fwd x up(0,1,0))
  let rx = -fwd[2]
  const ry = 0
  let rz = fwd[0]
  const rLen = Math.hypot(rx, ry, rz) || 1
  rx /= rLen
  rz /= rLen

  // up = right x fwd
  const ux = ry * fwd[2] - rz * fwd[1]
  const uy = rz * fwd[0] - rx * fwd[2]
  const uz = rx * fwd[1] - ry * fwd[0]

  const dx = pos[0] - cameraPosition[0]
  const dy = pos[1] - cameraPosition[1]
  const dz = pos[2] - cameraPosition[2]

  const camX = dx * rx + dy * ry + dz * rz
  const camY = dx * ux + dy * uy + dz * uz
  const camZ = dx * fwd[0] + dy * fwd[1] + dz * fwd[2]

  if (camZ <= 0.05) {
    return { x: 0, y: 0, z: 2 }
  }

  const tanHalfFov = Math.tan(((fovDeg || 45) * Math.PI) / 360)
  const ndcX = camX / (camZ * tanHalfFov * (aspect || 16 / 9))
  const ndcY = camY / (camZ * tanHalfFov)
  // Normalize depth monotonically into (-1, 1) for front points
  const ndcZ = (camZ - 1) / (camZ + 1)
  return { x: ndcX, y: ndcY, z: ndcZ }
}

export interface ProjectHotspotsOptions {
  camera?: ThreeCameraLike | null
  three?: ThreeModuleLike | null
  cameraPosition?: Vec3Tuple
  cameraTarget?: Vec3Tuple
  fov?: number
  viewportWidth: number
  viewportHeight: number
  scale?: Screen3dScaleContextLike
}

export function project3dHotspots(
  hotspots: Screen3dHotspot[],
  options: ProjectHotspotsOptions,
): Projected3dHotspot[] {
  const width = Math.max(1, options.viewportWidth || 1)
  const height = Math.max(1, options.viewportHeight || 1)
  const aspect = width / height
  const inverseScale = resolveInverseScale(options.scale)
  const camPos: Vec3Tuple = options.cameraPosition ?? [0, 12, 24]
  const camTarget: Vec3Tuple = options.cameraTarget ?? [0, 0, 0]
  const fov = options.fov ?? options.camera?.fov ?? 45

  return hotspots.map((hotspot) => {
    let ndc: { x: number; y: number; z: number }

    if (options.camera && typeof options.camera.projectPoint === 'function') {
      ndc = options.camera.projectPoint(hotspot.position)
    } else if (options.camera && options.three?.Vector3) {
      const vec = new options.three.Vector3(
        hotspot.position[0],
        hotspot.position[1],
        hotspot.position[2],
      )
      if (typeof vec.project === 'function') {
        vec.project(options.camera)
        ndc = { x: vec.x, y: vec.y, z: vec.z }
      } else {
        ndc = fallbackProjectPoint(hotspot.position, camPos, camTarget, fov, aspect)
      }
    } else {
      ndc = fallbackProjectPoint(hotspot.position, camPos, camTarget, fov, aspect)
    }

    const percentX = (ndc.x * 0.5 + 0.5) * 100
    const percentY = (-ndc.y * 0.5 + 0.5) * 100
    const visible =
      Number.isFinite(ndc.x) &&
      Number.isFinite(ndc.y) &&
      Number.isFinite(ndc.z) &&
      ndc.z >= -1 &&
      ndc.z <= 1 &&
      percentX >= -5 &&
      percentX <= 105 &&
      percentY >= -5 &&
      percentY <= 105

    return {
      hotspot,
      x: Number(((percentX / 100) * width).toFixed(2)),
      y: Number(((percentY / 100) * height).toFixed(2)),
      percentX: Number(percentX.toFixed(2)),
      percentY: Number(percentY.toFixed(2)),
      depth: Number(ndc.z.toFixed(4)),
      visible,
      inverseScale,
    }
  })
}

export interface HotspotOverlayController {
  render: (items: Projected3dHotspot[], theme: Resolved3dTheme) => void
  dispose: () => void
  element: HTMLElement
}

export interface HotspotOverlayOptions {
  linkage?: Screen3dLinkageLike
  linkageDimension?: string
  sourceId?: string
  onSelect?: (hotspot: Screen3dHotspot) => void
}

function resolveSeverityColor(severity: Screen3dHotspot['severity'], theme: Resolved3dTheme): string {
  if (severity === 'danger') return theme.danger
  if (severity === 'warning') return theme.warning
  if (severity === 'success') return theme.success
  return theme.accent
}

export function create3dHotspotOverlay(
  container: HTMLElement,
  options: HotspotOverlayOptions = {},
): HotspotOverlayController {
  const layer = container.ownerDocument.createElement('div')
  layer.setAttribute('data-screen-3d-hotspots', 'true')
  layer.style.position = 'absolute'
  layer.style.inset = '0'
  layer.style.pointerEvents = 'none'
  layer.style.overflow = 'hidden'
  layer.style.zIndex = '4'
  container.appendChild(layer)

  function render(items: Projected3dHotspot[], theme: Resolved3dTheme) {
    layer.innerHTML = ''
    for (const item of items) {
      if (!item.visible) continue
      const btn = container.ownerDocument.createElement('button')
      btn.type = 'button'
      btn.setAttribute('data-3d-hotspot-id', item.hotspot.id)
      btn.setAttribute('aria-label', `${item.hotspot.label}${item.hotspot.value !== undefined ? `: ${item.hotspot.value}` : ''}`)
      const accent = resolveSeverityColor(item.hotspot.severity, theme)
      btn.style.position = 'absolute'
      btn.style.left = `${item.percentX}%`
      btn.style.top = `${item.percentY}%`
      btn.style.transform = `translate(-50%, -50%) scale(${item.inverseScale})`
      btn.style.pointerEvents = 'auto'
      btn.style.display = 'inline-flex'
      btn.style.alignItems = 'center'
      btn.style.gap = '6px'
      btn.style.padding = '4px 10px'
      btn.style.borderRadius = '999px'
      btn.style.border = `1px solid ${accent}`
      btn.style.background = theme.surface
      btn.style.color = theme.text
      btn.style.fontSize = '12px'
      btn.style.cursor = 'pointer'
      btn.style.whiteSpace = 'nowrap'

      const dot = container.ownerDocument.createElement('span')
      dot.style.width = '7px'
      dot.style.height = '7px'
      dot.style.borderRadius = '50%'
      dot.style.background = accent

      const labelSpan = container.ownerDocument.createElement('span')
      labelSpan.textContent = item.hotspot.label

      btn.appendChild(dot)
      btn.appendChild(labelSpan)

      if (item.hotspot.value !== undefined && item.hotspot.value !== '') {
        const valSpan = container.ownerDocument.createElement('strong')
        valSpan.style.color = accent
        valSpan.textContent = String(item.hotspot.value)
        btn.appendChild(valSpan)
      }

      btn.addEventListener('click', () => {
        options.onSelect?.(item.hotspot)
        if (options.linkageDimension && options.linkage?.emitDrill) {
          options.linkage.emitDrill({
            sourceId: options.sourceId ?? 'screen-3d',
            dimension: options.linkageDimension,
            value: item.hotspot.id,
            label: item.hotspot.label,
            meta: item.hotspot.meta,
          })
        }
      })

      layer.appendChild(btn)
    }
  }

  function dispose() {
    layer.innerHTML = ''
    layer.parentNode?.removeChild(layer)
  }

  return {
    render,
    dispose,
    element: layer,
  }
}
