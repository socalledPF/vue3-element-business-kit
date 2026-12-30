# `@vebk/*` Open-Source Ecosystem Roadmap

`@vebk/ui`（与官方扩展套件 `@vebk/charts`、`@vebk/screen`、`@vebk/screen-designer` 等 8 个独立发布包）定位为**开源企业级 Vue 3 + Element Plus 中后台与大屏可视化业务组件生态**，持续围绕「10 秒在线可体验 → 1 分钟脚手架跑通 → 生产零风险接入 → AI-Native 协同提效」演进，帮助团队消除中后台 CRUD 与 7×24 数据大屏研发中的重复样板代码。

> 架构分层、跨包 `Symbol.for` 上下文穿透、BFS 样式解析与 13 项构建预算细节请参考 [docs/guide/architecture.md](./docs/guide/architecture.md)。

---

## 核心治理与架构原则

1. **重依赖隔离原则（保持核心包轻量）**
   - `@vebk/ui` 核心主包严禁直接耦合 `echarts`、`xlsx` / `exceljs`、GIS 地图、3D 引擎或流媒体播放器等重型第三方库。
   - 经营看板图表独立为 **`@vebk/charts`**，企业大屏核心独立为 **`@vebk/screen`**，IOC 地图/视频/3D/低代码分别独立为 **`@vebk/screen-geo`**、**`@vebk/screen-video`**、**`@vebk/screen-3d`**（规划中）与 **`@vebk/screen-designer`**；重型第三方引擎严格列为可选 `peerDependencies`。
2. **容器级响应式设计标准**
   - 面向嵌入可折叠侧边栏、左树右表、抽屉与弹窗的真实中后台布局，复合组件（`ProSearch`、`ProPageLayout`、`ProChart`、`ProTable` 虚拟滚动）统一基于 `ResizeObserver` + CSS Grid 适配**实际容器宽度**，而非单一视口 `@media` 断点。
3. **五层分层质量防线**
   - 单元测试（Vitest + `@vue/test-utils`）覆盖状态机、Hooks、工具函数、Node SSR/水合、微前端沙箱、IOC 适配器、3D 显存释放、低代码编排协议与公开 API 契约；核心包覆盖率强门禁 **≥ 85%**（当前实测 `26` 个测试文件、`154/154` 用例全绿，零水合告警）。
   - 真实浏览器回归（Playwright）固定覆盖 `390px` / `640px` / `720px` / `1024px` / `1440px` **五档容器宽度**、亮/暗双主题视觉回归与 Token 对比度防线（`15/15` E2E 用例 + 可选像素快照 `pnpm test:visual`）、A11y 键盘导航与大屏关键交互。
   - 每次变更经由 CI 校验 `6/6` 任务：`typecheck`、`lint`、`lint:style`、`test:coverage`、`bench`、`admin-demo` 外部消费冒烟、Playwright E2E、Nuxt 3 Universal SSR 零水合冒烟、Element Plus 兼容矩阵与 **14 项 gzip 体积预算门禁**（`@vebk/ui/es/index.mjs ≤ 85 kB`、`@vebk/screen/es/index.mjs ≤ 48 kB`、`@vebk/screen-3d/es/index.mjs ≤ 12 kB`、`@vebk/screen-designer/es/index.mjs ≤ 45 kB`）。
4. **语义化版本与 `v1.x` 零破坏演进原则**
   - 自 `v1.0.0 GA` 起严格遵循 SemVer，通过 `tests/api-contract.spec.ts` 锁定全量 36 个公开组件导出与版本号一致性；任何废弃 API 至少保留 **2 个 Minor 版本**的 `@deprecated` 过渡窗口。
   - 下一周期坚持 **`v1.x` 零破坏平滑迭代**，**`v2.0`** 仅作为条件触发地平线，等待上游 Vue 3.6 Vapor Mode 或 Element Plus v3 正式落地时再行评估。
