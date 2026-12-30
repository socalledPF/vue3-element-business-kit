# 架构设计 (Architecture)

本文档系统阐述 `@vebk/ui`、`@vebk/charts`、`@vebk/screen` 以及大屏扩展套件（`@vebk/screen-geo` / `@vebk/screen-video` / `@vebk/screen-designer`）与工程工具链（`@vebk/create` / `@vebk/mcp`）的整体架构分层、包边界划分、核心运行时机制、按需构建管线以及安全与质量防线，供业务架构师、核心维护者与二次扩展开发者参考。

---

## 一、设计定位与核心架构原则

本仓库面向企业多业务线中后台与大屏监控场景，基于 **Vue 3.5+ / TypeScript 5 / Element Plus 2.8+** 构建，核心遵循五项架构约束：

1. **重依赖隔离原则**：主包 `@vebk/ui` 严禁直接耦合 `echarts`、`xlsx`、GIS 地图或视频播放引擎；经营看板独立分包为 `@vebk/charts`，企业大屏独立分包为 `@vebk/screen`，表格导入/导出与大屏地图/视频能力均通过适配器协议按需挂载。
2. **无头逻辑与视图分离**：异步竞态管理、表格分页引擎、字典并发去重、表单草稿持久化、主题色阶计算与大屏缩放/数据状态机全部下沉至 `@vebk/hooks` 与 `@vebk/screen/runtime`，确保组件薄层化且便于业务方脱离默认 UI 自由组合。
3. **容器级响应式优先**：中后台页面大量存在可折叠侧边栏、左树右表、抽屉与弹窗内嵌容器；复合布局组件（如 `ProSearch`、`ProChart`、`ProTable` 虚拟滚动）统一基于 `ResizeObserver` 感知**实际容器宽度**，而非单一视口 `@media` 断点。
4. **业务工具克制边界**：通用集合/日期/加密交由 `es-toolkit`、`dayjs` 与安全 SDK；本仓库仅沉淀与中后台组件强协同的零依赖业务工具，通过独立可 Tree-Shaking 子路径 `@vebk/ui/utils` 暴露，避免拖累主包体积。
5. **契约稳定与 AI-Native**：进入 `v1.x` 后以自动化契约测试锁死公开导出，构建期同步产出 `llms.txt`、`component-schema.json` 及 `skills/` 供 Coding Agent 准确消费。

---

## 二、Monorepo 分层与包依赖拓扑

项目采用 pnpm Monorepo 管理，内部基础包仅在构建期打包合并进对外发布包，对外提供 **9 个零私有依赖泄漏的独立 npm 包**，形成严格无环的四层有向依赖图：

```text
+------------------------------------------------------------------------------+
|  L4: 对外发布包 (8 Published npm Packages) & 外部消费验证                       |
|                                                                              |
|   核心套件 (3 包):                                                             |
|   @vebk/ui (主包)               @vebk/charts (可选)       @vebk/screen (可选) |
|   |- . (21 组件 + 10 Hooks)     |- ProStatCard            |- 15 Screen* 组件  |
|   |- ./utils (5 大业务工具集)    |- ProChart (echarts?)    |- ScreenRenderer   |
|   |- ./resolver (3大 Resolver)  |- ./global               |- 6 大屏运行时/导出|
|   |- ./locale/* & ./theme/*                               |- ./global        |
|   |- ./llms.txt & schema.json                                                |
|                                                                              |
|   大屏扩展与工具链 (6 包):                                                     |
|   @vebk/screen-geo       @vebk/screen-video       @vebk/screen-3d            |
|   @vebk/screen-designer  @vebk/create (CLI)       @vebk/mcp (AI MCP Server)  |
|                                                                              |
|   [独立外部消费者校验: examples/admin-demo & examples/nuxt-ssr-smoke]         |
+------------------------------------------------------------------------------+
                                     ^
                                     | 构建期由 internal/build 打包与重写 .d.ts
+------------------------------------------------------------------------------+
|  L3: 内部组件与按需解析层 (Private Workspace Packages)                         |
|   @vebk/components (20 Pro* 组件 + v-permission + 命令式弹窗/抽屉)             |
|   @vebk/resolver   (VebkResolver / VebkChartsResolver / VebkScreenResolver)  |
+------------------------------------------------------------------------------+
                                     ^
+------------------------------------------------------------------------------+
|  L2: 无头业务状态底座 (Headless Hooks)                                         |
|   @vebk/hooks (useGlobalConfig / useRequest / useTable / useDict /           |
|                usePermission / useModal / useFormDraft / useTheme /          |
|                useLocale / useNamespace)                                     |
+------------------------------------------------------------------------------+
                                     ^
+------------------------------------------------------------------------------+
|  L1: 零 Vue/UI 重依赖基础层 (Foundation)                                       |
|   @vebk/utils (格式化/脱敏/安全URL/CSV/树/校验/文件下载/BigInt财务/存储查询)    |
|   @vebk/locale (zh-cn / en 词条与插值引擎)                                     |
|   @vebk/theme  (Dart Sass @use BEM 样式与 --vebk-* Token 映射)                 |
+------------------------------------------------------------------------------+
```

