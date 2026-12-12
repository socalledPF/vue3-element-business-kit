# 迭代路线图 (Roadmap)

`@vebk/ui`（与官方扩展套件 `@vebk/charts`、`@vebk/screen`）定位为**开源企业级 Vue 3 + Element Plus 中后台与大屏可视化业务组件生态**，围绕「10 秒在线可体验 → 1 分钟脚手架跑通 → 生产零风险接入 → AI-Native 协同提效」的目标持续演进。

::: tip 架构与多包边界原则
- **核心包保持轻量**：`@vebk/ui` 严禁直接耦合 `echarts`、`xlsx`、GIS 地图或视频引擎；图表与大屏独立发布为 `@vebk/charts` 与 `@vebk/screen`。
- **容器级响应式优先**：复杂布局组件基于 `ResizeObserver` + CSS Grid 适配实际容器宽度，确保在侧边栏、左树右表、抽屉与弹窗内嵌场景下呈现稳定排版。
- **五层质量与稳定契约**：核心包单元测试覆盖率强门禁 **≥ 85%**，配合 5 档视口 Playwright E2E + 视觉回归防线、Nuxt 3 SSR 零水合冒烟、13 项 gzip 体积预算与公开 API 契约测试；任何废弃 API 至少保留 2 个 Minor 版本兼容期。
- **业务工具与生态分包克制**：高频业务工具保持 `@vebk/ui/utils` 子路径按需 Tree-Shaking（拒绝做成另一个 `lodash-es` 或 `dayjs`）；新生态按需独立发布为 `@vebk/create`、`@vebk/mcp`、`@vebk/screen-geo`、`@vebk/screen-video`、`@vebk/screen-designer`。
:::

> 深入了解整体分层、跨包上下文穿透与构建预算机制，请参阅 [架构设计 (Architecture)](/guide/architecture)。

---

## 双轨演进总览

依托 Changesets 独立版本治理，**核心社区主轨（`v1.2` → `v1.5`）**与**大屏垂直副轨（`@vebk/screen` Phase 2 → Phase 3）**并行推进、互不阻塞发版：

```text
已交付基线 (v0.1 -> v1.1，已发布 npm)
  @vebk/ui@1.1.0 | @vebk/charts@1.0.0 | @vebk/screen@1.0.1 | CloudPulse Demo | 架构设计文档
       │
       ├──▶ [主轨：开源社区与中后台核心演进]
       │      v1.2.0 在线门户与社区治理 ──▶ v1.3.0 @vebk/create + @vebk/mcp + Playground
       │                                      ──▶ v1.4.0 Nuxt 3 SSR + 微前端兼容矩阵
       │                                      ──▶ v1.5.0 ProTimeline / ProDiff / 表格与上传深化
       │
       └──▶ [独立副轨：@vebk/screen 垂直生态]
              Phase 2 IOC 引擎适配器 (@vebk/screen-geo & @vebk/screen-video)
                 ──▶ Phase 3 可视化低代码编排器 (@vebk/screen-designer)
```

---

## 主轨里程碑规划（`v1.2.0` → `v1.5.0`）

### `v1.2.0` — 在线门户与开源社区治理闭环（✅ 已完成）

打通外部开发者零门槛体验与社区贡献闭环：

- **GitHub Pages 门户自动化部署**：通过 `.github/workflows/deploy-pages.yml` 自动部署 VitePress 文档站（根路径 `/` 含 `/llms.txt`）与独立企业后台 Demo **CloudPulse Console**（子路径 `/demo/`），并在首页与顶栏提供直达入口。
- **开源社区治理与双语门面**：补齐 `LICENSE`、`CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`、英文 `README.en-US.md`、[Quick Start (EN)](/guide/getting-started-en) 以及 npm/CI/License 徽章。
- **外部消费验证闭环**：将 `examples/admin-demo` 升级至线上 `@vebk/ui@1.1.0`，实战接入 `@vebk/ui/utils` 的 `safeSum`、`createBusinessValidators` 与 `moneyToChinese`，并纳入 CI `admin-demo` 回归任务（同时在源码中修复了 `BusinessFormRule` 与 `FormItemRule` 的逆变兼容）。

### `v1.3.0` — 极速上手脚手架与 AI-Native 2.0（✅ 已完成）

