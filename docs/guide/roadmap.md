# 迭代路线图 (Roadmap)

`@vebk/ui`（与官方扩展套件 `@vebk/charts`、`@vebk/screen`、`@vebk/screen-designer` 等 8 个独立 npm 包）定位为**开源企业级 Vue 3 + Element Plus 中后台与大屏可视化业务组件生态**，围绕「10 秒在线可体验 → 1 分钟脚手架跑通 → 生产零风险接入 → AI-Native 协同提效」持续演进。

::: tip 架构与多包边界原则
- **核心包保持轻量**：`@vebk/ui` 严禁直接耦合 `echarts`、`xlsx`、GIS 地图、3D 引擎或视频播放器；图表、大屏与垂直适配器均独立分包并严格将重型引擎列为可选 `peerDependencies`。
- **容器级响应式优先**：复杂布局组件基于 `ResizeObserver` + CSS Grid 适配实际容器宽度，确保在侧边栏、左树右表、抽屉与弹窗内嵌场景下排版稳定。
- **五层质量与 `v1.x` 零破坏契约**：核心包单元测试覆盖率强门禁 **≥ 85%**（当前 `26` 文件、`154/154` 用例全绿），配合 5 档视口 Playwright E2E + 视觉回归、Nuxt 3 SSR 零水合冒烟、14 项 gzip 体积预算与公开 API 契约冻结；下一周期坚持 **`v1.x` 零破坏演进**，`v2.0` 仅随 Vue 3.6 Vapor Mode / Element Plus v3 触发。
- **动效默认静音**：`@vebk/screen` 全部矢量边框与 `ScreenDecoration` 装饰动效默认关闭（`animated = false`），按需开启并遵循 `prefers-reduced-motion`。
:::

> 深入了解整体分层、跨包上下文穿透与 13 项构建预算机制，请参阅 [架构设计 (Architecture)](/guide/architecture)。

---

## 三轨协同演进总览（Next Horizon）

原定双轨规划（`v1.2–v1.5` 与 `@vebk/screen` Phase 1–3）以及 `@vebk/screen@1.1.0` 矢量边框与 `ScreenDecoration` 升级均已交付发布。依托 Changesets 独立版本治理，下一阶段沿着**大屏低代码优先副轨**、**中后台高阶主轨**与 **AI-Native 3.0 横切轨**并行推进：