### 工作区目录职责一览

| 目录 | 定位 | 是否发布至 npm |
| --- | --- | --- |
| `packages/ui` | `@vebk/ui` 主包发布壳与子路径导出定义 | 是 (`@vebk/ui`) |
| `packages/charts` | 经营看板组件 (`ProStatCard` / `ProChart`) | 是 (`@vebk/charts`) |
| `packages/screen` | 企业大屏套件与 Schema JSON 渲染引擎 | 是 (`@vebk/screen`) |
| `packages/screen-geo` | IOC GIS 与地图舞台适配器（ECharts Geo / MapLibre / AMap / 离线 SVG） | 是 (`@vebk/screen-geo`) |
| `packages/screen-video` | IOC 多协议视频流适配器（HLS / FLV / WebRTC / 自动路由） | 是 (`@vebk/screen-video`) |
| `packages/screen-3d` | IOC 3D 数字孪生舞台适配器（Three.js / TresJS 可选 peerDep、反缩放热点、WebGL 释放与流回放调试器） | 是 (`@vebk/screen-3d`) |
| `packages/screen-designer` | 可视化低代码大屏编排器与 Schema JSON 校验协议 | 是 (`@vebk/screen-designer`) |
| `packages/create-vebk` | 零运行时依赖交互式项目脚手架 (`pnpm create @vebk`) | 是 (`@vebk/create`) |
| `packages/mcp` | 本地离线 AI IDE MCP Server (`npx -y @vebk/mcp`) | 是 (`@vebk/mcp`) |
| `packages/components` | 20 个核心中后台 `Pro*` 组件源码 | 否（打包进 `@vebk/ui`） |
| `packages/hooks` | 无头业务 Hooks 与全局上下文定义 | 否（按需内联打包） |
| `packages/utils` | 核心工具与 `@vebk/ui/utils` 业务工具集源码 | 否（按需内联打包） |
| `packages/theme` | SCSS BEM 样式源码与设计 Token | 否（编译输出至 `@vebk/ui/theme`） |
| `packages/locale` | `zh-cn` / `en` 多语言词条 | 否（打包至 `@vebk/ui/locale/*`） |
| `packages/resolver` | `unplugin-vue-components` 三大解析器 | 否（打包至 `@vebk/ui/resolver`） |
| `internal/build` | 多格式构建、`.d.ts` 重写、体积预算与 AI 产物生成 | 否 |
| `docs` / `playground` | VitePress 文档站与本地全功能联调沙箱 | 否 |
| `examples/admin-demo` | 隔离 Workspace 的完整后台 Demo（直接消费 npm 线上包） | 否 |
| `skills/` | `vebk-ui` 与 `vebk-screen` Coding Agent Skills | 否（随仓库与文档分发） |

---

## 三、核心运行时架构

### 1. 跨包配置上下文穿透 (`ProConfigProvider` + `Symbol.for`)

`ProConfigProvider` 支持根节点配置与局部多层级嵌套覆写（语言、尺寸、空态占位、分页协议、字典服务、权限判定、默认上传器）。

