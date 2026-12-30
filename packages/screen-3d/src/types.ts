export type Vec3Tuple = [number, number, number]

export type Screen3dSeverity = 'normal' | 'success' | 'warning' | 'danger'

export interface Screen3dHotspot {
  id: string
  label: string
  position: Vec3Tuple
  value?: string | number
  severity?: Screen3dSeverity
  category?: string
  meta?: Record<string, any>
}

export interface Screen3dCameraPreset {
  id: string
  label: string
  position: Vec3Tuple
  target: Vec3Tuple
  fov?: number
}

export interface Screen3dStageData {
  hotspots?: Screen3dHotspot[]
  activeCameraId?: string
  meta?: Record<string, any>
}

export interface Screen3dScaleContextLike {
  scaleX?: { value: number } | number
  scaleY?: { value: number } | number
}

export interface Screen3dThemeLike {
  key?: string
  isDark?: boolean
  chartColors?: string[]
  tokens?: Record<string, string>
}

export interface Screen3dLinkageLike {
  emitDrill?: (payload: {
    sourceId: string
    dimension: string
    value: any
    label?: string
    meta?: Record<string, any>
  }) => void
}

export interface Screen3dStageContext {
  scale: Screen3dScaleContextLike
  theme: Screen3dThemeLike
  linkage: Screen3dLinkageLike
}

export interface Resolved3dTheme {
  background: string
  surface: string
  accent: string
  accent2: string
  gridLine: string
  text: string
  textMuted: string
  success: string
  warning: string
  danger: string
  isDark: boolean
}

export interface Projected3dHotspot {
  hotspot: Screen3dHotspot
  x: number
  y: number
  percentX: number
  percentY: number
  depth: number
  visible: boolean
  inverseScale: number
}

export interface ThreeTextureLike {
  isTexture?: boolean
  dispose?: () => void
}

export interface ThreeGeometryLike {
  dispose?: () => void
}

export interface ThreeMaterialLike {
  dispose?: () => void
  [key: string]: any
}

export interface ThreeObject3DLike {
  geometry?: ThreeGeometryLike
  material?: ThreeMaterialLike | ThreeMaterialLike[]
  children?: ThreeObject3DLike[]
  traverse?: (cb: (obj: ThreeObject3DLike) => void) => void
  add?: (...objs: any[]) => void
  remove?: (...objs: any[]) => void
  clear?: () => void
  position?: { x: number; y: number; z: number; set?: (x: number, y: number, z: number) => void }
  lookAt?: (x: number, y: number, z: number) => void
}

export interface ThreeVector3Like {
  x: number
  y: number
  z: number
  project?: (camera: ThreeCameraLike) => ThreeVector3Like
}

export interface ThreeCameraLike extends ThreeObject3DLike {
  aspect?: number
  fov?: number
  updateProjectionMatrix?: () => void
  projectPoint?: (pos: Vec3Tuple) => { x: number; y: number; z: number }
}

export interface ThreeRendererLike {
  domElement?: HTMLCanvasElement
  setSize?: (width: number, height: number, updateStyle?: boolean) => void
  setPixelRatio?: (ratio: number) => void
  setClearColor?: (color: string | number, alpha?: number) => void
  render?: (scene: ThreeObject3DLike, camera: ThreeCameraLike) => void
  dispose?: () => void
  forceContextLoss?: () => void
}

export interface ThreeModuleLike {
  Scene: new () => ThreeObject3DLike
  PerspectiveCamera: new (fov?: number, aspect?: number, near?: number, far?: number) => ThreeCameraLike
  WebGLRenderer: new (params?: Record<string, any>) => ThreeRendererLike
  Vector3?: new (x?: number, y?: number, z?: number) => ThreeVector3Like
  GridHelper?: new (size?: number, divisions?: number, color1?: string | number, color2?: string | number) => ThreeObject3DLike
  AmbientLight?: new (color?: string | number, intensity?: number) => ThreeObject3DLike
  DirectionalLight?: new (color?: string | number, intensity?: number) => ThreeObject3DLike
  [key: string]: any
}

export interface Screen3dStageAdapter {
  mount: (container: HTMLElement, ctx: Screen3dStageContext) => void | Promise<void>
  update?: (data: Screen3dStageData | Screen3dHotspot[] | undefined, ctx: Screen3dStageContext) => void
  resize?: () => void
  dispose?: () => void
  setCameraPreset?: (presetId: string) => boolean
  getProjectedHotspots?: () => Projected3dHotspot[]
  isFallbackMode?: () => boolean
}

export function resolve3dThemeTokens(theme?: Screen3dThemeLike): Resolved3dTheme {
  const tokens = theme?.tokens ?? {}
  const isDark = theme?.isDark !== false
  return {
    background: tokens['--vebk-screen-bg'] ?? (isDark ? '#050b18' : '#f1f5f9'),
    surface: tokens['--vebk-screen-surface'] ?? (isDark ? 'rgb(11 24 49 / 88%)' : 'rgb(255 255 255 / 92%)'),
    accent: tokens['--vebk-screen-accent'] ?? (isDark ? '#00e5ff' : '#2563eb'),
    accent2: tokens['--vebk-screen-accent-2'] ?? (isDark ? '#3b82f6' : '#0891b2'),
    gridLine: tokens['--vebk-screen-border'] ?? (isDark ? 'rgb(56 189 248 / 28%)' : 'rgb(148 163 184 / 45%)'),
    text: tokens['--vebk-screen-text'] ?? (isDark ? '#e6f1ff' : '#0f172a'),
    textMuted: tokens['--vebk-screen-text-muted'] ?? (isDark ? '#8ba3c7' : '#64748b'),
    success: tokens['--vebk-screen-success'] ?? '#22c55e',
    warning: tokens['--vebk-screen-warning'] ?? '#f59e0b',
    danger: tokens['--vebk-screen-danger'] ?? '#ef4444',
    isDark,
  }
}

export function normalize3dStageData(
  input: Screen3dStageData | Screen3dHotspot[] | undefined,
): Screen3dStageData {
  if (!input) return { hotspots: [] }
  if (Array.isArray(input)) {
    return { hotspots: input }
  }
  return {
    hotspots: Array.isArray(input.hotspots) ? input.hotspots : [],
    activeCameraId: input.activeCameraId,
    meta: input.meta,
  }
}
