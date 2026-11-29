# @vebk/charts

Optional enterprise analytics & ECharts visualization package for [`@vebk/ui`](https://github.com/socalledPF/vue3-element-business-kit).

## Components

- **`ProStatCard`**: Zero-dependency KPI stat card with currency/percent/number formatting, trend arrows, reverse trend colors, skeleton loading, and built-in SVG sparklines (`line` / `area` / `bar`).
- **`ProChart`**: Responsive ECharts wrapper with `ResizeObserver` auto-resize, `html.dark` theme sync, empty/loading states, and PNG export (`echarts` is an optional `peerDependency`).

## Quick Start

```bash
pnpm add @vebk/charts echarts
```

```ts
import * as echarts from 'echarts'
import VebkCharts from '@vebk/charts'
import '@vebk/charts/dist/index.css'

app.use(VebkCharts, { echarts })
```

## On-Demand Import

```ts
import Components from 'unplugin-vue-components/vite'
import { VebkChartsResolver } from '@vebk/ui/resolver'

export default {
  plugins: [
    Components({
      resolvers: [VebkChartsResolver()],
    }),
  ],
}
```
