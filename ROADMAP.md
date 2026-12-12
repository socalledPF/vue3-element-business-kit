# `@vebk/*` Open-Source Ecosystem Roadmap

`@vebk/ui`（以及官方扩展套件 `@vebk/charts`、`@vebk/screen`）定位为**开源企业级 Vue 3 + Element Plus 中后台与大屏可视化业务组件生态**，致力于以「10 秒在线可体验 → 1 分钟脚手架跑通 → 生产零风险接入 → AI-Native 协同提效」为演进主线，帮助团队消除中后台与数据大屏研发中的重复样板代码。

> 架构分层、跨包上下文穿透、BFS 样式解析与构建预算细节请参考 [docs/guide/architecture.md](./docs/guide/architecture.md)。

---

## 核心治理与架构原则

1. **重依赖隔离原则（保持核心包轻量）**
   - `@vebk/ui` 核心主包严禁直接耦合 `echarts`、`xlsx` / `exceljs`、GIS 地图或流媒体播放器等重型第三方库。
   - 经营看板图表独立为可选包 **`@vebk/charts`**，企业大屏独立为可选包 **`@vebk/screen`**；表格导入导出与大屏地图/视频能力均通过标准化适配器接口按需接入。
2. **容器级响应式设计标准**
   - 面向嵌入可折叠侧边栏、左树右表、抽屉与弹窗的真实中后台布局，复合布局组件（`ProSearch`、`ProPageLayout`、`ProChart`、`ProTable` 虚拟滚动）统一基于 `ResizeObserver` + CSS Grid 适配**实际容器宽度**，而非单一视口 `@media` 断点。
3. **五层分层质量防线**
   - 单元测试（Vitest + `@vue/test-utils`）覆盖状态机、Hooks、工具函数、Node SSR/水合、微前端沙箱、IOC 地图/视频适配器与公开 API 契约，核心包覆盖率强门禁 **≥ 85%**（当前实测 `87.99%`，`119/119` 用例全绿，`packages/screen-geo` 覆盖率 `93.88%`，`packages/utils` 覆盖率 `92.80%`）。
   - 真实浏览器回归（Playwright）固定覆盖 `390px` / `640px` / `720px` / `1024px` / `1440px` **五档容器宽度**、亮/暗双主题视觉回归与设计 Token 对比度防线（`15/15` E2E 用例 + 可选像素级快照 `pnpm test:visual`）、A11y 键盘导航与大屏关键交互链路。
   - 每次变更经由 CI 校验 `typecheck`、`lint`、`lint:style`、`test:coverage`、`bench`、Element Plus 兼容矩阵、Nuxt 3 Universal SSR 零水合冒烟与 13 项 gzip 体积预算门禁。
4. **语义化版本与低迁移成本**
   - 自 `v1.0.0 GA` 起严格遵循 SemVer，通过 `tests/api-contract.spec.ts` 锁定全量公开导出契约与版本号一致性。
   - 任何废弃 API 至少保留 **2 个 Minor 版本**的 `@deprecated` 过渡窗口，并配套迁移指南与 Codemod 脚本。
5. **业务工具克制边界原则（拒绝通用工具库膨胀）**
   - `@vebk/ui/utils` 仅沉淀**与中后台组件强协同、零第三方重依赖**的高频业务工具（树结构、国标表单校验器、安全文件下载、`BigInt` 财务精度、命名空间 TTL 存储与 URL 查询同步），严格控制子路径 gzip 体积（`≤ 10 kB`）。
   - 通用集合/函数工具交给 `es-toolkit` / `lodash-es`，复杂日期与时区交给 `dayjs`，HTTP 拦截器/鉴权交给业务脚手架，国密/对称加密交给独立安全 SDK。
6. **开源多包克制与独立演进原则**
   - 依托 Changesets 独立版本治理，**核心社区主轨**与**大屏垂直副轨**并行推进、互不阻塞发版。
   - `@vebk/ui/utils` 保持子路径克制策略（仅当社区出现明确非 Vue 跨框架需求时再独立拆包发布 `@vebk/utils`）；新生态按需独立发布为 `@vebk/create`、`@vebk/mcp`、`@vebk/screen-geo`、`@vebk/screen-video`、`@vebk/screen-designer`，严禁对核心三包产生任何反向依赖或体积膨胀。

---

## 双轨演进全景图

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

## 主轨里程碑规划：`v1.2.0` → `v1.5.0`（核心与开源社区生态）

