# @vebk/screen

Enterprise big-screen visualization SDK & Schema JSON rendering engine for [`@vebk/ui`](https://github.com/socalledPF/vue3-element-business-kit).

## Highlights

- **12 Big-Screen Components**: `ScreenContainer`, `ScreenHeader`, `ScreenGrid`, `ScreenPanel`, `ScreenNumberFlip`, `ScreenMetricCard`, `ScreenScrollBoard`, `ScreenRankBar`, `ScreenChartCard`, `ScreenMapStage`, `ScreenVideoWall`, and `ScreenRenderer`.
- **7x24 Runtime Hooks**:
  - `useScreenData`: Chained non-overlapping polling, WS/SSE stream merge, `visibilitychange` pause/resume, stale-data fault tolerance, and demo fallback.
  - `useScreenScale`: `fit` / `fill` / `scroll-y` / `responsive` modes plus unscaled `#backdrop` / `#overlay` layers and `toCanvasPoint` coordinate anti-scaling.
  - `useScreenLinkage`: Cross-widget drill-down filter pool (`emitDrill` / `onDrill`) and demo mode toggle.
  - `useScreenTheme`: Built-in `cyber-dark`, `ops-graphite`, and `executive-light` themes synced with ECharts palettes.
- **Zero Heavy-Dep Core**: GIS/3D (`ScreenStageAdapter`) and live CCTV/HLS/WebRTC (`ScreenVideoAdapter`) stay cleanly pluggable via adapter protocols.

## Quick Start

```bash
pnpm add @vebk/screen echarts
```

```ts
import * as echarts from 'echarts'
import VebkScreen from '@vebk/screen'
import '@vebk/charts/dist/index.css'
import '@vebk/screen/dist/index.css'

app.use(VebkScreen, { echarts })
```