5. **动效默认静音与无障碍克制原则**
   - `@vebk/screen` 全部矢量边框与 `ScreenDecoration` 装饰动效默认关闭（`animated = false`），仅由业务侧按需开启，且全局尊重 `@media (prefers-reduced-motion: reduce)`，避免 7×24 监控大屏视觉疲劳与低配大屏机 GPU 过载。
6. **业务工具与多包克制边界原则**
   - `@vebk/ui/utils` 仅沉淀**与中后台组件强协同、零重依赖**的高频业务工具（树结构、国标校验器、安全文件下载、`BigInt` 财务精度、TTL 存储与 URL 查询同步），子路径 gzip 严格控制在 `≤ 10 kB`（当前 `5.42 kB`）。
   - 依托 Changesets 独立版本治理，中后台主轨、大屏垂直副轨与 AI-Native 横切轨并行推进、互不阻塞发版。

---

## 三轨协同演进全景图（Next Horizon）

```text
已交付基线 (v0.1 -> v1.5 + @vebk/screen 1.1.0 + @vebk/screen-designer 1.1.0，8 包已发布 npm)
  @vebk/ui@1.3.2 | @vebk/charts@1.1.0 | @vebk/screen@1.1.0 | @vebk/screen-geo@1.0.1
  @vebk/screen-video@1.0.1 | @vebk/screen-designer@1.1.0 | @vebk/create@1.0.2 | @vebk/mcp@1.0.4
  在线门户 / 文档站 / SFC Playground / Screen Studio (/screen-studio) / CloudPulse Demo
       │
       ├──▶ [优先副轨：大屏与可视化低代码 (Phase 4 -> Phase 5)]
       │      Phase 4A (已完成): ScreenDesigner 1.2 编排生产力 + Vue SFC 出码 + Screen Theme Studio
       │        ──▶ Phase 4B (已完成): Screen 1.2 (ScreenCarousel / ScreenTabStage / 告警播报 / 截图汇报导出 / 3 套行业整屏模板)
       │        ──▶ Phase 5 (已完成):  @vebk/screen-3d 1.0 (Three.js 3D 数字孪生舞台 + 热点标注 + 流调试器)
       │
       ├──▶ [核心主轨：中后台高阶能力 (v1.x 精简聚焦)]
       │      v1.6.0 (已完成 | @vebk/ui 1.4.0): ProTable 多级表头/列拖拽排序持久化 + ProQueryBuilder 嵌套规则筛选
       │        ──▶ [条件触发地平线] v2.0 (仅随 Vue 3.6 Vapor Mode / Element Plus v3 触发)
       │
       └──▶ [横切赋能轨：AI-Native 3.0]
              @vebk/mcp 1.1.0 (已完成): 自然语言生成与校验 ScreenSchema JSON (零改动直通 /screen-studio) + Skills 同步
```

---

## 下一阶段里程碑规划