| 阶段 | 状态 | 阶段主题 | 核心交付范围 | 退出验收标准 (Exit Criteria) |
| --- | --- | --- | --- | --- |
| **`v1.2.0`** | ✅ 已完成 | 在线门户与开源社区治理闭环 | GitHub Pages 自动部署（VitePress 文档站 `/` + `/llms.txt` + CloudPulse 在线 Demo `/demo/`）；社区治理文件（`LICENSE`、`CONTRIBUTING.md`、`SECURITY.md`、`CODE_OF_CONDUCT.md`）；双语 `README.md` + `README.en-US.md` + 英文快速入门页 + npm/CI/License 徽章；外部消费者 Demo 升级至 `@vebk/ui@1.1.1` 并接入 CI 回归 | Pages 子路径文档与 Demo 已上线并验证 `HTTP 200`；`@vebk/ui@1.1.1` 发布成功；CI 5/5 Job 全绿 |
| **`v1.3.0`** | ✅ 已完成 | 极速上手脚手架与 AI-Native 2.0 | 独立包 **`@vebk/create`**（零运行时依赖交互式 CLI，`pnpm create @vebk`，支持按需勾选 RBAC / `@vebk/charts` / `@vebk/screen` / i18n / 5 套品牌主题预设）；独立包 **`@vebk/mcp`**（离线自包含本地 MCP Server，提供 6 个 Tools、3 个 Resources、2 个 Prompts 与 10 题评估集）；VitePress 零 CDN 在线 SFC Playground（5 套预设 + 4 档容器宽度预览 + URL Hash 分享链接 + 组件文档直达演练） | `@vebk/create` 全量/极简模板生成与构建冒烟全绿；`@vebk/mcp` `InMemoryTransport` 与真实 `stdio` 子进程 JSON-RPC 回归通过；Playground 全部预设编译与分享编解码单测全绿 |
| **`v1.4.0`** | ✅ 已完成 | 企业运行时生态兼容矩阵 | **Nuxt 3 SSR** 零水合报错适配（`ProTable` / `ProFilterViews` 延后 `localStorage` 水合、Popper `:persistent="false"`、`useTable` / `useScreenData` SSR 守卫、`useTheme({ ssrSafe: true })`、独立 `examples/nuxt-ssr-smoke` 冒烟工程与 CI 门禁）；**微前端（`qiankun` / `Wujie` / Shadow DOM）** 作用域主题 `target`、`ProConfigProvider.overlay.appendTo` 命令式浮层隔离、Shadow DOM 自动探测、`:host` / `[data-vebk-scope]` 主题 Token 与 `ProChart` 容器级暗黑监听；**Playwright 视觉回归防线**（`e2e/visual-regression.spec.ts` + `pnpm test:visual`）与双专题接入指南 | 真实 Nuxt 3.21 Nitro SSR 返回 `HTTP 200` 且浏览器水合 **0 Hydration Warning**；Node SSR / 水合 / qiankun / Wujie Shadow DOM 单测全绿（`104/104`，覆盖率 `88.06%`）；Playwright `14/14` 全绿；9 项 gzip 预算全绿 |
| **`v1.5.0`** | ✅ 已完成 | 中后台高频业务组件深化 | 新增审批与协作流组件 **`ProTimeline`**（状态筛选、详情折叠、`maxVisible` 展开、安全附件、键盘激活）与 **`ProDiff`** + `computeStructuredDiff`（Schema 格式化/脱敏对比或递归深度 Diff、双栏/行内切换、仅看变更、复制 Diff JSON）；`ProTable` 新增 `columnResizable` 拖拽列宽持久化与 SSR 安全 `syncUrl`（联动 `parseQuery` / `stringifyQuery`）；`ProUpload` 新增零重依赖 `chunked` 分片/断点续传/秒传协议与 `compressImage` 前端图片压缩钩子；优化全量 ESM `esbuild` 压缩 | 核心覆盖率 **`88.01%`**（`108/108` 全绿，门禁 ≥ 85%）；9/9 gzip 预算全绿（`@vebk/ui` full ESM `53.45 / 60 kB`）；Playwright **`15/15`** 覆盖 `ProTimeline`/`ProDiff` 交互与键盘 A11y；34 组件 Node SSR 全绿 |

---

## 独立副轨规划：`@vebk/screen` 垂直生态（Phase 2 → Phase 3）

