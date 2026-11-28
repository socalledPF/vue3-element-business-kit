# ProStatCard / ProChart 经营看板 (`@vebk/charts`)

为避免将重型图表引擎耦合进核心组件包 `@vebk/ui`，经营看板组件以**独立可选扩展包 `@vebk/charts`** 发布：

- `ProStatCard`：零第三方图表依赖的 KPI 指标卡，内置金额/百分比格式化、同比/环比趋势（支持 `reverseTrendColor` 反转绿涨红跌语义）、加载骨架屏与零依赖 SVG Sparkline 迷你图（`area` / `line` / `bar`）。
- `ProChart`：轻量 ECharts 容器，内置 `ResizeObserver` 容器级自适应防抖重绘、`html.dark` 暗黑主题自动切换、空态/加载态以及高清 PNG 导出能力，`echarts` 作为 `peerDependencies` 由宿主项目按需注入。

## 安装与按需引入

```bash
pnpm add @vebk/charts echarts
```

全局注册或配合 `VebkChartsResolver` 自动按需引入：

```ts
import * as echarts from 'echarts'
import VebkCharts from '@vebk/charts'
import '@vebk/charts/dist/index.css'

app.use(VebkCharts, { echarts })
```

```ts
// vite.config.ts
import Components from 'unplugin-vue-components/vite'
import { VebkChartsResolver, VebkResolver } from '@vebk/ui/resolver'

export default {
  plugins: [
    Components({
      resolvers: [VebkResolver(), VebkChartsResolver()],
    }),
  ],
}
```

## 基础用法

:::demo 组合使用 ProStatCard（含面积/柱状/折线迷你图与反转趋势色）与 ProChart（按需动态加载 echarts 并自动同步暗黑主题）
pro-charts/basic
:::

## ProStatCard Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `title` | 指标标题 | `string` | - |
| `value` | 指标数值 | `number \| string \| null` | - |
| `valueType` | 格式化方式 | `'number' \| 'money' \| 'percent' \| 'raw'` | `'number'` |
| `precision` | 小数精度 | `number` | `0` |
| `currency` | 货币符号（`valueType="money"` 时生效） | `string` | `'¥'` |
| `prefix` / `suffix` | 前后缀文本 | `string` | - |
| `trend` | 趋势百分比数值（如 `12.6` / `-2.5`） | `number` | - |
| `trendLabel` | 趋势对比说明（如 `环比上月`） | `string` | - |
| `reverseTrendColor` | 反转涨跌颜色（下降为绿色，适合错误率/成本类指标） | `boolean` | `false` |
| `sparkline` | 迷你图数值序列（≥ 2 个点自动渲染 SVG） | `number[]` | - |
| `sparklineType` | 迷你图形态 | `'area' \| 'line' \| 'bar'` | `'area'` |
| `sparklineColor` | 迷你图主色 | `string` | `var(--vebk-color-primary)` |
| `loading` / `clickable` / `bordered` | 骨架屏加载态 / 悬浮点击态 / 边框开关 | `boolean` | `false` / `false` / `true` |

## ProChart Props & Expose

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `option` | ECharts 配置对象 | `Record<string, any> \| null` | - |
| `echarts` | 显式注入 ECharts 模块（或通过 `app.use(VebkCharts, { echarts })` / `setEChartsProvider` 全局注入） | `EChartsLikeModule` | - |
| `width` / `height` | 容器宽高 | `string \| number` | `'100%'` / `320` |
| `theme` | 显式 ECharts 主题名或主题对象 | `string \| Record<string, any>` | - |
| `autoDarkTheme` | 监听 `html.dark` 自动切换暗黑主题与透明背景 | `boolean` | `true` |
| `autoResize` | 基于 `ResizeObserver` 自动触发 `resize()` | `boolean` | `true` |
| `renderer` | 渲染引擎 | `'canvas' \| 'svg'` | `'canvas'` |
| `loading` / `empty` / `emptyText` | 加载态 / 空态开关与空态文案 | `boolean \| string` | `false` |

Expose 方法：`getInstance()`、`resize()`、`setOption(option, notMerge?)`、`exportImage(filename?)`。
