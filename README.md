# vue3-element-business-kit (`@vebk/*`)

<p align="center">
  <strong>简体中文</strong> | <a href="./README.en-US.md">English</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@vebk/ui"><img src="https://img.shields.io/npm/v/@vebk/ui?label=%40vebk%2Fui&color=4f46e5" alt="@vebk/ui version" /></a>
  <a href="https://www.npmjs.com/package/@vebk/charts"><img src="https://img.shields.io/npm/v/@vebk/charts?label=%40vebk%2Fcharts&color=0f9d58" alt="@vebk/charts version" /></a>
  <a href="https://www.npmjs.com/package/@vebk/screen"><img src="https://img.shields.io/npm/v/@vebk/screen?label=%40vebk%2Fscreen&color=0284c7" alt="@vebk/screen version" /></a>
  <a href="https://github.com/socalledPF/vue3-element-business-kit/actions/workflows/ci.yml"><img src="https://github.com/socalledPF/vue3-element-business-kit/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
</p>

开源企业级 **Vue 3 + TypeScript + Element Plus** 中后台与大屏可视化业务组件生态，提供高内聚业务组件、无头 Hooks、按需解析器、业务工具子路径、交互式文档站与完整构建/测试工程化体系。

- **在线文档站**：https://socalledpf.github.io/vue3-element-business-kit/
- **在线 SFC Playground**：https://socalledpf.github.io/vue3-element-business-kit/playground
- **在线大屏低代码编排器**：https://socalledpf.github.io/vue3-element-business-kit/screen-studio
- **在线企业后台 Demo（CloudPulse Console）**：https://socalledpf.github.io/vue3-element-business-kit/demo/
- **一分钟脚手架 / AI MCP**：`pnpm create @vebk my-admin` | `npx -y @vebk/mcp`
- **架构设计 / 路线图**：[架构设计文档](./docs/guide/architecture.md) | [迭代路线图](./ROADMAP.md) | [贡献指南](./CONTRIBUTING.md)

## Architecture & Workspace

采用四层无环 Monorepo 分层架构，内部基础包仅在构建期打包合并并重写 `.d.ts` 路径，对外发布 **8 个零私有依赖泄漏的独立 npm 包**（核心组件与可视化 3 包 `@vebk/ui` / `@vebk/charts` / `@vebk/screen` + 大屏生态扩展 3 包 `@vebk/screen-geo` / `@vebk/screen-video` / `@vebk/screen-designer` + 开发工程工具 2 包 `@vebk/create` / `@vebk/mcp`）；完整架构设计（跨包 `Symbol.for` 上下文穿透、命令式浮层上下文继承、BFS 级联样式解析、大屏三层画布、安全基线与 13 项体积预算）请查看 **[架构设计文档](./docs/guide/architecture.md)**。

```text
L4 发布包与外部验证  @vebk/ui (主包 + ./utils + ./resolver) | @vebk/charts | @vebk/screen
                     @vebk/screen-geo | @vebk/screen-video | @vebk/screen-designer
                     @vebk/create | @vebk/mcp | examples/admin-demo
L3 组件与解析层      @vebk/components (20 Pro* 组件 + v-permission) | @vebk/resolver (3 大 Resolver)
L2 无头状态底座      @vebk/hooks (useGlobalConfig / useRequest / useTable / useDict / useTheme ...)
L1 零重依赖基础层    @vebk/utils | @vebk/locale | @vebk/theme (SCSS BEM + --vebk-* Tokens)
```