| 阶段 | 状态 | 目标包与定位 | 核心交付范围 | 退出验收标准 (Exit Criteria) |
| --- | --- | --- | --- | --- |
| **Phase 2** | ✅ 已完成 | **`@vebk/screen-geo`** & **`@vebk/screen-video`**（IOC 垂直引擎适配器包） | 独立发布 **`@vebk/screen-geo`**（`createEChartsGeoAdapter` / `createMapLibreAdapter` / `createAMapAdapter` / `createOfflineGeoAdapter` + `createAntiScaleCoordinatePicker` 反缩放坐标拾取）与 **`@vebk/screen-video`**（`createHlsVideoAdapter` / `createFlvVideoAdapter` / `createWebRtcVideoAdapter` WHEP / `createAutoVideoAdapter` + 指数退避断流重连 `createReconnectScheduler`），重型引擎严格列为可选 `peerDependencies` | `@vebk/screen` 核心包体积零增长（`23.11 / 25 kB`）；新包 gzip 仅 `6.62 kB` / `4.02 kB`（预算 ≤ 8 kB）；全量离线回退、反缩放拾取与 11 项单测全绿（`screen-geo` 覆盖率 `93.88%`） |
| **Phase 3** | ✅ 已完成 | **`@vebk/screen-designer`**（可视化低代码编排器） | 直接消费 Phase 1 既有 `ScreenSchema` 与 `registerScreenWidget()` 注册表元数据，提供 24 列栅格 + 1:1 自由画布拖拽缩放/磁吸参考线、图层树、属性与 Props JSON 面板、三套主题实时预览、撤销重做与 Schema JSON 校验导入导出，运行时完全复用 `ScreenRenderer` | 导出的 JSON 零改动可被 `ScreenRenderer` 还原渲染；宿主调用 `registerScreenWidget()` 后自定义组件实时出现在物料栏；`@vebk/screen` 核心包体积零增长（`23.11 / 25 kB`） |

---

## `v1.2.0` 细粒度任务拆解（✅ 已完成：在线门户与社区治理闭环）

### Epic A：GitHub Pages 门户自动化部署
- [x] 新增 `.github/workflows/deploy-pages.yml`：先运行 `pnpm build` 生成 `llms.txt`，再构建 VitePress 文档站至根路径 `/`、构建 `examples/admin-demo`（配置子路径 `base`）并合入 `/demo/` 子目录，通过 `actions/deploy-pages@v4` 自动部署
- [x] 在文档站首页（`docs/index.md`）与顶部导航增加「在线体验 Demo」直达入口，核验 Hash 路由与静态资源在 GitHub Pages 子路径下零 404

### Epic B：开源社区治理与双语门面
- [x] 新增根级治理文件：`LICENSE`（MIT）、`CONTRIBUTING.md`（本地 Monorepo 启动、分支/Commit 规范、Changeset 发版、测试与体积预算门禁说明）、`CODE_OF_CONDUCT.md` 与 `SECURITY.md`（安全基线与漏洞响应通道）
- [x] 新增英文 `README.en-US.md` 及中英文互跳导航；在 `README.md` 顶部补充三包 npm 版本、CI 状态、MIT License 与在线文档/Demo 直达徽章
- [x] 在 VitePress 文档站新增英文快速入门页（`docs/guide/getting-started-en.md`），降低海外开发者与跨国团队接入成本

### Epic C：外部消费验证闭环升级
- [x] 将 `examples/admin-demo` 升级至线上 `@vebk/ui@1.1.0`，并在工作台/成员/订单页实战接入 `@vebk/ui/utils`（`safeSum`、`createBusinessValidators`、`moneyToChinese`），同步修复 `BusinessFormRule` 与 Element Plus `FormItemRule` 逆变类型兼容
- [x] 在 `.github/workflows/ci.yml` 中新增 `admin-demo` 外部消费者构建与类型检查门禁，防止发布后依赖或类型声明出现外部消费回归

---

## 开源多包发布矩阵

| 包名 / 子路径 | 当前状态 | 职责边界 | 重依赖约束 |
| --- | --- | --- | --- |
| **`@vebk/ui`**（含 `./utils`、`./resolver`） | ✅ 已发布 `1.3.0` | 核心中后台 20 组件、10 无头 Hooks、5 大业务工具子路径与按需解析器 | 严禁耦合 `echarts` / `xlsx` / GIS / 视频 SDK |
| **`@vebk/charts`** | ✅ 已发布 `1.1.0` | 经营看板组件（`ProStatCard` / `ProChart`） | `echarts` 为可选 `peerDependencies` |
| **`@vebk/screen`** | ✅ 已发布 `1.0.2` | 12 大屏组件、4 运行时 Hooks 与 `ScreenRenderer` Schema 引擎 | 仅依赖 `@vebk/charts`，零 GIS / 3D / 视频依赖 |
| **`@vebk/create`** | ✅ 已发布 `1.0.0` | 零运行时依赖交互式项目脚手架生成器（`pnpm create @vebk`，RBAC / Charts / Screen / i18n / 5 品牌主题） | 独立 CLI 包，零运行时耦合 |
| **`@vebk/mcp`** | ✅ 已发布 `1.0.2` | 离线自包含本地 AI IDE MCP Server（6 Tools / 3 Resources / 2 Prompts / 代码审计） | 独立 Node/MCP 工具包 |
| **`@vebk/screen-geo`** / **`@vebk/screen-video`** | ✅ 已发布 `1.0.0` | IOC 地图（ECharts Geo / MapLibre / AMap / Offline）与多协议监控视频流（HLS / FLV / WebRTC / Auto）适配器 | 地图与播放器引擎严格作为可选 `peerDependencies` |
| **`@vebk/screen-designer`** | ✅ `1.0.0` 就绪 | 可视化拖拽大屏编排设计器（双模式画布 + 磁吸对齐 + 图层与属性面板 + Schema JSON 协议） | 独立包，运行时复用 `ScreenRenderer`，零核心包体积膨胀 |

