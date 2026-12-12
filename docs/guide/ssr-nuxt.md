# Nuxt 3 / SSR 零水合接入指南

`@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 从 `v1.4.0` 起通过了全链路 Node.js SSR（真实无 `window` / `document` 服务端渲染）与 **Nuxt 3 Universal SSR** 零水合报错验证。

## 1. 组件库侧内置的 SSR 水合边界保障

在 SSR 场景下，常见的 Hydration Mismatch 往往来源于服务端与客户端初始渲染不一致（如 `localStorage` 读值、`ResizeObserver` 测量、`loading` 状态提前切换、隐式 Popper Teleport）。套件已内置以下防护：

1. **安全全局访问守卫**：所有 `window` / `document` / `ResizeObserver` / `localStorage` 访问与命令式调用（`openProDialog` / `openProDrawer` / `applyTheme`）均具备服务端空操作兜底；`@vebk/ui/utils` 纯工具函数全量支持 Node 环境直接执行。
2. **首帧确定性水合（零 `localStorage` 抢跑）**：
   - `ProTable` 的持久化列配置（`persistenceKey`）与 `ProFilterViews` 的本地自定义视图均在 `onMounted` 后才读取 `localStorage`，保证首帧 SSR HTML 与客户端激活 DOM 100% 一致。
   - `useTable` 在组件 `setup()` 内的 `immediate` 首屏请求延后至 `onMounted` 执行，避免客户端水合前 `loading` 提前翻转为 `true` 引发 `v-loading` 节点不匹配，同时避免 Node SSR 侧泄漏未等待的异步请求。
   - `useTheme({ ssrSafe: true })` 在 `setup()` 首帧保持与服务端一致的默认主题状态，于 `onMounted` 恢复本地持久化主题并应用 CSS 变量。
   - `ProTable` 工具栏密度菜单、列设置弹层与 `ProFilterViews` 保存弹层均启用 `:persistent="false"`，避免服务端输出多余 `#el-popper-container` 隐藏节点。
3. **图表与大屏零服务端泄漏**：
   - `ProChart` 初始 `isDark` 确定为 `false`，在 `onMounted` 阶段同步当前主题并挂载 `MutationObserver` / ECharts 实例。
   - `useScreenData` 的轮询定时器、WebSocket 与 SSE 连接仅在浏览器环境启动，服务端渲染阶段零定时器与连接泄漏。

---

## 2. Nuxt 3 推荐接入配置

仓库内已内置完整可运行的 Nuxt 3 冒烟工程 [`examples/nuxt-ssr-smoke`](https://github.com/socalledPF/vue3-element-business-kit/tree/main/examples/nuxt-ssr-smoke)，推荐按以下两步接入。

### 第一步：`nuxt.config.ts`

将 `element-plus` 与 `@vebk/*` 加入 `build.transpile` 并按需引入样式：

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  ssr: true,
  build: {
    transpile: ['element-plus', '@vebk/ui', '@vebk/charts', '@vebk/screen'],
  },
  css: [
    'element-plus/dist/index.css',
    'element-plus/theme-chalk/dark/css-vars.css',
    '@vebk/ui/dist/index.css',
    '@vebk/charts/dist/index.css',
    '@vebk/screen/dist/index.css',
  ],
})
```

### 第二步：注册插件并注入 Element Plus SSR 确定性 ID (`plugins/vebk.ts`)

> [!IMPORTANT]
> Element Plus 在 Nuxt 3 SSR 下需要完成两项配置以保证 100% 零水合警告：
> 1. 通过 `ID_INJECTION_KEY` 与 `ZINDEX_INJECTION_KEY` 提供确定性初始值；
> 2. 在 `app:rendered` 服务端钩子中将 Element Plus 的 `#el-popper-container-<prefix>` Teleport 容器输出到 `ssrContext.teleports.body`（Nuxt 默认只输出 `body` 与 `#teleports`，未输出自定义 popper 容器会导致 `ElTooltip` / `ElSelect` / `ElPopover` 触发水合子节点不匹配）。

```ts
// plugins/vebk.ts
import ElementPlus, { ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import VebkUI from '@vebk/ui'
import VebkCharts from '@vebk/charts'
import VebkScreen from '@vebk/screen'

const EP_ID_PREFIX = 1024

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.provide(ID_INJECTION_KEY, {
    prefix: EP_ID_PREFIX,
    current: 0,
  })
  nuxtApp.vueApp.provide(ZINDEX_INJECTION_KEY, {
    current: 2000,
  })

  if (import.meta.server) {
    nuxtApp.hook('app:rendered', ({ ssrContext }) => {
      const popperId = `el-popper-container-${EP_ID_PREFIX}`
      const popperHtml = ssrContext?.teleports?.[`#${popperId}`]
      if (popperHtml && ssrContext?.teleports) {
        ssrContext.teleports.body =
          (ssrContext.teleports.body ?? '') + `<div id="${popperId}">${popperHtml}</div>`
      }
    })
  }

  nuxtApp.vueApp.use(ElementPlus)
  nuxtApp.vueApp.use(VebkUI)
  nuxtApp.vueApp.use(VebkCharts)
  nuxtApp.vueApp.use(VebkScreen)
})
```

---

## 3. 页面编写要点（`useTheme` 与大屏时钟）

1. **主题持久化开启 `ssrSafe: true`**：

```ts
const { dark, setDark, setPreset } = useTheme({
  initialPreset: 'enterprise-indigo',
  persistenceKey: 'nuxt-admin-theme',
  ssrSafe: true,
})
```

2. **大屏动态实时时钟**：若在 SSR 页面直出 `ScreenHeader`，建议传入 `:show-clock="false"`（或用 `<ClientOnly>` 包裹实时时钟区域），避免服务端渲染时间戳与浏览器水合时刻相差 1 秒造成文本不匹配。
3. **离线验证命令**：在 Monorepo 根目录构建后，可执行以下脚本在真实 Nuxt 3 Nitro 服务端 + 无头浏览器中验证 HTTP 200 服务端直出 HTML 与零 Vue Hydration Warning：

```bash
pnpm build
pnpm --dir examples/nuxt-ssr-smoke install --no-frozen-lockfile
pnpm --dir examples/nuxt-ssr-smoke build
pnpm --dir examples/nuxt-ssr-smoke verify
```