```text
已交付基线 (v0.1 -> v1.5 + @vebk/screen 1.1.0 + @vebk/screen-designer 1.1.0，8 包已发布 npm)
  @vebk/ui@1.3.2 | @vebk/charts@1.1.0 | @vebk/screen@1.1.0 | @vebk/screen-geo@1.0.1
  @vebk/screen-video@1.0.1 | @vebk/screen-designer@1.1.0 | @vebk/create@1.0.2 | @vebk/mcp@1.0.4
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

### Phase 4A（✅ 已完成）— `@vebk/screen-designer` 编排生产力、Vue 出码与主题工坊

::: tip 已落地交付
已完整交付并上线至 [在线编排工作台 (/screen-studio)](/screen-studio)，全面打通从可视化编排、主题定制到 Vue 3 SFC 源码落地的最后一公里。
:::

- **画布编排生产力**：支持自由画布框选多选、成组/解组、图层锁定（`locked` / `groupId`）、多节点批量对齐、`Ctrl+C/V` 复制粘贴、像素标尺与快捷键速查浮层。
- **Vue 3 SFC 一键出码**：提供纯函数 `generateScreenSfc(schema)` 并在 JSON 弹窗新增「Vue SFC 代码」面板，一键复制/下载含 `<script setup lang="ts">` 与数据占位的独立可运行 `.vue` 源码。
- **联动与数据源可视化绑定**：右侧属性面板支持可视化配置 `linkageDimension`、`dataSourceKey` 与演示 Mock 数据切换，免手写 Props JSON。
- **本地草稿恢复与 Screen Theme Studio**：支持 `draftKey` 本地草稿防抖保存与刷新恢复；在 `/screen-studio` 内置可视化主题工坊，实时调配 `--vebk-screen-*` 全部大屏令牌、联调预览 9 款标题/面板矢量边框与 `ScreenDecoration` 并一键导出主题 JSON / CSS。

### Phase 4B（✅ 已完成）— `@vebk/screen` 高级业务舞台、告警与行业整屏模板

- **多屏轮播与页签舞台**：新增 `ScreenCarousel` / `ScreenTabStage`，支持定时轮播、息屏与悬停自动暂停、键盘与大屏遥控器切换、无泄漏卸载与 `ScreenRenderer` 直连。
- **实时告警与可控播报**：新增 `useScreenAlert()`，托管分级告警队列、去重防抖与默认静音的可选 Web Speech 语音播报开关。
- **汇报导出与行业模板**：提供零重依赖高清截图 / PDF 汇报导出适配器协议（`exportScreenReport` / `useScreenExport`）；沉淀 **智慧能源 / 智能制造 / 金融风控** 3 套全铺行业整屏模板并同步至 `/screen-studio`。

### `v1.6.0`（✅ 已完成）— `@vebk/ui` 中后台 CRUD 数据能力深化

- **`ProTable` 进阶**：支持嵌套 `children` 多级分组表头、`columnDraggable` 表头与列设置面板拖拽列排序，并与列宽/分组子列宽、左中右固定态统一写入 `persistenceKey` 持久化与一键重置。
- **新增 [`ProQueryBuilder`](/components/pro-query-builder)**：零重依赖可视化 AND/OR/NOT 嵌套规则树条件构造器（可控最大嵌套深度，复用字典/选择/数值/日期/布尔控件），提供原型链安全 AST 引擎并直通 `ProTable` 查询参数与 `ProFilterViews` 视图持久化。

### AI-Native 3.0（✅ 已完成）— `@vebk/mcp` 自然语言直通大屏编排

- **自然语言生成与校验 `ScreenSchema`**：新增 `vebk_generate_screen_schema` 与 `vebk_validate_screen_schema` 只读 MCP Tools（共 8 Tools），输出含 24 列栅格/1920x1080 坐标、9 款矢量边框与 `ScreenDecoration` 的标准 JSON，100% 通过 `parseScreenSchema()` 且零原型链污染，支持零改动导入 `/screen-studio` 与 `ScreenRenderer`。
- **目录与评估集同步**：同步更新组件目录、`skills/vebk-ui` 与 `skills/vebk-screen`，并完成 `InMemoryTransport`、真实 `stdio` 子进程回归与 15 题 MCP 评估集验证。

### Phase 5（✅ 已完成）— 独立 3D 数字孪生包 [`@vebk/screen-3d`](/components/pro-screen-3d) 与实时流调试器

- **独立可选包 `@vebk/screen-3d@1.0.0`**：将 `three` 与 `@tresjs/core` 严格列为可选 `peerDependencies`，通过标准 `ScreenStageAdapter` 协议接入 `ScreenContainer` `#backdrop` 与 `ScreenMapStage`；内置反缩放 3D-to-2D 热点标注层、相机视角切换、深度 WebGL 资源释放（`disposeThreeResources`）与无 WebGL / Node SSR 自动静态线框降级。
- **实时流调试浮窗**：提供开发态按需开启的 WS/SSE 断线补帧与消息回放调试器（`createStreamDebugger` / `mountStreamDebuggerOverlay`，生产环境零开销）。

---

## 当前 8 包发布现状

| 包名 / 子路径 | 现行版本 | 核心职责 |
| --- | --- | --- |
| **`@vebk/ui`**（含 `./utils`、`./resolver`） | `1.3.2` | 20 个 `Pro*` 组件、10 组无头 Hooks、5 大业务工具子路径、三大按需解析器与 AI 契约 |
| **`@vebk/charts`** | `1.1.0` | `ProStatCard` 与 `ProChart`（`echarts` 为可选 `peerDependencies`） |
| **`@vebk/screen`** | `1.1.0` | 13 个 `Screen*` 组件（含 9 款标题/面板矢量边框、`ScreenDecoration` 与默认静音 `animated` 开关）、4 大运行时 Hooks 与 `ScreenRenderer` |
| **`@vebk/screen-geo`** | `1.0.1` | IOC GIS 地图舞台适配器（ECharts Geo / MapLibre / AMap / Offline SVG + 反缩放坐标拾取） |
| **`@vebk/screen-video`** | `1.0.1` | IOC 多协议监控视频流适配器（HLS / FLV / WebRTC WHEP / 自动路由 + 断流重连与解码器释放） |
| **`@vebk/screen-designer`** | `1.1.0` | 可视化低代码大屏编排器（栅格/自由画布磁吸对齐、9 款边框与 HUD 装饰面板、3 套模板与在线 `/screen-studio`） |
| **`@vebk/create`** | `1.0.2` | 零运行时依赖交互式脚手架（`pnpm create @vebk`） |
| **`@vebk/mcp`** | `1.0.4` | 离线自包含本地 AI IDE MCP Server（6 Tools / 3 Resources / 2 Prompts / 代码审计） |