- `packages/ui` (`@vebk/ui`): 主发布入口（ESM / CJS / UMD / CSS / `.d.ts` / Volar `global.d.ts` / `@vebk/ui/utils` / `@vebk/ui/resolver` / `llms.txt` / `component-schema.json`）
- `packages/charts` (`@vebk/charts`): 可选数据分析扩展包（`ProStatCard` + `ProChart`，`echarts` 为可选 peerDependency，零污染主包）
- `packages/screen` (`@vebk/screen`): 企业级大屏可视化套件（13 个 `Screen*` 组件，含 9 款纯矢量标题/面板边框、`ScreenDecoration` 6 类装饰与默认静音 `animated` 开关 + `ScreenRenderer` Schema JSON 引擎 + 4 个大屏运行时 Hooks）
- `packages/screen-geo` (`@vebk/screen-geo`): IOC GIS 与地图舞台适配器（ECharts Geo / MapLibre / 高德 AMap / 离线矢量 SVG + 反缩放坐标拾取）
- `packages/screen-video` (`@vebk/screen-video`): IOC 多协议监控视频流适配器（HLS.js / flv.js / WebRTC WHEP / 自动路由 + 指数退避断流重连）
- `packages/screen-designer` (`@vebk/screen-designer`): 可视化低代码大屏编排器（双模式栅格/自由画布磁吸对齐、图层树、属性面板、主题实时预览与零改动直通 `ScreenRenderer` 的 Schema JSON 协议）
- `packages/create-vebk` (`@vebk/create`): 零运行时依赖交互式项目脚手架（`pnpm create @vebk`，按需勾选 RBAC / Charts / Screen / i18n / 品牌主题）
- `packages/mcp` (`@vebk/mcp`): 离线自包含本地 AI IDE MCP Server（6 Tools / 3 Resources / 2 Prompts / 代码审计）
- `packages/components` (`@vebk/components`): 20 大核心业务组件（`ProConfigProvider`, `ProTable`, `ProSearch`, `ProForm`/`SchemaForm`, `ProFormList`, `ProSelect`, `ProStepForm`, `ProTabForm`, `ProImport`, `ProPageLayout`, `ProSplitLayout`, `ProFilterViews`, `ProDialog`, `ProDrawer`, `ProDescriptions`, `ProDictTag`, `ProActionBar`, `ProUpload`, `ProTimeline`, `ProDiff`）+ `v-permission` 指令 + 命令式弹窗/抽屉
- `packages/hooks` (`@vebk/hooks`): `useGlobalConfig`, `useRequest`, `useTable`, `useDict`, `usePermission`, `useModal`, `useFormDraft`, `useTheme`, `useLocale`, `useNamespace`
- `packages/theme` (`@vebk/theme`): SCSS BEM 样式体系与 `--vebk-*` CSS Variables（原生兼容 Element Plus 主题与暗黑模式）
- `packages/locale` (`@vebk/locale`): `zh-cn` / `en` 国际化语言包
- `packages/utils` (`@vebk/utils`): 核心工具与 `@vebk/ui/utils` 业务工具集（树结构、国标校验器、安全下载、BigInt 财务计算、TTL 存储与 URL 查询同步）
- `packages/resolver` (`@vebk/resolver`): `unplugin-vue-components` 自动按需导入解析器（`VebkResolver` / `VebkChartsResolver` / `VebkScreenResolver`）
- `internal/build` (`@vebk/build`): 多包产物构建、`.d.ts` 路径重写门禁、13 项 gzip 体积预算与 AI 契约生成管线
- `docs`: VitePress 交互式文档站（内置 `:::demo` 实时预览与源码高亮）
- `playground`: 本地企业中后台 CRUD、经营看板与 3 大企业大屏综合联调应用
- `examples/admin-demo`: 独立隔离的完整后台管理系统参考实现（CloudPulse Console，直接消费 npm 线上三包）
- `examples/nuxt-ssr-smoke`: 独立 Nuxt 3 Universal SSR 零水合冒烟工程（Nitro 服务端渲染 + Playwright 浏览器水合回归）
- `skills`: 内置 Coding Agent Skills（`skills/vebk-ui/SKILL.md` 与 `skills/vebk-screen/SKILL.md`）

## Common Commands

```bash
# 启动本地 Playground 综合演示
pnpm dev

# 启动 VitePress 交互式文档站
pnpm docs:dev

# 类型检查 / 代码检查 / 样式检查
pnpm typecheck
pnpm lint
pnpm lint:style

# 运行 Vitest 单元测试
pnpm test

# 构建 @vebk/ui 全部发布产物
pnpm build

# 构建文档站与 Playground
pnpm docs:build
pnpm playground:build
```

## Roadmap & Governance

- 迭代路线图与三轨协同规划（已交付 `v1.0`–`v1.5` 与 `@vebk/screen` Phase 1–3 / `1.1.0`；下一周期聚焦 **Phase 4–5 大屏低代码出码 / Theme Studio / `@vebk/screen-3d`**、**`v1.6.0` `ProTable` 进阶 + `ProQueryBuilder`** 与 **AI-Native 3.0**）：查看 [ROADMAP.md](./ROADMAP.md) 或文档站 `/guide/roadmap`
- 开源社区治理：[贡献指南 (CONTRIBUTING.md)](./CONTRIBUTING.md) | [行为准则 (CODE_OF_CONDUCT.md)](./CODE_OF_CONDUCT.md) | [安全策略 (SECURITY.md)](./SECURITY.md) | [MIT License](./LICENSE)
- CI / 发版 / 门户部署工作流：`.github/workflows/ci.yml`、`.github/workflows/release.yml`、`.github/workflows/deploy-pages.yml`
- 需求与缺陷模板：`.github/ISSUE_TEMPLATE/` 与 `.github/pull_request_template.md`