- **交互式脚手架 `@vebk/create`**：零运行时依赖的 `pnpm create @vebk` 模板生成器，支持交互勾选 RBAC 权限、5 套品牌主题预设、`@vebk/charts`、`@vebk/screen` 与中英文 i18n，并内置非交互 `--yes` / `--minimal` 模式与生成产物冒烟验证。
- **AI IDE MCP Server (`@vebk/mcp`)**：离线自包含本地 MCP Server，内置构建期自动同步的 `component-schema.json` 与 `llms.txt`，提供 6 个只读 Tools（含 7 类标准页代码生成与反模式静态审计）、3 个 Resources、2 个 Prompts 及 10 题 MCP 评估集。
- **零 CDN 在线 SFC Playground**：集成于官方文档站（`/playground`），支持 5 套官方示例、浏览器端毫秒级实时编译 `<script setup lang="ts">`、4 档容器宽度预览、URL Hash 分享链接以及文档内一键「在 Playground 中演练」。

### `v1.4.0` — 企业运行时生态兼容矩阵（✅ 已完成）

- **Nuxt 3 SSR 零水合适配**：全面硬化 `ProTable`、`ProFilterViews`、`useTable`、`useTheme({ ssrSafe: true })`、`ProChart` 与 `useScreenData` 的服务端水合与副作用边界；新增真实无 `window` 的 Node SSR 单测、水合零警告单测以及独立 Nuxt 3 冒烟工程 `examples/nuxt-ssr-smoke`（接入 CI `nuxt-ssr-smoke` 门禁，实测 Nitro SSR `HTTP 200` + 浏览器 `0 Hydration Warning`），详见 [Nuxt 3 / SSR 零水合指南](/guide/ssr-nuxt)。
- **微前端沙箱兼容（`qiankun` / `Wujie` / Shadow DOM）**：新增 `useTheme({ target })` / `applyTheme(state, { target })` 容器级主题隔离、`ProConfigProvider :overlay="{ appendTo }"` 与 `ProDialog` / `ProDrawer` / `useProDialog` / `useProDrawer` 作用域浮层挂载及 Shadow DOM 自动探测、`ProChart` 多容器暗黑观测与 `:host` / `[data-vebk-scope]` 主题 Token，详见 [微前端沙箱兼容指南](/guide/micro-frontend)。
- **Playwright 视觉回归防线**：新增 `e2e/visual-regression.spec.ts` 与 `pnpm test:visual` / `pnpm test:visual:update`，覆盖亮/暗主题亮度对比度、多品牌主色计算样式、零横向溢出、卡片等高对齐与 8 张核心界面截图产物，并支持 `VISUAL_SNAPSHOT=1` 像素级快照比对。

### `v1.5.0` — 中后台高频业务组件深化（✅ 已完成）

- **审批与协作流组件**：新增 [ProTimeline](/components/pro-timeline)（状态胶囊筛选、角色与操作人元数据、安全附件、详情 JSON 折叠、`maxVisible` 展开与键盘激活）与 [ProDiff](/components/pro-diff) + `computeStructuredDiff`（Schema 格式化/脱敏对比或递归深度 Diff、双栏/行内切换、仅看变更与复制 Diff JSON）。
- **`ProTable` 进阶能力**：新增 `columnResizable` 拖拽列宽持久化（写入 `persistenceKey` `localStorage` 并支持重置复原）与 SSR 安全 `syncUrl`（联动 `parseQuery` / `stringifyQuery` 同步查询、分页与排序态并保留无关 URL 参数与 Hash）。
- **`ProUpload` 大文件与多媒体协议**：新增零重依赖 `chunked` 分片/断点续传/秒传标准上传适配器协议（并发池、重试、聚合进度与卸载中止）以及 `compressImage` 前端图片压缩钩子（内置 Canvas 2D 压缩兜底）。

---

## 独立副轨规划：`@vebk/screen` 垂直生态

### Phase 2 — IOC 垂直引擎适配器包（✅ 已完成）

- **`@vebk/screen-geo`**（gzip `6.62 / 8 kB`）：提供 `createEChartsGeoAdapter`、`createMapLibreAdapter`、`createAMapAdapter`、`createOfflineGeoAdapter` 与 `createAntiScaleCoordinatePicker` 反缩放坐标拾取器，未安装重型引擎或离线内网环境自动平滑回退至交互式矢量 SVG 舞台，详见 [IOC 适配器文档](/components/pro-screen-adapters)。
- **`@vebk/screen-video`**（gzip `4.02 / 8 kB`）：提供 `createHlsVideoAdapter`、`createFlvVideoAdapter`、`createWebRtcVideoAdapter`（WHEP）、`createAutoVideoAdapter` 与 `createReconnectScheduler` 指数退避断流重连。
- 所有重型引擎（`echarts`、`maplibre-gl`、`@amap/amap-jsapi-loader`、`hls.js`、`flv.js`）严格列为各自可选 `peerDependencies`，`@vebk/screen` 核心包体积零增长。