---

## 已交付基线归档（`v0.1.0` → `v1.5.0` & `@vebk/screen` Phase 1–3 / `1.1.0`）

| 里程碑 | 状态 | 核心交付摘要 |
| --- | --- | --- |
| **`v0.1.0` – `v0.4.0`** | ✅ 已完成 | 18 个核心与复合 `Pro*` 组件、10 组 Hooks、`VebkResolver`、`@vebk/charts`、万级虚拟滚动、[多品牌主题预设](/guide/theme-presets) 与 [AI-Native 1.0](/guide/ai-native) |
| **`v1.0.0 GA`** | ✅ 已完成 | 全量公开 API 契约冻结、A11y 键盘/ARIA、85%+ 覆盖率门禁、`pnpm bench`、Element Plus 兼容矩阵与 [v1.0 迁移指南](/guide/migration-v1) |
| **`v1.1.0`** | ✅ 已完成 | 独立子路径 [`@vebk/ui/utils`](/guide/utils)、`ProTable` 精准 `safeSum` 汇总、CloudPulse 独立后台 Demo 与 [架构设计文档](/guide/architecture) |
| **`v1.2.0`** | ✅ 已完成 | GitHub Pages 自动部署文档站 `/` 与在线 Demo `/demo/`、社区治理文档、中英双语门面与 `admin-demo` CI 门禁 |
| **`v1.3.0`** | ✅ 已完成 | 独立发布 `@vebk/create` 脚手架、`@vebk/mcp` 本地 MCP Server 与零 CDN 在线 [SFC Playground](/playground) |
| **`v1.4.0`** | ✅ 已完成 | [Nuxt 3 / SSR 零水合适配](/guide/ssr-nuxt)（含 CI 真实 Nitro 冒烟）、[微前端沙箱兼容](/guide/micro-frontend)（`qiankun` / `Wujie` / Shadow DOM）与 Playwright 视觉回归防线 |
| **`v1.5.0`** | ✅ 已完成 | 新增 [ProTimeline](/components/pro-timeline)、[ProDiff](/components/pro-diff) + `computeStructuredDiff`、`ProTable` 列宽拖拽持久化与 `syncUrl`、`ProUpload` 分片续传协议与前端图片压缩 |
| **`@vebk/screen` Phase 1–3** | ✅ 已完成 | 独立发布 [`@vebk/screen`](/components/pro-screen)、[`@vebk/screen-geo` & `@vebk/screen-video`](/components/pro-screen-adapters) 与 [`@vebk/screen-designer`](/components/pro-screen-designer)（含在线 [`/screen-studio`](/screen-studio)） |
| **全仓安全加固 & `screen@1.1.0`** | ✅ 已完成 | 15 项全仓 Code Review 安全/SSR/性能加固；发布 `@vebk/screen@1.1.0` & `@vebk/screen-designer@1.1.0`（9 款纯 SVG 标题/面板边框、`ScreenDecoration` 6 类原子装饰与默认静音 `animated` 开关） |

::: warning 刻意不纳入核心包的克制边界（Non-Goals）
以下能力与专业生态库重叠或强耦合宿主协议，原则上**不进入**核心主包：
- 通用集合/函数工具（`debounce`/`throttle`/`groupBy`/`uniqBy`/`omit`/`pick` 等）→ 建议使用 `es-toolkit` 或 `lodash-es`；
- 复杂日期与时区计算 → 建议使用 `dayjs`；
- HTTP / Axios 拦截器与登录鉴权封装 → 属于业务脚手架层；
- 对称/非对称/国密加解密算法（AES / RSA / SM2 / SM4）→ 应由独立安全 SDK 负责；
- 重型 Excel 编解码与低代码后端持久化平台 → 继续通过适配器与标准 Schema JSON 协议解耦接入。
:::

---

## 开源共建与需求反馈

- **Phase 4A (Next Up)** 细粒度任务勾选清单与最新进度请查看仓库根目录 `ROADMAP.md`。
- 欢迎通过仓库 `.github/ISSUE_TEMPLATE/component-request.yml` 提报新组件或跨场景通用能力建议，或通过 `bug-report.yml` 反馈缺陷。
