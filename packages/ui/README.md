# @vebk/ui

Enterprise-grade business component library built on **Vue 3** and **Element Plus** (`Pro*` series).

## Features

- **10 Business Components**: `ProConfigProvider`, `ProTable`, `ProSearch`, `ProForm` (`SchemaForm`), `ProDialog`, `ProDrawer`, `ProDescriptions`, `ProDictTag`, `ProActionBar`, `ProUpload`, plus `v-permission` directive and imperative modal helpers (`openProDialog`, `useProDialog`, `openProDrawer`, `useProDrawer`).
- **Headless Hooks**: `useRequest`, `useTable`, `useDict` (with global cache & in-flight deduplication), `usePermission`, `useModal`, `useLocale`, `useNamespace`.
- **Theme & i18n**: Built on Element Plus CSS Variables (`--el-*` -> `--vebk-*`) with seamless Dark Mode & `zh-cn` / `en` locale support.
- **Tree-shaking & Volar**: ESM/CJS/UMD bundles, per-component CSS, `VebkResolver` for `unplugin-vue-components`, and `global.d.ts`.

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