### Phase 3 — 可视化低代码编排器（✅ 已完成）

- **`@vebk/screen-designer`**：直接消费 Phase 1 既有 `ScreenSchema` 与 `registerScreenWidget()` 响应式注册表，提供 24 列栅格 + 1:1 自由画布拖拽/缩放与磁吸对齐、图层树、属性与 Props JSON 面板、三套主题实时预览、撤销重做以及零改动直通 `ScreenRenderer` 的 Schema JSON 校验导入导出，详见 [可视化大屏编排器文档](/components/pro-screen-designer)。
- 严格遵循多包零污染原则：`@vebk/screen` 核心包体积零增长（`23.11 / 25 kB`），宿主自定义注册组件实时出现在设计器物料栏。

---

## 已交付基线归档（`v0.1.0` → `v1.1.0`）

| 里程碑 | 状态 | 核心交付摘要 |
| --- | --- | --- |
| **`v0.1.0`** | ✅ 已完成 | 10 大核心 `Pro*` 组件、8 个无头 Hooks、`v-permission`、容器响应式 `ProSearch`、ESM/CJS/UMD/CSS/`.d.ts`/Volar 构建与 `VebkResolver` |
| **`v0.2.0`** | ✅ 已完成 | Playwright 五档视口 E2E、覆盖率与体积预算门禁；`ProTable` 行内编辑/树表展开/跨页多选/汇总行/CSV 导出；`ProFormList`、字段脱敏与 `useFormDraft` |
| **`v0.3.0`** | ✅ 已完成 | `ProSelect`、`ProPageLayout`、`ProSplitLayout`、`ProFilterViews`、`ProStepForm`、`ProTabForm`、`ProImport` 与 [私有源发布指南](/guide/private-registry) |
| **`v0.4.0`** | ✅ 已完成 | 独立子包 `@vebk/charts`、`ProTable` 万级虚拟滚动、[多品牌主题预设](/guide/theme-presets) 与 [AI-Native 研发套件](/guide/ai-native) |
| **`v1.0.0 GA`** | ✅ 已完成 | 全量公开 API 契约冻结、A11y 键盘/ARIA 增强、85%+ 覆盖率门禁、`pnpm bench`、CI Element Plus 兼容矩阵与 [v1.0 升级迁移指南](/guide/migration-v1) |
| **`@vebk/screen` Phase 1** | ✅ 已完成 | 独立包 `@vebk/screen@1.0.1`：4 大运行时 Hooks、三层画布 `ScreenContainer`、11 大屏组件与 `ScreenRenderer`（详见 [@vebk/screen 文档](/components/pro-screen)） |
| **`v1.1.0`** | ✅ 已完成 | 独立子路径 [`@vebk/ui/utils`](/guide/utils)（5 大业务工具模块，gzip `6.92 kB`、`utils` 覆盖率 `92.73%`）、`ProTable` 精准 `safeSum` 汇总、CloudPulse 独立后台 Demo 与 [架构设计文档](/guide/architecture) |

::: warning 刻意不纳入 `@vebk/ui/utils` 的工具边界
以下能力与专业生态库重叠或强耦合宿主协议，原则上**不进入** `@vebk/ui/utils`：
- 通用集合/函数工具（`debounce`/`throttle`/`groupBy`/`uniqBy`/`omit`/`pick` 等）→ 建议使用 `es-toolkit` 或 `lodash-es`；
- 复杂日期与时区计算（农历、跨月加减、时区）→ 建议使用 `dayjs`；
- HTTP / Axios 拦截器与登录鉴权封装 → 属于业务脚手架层；
- 对称/非对称/国密加解密算法（AES / RSA / SM2 / SM4）→ 应由独立安全 SDK 负责。
:::

---

## 开源共建与需求反馈

- `v1.2.0` 细粒度任务勾选与最新进度请查看仓库根目录 `ROADMAP.md`。
- 欢迎通过仓库 `.github/ISSUE_TEMPLATE/component-request.yml` 提报新组件或跨场景通用能力建议，或通过 `bug-report.yml` 反馈缺陷。
