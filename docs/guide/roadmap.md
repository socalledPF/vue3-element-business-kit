# 迭代路线图 (Roadmap)

`@vebk/ui` 定位为**企业内部多项目标准化中后台组件套件**，围绕「跨业务线研发提效、升级零破坏、高频复杂场景开箱即用」三大目标，按四个里程碑从 `v0.1.0` 稳步演进至 **`v1.0.0 GA`**。

::: tip 架构与包边界原则
- **核心包保持轻量**：`@vebk/ui` 不直接引入 `echarts` 或 `xlsx` 等重型依赖；经营看板图表独立为可选包 `@vebk/charts`，Excel 导出与导入解析采用可插拔适配器。
- **容器级响应式优先**：复杂布局组件基于 `ResizeObserver` + CSS Grid 适配实际容器宽度，确保在侧边栏、左树右表、抽屉与弹窗内嵌场景下均呈现最佳排版。
- **低迁移成本承诺**：进入 `v1.0.0 GA` 后严格遵循 SemVer，任何废弃 API 至少保留 2 个 Minor 版本的兼容过渡期并提供迁移指南 / Codemod。
- **业务工具克制边界**：只沉淀与中后台组件强协同、零重依赖的高频业务工具（通过 `@vebk/ui/utils` 子路径按需 Tree-Shaking），拒绝做成另一个 `lodash-es` 或 `dayjs`。
:::

## 当前基线：`v0.1.0`（已交付）

- **10 大核心业务组件**：`ProConfigProvider`、`ProTable`、`ProSearch`（容器宽度响应式）、`ProForm` / `SchemaForm`、`ProDialog`、`ProDrawer`、`ProDescriptions`、`ProDictTag`、`ProActionBar`、`ProUpload` 与 `v-permission` 指令。
- **8 个无头业务 Hooks**：`useRequest`、`useTable`、`useDict`（全局缓存 + 并发去重）、`usePermission`、`useModal`、`useLocale`、`useNamespace`、`useGlobalConfig`。
- **完整工程化产物**：ESM / CJS / UMD / 按需 CSS / 无残留 `.d.ts` / Volar `global.d.ts` / `VebkResolver`、Vitest 单元测试、VitePress 交互文档站与 Playground。

---

## 里程碑规划 (`v0.2` → `v1.1`)

### `v0.2.0` — 质量防线与表格/表单核心深化（✅ 已完成）

- **分层质量防线**：
  - 引入 Playwright 真实浏览器 E2E 与布局回归，固定校验 `390px` / `640px` / `720px` / `1024px` / `1440px` 五档宽度与亮/暗主题。
  - Vitest 核心包覆盖率门禁 ≥ 80%（当前 81.34%），构建管线增加产物 gzip 体积预算告警。
- **`ProTable` 深化**：行内编辑（单行/单元格校验与异步保存锁）、树形表格与展开子表、跨页多选与智能汇总行、可插拔导出适配器（内置 UTF-8 CSV + 自定义服务端/Excel 导出）。
- **`ProForm` 深化**：`ProFormList` 动态增减数组子表单、字段级权限控制与只读脱敏、`useFormDraft` 表单草稿暂存 Hook。

### `v0.3.0` — 高频通用控件与标准页面框架（✅ 已完成）

- **`ProSelect`**：远程搜索、滚动分页加载、回显标签补全、多选折叠与大列表虚拟滚动。
- **`ProPageLayout` / `ProSplitLayout`**：统一中后台页面骨架（页头面包屑、Tab 切换、左树右表分栏、表单吸底操作栏）。
- **`ProFilterViews`**：支持将高频查询条件保存为个人/共享筛选视图并一键切换（已同步集成至 `ProTable`）。
- **`ProStepForm` / `ProTabForm`**：分步向导表单与多标签页跨页汇总校验。
- **`ProImport`**：标准批量导入向导（模板下载 → 上传解析 → 错误行高亮预览 → 确认提交）。
- **私有源发版流**：已落地 [私有源发布指南](/guide/private-registry) 与 Changesets 自动化发版流程。

### `v0.4.0` — 经营看板、品牌主题与 AI-Native 提效（✅ 已完成）

- **独立子包 `@vebk/charts`**：
  - `ProStatCard`：零依赖 KPI 指标卡（趋势箭头、反转趋势色、同比/环比、SVG `area`/`line`/`bar` 迷你图与加载骨架）。
  - `ProChart`：轻量 ECharts 容器（`ResizeObserver` 自动 Resize、`html.dark` 暗黑主题自动同步、空态/加载态与 PNG 导出），配合 `VebkChartsResolver` 按需引入且 `@vebk/ui` 核心主包零耦合 `echarts`。
- **`ProTable` 万级虚拟滚动模式**：新增 `virtual` / `virtualHeight` / `rowHeight`（底层基于 `ElAutoResizer` + `ElTableV2`），流畅承载万级行数据。
- **企业多品牌 Design Token 主题预设**：新增 [useTheme / applyTheme](/guide/theme-presets) 与 5 套内置品牌色预设，支持主色色阶动态计算、三档间距密度、圆角与暗黑模式 `localStorage` 持久化。
- **AI-Native 研发套件**：构建期自动产出 `@vebk/ui/llms.txt`、文档站 `/llms.txt`、`@vebk/ui/component-schema.json` 以及内置 Coding Agent Skill（详见 [AI-Native 研发套件](/guide/ai-native)）。

### `v1.0.0 GA` — 生产稳定契约与业务规模化验收（✅ 已完成）

