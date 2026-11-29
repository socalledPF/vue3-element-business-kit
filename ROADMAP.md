# `@vebk/ui` Iteration Roadmap

`@vebk/ui` 是面向企业内部多条中后台业务线的 **Vue 3 + TypeScript + Element Plus** 标准化前端业务组件库，目标是在保障稳定演进与低迁移成本的前提下，持续降低跨团队中后台研发样板代码，并建设工程化与 AI-Native 协同提效底座。

---

## 核心治理与架构原则

1. **重依赖隔离原则（保持主包轻量）**
   - `@vebk/ui` 核心主包严禁直接耦合 `echarts`、`xlsx` / `exceljs` 等重型第三方库。
   - 经营看板图表独立发布为可选子包 **`@vebk/charts`**（`echarts` 作为 `peerDependencies`）；表格导出与批量导入采用可插拔适配器接口，按需接入。
2. **容器级响应式设计标准**
   - 面向嵌入侧边栏、左树右表、弹窗与抽屉的真实中后台布局，复合布局组件（如 `ProSearch`、`ProPageLayout`、`ProChart`）优先采用基于 `ResizeObserver` + CSS Grid 的**容器宽度响应式**，而非单一视口 `@media` 断点。
3. **分层质量防线**
   - 单元测试（Vitest + `@vue/test-utils`）覆盖状态机、Hooks、工具函数与组件契约，目标核心覆盖率 ≥ 80%。
   - 真实浏览器回归（Playwright）覆盖 `390px` / `640px` / `1024px` / `1440px` 四档容器尺寸、亮/暗双主题与关键交互链路，弥补 `happy-dom` 布局验证盲区。
   - 每次变更经由 CI 校验 `typecheck`、`lint`、`lint:style`、`test`、多产物构建与体积预算。
4. **语义化版本与低迁移成本**
   - `v0.2–v0.4` 期间如涉及次版本 API 调整，必须同步给出迁移说明与兼容降级期。
   - 自 `v1.0.0 GA` 起严格遵循 SemVer，任何废弃 API 至少保留 **2 个 Minor 版本**的 `@deprecated` 过渡窗口，并配套 Codemod 迁移脚本。
5. **业务工具克制边界原则（拒绝通用工具库膨胀）**
   - 工具层仅沉淀**与中后台业务组件强协同、零第三方重依赖**的高频场景能力（树结构、表单校验器工厂、文件下载、财务精度与安全存储/查询同步），并通过 `@vebk/ui/utils` 独立子路径提供细粒度 Tree-Shaking（按需可独立发布纯 TS 包 `@vebk/utils`）。
   - 严禁重复造通用轮子：集合/函数工具交给 `es-toolkit` / `lodash-es`，复杂日期与时区交给 `dayjs`，HTTP 拦截器/鉴权交给业务脚手架，国密/对称加密交给独立安全 SDK。

---

## 演进路线总览 (`v0.1.0` → `v1.1.0`)

