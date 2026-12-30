# vue3-element-business-kit (`@vebk/*`)

<p align="center">
  <a href="./README.md">简体中文</a> | <strong>English</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@vebk/ui"><img src="https://img.shields.io/npm/v/@vebk/ui?label=%40vebk%2Fui&color=4f46e5" alt="@vebk/ui version" /></a>
  <a href="https://www.npmjs.com/package/@vebk/charts"><img src="https://img.shields.io/npm/v/@vebk/charts?label=%40vebk%2Fcharts&color=0f9d58" alt="@vebk/charts version" /></a>
  <a href="https://www.npmjs.com/package/@vebk/screen"><img src="https://img.shields.io/npm/v/@vebk/screen?label=%40vebk%2Fscreen&color=0284c7" alt="@vebk/screen version" /></a>
  <a href="https://github.com/socalledPF/vue3-element-business-kit/actions/workflows/ci.yml"><img src="https://github.com/socalledPF/vue3-element-business-kit/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
</p>

An open-source enterprise **Vue 3 + TypeScript + Element Plus** business component, dashboard analytics, and 7x24 big-screen visualization ecosystem — engineered with zero heavy-dependency core bloat, container-width responsiveness, strict API contract tests, and AI-Native artifacts (`llms.txt`, `component-schema.json`, Agent Skills).

- **Live Documentation**: https://socalledpf.github.io/vue3-element-business-kit/
- **Online SFC Playground**: https://socalledpf.github.io/vue3-element-business-kit/playground
- **Online Big-Screen Designer Studio**: https://socalledpf.github.io/vue3-element-business-kit/screen-studio
- **Live Admin Demo (CloudPulse Console)**: https://socalledpf.github.io/vue3-element-business-kit/demo/
- **CLI Scaffolder & MCP Server**: `pnpm create @vebk my-admin` | `npx -y @vebk/mcp`
- **English Quick Start**: [docs/guide/getting-started-en.md](./docs/guide/getting-started-en.md)
- **Architecture & Roadmap**: [Architecture Guide](./docs/guide/architecture.md) | [Roadmap](./ROADMAP.md)

---

## Published Packages

| Package | Purpose | Highlights |
| --- | --- | --- |
| **`@vebk/ui`** | Core enterprise mid-office suite | 20 `Pro*` components (`ProTable`, `ProForm`, `ProSearch`, `ProSelect`, `ProImport`, `ProStepForm`, `ProTabForm`, `ProPageLayout`, `ProSplitLayout`, `ProTimeline`, `ProDiff`, `ProDialog`, `ProDrawer`, etc.), 10 headless hook families, `v-permission`, tree-shakeable `@vebk/ui/utils` subpath, `VebkResolver`, Volar types, and `llms.txt` |
| **`@vebk/charts`** | Optional analytics & KPI widgets | `ProStatCard` (zero-dep SVG sparklines) + `ProChart` (auto-resize & dark-mode syncing ECharts wrapper with optional `echarts` peerDependency) + `VebkChartsResolver` |
| **`@vebk/screen`** | Enterprise 7x24 big-screen SDK | 13 `Screen*` components (including 9 pure-SVG header/panel vector borders, 6-family `ScreenDecoration`, and opt-in `animated` switch), 3-layer stage (`#backdrop` / `#stage` / `#overlay`), 4 realtime/scale/linkage/theme hooks, `ScreenRenderer` Schema JSON engine + `VebkScreenResolver` |
| **`@vebk/screen-geo`** | IOC GIS & map stage adapters | ECharts Geo, MapLibre GL, AMap (高德地图), offline SVG fallback, and anti-scale coordinate picking (`createAntiScaleCoordinatePicker`) for `ScreenMapStage` with optional `peerDependencies` |
| **`@vebk/screen-video`** | IOC multi-protocol video adapters | HLS (`hls.js` + native Safari), HTTP-FLV (`flv.js`), zero-dep WebRTC/WHEP, and URL-routing `createAutoVideoAdapter` with exponential backoff reconnect for `ScreenVideoWall` |
| **`@vebk/screen-designer`** | Visual low-code big-screen studio | Grid + free-canvas drag/resize with magnetic snap guides, layer tree, property & props JSON inspector, live theme & `ScreenRenderer` preview, reactive `registerScreenWidget()` palette, and zero-edit `ScreenSchema` JSON round-trip |
| **`@vebk/create`** | Zero-dep CLI project scaffolder | Interactive & CI (`--yes` / `--minimal`) Vue 3 + Element Plus + `@vebk/*` app generator (`pnpm create @vebk`) with optional RBAC, Charts, Screen, i18n, and 5 brand theme presets |
| **`@vebk/mcp`** | Local AI IDE MCP Server | Offline-ready Model Context Protocol server for Cursor / Claude Code / Antigravity with 6 read-only tools (catalog query, 7 page scaffolds, static code auditor), 3 resources, and 2 prompts |

---

## Quick Install

```bash
pnpm add @vebk/ui element-plus @element-plus/icons-vue

# Optional analytics & big-screen suites
pnpm add @vebk/charts @vebk/screen echarts
```

### On-Demand Auto Import (Recommended)

```ts
// vite.config.ts
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { VebkChartsResolver, VebkResolver, VebkScreenResolver } from '@vebk/ui/resolver'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    vue(),
    Components({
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

### Tree-Shakeable Business Utilities (`@vebk/ui/utils`)

```ts
import {
  listToTree,
  createBusinessValidators,
  parseContentDisposition,
  downloadBlob,
  safeSum,
  moneyToChinese,
  createStorage,
  parseQuery,
  stringifyQuery,
} from '@vebk/ui/utils'
```

---

## Local Monorepo Commands

```bash
pnpm install
pnpm dev              # Local Playground (http://localhost:5174)
pnpm docs:dev         # VitePress Docs (http://localhost:5175)
pnpm typecheck        # TypeScript strict check
pnpm lint             # ESLint 9
pnpm lint:style       # Stylelint (SCSS + Vue SFC)
pnpm test:coverage    # Vitest suite (85%+ coverage gate)
pnpm build            # Build @vebk/ui, @vebk/charts, @vebk/screen + gzip budgets
pnpm test:e2e         # Playwright 5-viewport visual, design-token & CRUD regression
pnpm test:visual      # Strict Playwright pixel-diff snapshot gate (VISUAL_SNAPSHOT=1)

# Standalone Nuxt 3 Universal SSR zero-hydration smoke app
pnpm --dir examples/nuxt-ssr-smoke install --no-frozen-lockfile
pnpm --dir examples/nuxt-ssr-smoke build
pnpm --dir examples/nuxt-ssr-smoke verify

# Standalone real-npm consumer demo (CloudPulse Console, http://localhost:5180)
pnpm --dir examples/admin-demo install
pnpm --dir examples/admin-demo dev
```

---

## Governance & Community

- **Contributing Guide**: [CONTRIBUTING.md](./CONTRIBUTING.md)
- **Code of Conduct**: [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)
- **Security Policy**: [SECURITY.md](./SECURITY.md)
- **Changelog & Roadmap**: [CHANGELOG.md](./CHANGELOG.md) | [ROADMAP.md](./ROADMAP.md)
- **License**: [MIT](./LICENSE)