在独立分包场景下，`@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 各自在构建产物中内联了轻量的 `@vebk/hooks/context` 副本。如果使用局部 `Symbol()` 作为 `InjectionKey`，`@vebk/ui` 中挂载的 `ProConfigProvider` 将无法被 `@vebk/charts` 中的 `ProStatCard` 读取。

为此，`packages/hooks/src/context.ts` 统一采用全局符号注册表：

```ts
export const VEBK_CONFIG_CONTEXT_KEY = Symbol.for(
  'vebk.config.context',
) as InjectionKey<ComputedRef<VebkGlobalConfig>>
```

- 无论组件来自哪个已构建的独立 ESM/CJS 产物，只要处于同一 JS 运行时，均共享同一个 `InjectionKey`；
- 在组件外部或未包裹 `ProConfigProvider` 时，`useGlobalConfig()` 自动回退到全局默认配置 `fallbackConfigRef`；
- 该机制由 `tests/cross-bundle.spec.ts` 在真实构建后的 ESM 产物上持续执行跨包互操作回归。

### 2. 命令式弹窗/抽屉的上下文继承 (`useProDialog` / `useProDrawer`)

命令式调用（`openProDialog` / `openProDrawer`）需要动态向 `document.body` 挂载独立的 VNode，常见痛点是丢失局部 `ProConfigProvider`、Vue Router 或 Pinia 上下文。

组件库通过双层上下文继承机制解决这一问题：

1. **应用级兜底**：在 `app.use(VebkUI)` 时通过 `setInstalledAppContext(app._context)` 记录宿主应用上下文；
2. **组件树原型链继承**：在 `setup()` 中调用 `useProDialog()` / `useProDrawer()` 时，捕获当前组件实例的 `provides`，通过 `Object.create(instanceProvides)` 派生新的 `AppContext`，使命令式打开的弹窗/抽屉自动继承最近的嵌套 `ProConfigProvider`（包括权限、字典、局部多语言）；
3. **作用域自动清理**：借助 `onScopeDispose`，当宿主页面卸载时自动销毁仍处于打开状态的命令式浮层并释放 DOM 容器与定时器。

### 3. 统一 Schema 驱动与共享渲染底座

```text
                +------------------------------+
                |  ProTableColumn / ProFormSchema |
                +---------------+--------------+
                                |
       +------------------------+------------------------+
       v                        v                        v
+--------------+       +-----------------+      +------------------+
|  ProSearch   |       | ProFormField    |      | ProValueDisplay  |
|  (容器 Grid)  |       | (20+ 录入控件)   |      | (统一只读值渲染)  |
+--------------+       +--------+--------+      +--------+---------+
       ^                        ^                        ^
       |                        |                        |
       +-------- ProTable (行内编辑/虚拟滚动/safeSum汇总) -+
       +-------- ProForm / ProFormList / ProStepForm / ProTabForm
       +-------- ProDescriptions / ProDialog / ProDrawer
