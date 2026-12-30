# @vebk/screen-3d

## 1.0.0

### Major Changes

- Initial public release of `@vebk/screen-3d`:
  - Three.js / `@tresjs/core` optional `peerDependencies` (`ScreenStageAdapter` via `createThreeStageAdapter` and `createOffline3dStageAdapter`).
  - Anti-scale 3D-to-2D hotspot projection (`project3dHotspots` / `create3dHotspotOverlay`), camera preset switching, deep WebGL resource disposal (`disposeThreeResources`), and automatic offline wireframe / Node SSR fallback (`detectWebGLSupport`).
  - Opt-in development-mode WebSocket/SSE gap-backfill and replay debugger (`createStreamDebugger` / `mountStreamDebuggerOverlay`).
