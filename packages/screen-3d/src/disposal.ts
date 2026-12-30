import type {
  ThreeMaterialLike,
  ThreeObject3DLike,
  ThreeRendererLike,
  ThreeTextureLike,
} from './types'

export interface ThreeDisposalStats {
  geometries: number
  materials: number
  textures: number
  rendererDisposed: boolean
}

const TEXTURE_SLOTS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'specularMap',
] as const

export function detectWebGLSupport(doc?: Document | null): boolean {
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : null)
  if (!targetDoc) return false
  try {
    const canvas = targetDoc.createElement('canvas')
    if (!canvas || typeof canvas.getContext !== 'function') return false
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl')
    if (!gl) return false
    try {
      const ext = (gl as WebGLRenderingContext).getExtension?.('WEBGL_lose_context')
      ext?.loseContext?.()
    } catch {
      // Ignore context-loss cleanup failures in headless browsers
    }
    return true
  } catch {
    return false
  }
}

function isDisposableTexture(val: unknown): val is ThreeTextureLike {
  if (!val || typeof val !== 'object') return false
  const candidate = val as ThreeTextureLike
  return typeof candidate.dispose === 'function' && (candidate.isTexture === true || 'image' in candidate || 'source' in candidate || 'uuid' in candidate || true)
}

function disposeMaterial(
  material: ThreeMaterialLike,
  seenMaterials: Set<object>,
  seenTextures: Set<object>,
  stats: ThreeDisposalStats,
): void {
  if (!material || typeof material !== 'object' || seenMaterials.has(material)) return
  seenMaterials.add(material)

  for (const slot of TEXTURE_SLOTS) {
    const tex = material[slot]
    if (tex && typeof tex === 'object' && !seenTextures.has(tex) && isDisposableTexture(tex)) {
      seenTextures.add(tex)
      try {
        tex.dispose?.()
        stats.textures += 1
      } catch {
        // Isolate individual texture disposal errors
      }
    }
  }

  if (typeof material.dispose === 'function') {
    try {
      material.dispose()
      stats.materials += 1
    } catch {
      // Isolate material disposal errors
    }
  }
}

function walkSceneGraph(
  root: ThreeObject3DLike,
  visit: (node: ThreeObject3DLike) => void,
  visited = new WeakSet<object>(),
): void {
  if (!root || typeof root !== 'object' || visited.has(root)) return
  if (typeof root.traverse === 'function') {
    root.traverse((obj) => {
      if (obj && typeof obj === 'object' && !visited.has(obj)) {
        visited.add(obj)
        visit(obj)
      }
    })
    return
  }
  visited.add(root)
  visit(root)
  if (Array.isArray(root.children)) {
    for (const child of root.children) {
      walkSceneGraph(child, visit, visited)
    }
  }
}

/**
 * Recursively disposes every Geometry, Material, and Texture in a Three.js scene graph
 * along with the WebGLRenderer and its GL context to guarantee zero GPU memory leaks in 7x24 screens.
 */
export function disposeThreeResources(
  scene?: ThreeObject3DLike | null,
  renderer?: ThreeRendererLike | null,
): ThreeDisposalStats {
  const stats: ThreeDisposalStats = {
    geometries: 0,
    materials: 0,
    textures: 0,
    rendererDisposed: false,
  }

  const seenGeometries = new Set<object>()
  const seenMaterials = new Set<object>()
  const seenTextures = new Set<object>()

  if (scene) {
    walkSceneGraph(scene, (obj) => {
      if (obj.geometry && typeof obj.geometry === 'object' && !seenGeometries.has(obj.geometry)) {
        seenGeometries.add(obj.geometry)
        if (typeof obj.geometry.dispose === 'function') {
          try {
            obj.geometry.dispose()
            stats.geometries += 1
          } catch {
            // Isolate geometry disposal errors
          }
        }
      }

      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const mat of mats) {
          disposeMaterial(mat, seenMaterials, seenTextures, stats)
        }
      }
    })

    try {
      scene.clear?.()
    } catch {
      // Ignore scene clear errors
    }
  }

  if (renderer) {
    try {
      renderer.dispose?.()
      renderer.forceContextLoss?.()
      stats.rendererDisposed = true
    } catch {
      // Ignore renderer disposal errors
    }
    try {
      renderer.domElement?.parentNode?.removeChild(renderer.domElement)
    } catch {
      // Ignore DOM removal errors
    }
  }

  return stats
}