```

- **单一真源**：`ProTable` 可直接从 `columns` 派生顶部 `ProSearch` 表单，行内编辑复用了 `ProFormField`，只读单元格与 `ProDescriptions` 共享 `ProValueDisplay`（统一处理金额、百分比、日期、字典标签、脱敏与明文切换、一键复制）；
- **字典并发去重 (`useDict`)**：同一页面多个表格列、表单项或标签并发请求同一 `dictType` 时，`useDict` 合并 in-flight Promise 只发 1 次网络请求，并按 `cacheTtl` 缓存结果，支持 `clearDictCache()` 主动失效；
- **高精度财务汇总**：`ProTable` 的 `sum` / `avg` 汇总行底层调用 `@vebk/utils` 的 `BigInt` 整数缩放 `safeSum`，避免 `0.1 + 0.2 = 0.30000000000000004` 浮点漂移；
- **万级性能切换**：`ProTable` 设置 `virtual` 时无缝切换至 `ElAutoResizer + ElTableV2` 虚拟渲染，仍保持统一的 `ProValueDisplay` 与 `ProActionBar` 单元格能力。

### 4. 企业级大屏三层画布与双轨引擎 (`@vebk/screen`)

`@vebk/screen` 针对 7×24 监控中心、指挥大屏与 IOC 智慧园区设计了三层解耦架构：

```text
+-------------------------------------------------------------------+
|  Overlay Layer (#overlay)  — 1:1 未缩放，承载弹窗、下钻抽屉与 HUD   |
+-------------------------------------------------------------------+
|  Stage Layer (#stage)      — 按 fit / stretch / scroll-y /        |
|                              responsive 缩放，渲染 24 列栅格或画布  |
|                              (ScreenHeader + ScreenGrid/Renderer) |
+-------------------------------------------------------------------+
|  Backdrop Layer (#backdrop)— 1:1 未缩放，承载 GIS 地图 / 3D WebGL  |
|                              彻底避免 CSS transform 导致点击坐标漂移|
+-------------------------------------------------------------------+
```

- **Pro-Code + Schema JSON 双轨**：既可手写 `<ScreenContainer>` + `<ScreenGrid>` + 业务卡片，也可直接将 JSON Schema 交给 `<ScreenRenderer>` 渲染，并通过 `#widget-<id>` 插槽在任意节点混编自定义 Vue 组件；
- **7×24 运维韧性 (`useScreenData`)**：支持 HTTP 轮询 / WebSocket / SSE，页面切入后台时自动降频暂停，网络断连时保留末次有效数据并点亮面板 `stale` 状态灯，汇报演示态 (`demoMode`) 可一键回退演示数据；
- **零重依赖 IOC 协议**：`ScreenMapStage` 与 `ScreenVideoWall` 仅定义标准 `ScreenStageAdapter` / `ScreenVideoAdapter` 挂载接口，不打包任何地图或流媒体 SDK。

---

## 四、样式、主题与自动按需加载架构

### 1. Design Token 与暗黑模式映射

- 所有组件样式位于 `packages/theme/src`，采用 Dart Sass `@use` 与 `vebk-*` BEM 命名规范；
- 组件内部只消费 `--vebk-*` 语义变量，默认映射到 Element Plus 的 `--el-*` 变量，天然跟随宿主品牌色与 `html.dark` 暗黑切换；
- `useTheme` / `applyTheme` 通过 `mixHexColor` 在运行时动态计算主色明暗色阶并同步写入 `--el-color-primary-*` 与 `--vebk-*`，支持三档密度、圆角预设与 `localStorage` 持久化。

### 2. BFS 级联按需样式解析 (`VebkResolver`)

传统按需加载常遇到“引入复合组件（如 `ProTable`）却遗漏其内部子组件样式（如 `ProSearch`、`ProFilterViews`、`ProActionBar`）”的问题。

`packages/resolver/src/index.ts` 内置了组件样式依赖图 `VEBK_COMPONENT_STYLE_DEPS`，在解析组件名时通过广度优先搜索（BFS）收集完整样式闭包：

```text
ProTable
  ├── pro-table.css
  ├── pro-search.css ──▶ pro-select.css / pro-upload.css / pro-dict-tag.css
  ├── pro-filter-views.css
  └── pro-action-bar.css
```

- `VebkResolver` 自动注入 `base.css` 与精确的组件 CSS/SCSS 闭包；
- `VebkChartsResolver` 与 `VebkScreenResolver` 分别按需注入 `@vebk/charts/dist/index.css` 与 `@vebk/screen/dist/index.css`；
- 命令式调用（`openProDialog` / `openProDrawer`）因未经过模板扫描，文档明确指引显式引入对应组件 CSS 或全局 `index.css`。

---

## 五、构建管线与体积预算 (`internal/build`)

执行 `pnpm build` 时，`internal/build/src/index.ts` 串行驱动完整多包构建管线：

1. **多入口模块构建**：使用 Vite Library Mode 输出 `@vebk/ui` 的 `es/` (ESM) 与 `lib/` (CJS)，覆盖主入口、`/resolver`、`/utils`、`/locale/lang/*`，Rollup 自动抽离公共 chunk 避免重复打包；
2. **全量产物构建**：生成 `dist/index.full.mjs` 与 `dist/index.full.umd.js`（外部化 `vue`、`element-plus`、`@element-plus/icons-vue`）；
3. **样式分层编译**：输出全量 `dist/index.css`、`theme/base.css`、逐组件 `theme/components/*.css` 及原始 SCSS 源码；
4. **声明生成与路径重写门禁**：通过 `vue-tsc` 生成类型声明后，由 `rewriteDtsSpecifiers()` 将内部 `@vebk/*` workspace 路径全部重写为相对路径，并执行正则扫描——**一旦检测到任何私有 workspace 包名泄漏即刻阻断构建**；同步生成三包 Volar `global.d.ts`；
5. **独立子包与 AI 产物构建**：分别独立构建 `@vebk/charts`、`@vebk/screen`、`@vebk/screen-geo`、`@vebk/screen-video`、`@vebk/screen-designer`、`@vebk/create` 与 `@vebk/mcp`，再由 `ai-gen.ts` 生成覆盖全生态的 `llms.txt` 与 `component-schema.json`；
6. **硬性 gzip 体积预算门禁**：每次构建自动统计并校验 14 项核心产物 gzip 体积，任一项超限即构建失败：

| 产物 | gzip 预算上限 | 设计意图 |
| --- | --- | --- |
| `@vebk/ui/es/index.mjs` | `≤ 85 kB` | 保障 21 个核心 `Pro*` 组件按需与主入口轻量 |
| `@vebk/ui/es/utils/index.mjs` | `≤ 10 kB` | 严控业务工具子路径克制边界 |
| `@vebk/ui/dist/index.full.mjs` | `≤ 66 kB` | 防止重依赖意外渗入全量包 |
| `@vebk/ui/dist/index.full.umd.js` | `≤ 66 kB` | 保障 CDN 场景首屏加载 |
| `@vebk/ui/dist/index.css` | `≤ 10 kB` | 复用 Element Plus Token，避免样式冗余 |
| `@vebk/charts/es/index.mjs` | `≤ 15 kB` | `echarts` 仅作为可选 peerDependency |
| `@vebk/charts/dist/index.css` | `≤ 4 kB` | 轻量看板卡片样式 |
| `@vebk/screen/es/index.mjs` | `≤ 48 kB` | 含 15 个组件（9 款标题/面板矢量边框、`ScreenDecoration`、`ScreenCarousel`、`ScreenTabStage`）、告警/导出运行时与 3 套行业整屏模板，隔离 GIS / 3D / 视频 / PDF 等重型引擎 |
| `@vebk/screen/dist/index.css` | `≤ 8 kB` | 精简大屏主题、矢量边框与多屏切换舞台样式 |
| `@vebk/screen-geo/es/index.mjs` | `≤ 8 kB` | 轻量地图适配壳，GIS SDK 均为可选 peerDependency |
| `@vebk/screen-video/es/index.mjs` | `≤ 8 kB` | 轻量视频流适配壳，流媒体 SDK 均为可选 peerDependency |
| `@vebk/screen-3d/es/index.mjs` | `≤ 12 kB` | 轻量 3D 数字孪生与流回放调试包，`three` / `@tresjs/core` 为可选 peerDependency |
| `@vebk/screen-designer/es/index.mjs` | `≤ 45 kB` | 零外部拖拽框架的三栏低代码编排器（含多选成组锁定、像素标尺、Vue SFC 出码、Screen Theme Studio 与草稿持久化） |
| `@vebk/screen-designer/dist/index.css` | `≤ 6 kB` | 精简编排器舞台与面板样式 |

---

## 六、安全防护与分层质量防线

### 内置安全基线

- **原型污染防护**：`getByPath`、`setByPath`、`deepMerge`、`parseQuery` 与 `@vebk/screen-designer` 的 `clonePlainValue` / `validateScreenSchema` 统一拦截或剥离 `__proto__`、`constructor`、`prototype` 危险键名；
- **金融计算指数限幅**：`finance.ts` 对输入长度、有效数字位数与科学计数法指数设硬上限，阻断极端科学计数法字符串触发巨量 `BigInt` 幂运算阻塞主线程；
- **XSS 协议清洗**：`sanitizeUrl` 仅放行安全相对路径、`http:`、`https:`、`blob:`、`mailto:`、`tel:` 及白名单位图 Base64，阻断 `javascript:`、`vbscript:`、`data:text/html` 与 SVG Data URI，覆盖 `ProValueDisplay` 链接、`ProUpload` 预览与 `downloadByUrl`；
- **CSV 公式注入防护**：`escapeCsvCell` 默认对以 `=`、`+`、`-`、`@`、Tab、CR 开头的单元格加注单引号前缀，避免导出文件在 Excel 中执行公式；
- **文件名路径穿越剥离**：`parseContentDisposition` 与 `downloadBlob` 遵循 RFC 6266 仅提取基名并过滤控制字符与非法路径符；
- **敏感字段脱敏**：`ProTable`、`ProDescriptions`、`ProForm` 只读态与 `ProDiff`（含剪贴板 Diff JSON 导出）共享 `desensitizeValue`，默认脱敏展示且明文查看受权限控制。

### 五层质量门禁

1. **静态规范层**：TypeScript 严格模式 (`vue-tsc`)、ESLint 9 Flat Config、Stylelint (SCSS + Vue SFC)。
2. **单元与契约层**：Vitest + `@vue/test-utils` + V8 覆盖率强门禁（Statements / Lines **≥ 85%**），`tests/api-contract.spec.ts` 锁死全量公开组件、Hooks、Resolver 与 `@vebk/ui/utils` 导出及 `version.ts === package.json.version` 一致性。
3. **跨包构建互操作层**：`tests/cross-bundle.spec.ts` 直接导入构建后的 `@vebk/ui` 与 `@vebk/charts` ESM 产物，实测真实跨包上下文穿透；`pnpm bench` 监控核心数据编解码与格式化耗时。
4. **真实浏览器回归层**：Playwright 在 `390px` / `640px` / `720px` / `1024px` / `1440px` 五档宽度下回归真实容器布局对齐、亮暗双主题、A11y 键盘导航与三大屏交互。
5. **外部消费者与发版闭环**：`examples/admin-demo` 通过独立 `pnpm-workspace.yaml` 隔离主仓库并直接从 npm 安装已发布包验证真实消费体验；GitHub Actions CI 覆盖 Element Plus `2.8.8 / 2.9.5 / latest` 兼容矩阵，Changesets + `scripts/sync-versions.mjs` 驱动自动化版本号同步与 OIDC Provenance 发版。