| 阶段 | 状态 | 目标包与定位 | 核心交付范围 | 退出验收标准 (Exit Criteria) |
| --- | --- | --- | --- | --- |
| **Phase 4A** | ✅ **已完成** | **`@vebk/screen-designer`** & **`/screen-studio`**（编排生产力、Vue 出码与主题工坊） | 自由画布框选多选、成组/解组、图层锁定、Ctrl+C/V 复制粘贴与可视化标尺；纯函数 `generateScreenSfc(schema)` 一键导出可独立运行的 Vue 3 `<script setup lang="ts">` 代码；属性面板可视化绑定 `linkageDimension` / `dataSourceKey` 与 Mock 预览；本地草稿自动保存（`draftKey`）；`/screen-studio` 内置 **Screen Theme Studio**（可视化调配 `--vebk-screen-*` 令牌、实时预览 9 款矢量边框并一键导出主题 JSON / CSS） | `generateScreenSfc()` 双模式产出代码通过 `vue/compiler-sfc` 零错误编译；框选/成组/锁定/草稿恢复与撤销重做单测全绿（`137/137`）；`@vebk/screen-designer` 体积受控且对 `@vebk/screen` 零反向依赖 |
| **Phase 4B** | ✅ **已完成** | **`@vebk/screen`**（高级业务舞台、告警与行业整屏模板） | 新增多屏轮播/页签切换舞台 `ScreenCarousel` / `ScreenTabStage`（定时轮播、息屏/悬停暂停、键盘与遥控器导航）；新增 `useScreenAlert()` 实时分级告警队列与默认静音的可控语音播报钩子；提供零重依赖高清截图 / PDF 汇报导出适配器协议（`exportScreenReport` / `useScreenExport`）；沉淀 **智慧能源 / 智能制造 / 金融风控** 3 套行业整屏模板并同步至 `/screen-studio` | 新组件与 Hooks 通过 Node SSR + 水合零告警单测、`api-contract.spec.ts` 契约冻结与 `VebkScreenResolver` 自动解析；3 套行业模板在 3 套官方主题下均零溢出与重叠，且 SFC 出码零错误编译 |
| **`v1.6.0`** | ✅ **已完成** | **`@vebk/ui`**（中后台 CRUD 数据能力深化） | `ProTable` 进阶：支持嵌套 `children` 多级分组表头、`columnDraggable` 表头与列设置面板拖拽列排序，并与列宽/分组子列宽/左中右固定态统一写入 `persistenceKey` 持久化与一键重置；新增零重依赖 **`ProQueryBuilder`**（AND/OR/NOT 嵌套规则树条件构造器，可控最大深度，复用字典/选择/数值/日期/布尔控件，提供原型链安全纯函数求值与 `flattenQueryGroupToParams` 直通 `ProTable` 与 `ProFilterViews`） | `@vebk/ui` 核心覆盖率持续 **≥ 85%**；Node SSR 与水合零告警；`api-contract.spec.ts` 与 `VebkResolver` 契约锁定；`@vebk/ui` 体积维持预算内 |
| **AI-Native 3.0** | ✅ **已完成** | **`@vebk/mcp`** & **`skills/`**（自然语言直通大屏编排） | 新增 `vebk_generate_screen_schema` 与 `vebk_validate_screen_schema` 两个只读 MCP Tools（共 8 Tools），内置同源原型链安全校验协议，将自然语言业务需求直接转为带 24 列栅格/1920x1080 坐标、9 款矢量边框与 `ScreenDecoration` 的标准 `ScreenSchema` JSON，零改动导入 `/screen-studio` 与 `ScreenRenderer`；同步扩充组件目录、Agent Skills 与 15 题 MCP 评估集 | MCP `InMemoryTransport` 与真实 `stdio` 子进程回归全绿；工具产出的 `ScreenSchema` 100% 通过 `parseScreenSchema()` 且零原型链污染 |
| **Phase 5** | ✅ **已完成** | **`@vebk/screen-3d`** & 实时流调试器（3D 数字孪生独立生态包） | 新增独立包 **`@vebk/screen-3d@1.0.0`**，`three` 与 `@tresjs/core` 严格列为可选 `peerDependencies`，实现 `ScreenStageAdapter`（`createThreeStageAdapter` / `createOffline3dStageAdapter`）接入 `ScreenContainer` `#backdrop` 与 `ScreenMapStage`；内置反缩放 3D-to-2D 热点标注层（`project3dHotspots`）、相机视角切换、深度 WebGL 资源释放（`disposeThreeResources`）与无 WebGL / Node SSR 自动静态线框降级；新增开发态可插拔 WS/SSE 断线补帧与回放调试器（`createStreamDebugger` / `mountStreamDebuggerOverlay`） | `@vebk/screen` 核心包零 3D 依赖增长；Geometry / Material / Texture / Renderer 全量卸载释放单测覆盖；无 WebGL 与 Node SSR 自动优雅降级；14/14 体积预算全绿 |
| **`v2.0 Horizon`** | ⏸ 条件触发 | 全生态架构代际升级（非本周期强制项） | 仅在 Vue 3.6 Vapor Mode 或 Element Plus v3 正式稳定且存在上游破坏性变更时启动，用于评估无虚拟 DOM 编译路径、移除历史 `@deprecated` 兼容层与统一导出规范 | 触发前保持 `v1.x` 100% 向后兼容；若启动需提前 2 个 Minor 公告并配套 `codemod-v2` |