| 阶段 | 状态 | 阶段主题 | 核心能力与工程交付 | 退出验收标准 (Exit Criteria) |
| --- | --- | --- | --- | --- |
| **`v0.1.0`** | ✅ 已完成 | 工程基线与 CRUD 基础套件 | 10 个核心 `Pro*` 组件、8 个无头 Hooks、`v-permission`、容器响应式 `ProSearch`、ESM/CJS/UMD/CSS/`.d.ts`/Volar 构建、`VebkResolver`、Vitest 27 用例、VitePress 交互文档与 Playground | 全链路构建与校验通过 |
| **`v0.2.0`** | ✅ 已完成 | 质量防线 + 表格/表单核心深化 | Playwright 五档视口 E2E 回归、80%+ 覆盖率与 gzip 体积预算门禁；`ProTable` 行内编辑/树表与展开子表/CSV 与可插拔导出/跨页多选与汇总行；`ProFormList`、字段级权限脱敏与 `useFormDraft` | 核心包覆盖率 81.31% ≥ 80%；Playwright 真实浏览器 7/7 通过；体积预算全绿 |
| **`v0.3.0`** | ✅ 已完成 | 高频通用控件 + 标准页面框架 | `ProSelect`（远程搜索分页/跨页回显/虚拟滚动）、`ProPageLayout` / `ProSplitLayout`、`ProFilterViews`（预设与本地持久化视图 + `ProTable` 集成）、`ProStepForm` / `ProTabForm`（跨页汇总校验角标）、`ProImport`（三步批量导入向导 + RFC-4180 CSV 解析器）及私有源发版指南 | 38/38 单测通过（80.59% ≥ 80%）；Playwright 8/8 通过；主包 gzip 38.82 kB、CSS 3.37 kB |
| **`v0.4.0`** | ✅ 已完成 | 经营看板 + 品牌主题 + AI-Native | 独立子包 `@vebk/charts`（`ProStatCard` 零依赖 SVG 迷你图、`ProChart` ECharts 暗黑/容器自适应容器 + `VebkChartsResolver`）、`ProTable` 万级虚拟滚动 (`ElTableV2`)；多品牌 Design Token 主题预设 (`useTheme`/`applyTheme`/`VEBK_THEME_PRESETS`)；构建期自动生成 `llms.txt`、`component-schema.json` 与 `skills/vebk-ui/SKILL.md` | 44/44 单测通过（81.93% ≥ 80%）；Playwright 9/9 通过；`@vebk/ui` 零耦合 `echarts`（UMD 40.52 kB），`@vebk/charts` 仅 7.83 kB gzip |
| **`v1.0.0 GA`** | ✅ 已完成 | 稳定契约 + 生产发布就绪 | 全量公开 API 契约冻结测试 (`tests/api-contract.spec.ts`)、全包升级至 `1.0.0` 并统一 `@vebk/charts` 插件契约、修复 Vue 3 `onXxx` + `emit` 潜在双触发与 Element Plus `2.14` `ElLink` 兼容、全量组件 A11y 键盘/WAI-ARIA 增强、覆盖率门禁提至 `85%`、性能基准 (`pnpm bench`)、CI Element Plus `2.8.8/2.9.5/latest` 兼容矩阵、`v0.x → v1.0` 迁移指南 + 零依赖 Codemod (`pnpm codemod:v1`) 与 `CHANGELOG.md` | 50/50 单测通过（**86.70% ≥ 85%**）；Playwright **10/10**（含 A11y 键盘回归）；5/5 性能基准全绿；试点验收清单就绪 |
| **`@vebk/screen` Phase 1 MVP** | ✅ 已完成 | 企业级大屏可视化双轨套件 | 独立可选扩展包 `@vebk/screen`：4 大无头运行时（`useScreenScale` 双模缩放与反缩放坐标、`useScreenData` 轮询/WS/SSE/断网保底/演示态、`useScreenLinkage` 跨卡下钻、`useScreenTheme` 3 套主题）、11 个高频大屏组件（含 `ScreenMapStage` / `ScreenVideoWall` 零重依赖 IOC 适配协议）、`ScreenRenderer` Schema JSON 引擎 + 注册表、`VebkScreenResolver`、`skills/vebk-screen/SKILL.md` 及 BI/运维/IOC 三场景样板间 | 56/56 单测通过（**87.69% ≥ 85%**）；Playwright **11/11**；`@vebk/screen` gzip `19.71 kB / 25 kB`、CSS `2.84 kB / 6 kB`；`@vebk/ui` 零膨胀 |
| **`v1.1.0`** | ✅ 已完成 | 高频中后台业务工具集 (`@vebk/ui/utils`) | 树结构工具 (`tree`)、Element Plus 业务校验器工厂 (`validators`)、文件下载与响应头解析 (`file`)、财务精准计算与展示格式化 (`finance` + `ProTable` 汇总防浮点漂移)、命名空间安全存储与筛选 URL 同步 (`storage` / `query`)，并新增 `@vebk/ui/utils` 独立 Tree-Shakeable 子路径导出 | 81/81 单测通过（全库 **86.97%**、`utils` **92.73% ≥ 90%**）；`@vebk/ui/es/utils/index.mjs` gzip **6.92 kB / 10 kB**、全量包 **58.28 kB / 60 kB**；`api-contract`、`llms.txt` 与文档完备 |

---

## `v0.2.0` 细粒度任务拆解（已完成）

### Epic A：分层质量防线与构建预算
- [x] 引入 Playwright 测试工程 (`e2e/`)，覆盖 `ProSearch` 五档容器宽度响应式、`ProTable` 卡片对齐与行内编辑/展开/汇总及暗黑主题真实浏览器验证
- [x] 在 `vitest.config.ts` 启用核心包覆盖率门槛（Statements / Lines ≥ 80%，当前 81.34%）
- [x] 在 `internal/build` 新增产物体积统计与 gzip 预算阈值告警
- [x] 激活 `.github/workflows/ci.yml` 中的 Playwright 真实浏览器回归 Job

### Epic B：`ProTable` 复杂业务表格深化
- [x] **行内编辑 (`editable`)**：支持单行/多行编辑切换，复用 `ProFormField` 控件与校验规则，支持 `onSave` 异步保存 loading 锁及自动切换保存/取消操作栏
- [x] **树形与展开子表**：完整透传树表懒加载配置并提供 `#expand` 子表语义化插槽
- [x] **跨页多选与汇总行**：基于 `rowKey` 持久化跨页选择状态 (`reserveSelection`) 并支持列级 `summary: 'sum' | 'avg' | 'count'` 智能汇总行
- [x] **可插拔导出**：工具栏新增导出入口，内置 UTF-8 BOM CSV 导出并支持接入服务端异步导出或外部 Excel 适配器

