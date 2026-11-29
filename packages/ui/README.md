# @vebk/ui

Enterprise-grade business component library built on **Vue 3** and **Element Plus** (`Pro*` series).

## Features

- **18 Business Components**: `ProConfigProvider`, `ProTable` (with inline edit, summary, CSV/custom export, and `ElTableV2` virtual scroll), `ProSearch` (container-responsive ResizeObserver), `ProForm` (`SchemaForm`), `ProFormList`, `ProSelect`, `ProStepForm`, `ProTabForm`, `ProImport`, `ProPageLayout`, `ProSplitLayout`, `ProFilterViews`, `ProDialog`, `ProDrawer`, `ProDescriptions`, `ProDictTag`, `ProActionBar`, `ProUpload`, plus `v-permission` directive and imperative helpers (`openProDialog`, `useProDialog`, `openProDrawer`, `useProDrawer`).
- **Companion Packages**: `@vebk/charts` (`ProStatCard`, `ProChart` with optional `echarts` peerDependency) and `@vebk/screen` (12 big-screen components + `ScreenRenderer` JSON engine + 4 big-screen runtime hooks).
- **Headless Hooks**: `useGlobalConfig`, `useRequest`, `useTable`, `useDict` (with global cache & in-flight deduplication), `usePermission`, `useModal`, `useFormDraft`, `useTheme`, `useLocale`, `useNamespace`.
- **Theme, i18n & AI-Native**: Built on Element Plus CSS Variables (`--el-*` -> `--vebk-*`) with multi-brand presets, Dark Mode, `zh-cn` / `en` locales, `llms.txt`, and `component-schema.json`.
- **Tree-shaking & Volar**: ESM/CJS/UMD bundles, per-component CSS, `VebkResolver` / `VebkChartsResolver` / `VebkScreenResolver` for `unplugin-vue-components`, and `@vebk/ui/global` Volar types.

## Quick Start

```ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import VebkUI from '@vebk/ui'
import '@vebk/ui/dist/index.css'
import App from './App.vue'

createApp(App).use(ElementPlus).use(VebkUI).mount('#app')
```

## On-Demand Import with `VebkResolver`

```ts
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { VebkResolver } from '@vebk/ui/resolver'

export default {
  plugins: [
    Components({
      resolvers: [ElementPlusResolver(), VebkResolver()],
    }),
  ],
}
```
