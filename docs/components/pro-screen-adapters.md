# `@vebk/screen-geo` & `@vebk/screen-video` IOC 垂直适配器

为保持 `@vebk/screen` 核心大屏包轻量（零地图/GIS/流媒体引擎依赖），IOC 地图舞台与多协议安防视频流适配器独立发布为 **`@vebk/screen-geo`** 与 **`@vebk/screen-video`**，所有重型第三方引擎均严格列为各自可选 `peerDependencies`，并内置离线回退与断流重连能力。

---

## 一、`@vebk/screen-geo` — GIS 与地图舞台适配器

直接对接 `<ScreenMapStage :adapter="adapter" :data="geoData" />`，内置 `createAntiScaleCoordinatePicker` 反缩放坐标拾取器（消除 `ScreenContainer` 在 `fit` / `fill` / `scroll-y` 缩放模式下的鼠标点选偏移）与离线矢量 SVG 降级舞台。

### 安装

```bash
pnpm add @vebk/screen @vebk/screen-geo

# 按需任选其一地图引擎（不安装时自动降级为离线矢量舞台）
pnpm add echarts
# 或 pnpm add maplibre-gl
# 或 pnpm add @amap/amap-jsapi-loader
```

### 1. ECharts Geo 适配器 (`createEChartsGeoAdapter`)

```ts
import * as echarts from 'echarts'
import { createEChartsGeoAdapter } from '@vebk/screen-geo'
import chinaGeoJson from './china.geo.json'

const geoAdapter = createEChartsGeoAdapter({
  echarts,
  mapName: 'china',
  geoJson: chinaGeoJson,
  linkageDimension: 'region',
  onPointClick: (pt, pick) => console.log('clicked:', pt.label, pick?.localX, pick?.localY),
})
```

### 2. MapLibre GL 适配器 (`createMapLibreAdapter`)

```ts
import { createMapLibreAdapter } from '@vebk/screen-geo'

const maplibreAdapter = createMapLibreAdapter({
  style: 'https://demotiles.maplibre.org/style.json',
  center: [121.4737, 31.2304],
  zoom: 9,
  linkageDimension: 'zone',
  onMapPick: (pick) => console.log('anti-scaled lngLat:', pick.coord),
})
```

### 3. 高德地图 AMap 适配器 (`createAMapAdapter`)

自动根据 `@vebk/screen` 主题切换暗色（`amap://styles/darkblue`）与政企亮色（`amap://styles/normal`）底图，未提供 Key 或离线内网环境自动平滑降级为离线矢量舞台：

```ts
import { createAMapAdapter } from '@vebk/screen-geo'

const amapAdapter = createAMapAdapter({
  key: import.meta.env.VITE_AMAP_KEY,
  securityJsCode: import.meta.env.VITE_AMAP_SECURITY_CODE,
  center: [116.397428, 39.90923],
  zoom: 11,
  linkageDimension: 'site',
})
```

### 4. 离线矢量 SVG 舞台 (`createOfflineGeoAdapter`) 与反缩放坐标拾取

适用于隔离内网、演示大屏或单测环境，零第三方依赖支持飞线弧段、告警级别节点、键盘激活与反缩放点击拾取：

```vue
<script setup lang="ts">
import { ScreenContainer, ScreenMapStage } from '@vebk/screen'
import { createOfflineGeoAdapter } from '@vebk/screen-geo'

const adapter = createOfflineGeoAdapter({
  linkageDimension: 'region',
  onPointClick: (pt) => console.log('drill:', pt.id),
})

const geoData = {
  points: [
    { id: 'sh', label: '上海中心', coord: [121.4737, 31.2304], value: 98, severity: 'normal' },
    { id: 'bj', label: '北京总部', coord: [116.4074, 39.9042], value: 84, severity: 'warning' },
  ],
  lines: [{ from: [121.4737, 31.2304], to: [116.4074, 39.9042] }],
}
</script>

<template>
  <ScreenContainer mode="fit" theme="cyber-dark">
    <ScreenMapStage title="全国节点态势" :adapter="adapter" :data="geoData" height="420px" />
  </ScreenContainer>
</template>
```

---

## 二、`@vebk/screen-video` — 多协议监控视频流适配器

直接对接 `<ScreenVideoWall :adapter="videoAdapter" :streams="streams" />`，统一封装指数退避断流重连（`createReconnectScheduler`）、生命周期状态标注（`data-vebk-video-status`）与优雅离线占位。

### 安装

```bash
pnpm add @vebk/screen @vebk/screen-video

# 按需安装对应播放内核（WebRTC / WHEP 与原生 MP4 无需任何第三方依赖）
pnpm add hls.js
# 或 pnpm add flv.js
```

### 1. 多协议自动路由 (`createAutoVideoAdapter`) — 推荐

在同一面监控墙中混播 `.m3u8`（HLS）、`.flv`（HTTP-FLV）、`webrtc://` / `whep://`（WebRTC WHEP）与原生 MP4 流，自动按 URL 协议分发并内置断流重连：

```vue
<script setup lang="ts">
import { ScreenVideoWall } from '@vebk/screen'
import { createAutoVideoAdapter } from '@vebk/screen-video'

const videoAdapter = createAutoVideoAdapter({
  reconnect: { maxRetries: 5, baseDelayMs: 1500, maxDelayMs: 30000 },
  onStatusChange: (stream, status) => console.log(stream.id, status),
})

const streams = [
  { id: 'cam-1', title: '北门通道 (HLS)', url: 'https://live.example.com/gate.m3u8' },
  { id: 'cam-2', title: '机房通道 (FLV)', url: 'https://live.example.com/idc.flv' },
  { id: 'cam-3', title: '地库入口 (WebRTC)', url: 'https://rtc.example.com/whep/garage' },
]
</script>

<template>
  <ScreenVideoWall :streams="streams" :adapter="videoAdapter" :layout="4" />
</template>
```

### 2. 单协议独立适配器

| 工厂函数 | 适用协议 | 核心能力 |
| --- | --- | --- |
| `createHlsVideoAdapter` | HLS (`.m3u8`) | `hls.js` + Safari 原生 HLS 兜底、`MEDIA_ERROR` 自愈、`NETWORK_ERROR` 退避重连 |
| `createFlvVideoAdapter` | HTTP-FLV (`.flv`) | 兼容 `flv.js` / `mpegts.js`、低延迟直播模式、异常自动销毁重建 |
| `createWebRtcVideoAdapter` | WebRTC / WHEP | 零依赖 `RTCPeerConnection`、支持标准 WHEP POST 或自定义 `negotiate` 信令钩子（兼容 SRS / ZLMediaKit / MediaMTX）、ICE 断开自动重连 |
| `createNativeVideoAdapter` | MP4 / WebM | 原生 `<video>` 播放与错误退避重连 |