- **公开 API 契约冻结**：`@vebk/ui`（18 个 `Pro*` 组件、9 个无头 Hooks、`v-permission`、`VebkResolver`）与 `@vebk/charts`（`ProStatCard`、`ProChart`、`VebkChartsResolver`）统一发布 `1.0.0` 版本并通过自动化契约测试 (`tests/api-contract.spec.ts`) 锁死。
- **质量与兼容加固**：
  - Vitest 核心包覆盖率门禁提升至 **≥ 85%**（实测 **86.70%**，50/50 用例全绿）；修复 `ProDialog` / `ProDrawer` / `ProStepForm` / `ProTabForm` 的 `onXxx` Prop + `emit` 潜在双触发及 Element Plus `2.14` `ElLink underline` 废弃告警。
  - 完成全量交互组件 A11y 键盘操作与 WAI-ARIA 语义增强，并通过 Playwright 真实浏览器 **10/10** 回归验证。
  - 落地 `pnpm bench` 性能基准套件与 CI Element Plus `2.8.8 / 2.9.5 / latest` 兼容矩阵。
- **迁移与业务试点支持**：提供 [v1.0 升级迁移指南与稳定契约](/guide/migration-v1)、零依赖 Codemod CLI (`pnpm codemod:v1`)、`CHANGELOG.md` 及内部业务线灰度试点验收清单。

### `@vebk/screen` Phase 1 MVP — 企业级大屏可视化双轨套件（✅ 已完成）

- **独立可选包 `@vebk/screen`**：与 `@vebk/ui` / `@vebk/charts` 完全解耦，零重依赖隔离 GIS / 3D / 视频引擎（ESM gzip `19.71 kB` / CSS `2.84 kB`）。
- **双模舞台 + 7×24 运行时**：提供 `ScreenContainer`（`fit`/`fill`/`scroll-y`/`responsive` + 非缩放 `#backdrop`/`#overlay` 层与 `toCanvasPoint` 坐标反算）、`useScreenData`（轮询/WS/SSE/息屏暂停/断网保留末次数据 `stale`/演示态）、`useScreenLinkage` 跨卡下钻与 3 套企业大屏视觉主题。
- **Pro-Code + Schema JSON 双轨**：内置 11 个高频大屏组件（翻牌器、指标卡、滚动告警榜、进度排行、联动图表卡、IOC 地图舞台与多宫格视频墙）及 `ScreenRenderer` + `registerScreenWidget()` 注册表，配套 `VebkScreenResolver` 与 `skills/vebk-screen/SKILL.md`（详见 [@vebk/screen 大屏套件文档](/components/pro-screen)）。

### `v1.1.0` — 高频中后台业务工具集 (`@vebk/ui/utils`)（✅ 已完成）

面向企业中后台高频重复代码，在现有金额/百分比/日期/脱敏/CSV 工具基础上，新增零重依赖业务工具模块并通过 `@vebk/ui/utils` 独立子路径导出（支持按需 Tree-Shaking，子路径 gzip 仅 `6.92 kB / 10 kB`，详见 [企业业务工具集文档](/guide/utils)；未来有跨框架需求时可独立发布纯 TS 包 `@vebk/utils`）：

| 模块 | 规划能力 | 与组件的协同场景 |
| --- | --- | --- |
| **树结构 (`tree`)** | `listToTree`、`treeToList`、`filterTree`、`findTreePath`、`mapTree` | 组织架构树、权限菜单树、`ProSplitLayout` 左树与 `ProTable` 树表 |
| **业务校验器 (`validators`)** | 手机号、18 位身份证校验位、统一社会信用代码、银行卡 Luhn、邮箱、金额区间、密码强度（返回 Element Plus `FormItemRule`） | `ProForm`、`ProStepForm`、`ProTable` 行内编辑免手写正则 |
| **文件与下载 (`file`)** | `downloadBlob`、`downloadByUrl`、`parseContentDisposition`、`formatFileSize` | `ProTable` 服务端导出、`ProUpload` 文件校验与大小展示 |
| **财务精度与展示 (`format`)** | `safeAdd` / `safeSum`（防浮点漂移）、`formatDuration`、`formatRelativeTime`、`moneyToChinese`（人民币大写） | `ProTable` 金额汇总行与财务/审批单据 |
| **存储与查询 (`storage` / `query`)** | 带前缀与 TTL 过期的安全 `createStorage`、`parseQuery` / `stringifyQuery` | 反哺 `useFormDraft` / `ProFilterViews` 及列表页刷新保留筛选态 |

::: warning 刻意不纳入的工具边界
以下能力与专业生态库重叠或强耦合宿主协议，原则上**不进入** `@vebk/ui/utils`：
- 通用集合/函数工具（`debounce`/`throttle`/`groupBy`/`uniqBy`/`omit`/`pick` 等）→ 建议使用 `es-toolkit` 或 `lodash-es`；
- 复杂日期与时区计算（农历、跨月加减、时区）→ 建议使用 `dayjs`；
- HTTP / Axios 拦截器与登录鉴权封装 → 属于业务脚手架层；
- 对称/非对称/国密加解密算法（AES / RSA / SM2 / SM4）→ 应由独立安全 SDK 负责。
:::

---

## 远期 Backlog（`v1.x+` 按需孵化）

为保持主干演进聚焦，以下能力列为远期按需孵化项：

- 审批与协作流组件：`ProTimeline`（操作日志/审批时间轴）、`ProDiff`（数据变更对比）。
- 大文件与多媒体进阶：`ProUpload` 分片断点续传、秒传校验、前端图片裁剪压缩与 Office 在线预览。

---

## 业务线共建与需求反馈

- 详细任务拆解与勾选进度请查看仓库根目录 `ROADMAP.md`。
- 如需提报新组件或跨业务线通用增强，请通过仓库 `.github/ISSUE_TEMPLATE/component-request.yml` 提交需求说明，核心团队将在双周评审中排入对应里程碑。