---

## Phase 4A 细粒度任务拆解（✅ 已完成：`@vebk/screen-designer` + `/screen-studio`）

### Epic A：画布编排生产力升级（多选 / 成组 / 锁定 / 标尺）
- [x] 在 `useScreenDesigner` 中引入多选态（`selectedNodeIds`）、画布框选矩形与 `Shift+Click` 加选/减选
- [x] 扩展 `ScreenNodeSchema` 可选元数据 `locked?: boolean` 与 `groupId?: string`，支持成组/解组、锁定防误拖、多节点批量对齐与 `Ctrl+C / Ctrl+V` 复制粘贴（含 `validateScreenSchema` / `serializeScreenSchema` 协议兼容）
- [x] 在自由画布视图增加 X/Y 像素标尺刻度与顶部快捷键速查浮层（依然保持根节点内渲染，兼容微前端与 Shadow DOM）

### Epic B：Vue 3 SFC 一键出码与可视化联动配置
- [x] 新增纯函数 `generateScreenSfc(schema, options?)`：生成含 `<script setup lang="ts">`、`ScreenRenderer` 或显式 `ScreenContainer` + `ScreenHeader` + `ScreenGrid/Panel` 组件树、主题配置与数据源占位的独立可运行 `.vue` 代码
- [x] 在 `ScreenDesigner` JSON 弹窗新增「Vue SFC 代码」Tab，支持一键复制与下载 `.vue` 文件，并在测试中通过 Vue SFC 编译器校验产出零语法错误
- [x] 在右侧「组件属性」面板增加可视化联动与数据源表单（下拉选择 `linkageDimension`、`dataSourceKey` 及演示 Mock 数据切换），降低非研发运营人员手写 Props JSON 的门槛

### Epic C：在线 Screen Theme Studio 与本地草稿自动恢复
- [x] 在 `useScreenDesigner` 中增加可选 `draftKey` 本地持久化钩子（防抖写入 `localStorage`、页面刷新自动恢复提示与一键清空草稿）
- [x] 在 `/screen-studio`（及 `ScreenDesigner` 右侧面板）集成 **Screen Theme Studio**：支持实时调整 `--vebk-screen-bg` / `--vebk-screen-surface` / `--vebk-screen-accent` / `--vebk-screen-accent-2` / `--vebk-screen-border-strong` 等全部大屏 Token，实时联动预览 9 款标题/面板矢量边框与 `ScreenDecoration`，并支持导出自定义主题 JSON / CSS Variables 代码块
- [x] 补充单元测试、契约校验与组件文档更新，验证构建与 13 项体积预算全绿

---

## 开源多包发布矩阵（当前实测基线）

