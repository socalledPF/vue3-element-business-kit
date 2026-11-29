# `@vebk/screen`

Enterprise big-screen visualization SDK and Schema JSON rendering engine for Vue 3 + Element Plus.

## Highlights

- **Dual-Mode Scaling Engine (`ScreenContainer` & `useScreenScale`)**: Supports `fit`, `fill`, `scroll-y`, and `responsive` modes with dedicated unscaled `#backdrop` / `#overlay` layers and `toCanvasPoint()` coordinate anti-scaling for GIS maps and 3D WebGL stages.
- **7x24 Realtime Data & Linkage Runtime (`useScreenData` & `useScreenLinkage`)**: Unified HTTP polling, WebSocket/SSE subscription, visibility-based auto-pause, graceful stale-data fallback on network failures, demo mock mode, and cross-widget drill-down linkage.
- **Dual-Track Development**: Compose Vue components directly (Pro-Code) or assemble full screens declaratively via `ScreenRenderer` + `registerScreenWidget()` registry.
- **Zero Heavy GIS/3D/Video Coupling**: Standardized `ScreenMapStage` (`ScreenStageAdapter`) and `ScreenVideoWall` (`ScreenVideoAdapter`) protocols keep core bundle size compact.