### Epic C：`ProForm` 复杂录入深化
- [x] **`ProFormList` 动态数组子表单**：支持新增、复制、删除、上下排序、最小/最大条数约束与行内嵌套校验，并接入 `@vebk/ui` / `VebkResolver` / Volar
- [x] **字段级权限与只读脱敏**：`ProFormSchema` 增加 `permission` 字段自动联动 `usePermission()`，只读预览支持敏感字段脱敏展示与明文切换
- [x] **`useFormDraft` 草稿暂存 Hook**：自动防抖持久化未提交表单至 `localStorage` / `sessionStorage`，提供草稿恢复提示栏与提交后自动清理能力

---

## `v1.1.0` 细粒度任务拆解：高频中后台业务工具集（✅ 已完成）

定位为**与 `@vebk/ui` 组件天然协同、零第三方重依赖的企业中后台工具集**，已通过 `@vebk/ui/utils` 子路径按需导出（`"sideEffects": false`，gzip `6.92 kB / 10 kB`），如有跨框架或非 Vue 项目复用需求，可顺滑将内部 `packages/utils` 开放发布为独立纯 TS 包 **`@vebk/utils`**。

### 已交付模块
- [x] **树结构工具 (`tree`)**：`listToTree`、`treeToList`、`filterTree`、`findTreePath`、`mapTree`（可自定义 `id`/`parentId`/`children` 字段），服务组织架构树、权限菜单树、`ProSplitLayout` 左树、`ProTable` 树表与级联选择
- [x] **业务校验器工厂 (`validators`)**：手机号、18 位身份证（含校验位算法）、统一社会信用代码、银行卡（Luhn 校验）、邮箱、金额区间、密码强度，直接生成兼容 Element Plus 的 `FormItemRule` 供 `ProForm` / `ProStepForm` / `ProTable` 行内编辑复用
- [x] **文件与下载工具 (`file`)**：`downloadBlob`、`downloadByUrl`、`parseContentDisposition`（从服务端导出响应头安全解析文件名）、`formatFileSize`，补齐 `ProTable` 异步导出与 `ProUpload` 文件展示闭环
- [x] **财务精度与展示格式化 (`finance`)**：`safeAdd` / `safeSub` / `safeMul` / `safeDiv` / `safeSum`（`BigInt` 缩放防浮点漂移，已反哺 `ProTable` 金额汇总行）、`formatDuration`、`formatRelativeTime`、`moneyToChinese`（人民币财务大写）
- [x] **命名空间存储与 URL 筛选同步 (`storage` / `query`)**：带前缀、TTL 过期与隐私模式安全降级的 `createStorage`，以及列表筛选条件与 URL query 互转（`parseQuery` / `stringifyQuery`）
- [x] **工程化与契约**：在 `internal/build` 与 `packages/ui/package.json` 暴露 `@vebk/ui/utils` 独立子路径与类型声明，补齐 `92.73%` 单元测试覆盖率、`api-contract` 契约锁定、AI `llms.txt` / `component-schema.json` 摘要及 VitePress 工具文档页 (`docs/guide/utils.md`)

### 明确不纳入范围（边界约束）
- 通用集合/函数工具（`debounce`、`throttle`、`groupBy`、`uniqBy`、`omit`、`pick` 等）→ 建议宿主直接使用 `es-toolkit` 或 `lodash-es`
- 完整日期与时区计算（农历、跨月加减、时区转换）→ 建议宿主使用 `dayjs`
- 网络请求/Axios 拦截器与登录态封装 → 属于公司网关与业务脚手架层，不耦合进组件库
- 对称/非对称/国密加解密算法（AES/RSA/SM2/SM4）→ 涉及重依赖与安全合规审计，应由独立安全 SDK 提供

---

## 远期 Backlog（`v1.x+` 按需孵化）

以下能力当前刻意不纳入 `v0.2–v1.0` 主干，待多条业务线出现明确共性需求后再立项推进：

- 审批与协作流组件：操作日志/审批时间轴 (`ProTimeline`)、结构化数据差异对比 (`ProDiff`)
- 大文件与多媒体增强：`ProUpload` 分片/断点续传、秒传哈希校验、前端图片裁剪压缩、常见 Office 文档在线预览

---

## 内部协作与提需流程

- **提交新组件/增强建议**：请使用 [Component / Feature Request](.github/ISSUE_TEMPLATE/component-request.yml) 模板，说明跨业务线复用价值与期望 API 形态。
- **反馈缺陷**：请使用 [Bug Report](.github/ISSUE_TEMPLATE/bug-report.yml) 模板，附带依赖版本、容器宽度及暗黑模式状态。
- **版本变更记录**：每个功能或修复 PR 需执行 `pnpm changeset` 记录语义化版本变更。
