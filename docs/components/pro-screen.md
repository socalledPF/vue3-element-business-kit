# `@vebk/screen` 企业大屏可视化套件

面向 **BI 经营指挥舱**、**7×24 实时运维监控** 与 **IOC 智慧园区（GIS/3D/视频）** 的企业级大屏可视化 SDK 与 Schema JSON 渲染引擎。采用独立扩展包发布，不污染 `@vebk/ui` 核心主包体积，且对 GIS 地图、3D 引擎与流媒体播放器保持零重依赖隔离。

## 安装与按需引入

```bash
pnpm add @vebk/screen @vebk/charts echarts
```

全局注册或配合 `VebkScreenResolver` 按需引入：

```ts
import * as echarts from 'echarts'
import VebkScreen from '@vebk/screen'
import '@vebk/charts/dist/index.css'
import '@vebk/screen/dist/index.css'

app.use(VebkScreen, { echarts })
```

```ts
// vite.config.ts
import Components from 'unplugin-vue-components/vite'
import { VebkChartsResolver, VebkResolver, VebkScreenResolver } from '@vebk/ui/resolver'

export default {
  plugins: [
    Components({
      resolvers: [VebkResolver(), VebkChartsResolver(), VebkScreenResolver()],
    }),
  ],
}
```

## Schema JSON 双轨渲染与下钻联动示例

:::demo 通过 ScreenRenderer 一份 JSON 声明即可渲染指标卡、联动图表卡与排行下钻；支持一键切换 3 套企业大屏主题与汇报演示模式
pro-screen/basic
:::

## 六大无头运行时 Hooks 与导出协议

| Hook / 协议 | 核心职责 |
| --- | --- |
| `useScreenScale()` | 读取当前画布 `mode` / `scaleX` / `scaleY`，提供 `toCanvasPoint(clientX, clientY)` 反向坐标补偿，消除缩放后的地图/WebGL 拾取偏移 |
| `useScreenData(options)` | 统一托管 HTTP 定时轮询 + WebSocket/SSE 实时订阅 + `visibilitychange` 息屏自动暂停 + 断网保留末次有效数据 (`stale` 状态) + `demoMode` 汇报兜底数据 |
| `useScreenLinkage()` | 全局筛选维度 (`filters`)、演示开关 (`demoMode`) 与跨卡片点击下钻事件总线 (`emitDrill` / `onDrill`) |
| `useScreenTheme()` | 3 套企业级大屏视觉主题（`cyber-dark` 科技深海暗夜、`ops-graphite` 运维石墨高对比、`executive-light` 政企极简亮色）与统一图表调色板 |
| `useScreenAlert(options)` | 7×24 实时分级告警队列（`info` / `warning` / `danger` / `critical` 优先级排序、`dedupeWindowMs` 去重防抖、`maxQueue` 上限、可选 `autoDismissMs` 与高危置顶）及**默认静音**的可控 Web Speech 语音播报开关（`muted` 默认 `true`，按需开启并支持 `toggleMute()` 随时打断） |
| `useScreenExport()` / `exportScreenReport()` | 零重依赖的高清截图（PNG / JPEG / WebP）与 PDF 汇报导出适配器协议；内置 `createDomCanvasExportAdapter`（3 行接入 `html2canvas` / `html-to-image`）、`createPdfExportAdapter`（对接 `jsPDF` 或原生打印兜底）、`createNativeSvgExportAdapter` 与路径穿越安全文件名清洗 |

## 核心组件清单

| 组件 | 定位与关键能力 |
| --- | --- |
| `ScreenContainer` | 双模舞台容器（`fit` / `fill` / `scroll-y` / `responsive`），提供非缩放 `#backdrop`（GIS/3D 底层）与 `#overlay`（高清弹窗层） |
| `ScreenHeader` | 大屏顶栏，提供 9 款纯矢量 SVG/CSS 标题边框（基础 3 款：`tech` / `bordered` / `minimal`；进阶 6 款：`cyber-wing` 星舰飞翼 / `arc-horizon` 弧光穹顶 / `mecha-bracket` 机甲双轨 / `command-ribbon` 政企飘带 / `pulse-wave` 脉冲频谱 / `holo-crest` 全息冠顶），支持 `animated` 动效开关（默认 `false`）、实时时钟、`demoMode` 徽标与全屏切换 |
| `ScreenGrid` | 12/24 列 Bento 大屏网格编排器 |
| `ScreenPanel` | 9 款纯矢量容器边框卡片（基础 3 款：`tech` / `glass` / `clean`；进阶 6 款：`chamfer-hud` 八角切角装甲 / `title-notch` 嵌入式斜切标题凹槽 / `scan-beam` 流光巡检呼吸框 / `cyber-corners` 双层嵌套光角 / `grid-blueprint` 工程蓝图准星 / `executive-ridge` 政企浮雕双线），支持 `animated` 开关（默认 `false`）、状态灯与局部放大 (`Esc` 退出) |
| `ScreenDecoration` | 零图片纯 SVG/CSS 大屏原子装饰组件，覆盖 6 类高频页面元素：`section-title`（`slash-flag` / `chevron` / `badge`）、`divider`（`diamond` / `pulse` / `ruler`）、`hud-reticle`、`accent-strip`（`chevrons` / `blocks`）、`kpi-pedestal` 与 `status-badge`（`live` / `stale` / `fps`），默认静态展示、通过 `:animated="true"` 按需开启动效 |
| `ScreenNumberFlip` | `tabular-nums` 平滑翻牌计数器，支持电子翻牌格 (`tileMode`) |
| `ScreenMetricCard` | 大屏 KPI 指标卡：翻牌数字 + 同比趋势 + SVG 迷你图 + 阈值告警色 |
| `ScreenScrollBoard` | 7×24 自动循环滚动告警/榜单流，支持鼠标悬停暂停、告警等级徽章与行点击下钻 |
| `ScreenRankBar` | 胶囊渐变排行榜，支持 Top-3 勋章与 `linkageDimension` 自动触发下钻 |
| `ScreenChartCard` | 四合一联动图表卡：组合 `ScreenPanel` + `ProChart` + `useScreenData` + 主题色板同步 + 点击图表联动 |
| `ScreenMapStage` | IOC GIS / 3D 标准化舞台适配器容器（`ScreenStageAdapter`），无外部引擎时内置可交互 SVG 雷达点位示意 |
| `ScreenVideoWall` | IOC 1/4/9 路多宫格视频墙骨架，支持原生 `<video>` 与可插拔 `ScreenVideoAdapter` (HLS/WebRTC/FLV) |
| `ScreenRenderer` | Schema JSON 渲染引擎 + `registerScreenWidget()` 注册表，支持 `grid` / `canvas` 双布局及 `#widget-<id>` 混编插槽 |
| `ScreenCarousel` | 多屏定时轮播舞台，支持 `autoplay` / `interval`、悬停与息屏 (`visibilitychange`) 自动暂停、键盘与遥控器导航（`ArrowLeft/Right` / `PageUp/Down` / `Home/End` / `Space` / `1-9`）、`keepAlive` 缓存及 `slide.schema` 直通 `ScreenRenderer` |
| `ScreenTabStage` | 无障碍大屏页签切换舞台（`tech` / `pills` / `underline` 三种风格、顶部/底部页签栏、`#extra` 操作插槽与可选定时巡航模式），支持标准 `tablist/tab/tabpanel` 键盘导航与 `ScreenRenderer` 多屏编排 |

