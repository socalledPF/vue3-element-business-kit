# `@vebk/screen-3d`

IOC 3D digital-twin stage adapter & realtime stream replay debugger for `@vebk/screen`.

- `three` and `@tresjs/core` are strictly optional `peerDependencies` (zero 3D bloat in `@vebk/screen` core).
- Implements `@vebk/screen`'s `ScreenStageAdapter` protocol for `<ScreenContainer #backdrop>` and `<ScreenMapStage :adapter="...">`.
- Built-in anti-scale 3D-to-2D hotspot projection, camera preset switching, deep WebGL resource disposal (`Geometry` / `Material` / `Texture` / `Renderer`), and automatic static wireframe fallback when WebGL is unavailable or in Node SSR.
- Includes an opt-in development-mode WebSocket/SSE gap-backfill and frame replay debugger (`createStreamDebugger` / `mountStreamDebuggerOverlay`).
