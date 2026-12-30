# `@vebk/screen-3d` 3D 数字孪生舞台与实时流调试器

`@vebk/screen-3d` 是 `@vebk/screen` Phase 5 官方独立发布的 IOC 3D 数字孪生适配包，严格将 `three` 与 `@tresjs/core` 列为可选 `peerDependencies`，保证 `@vebk/screen` 核心包保持 **0 字节 3D 依赖增长**。

## 安装

```bash
pnpm add @vebk/screen @vebk/screen-3d
# 按需安装 Three.js（未安装或无 WebGL 环境时将自动降级为纯 SVG 等距线框舞台）
pnpm add three
```

## 快速接入 `ScreenMapStage` / `ScreenContainer #backdrop`

```vue
<script setup lang="ts">
import { ScreenContainer, ScreenMapStage } from '@vebk/screen'
import { createThreeStageAdapter } from '@vebk/screen-3d'

const stage3dAdapter = createThreeStageAdapter({
  loadThree: () => import('three'),
  linkageDimension: 'building',
  cameraPresets: [
    { id: 'overview', label: '全景俯瞰', position: [0, 14, 24], target: [0, 0, 0] },
    { id: 'closeup', label: '核心机房', position: [6, 5, 10], target: [0, 1, 0] },
  ],
  hotspots: [
    { id: 'b-1', label: 'A 栋主控楼', position: [2, 2, 0], value: 'PUE 1.24', severity: 'success' },
    { id: 'b-2', label: '2# 变电站', position: [-3, 1, 1], value: '温度偏高', severity: 'warning' },
  ],
})
</script>

<template>
  <ScreenContainer mode="fit" theme="cyber-dark" height="640px">
    <ScreenMapStage title="智慧园区 3D 数字孪生" :adapter="stage3dAdapter" :height="520" />
  </ScreenContainer>
</template>
```

## 核心能力

- **标准 `ScreenStageAdapter` 协议**：零改动挂载到 `<ScreenMapStage :adapter="...">` 或 `<ScreenContainer #backdrop>`。
- **反缩放 3D-to-2D 热点标注层**：通过 `project3dHotspots()` 将 3D 世界坐标 `[x, y, z]` 实时投影为 2D 视口坐标，自动执行背面/视锥裁剪，并结合 `ScreenScaleContext` 计算反缩放倍率，避免缩放画布下的标牌模糊与拾取偏移；点击热点自动触发 `useScreenLinkage().emitDrill()`。
- **深度 WebGL 显存释放 (`disposeThreeResources`)**：卸载时递归遍历场景图，去重释放全部 `Geometry`、`Material`（含多材质数组）、全部纹理槽（`map` / `normalMap` / `roughnessMap` 等）并调用 `renderer.dispose()` 与 `renderer.forceContextLoss()`，杜绝 7×24 监控大屏切换页面导致的 GPU 显存泄漏。
- **无 WebGL / Node SSR 优雅降级**：通过 `detectWebGLSupport()` 自动探测，当运行在无 WebGL GPU 或 Node SSR 环境时自动回退为纯矢量等距线框数字孪生舞台（或直接调用 `createOffline3dStageAdapter()`），永不白屏报错。

## 开发态实时流断线补帧与回放调试器 (`createStreamDebugger`)

专为 7×24 WebSocket / SSE 联调设计，按需引入、生产环境零开销，可直接包裹 `useScreenData({ subscribe })`：

```ts
import { useScreenData } from '@vebk/screen'
import { createStreamDebugger, mountStreamDebuggerOverlay } from '@vebk/screen-3d'

const streamDebug = createStreamDebugger<{ seq: number; value: number }>({
  maxFrames: 500,
  getSeq: (msg) => msg.seq,
  fetchGap: (fromSeq, toSeq) => fetchMissedFrames(fromSeq, toSeq),
})

const { data, status } = useScreenData({
  subscribe: streamDebug.wrapSubscribe(connectRealtimeSocket),
})

// 开发态挂载容器内浮窗（Shadow DOM / 微前端安全）
// const overlay = mountStreamDebuggerOverlay(containerEl, streamDebug)
```