| 包名 / 子路径 | 当前状态 | 职责边界 | 重依赖约束 |
| --- | --- | --- | --- |
| **`@vebk/ui`**（含 `./utils`、`./resolver`） | ✅ 已发布 `1.3.2` | 核心中后台 20 个 `Pro*` 组件、10 组无头 Hooks、5 大业务工具子路径、`VebkResolver` / `VebkChartsResolver` / `VebkScreenResolver` 与 AI 契约 | 严禁耦合 `echarts` / `xlsx` / GIS / 3D / 视频 SDK |
| **`@vebk/charts`** | ✅ 已发布 `1.1.0` | 经营看板组件（`ProStatCard` / `ProChart`） | `echarts` 为可选 `peerDependencies` |
| **`@vebk/screen`** | ✅ 已发布 `1.1.0` | 13 个 `Screen*` 组件（含 9 款纯矢量标题/面板边框、`ScreenDecoration` 6 类原子装饰与默认静音 `animated` 开关）、4 大运行时 Hooks 与 `ScreenRenderer` | 仅依赖 `@vebk/charts`，零 GIS / 3D / 视频依赖 |
| **`@vebk/screen-geo`** | ✅ 已发布 `1.0.1` | IOC GIS 地图舞台适配器（ECharts Geo / MapLibre / AMap / Offline SVG + `resolveGeoThemeTokens` + 反缩放坐标拾取） | 地图引擎严格列为可选 `peerDependencies` |
| **`@vebk/screen-video`** | ✅ 已发布 `1.0.1` | IOC 多协议监控视频流适配器（HLS / FLV / WebRTC WHEP / 自动路由 + 指数退避重连 + 硬件解码器释放） | 播放器引擎严格列为可选 `peerDependencies` |
| **`@vebk/screen-designer`** | ✅ 已发布 `1.1.0` | 可视化低代码大屏编排器（双模式栅格/画布磁吸对齐、9 款页眉/面板边框、HUD 装饰面板、3 套预置模板、原型链安全 JSON 协议与在线 `/screen-studio`） | 独立包，运行时复用 `ScreenRenderer`，零核心包体积膨胀 |
| **`@vebk/create`** | ✅ 已发布 `1.0.2` | 零运行时依赖交互式脚手架（`pnpm create @vebk`，RBAC / Charts / Screen / i18n / 5 套品牌主题预设） | 独立 CLI 包，零运行时耦合 |
| **`@vebk/mcp`** | ✅ 已发布 `1.0.4` | 离线自包含本地 AI IDE MCP Server（6 Tools / 3 Resources / 2 Prompts / 代码审计） | 独立 Node/MCP 工具包 |
| **`@vebk/screen-3d`** | ✅ Phase 5 已就绪 (`1.0.0`) | IOC 3D 数字孪生舞台适配器、反缩放 3D 热点标注、WebGL 显存释放与 WS/SSE 断线补帧回放调试器 | `three` / `@tresjs/core` 严格列为可选 `peerDependencies` |

---

## 已交付基线归档（`v0.1.0` → `v1.5.0` & `@vebk/screen` Phase 1–3 / `1.1.0`）

