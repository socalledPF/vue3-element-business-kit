# Quick Start (English)

`@vebk/ui` is an open-source enterprise **Vue 3.4+ / TypeScript 5 / Element Plus 2.8+** business component suite, paired with optional **`@vebk/charts`** (KPI cards & ECharts wrapper) and **`@vebk/screen`** (7x24 big-screen visualization & Schema JSON engine).

- **Online SFC Playground**: [Open Playground](/playground)
- **Live Admin Demo (CloudPulse Console)**: [Open Live Demo](https://socalledpf.github.io/vue3-element-business-kit/demo/)
- **Source Repository**: [GitHub](https://github.com/socalledPF/vue3-element-business-kit)

---

## 0. One-Minute Project Scaffold (`@vebk/create`)

```bash
# Interactive wizard (RBAC / @vebk/charts / @vebk/screen / i18n / Brand theme)
pnpm create @vebk my-admin

# Non-interactive presets
pnpm create @vebk my-admin --yes
pnpm create @vebk my-crud --minimal --yes
```

---

## 1. Manual Installation

```bash
pnpm add @vebk/ui element-plus @element-plus/icons-vue

# Optional packages
pnpm add @vebk/charts @vebk/screen echarts
```

---

## 2. Recommended Setup (On-Demand Resolvers)

Configure `unplugin-vue-components` in `vite.config.ts` so components and their transitive CSS closures are imported automatically:

```ts
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { VebkChartsResolver, VebkResolver, VebkScreenResolver } from '@vebk/ui/resolver'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    vue(),
    Components({
      dts: 'components.d.ts',
      resolvers: [
        ElementPlusResolver({ importStyle: false }),
        VebkResolver({ importStyle: 'css' }),
        VebkChartsResolver({ importStyle: 'css' }),
        VebkScreenResolver({ importStyle: 'css' }),
      ],
    }),
  ],
})
```

In `src/main.ts`, register Element Plus styles, the `v-permission` directive, and (if using `@vebk/charts` or `@vebk/screen`) bind ECharts once:

```ts
import { createApp } from 'vue'
import * as echarts from 'echarts'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@vebk/ui/theme/base.css'
import { vPermission } from '@vebk/ui'
import { setEChartsProvider } from '@vebk/charts'
import App from './App.vue'

setEChartsProvider(echarts)

const app = createApp(App)
app.directive('permission', vPermission)
app.mount('#app')
```

### Volar Global Component Types

Add the published global declarations in `tsconfig.json`:

```json
{
  "compilerOptions": {
    "types": ["@vebk/ui/global", "@vebk/charts/global", "@vebk/screen/global"]
  }
}
```

---

## 3. Global Business Context (`ProConfigProvider`)

Wrap your root layout once to share locale (`en` / `zhCn`), pagination protocol, deduplicated dictionary caching, RBAC permission checks, and upload adapters across `@vebk/ui`, `@vebk/charts`, and `@vebk/screen`:

```vue
<script setup lang="ts">
import { en } from '@vebk/ui'
import elEn from 'element-plus/es/locale/lang/en'

const dictConfig = {
  request: async (dictType: string) => {
    const res = await fetch(`/api/dicts/${dictType}`)
    return res.json()
  },
}

const permissionConfig = {
  hasPermission: (code: string | string[]) => {
    const granted = new Set(['member:view', 'member:edit'])
    return Array.isArray(code) ? code.some((c) => granted.has(c)) : granted.has(code)
  },
}
</script>

<template>
  <ProConfigProvider :locale="en" :el-locale="elEn" :dict="dictConfig" :permission="permissionConfig">
    <RouterView />
  </ProConfigProvider>
</template>
```

---

## 4. Tree-Shakeable Business Utilities (`@vebk/ui/utils`)

Import zero-dependency enterprise helpers directly from the `@vebk/ui/utils` subpath without bloating your main UI bundle:

```ts
import {
  listToTree,
  filterTree,
  createBusinessValidators,
  parseContentDisposition,
  downloadBlob,
  safeSum,
  moneyToChinese,
  formatDuration,
  createStorage,
  parseQuery,
  stringifyQuery,
} from '@vebk/ui/utils'

const validators = createBusinessValidators({ trigger: 'blur' })
const total = safeSum([0.1, 0.2, 99.7]) // 100
```

---

## Next Steps

- Inspect the complete standalone reference app in [`examples/admin-demo`](https://github.com/socalledPF/vue3-element-business-kit/tree/main/examples/admin-demo) or launch the [Live CloudPulse Console Demo](https://socalledpf.github.io/vue3-element-business-kit/demo/).
- Explore [Architecture Design](/guide/architecture), [Roadmap](/guide/roadmap), and [AI-Native `llms.txt` & Agent Skills](/guide/ai-native).
