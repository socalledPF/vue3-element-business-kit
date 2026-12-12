---
name: vebk-screen
description: Build enterprise big-screen visualization dashboards (BI command centers, 7x24 Ops monitoring screens, and IOC smart-park stages) with @vebk/screen using either Pro-Code Vue 3 components or declarative ScreenRenderer JSON schemas.
---

# `@vebk/screen` Enterprise Big-Screen Development Skill

Use this skill whenever building or modifying big-screen visualization pages with `@vebk/screen` and `@vebk/charts`.

## Architecture Guardrails

1. **Keep Heavy GIS / 3D / Video Engines Out of Core**:
   - Mount full-viewport GIS maps (AMap, MapLibre, Cesium) or 3D WebGL scenes inside `<ScreenContainer>`'s unscaled `#backdrop` slot to prevent CSS `transform: scale()` mouse-picking coordinate drift.
   - For embedded stages, install `@vebk/screen-geo` (`createEChartsGeoAdapter`, `createMapLibreAdapter`, `createAMapAdapter`, `createOfflineGeoAdapter`, `createAntiScaleCoordinatePicker`) and pass the adapter to `<ScreenMapStage :adapter="..." :data="..." />`.
   - For live CCTV/WebRTC/HLS/FLV streams, install `@vebk/screen-video` (`createAutoVideoAdapter`, `createHlsVideoAdapter`, `createFlvVideoAdapter`, `createWebRtcVideoAdapter`) and pass the adapter to `<ScreenVideoWall :adapter="..." :streams="..." />`.
2. **Always Use `useScreenData` for 7x24 Screens**:
   - Never use raw `setInterval` directly in big-screen components. `useScreenData` automatically handles race-condition dropping, `visibilitychange` pause/resume, stale-data preservation on network hiccups (`status: 'stale'`), `demoMode` mock fallback, and scope teardown.
3. **Wire Cross-Widget Drill-Down via `useScreenLinkage`**:
   - Set `linkage-dimension="region"` on `ScreenRankBar`, `ScreenChartCard`, or `ScreenMapStage`, and pass `watchLinkageKeys: ['region']` into dependent `useScreenData` options.
4. **Choose Pro-Code vs `ScreenRenderer` Wisely**:
   - Use **Pro-Code** (`ScreenContainer` + `ScreenHeader` + `ScreenGrid` + `ScreenPanel` + widgets) when custom animations or bespoke layouts are required.
   - Use **`ScreenRenderer`** + `registerScreenWidget()` for standardized dashboards or when preparing screens for configuration-driven delivery / future drag-and-drop designers. Use `#widget-<id>` slots for targeted custom overrides.

## Golden Recipe: Hybrid Schema + Live Linkage Screen

```vue
<script setup lang="ts">
import * as echarts from 'echarts'
import '@vebk/charts/dist/index.css'
import '@vebk/screen/dist/index.css'
import { ScreenRenderer } from '@vebk/screen'
import type { ScreenSchema, UseScreenDataOptions } from '@vebk/screen'

interface QpsSeriesPayload {
  x: string[]
  y: number[]
}

const schema: ScreenSchema = {
  id: 'ops-cockpit',
  title: '核心业务 7x24 运行监控大屏',
  theme: 'ops-graphite',
  scaleMode: 'fit',
  gridColumns: 24,
  nodes: [
    { id: 'kpi-qps', type: 'metric-card', grid: { colSpan: 6 }, props: { title: '实时 QPS', value: 48290, unit: 'req/s', trend: 8.4 } },
    {
      id: 'trend',
      type: 'chart-card',
      title: '吞吐趋势',
      grid: { colSpan: 12 },
      dataSourceKey: 'qpsTrend',
      props: {
        linkageDimension: 'region',
        buildOption: (data: QpsSeriesPayload | undefined) => ({
          tooltip: { trigger: 'axis' },
          xAxis: { type: 'category', data: data?.x ?? [] },
          yAxis: { type: 'value' },
          series: [{ name: 'QPS', type: 'line', smooth: true, data: data?.y ?? [] }],
        }),
      },
    },
    { id: 'alerts', type: 'scroll-board', title: '实时告警流', grid: { colSpan: 6 }, props: { columns: [{ prop: 'level', label: '级别', badge: true }, { prop: 'msg', label: '告警内容' }], data: [] } },
  ],
}

const dataSources: Record<string, UseScreenDataOptions<QpsSeriesPayload>> = {
  qpsTrend: {
    pollInterval: 10000,
    watchLinkageKeys: ['region'],
    fetcher: async (params) => fetchQpsSeries(params),
    mockData: { x: ['00:00', '04:00', '08:00'], y: [24000, 31000, 48290] },
  },
}
</script>

<template>
  <ScreenRenderer :schema="schema" :data-sources="dataSources" :echarts="echarts" />
</template>
```

### Visual Low-Code Screen Designer (`@vebk/screen-designer`)
- Install `@vebk/screen-designer` alongside `@vebk/screen` when building visual big-screen studios or JSON schema editors (zero impact on `@vebk/screen` runtime bundle size).
- Host custom components registered via `registerScreenWidget()` from `@vebk/screen` automatically appear in `<ScreenDesigner>`'s material palette in real time.
- Exported `ScreenSchema` JSON (via `serializeScreenSchema` or `designerRef.exportJson()`) passes directly to `<ScreenRenderer :schema="parsed" />` with zero edits.

```ts
import { ScreenDesigner, createDefaultScreenSchema, parseScreenSchema } from '@vebk/screen-designer'
import '@vebk/screen-designer/dist/index.css'
```