| 阶段 | 状态 | 阶段主题 | 核心能力与实测交付 |
| --- | --- | --- | --- |
| **`v0.1.0` – `v0.4.0`** | ✅ 已完成 | 核心基线、CRUD 深化、看板与 AI-Native 1.0 | 18 个基础与复合 `Pro*` 组件、10 组无头 Hooks、`v-permission`、`VebkResolver`、`@vebk/charts`、万级虚拟滚动、5 套品牌主题预设与构建期 `llms.txt` / `component-schema.json` |
| **`v1.0.0 GA`** | ✅ 已完成 | 生产稳定契约与 GA 发布 | 全量公开 API 契约冻结 (`tests/api-contract.spec.ts`)、全量 A11y 键盘/ARIA、85%+ 覆盖率门禁、`pnpm bench`、CI Element Plus 兼容矩阵与 `pnpm codemod:v1` |
| **`v1.1.0`** | ✅ 已完成 | 中后台业务工具集与参考实现 | 独立子路径 `@vebk/ui/utils`（树结构、国标校验、安全下载、`BigInt` 财务计算、TTL 存储与 URL 查询同步）；`ProTable` `safeSum` 汇总；独立外部消费者 Demo `examples/admin-demo`（CloudPulse Console）与架构设计文档 |
| **`v1.2.0`** | ✅ 已完成 | 在线门户与开源社区治理闭环 | GitHub Pages 自动部署文档站 `/` 与在线 Demo `/demo/`；`LICENSE` / `CONTRIBUTING.md` / `SECURITY.md` / `CODE_OF_CONDUCT.md`；中英双语 `README` 与英文入门文档；`admin-demo` 外部消费 CI 门禁 |
| **`v1.3.0`** | ✅ 已完成 | 脚手架与 AI-Native 2.0 | 独立发布 `@vebk/create`（`pnpm create @vebk`）、`@vebk/mcp` 本地 MCP Server 与零 CDN 在线 SFC Playground（含明暗主题联动与语法高亮） |
| **`v1.4.0`** | ✅ 已完成 | Nuxt 3 SSR 与微前端兼容矩阵 | Nuxt 3 Universal SSR 零水合适配与 `examples/nuxt-ssr-smoke` CI 门禁；`qiankun` / `Wujie` / Shadow DOM 主题与浮层隔离；Playwright 视觉回归防线 (`pnpm test:visual`) |
| **`v1.5.0`** | ✅ 已完成 | 中后台高频业务组件深化 | 新增 `ProTimeline` 与 `ProDiff` + `computeStructuredDiff`；`ProTable` 新增 `columnResizable` 拖拽列宽持久化与 SSR 安全 `syncUrl`；`ProUpload` 新增 `chunked` 分片/断点续传协议与 `compressImage` 压缩钩子 |
| **`@vebk/screen` Phase 1–3** | ✅ 已完成 | 大屏运行时、IOC 适配器与可视化低代码编排器 | 独立发布 `@vebk/screen`（4 运行时 Hooks + 三层画布 + `ScreenRenderer`）、`@vebk/screen-geo`、`@vebk/screen-video` 与 `@vebk/screen-designer`（双模式编排 + 在线 `/screen-studio`） |
| **全仓安全加固 & `screen@1.1.0`** | ✅ 已完成 | Code Review 专项加固与纯矢量大屏视觉体系 | 完成 15 项全仓 Review 修复（`BigInt` 指数边界、原型链污染剥离、WebRTC/硬件解码器释放、`resolveGeoThemeTokens`、PII 脱敏、DAG 环安全、`useId()` SSR 水合）；发布 `@vebk/screen@1.1.0` & `@vebk/screen-designer@1.1.0`（9 款纯 SVG 标题/面板边框、6 类 `ScreenDecoration` 装饰、默认静音 `animated` 开关与星舰 HUD 预置模板） |

---

## 本周期克制边界（Non-Goals）

为防止主包膨胀与职责失焦，以下能力本周期**刻意不纳入**核心组件包：

- **通用工具函数库**：`debounce`、`throttle`、`groupBy`、`uniqBy`、`omit`、`pick` 等请使用 `es-toolkit` / `lodash-es`；复杂日期时区计算请使用 `dayjs`；HTTP 拦截器/登录鉴权属于宿主脚手架层；国密/加解密算法请使用独立安全 SDK。
- **重型文档与通用表格内核**：不在 `@vebk/ui` 主包内内置 `xlsx` / `exceljs` 编解码（继续通过 `ProImport.parseFile` 与 `ProTable.exportConfig` 适配器接口按需接入）。
- **后端低代码平台**：`@vebk/screen-designer` 定位为可嵌入宿主系统的前端可视化编排组件与标准 JSON/SFC 协议，不绑定特定数据库、用户鉴权或服务端存储后端。

---

## 开源协作与需求提报

- **提交新组件/功能建议**：请使用 [Component / Feature Request](.github/ISSUE_TEMPLATE/component-request.yml) 模板，说明跨场景复用价值与期望 API 形态。
- **反馈缺陷**：请使用 [Bug Report](.github/ISSUE_TEMPLATE/bug-report.yml) 模板，附带依赖版本、容器宽度及暗黑模式状态。
- **版本变更记录**：每个功能或修复 PR 需执行 `pnpm changeset` 记录语义化版本变更，由 `pnpm version-packages` 自动同步 `package.json` 与 `src/version.ts`。