## 行业整屏模板与高级舞台用法（Phase 4B）

`@vebk/screen` 内置 3 套生产级全铺行业整屏模板（同时自动同步至 `/screen-studio` 模板库），每套模板均具备 24 列栅格与 1920x1080 自由画布双套无重叠坐标，并可在 `cyber-dark` / `ops-graphite` / `executive-light` 3 套官方主题间零改动无缝切换：

| 模板 ID | 行业场景 | 推荐视觉组合 | 核心覆盖模块 |
| --- | --- | --- | --- |
| `smart-energy` | **智慧能源零碳微网** | `cyber-dark` / `cyber-wing` / `chamfer-hud` | 风光储发电 KPI、SCADA 状态徽章、场站出力排行、区域微网空间态势、并网保护告警流、24H 负荷曲线 |
| `smart-manufacturing` | **智能制造产线智控** | `ops-graphite` / `mecha-bracket` / `grid-blueprint` | OEE/良品率/节拍 KPI、CNC 在线率底座、重点工位 4 路视觉巡检墙、车间产能排行、Andon 安灯告警流、稼动率趋势 |
| `financial-risk` | **金融风控反欺诈大厅** | `executive-light` / `command-ribbon` / `executive-ridge` | 清算额/高危拦截/毫秒延迟 KPI、决策引擎 P99 徽章、渠道风控排行、地域风险热点、高危交易流水、TPS 拦截趋势 |

```vue
<script setup lang="ts">
import { ref } from 'vue'
import * as echarts from 'echarts'
import {
  SCREEN_INDUSTRY_TEMPLATES,
  ScreenTabStage,
  createDomCanvasExportAdapter,
  useScreenAlert,
  useScreenExport,
} from '@vebk/screen'

const stageRef = ref<HTMLElement | null>(null)
const slides = SCREEN_INDUSTRY_TEMPLATES.map((tpl, idx) => ({
  id: tpl.id,
  label: tpl.industry,
  code: `0${idx + 1}`,
  schema: tpl.schema,
}))

// 实时分级告警（默认静音，按需开启语音播报）
const alertState = useScreenAlert({ dedupeWindowMs: 5000, speech: { enabled: false } })

// 高清截图 / PDF 汇报导出（可无缝对接 html2canvas / html-to-image / jsPDF）
const { exporting, exportImage, exportPdf } = useScreenExport(stageRef)
</script>

<template>
  <div ref="stageRef">
    <ScreenTabStage title="集团指挥总控" :slides="slides" :echarts="echarts" height="760px">
      <template #extra>
        <button @click="alertState.toggleMute()">
          {{ alertState.muted.value ? '开启告警语音' : '静音告警' }}
        </button>
        <button :disabled="exporting" @click="exportImage({ filename: '指挥舱截图' })">
          导出高清图
        </button>
        <button :disabled="exporting" @click="exportPdf({ filename: '指挥舱汇报' })">
          导出 PDF
        </button>
      </template>
    </ScreenTabStage>
  </div>
</template>
```

## IOC 垂直引擎适配器（`@vebk/screen-geo` & `@vebk/screen-video`）

需要开箱接入 ECharts Geo、MapLibre、高德地图（AMap）或 HLS / HTTP-FLV / WebRTC 监控视频墙时，请直接安装官方独立适配器包（重型依赖均为可选 `peerDependencies`，零污染 `@vebk/screen` 核心体积），详见 [@vebk/screen-geo & video IOC 适配器文档](/components/pro-screen-adapters)。

## Phase 3 可视化低代码编排器（`@vebk/screen-designer`）

如需为业务运营团队提供可视化拖拽编排、自由画布磁吸对齐、图层树、属性面板、主题实时预览以及 **Schema JSON 零改动直通 `ScreenRenderer`** 能力，请安装独立设计器包 `@vebk/screen-designer`（宿主通过 `registerScreenWidget()` 注册的自定义组件会实时出现在物料库），详见 [@vebk/screen-designer 可视化编排器文档](/components/pro-screen-designer)。
