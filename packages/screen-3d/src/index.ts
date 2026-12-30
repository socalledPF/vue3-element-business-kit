export { version } from './version'
export { detectWebGLSupport, disposeThreeResources } from './disposal'
export type { ThreeDisposalStats } from './disposal'
export { create3dHotspotOverlay, project3dHotspots, resolveInverseScale } from './hotspots'
export type {
  HotspotOverlayController,
  HotspotOverlayOptions,
  ProjectHotspotsOptions,
} from './hotspots'
export { createOffline3dStageAdapter, createThreeStageAdapter } from './three-stage'
export type { ThreeSceneBuildContext, ThreeStageAdapterOptions } from './three-stage'
export { createStreamDebugger, mountStreamDebuggerOverlay } from './stream-debugger'
export type {
  CreateStreamDebuggerOptions,
  RecordedStreamFrame,
  ReplayOptions,
  StreamDebuggerController,
  StreamDebuggerOverlayHandle,
  StreamDebuggerStats,
  StreamGapRange,
  StreamSubscribeFn,
} from './stream-debugger'
export { normalize3dStageData, resolve3dThemeTokens } from './types'
export type {
  Projected3dHotspot,
  Resolved3dTheme,
  Screen3dCameraPreset,
  Screen3dHotspot,
  Screen3dLinkageLike,
  Screen3dScaleContextLike,
  Screen3dSeverity,
  Screen3dStageAdapter,
  Screen3dStageContext,
  Screen3dStageData,
  Screen3dThemeLike,
  ThreeCameraLike,
  ThreeGeometryLike,
  ThreeMaterialLike,
  ThreeModuleLike,
  ThreeObject3DLike,
  ThreeRendererLike,
  ThreeTextureLike,
  ThreeVector3Like,
  Vec3Tuple,
} from './types'
