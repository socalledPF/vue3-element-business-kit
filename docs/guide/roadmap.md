# 迭代路线图 (Roadmap)

`@vebk/ui` 定位为**企业内部多项目标准化中后台组件套件**，围绕「跨业务线研发提效、升级零破坏、高频复杂场景开箱即用」三大目标，按四个里程碑从 `v0.1.0` 稳步演进至 **`v1.0.0 GA`**。

::: tip 架构与包边界原则
- **核心包保持轻量**：`@vebk/ui` 不直接引入 `echarts` 或 `xlsx` 等重型依赖；经营看板图表独立为可选包 `@vebk/charts`，Excel 导出与导入解析采用可插拔适配器。
- **容器级响应式优先**：复杂布局组件基于 `ResizeObserver` + CSS Grid 适配实际容器宽度，确保在侧边栏、左树右表、抽屉与弹窗内嵌场景下均呈现最佳排版。
- **低迁移成本承诺**：进入 `v1.0.0 GA` 后严格遵循 SemVer，任何废弃 API 至少保留 2 个 Minor 版本的兼容过渡期并提供迁移指南 / Codemod。
:::

## 当前基线：`v0.1.0`（已交付）

- **10 大核心业务组件**：`ProConfigProvider`、`ProTable`、`ProSearch`（容器宽度响应式）、`ProForm` / `SchemaForm`、`ProDialog`、`ProDrawer`、`ProDescriptions`、`ProDictTag`、`ProActionBar`、`ProUpload` 与 `v-permission` 指令。
- **8 个无头业务 Hooks**：`useRequest`、`useTable`、`useDict`（全局缓存 + 并发去重）、`usePermission`、`useModal`、`useLocale`、`useNamespace`、`useGlobalConfig`。
- **完整工程化产物**：ESM / CJS / UMD / 按需 CSS / 无残留 `.d.ts` / Volar `global.d.ts` / `VebkResolver`、Vitest 单元测试、VitePress 交互文档站与 Playground。

---

## 里程碑规划 (`v0.2` → `v1.0 GA`)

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

### `v0.4.0` — 经营看板、品牌主题与 AI-Native 提效（🚧 下一阶段）

- **独立子包 `@vebk/charts`**：
  - `ProStatCard`：KPI 指标卡（趋势箭头、同比/环比、迷你图与加载骨架）。
  - `ProChart`：轻量 ECharts 容器（自动 Resize、暗黑模式主题自动同步、空态与加载态）。
- **`ProTable` 大数据模式**：支持万级行数据的流畅虚拟滚动。
- **企业品牌 Design Token 主题包**：支持多品牌色与紧凑/标准密度一键预设切换。
- **AI-Native 研发套件**：构建期自动生成 `llms.txt`、机器可读组件 Schema 清单以及 `@vebk/ui` Coding Agent Skill，让业务线通过 AI 助手高准确率生成符合规范的 CRUD 业务页面。

### `v1.0.0 GA` — 生产稳定契约与业务规模化验收

- 全量组件 API 命名、Slots、Events、Expose 与 TypeScript 类型一致性冻结。
- 完成键盘无障碍（A11y）、渲染性能基准测试与 Element Plus `2.8–2.14+` 兼容矩阵验证。
- 提供 `v0.x → v1.0` 完整迁移手册与 Codemod 脚本。
- 完成 **2+ 条内部核心业务线** 生产灰度接入与稳定运行验收。

---

## 远期 Backlog（`v1.x+` 按需孵化）

为保持主干演进聚焦，以下能力列为远期按需孵化项：

- 审批与协作流组件：`ProTimeline`（操作日志/审批时间轴）、`ProDiff`（数据变更对比）。
- 大文件与多媒体进阶：`ProUpload` 分片断点续传、秒传校验、前端图片裁剪压缩与 Office 在线预览。

---

## 业务线共建与需求反馈

- 详细任务拆解与勾选进度请查看仓库根目录 `ROADMAP.md`。
- 如需提报新组件或跨业务线通用增强，请通过仓库 `.github/ISSUE_TEMPLATE/component-request.yml` 提交需求说明，核心团队将在双周评审中排入对应里程碑。