---

## 已交付基线归档（`v0.1.0` → `v1.1.0`）

| 阶段 | 状态 | 阶段主题 | 核心能力与实测交付 |
| --- | --- | --- | --- |
| **`v0.1.0`** | ✅ 已完成 | 工程基线与 CRUD 基础套件 | 10 大核心 `Pro*` 组件、8 个无头 Hooks、`v-permission`、容器响应式 `ProSearch`、ESM/CJS/UMD/CSS/`.d.ts`/Volar 构建、`VebkResolver`、VitePress 文档站与 Playground |
| **`v0.2.0`** | ✅ 已完成 | 质量防线与表格/表单深化 | Playwright 五档视口 E2E、覆盖率与 gzip 体积预算门禁；`ProTable` 行内编辑/树表展开/跨页多选/汇总行/CSV 导出；`ProFormList`、字段脱敏与 `useFormDraft` |
| **`v0.3.0`** | ✅ 已完成 | 高频通用控件与页面框架 | `ProSelect`（远程分页/回显/虚拟滚动）、`ProPageLayout`、`ProSplitLayout`、`ProFilterViews`、`ProStepForm`、`ProTabForm`、`ProImport` 与私有源发版指南 |
| **`v0.4.0`** | ✅ 已完成 | 经营看板、主题预设与 AI-Native | 独立子包 `@vebk/charts`、`ProTable` 万级虚拟滚动 (`ElTableV2`)、多品牌 Design Token 主题 (`useTheme`)、构建期 `llms.txt` / `component-schema.json` 与 Agent Skill |
| **`v1.0.0 GA`** | ✅ 已完成 | 生产稳定契约与 GA 发布 | 公开 API 契约冻结测试 (`tests/api-contract.spec.ts`)、全量 A11y 键盘/ARIA 增强、覆盖率门禁提至 **85%**、`pnpm bench`、CI Element Plus 兼容矩阵与 `pnpm codemod:v1` |
| **`@vebk/screen` Phase 1** | ✅ 已完成 | 企业大屏可视化双轨套件 | 独立发布 `@vebk/screen@1.0.1`：4 大运行时 Hooks、三层画布 `ScreenContainer`、11 大屏组件、`ScreenRenderer` Schema 引擎、`VebkScreenResolver` 与 `skills/vebk-screen` |
| **`v1.1.0`** | ✅ 已完成 | 高频中后台业务工具集与参考实现 | 独立子路径 `@vebk/ui/utils`（`tree`/`validators`/`file`/`finance`/`storage` & `query`，gzip `6.92 kB / 10 kB`，`utils` 覆盖率 `92.73%`，81/81 单测全绿）；`ProTable` 升级 `BigInt` 精准 `safeSum`；交付独立外部消费者 Demo `examples/admin-demo`（CloudPulse Console）与架构设计文档 `docs/guide/architecture.md` |

### 业务工具集边界约定（社区提需参考）
- 通用集合/函数工具（`debounce`、`throttle`、`groupBy`、`uniqBy`、`omit`、`pick` 等）→ 建议使用 `es-toolkit` 或 `lodash-es`
- 完整日期与时区计算（农历、跨月加减、时区转换）→ 建议使用 `dayjs`
- 网络请求/Axios 拦截器与登录态封装 → 属于宿主业务脚手架层，不耦合进组件库
- 对称/非对称/国密加解密算法（AES/RSA/SM2/SM4）→ 涉及重依赖与安全合规审计，应由独立安全 SDK 提供

---

## 开源协作与需求提报

- **提交新组件/功能建议**：请使用 [Component / Feature Request](.github/ISSUE_TEMPLATE/component-request.yml) 模板，说明跨场景复用价值与期望 API 形态。
- **反馈缺陷**：请使用 [Bug Report](.github/ISSUE_TEMPLATE/bug-report.yml) 模板，附带依赖版本、容器宽度及暗黑模式状态。
- **版本变更记录**：每个功能或修复 PR 需执行 `pnpm changeset` 记录语义化版本变更，由 `pnpm version-packages` 自动同步 `package.json` 与 `src/version.ts`。
