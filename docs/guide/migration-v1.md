# `v0.x → v1.0 GA` 升级迁移指南与生产稳定契约

欢迎升级至 **`@vebk/ui` v1.0.0 GA** 与 **`@vebk/charts` v1.0.0 GA**。自 `v1.0.0` 起，组件库正式进入**生产稳定期（SemVer 严格语义化版本保障）**。

---

## 1. SemVer 稳定性与废弃承诺

- **破坏性变更（Breaking Changes）**：在 `v1.x` 整个生命周期内，公开导出的 18 个核心 `Pro*` 组件、9 个无头 Hooks、`v-permission` 指令、`VebkResolver`、`@vebk/charts` 组件及 TypeScript 类型签名严格保持向后兼容，并由自动化契约测试 (`tests/api-contract.spec.ts`) 在 CI 中锁死。
- **废弃过渡窗口**：任何计划淘汰的 API 必须先标记 `@deprecated` JSDoc 并在 `CHANGELOG.md` 公布替代方案，至少保留 **2 个 Minor 版本** 兼容过渡期，绝不在 Minor/Patch 版本中直接移除。
- **重依赖隔离承诺**：`@vebk/ui` 主包永远不引入 `echarts`、`xlsx` / `exceljs` 等重型依赖，持续通过构建期 gzip 体积预算门禁守护。

---

## 2. Element Plus 兼容矩阵 (`2.8 – 2.14+`)

| 依赖 | 支持版本范围 | 验证基线 | 关键兼容说明 |
| --- | --- | --- | --- |
| `vue` | `>= 3.4.0`（推荐 `3.5+`） | `3.5.13` | 使用 `<script setup>` 与标准 `defineOptions` |
| `element-plus` | `>= 2.8.0`（覆盖 `2.8 – 2.14+`） | `2.8.8` / `2.9.5` / `latest` | 兼容 `ElTableV2`、`ElSelectV2`、`ElAutoResizer`、`ElImageViewer` 与暗黑 CSS 变量 |
| `@element-plus/icons-vue` | `>= 2.3.0` | `2.3.1` | 全部图标按需具名导入 |
| `echarts`（仅 `@vebk/charts` 可选） | `>= 5.0.0` | `5.6.0` | 作为可选 `peerDependency`，仅使用 `ProStatCard` 时无需安装 |

---

## 3. `v0.x → v1.0` 变更核对与自动化 Codemod

`v0.x` 升级至 `v1.0.0` 无破坏性升级门槛，推荐完成以下三项规范对齐：

1. **统一使用 `ProForm` 替代历史别名 `SchemaForm`**（`SchemaForm` 已标记 `@deprecated`，整个 `v1.x` 周期继续可用，计划在 `v2.0` 移除）。
2. **确认图表组件从 `@vebk/charts` 导入**（`ProStatCard`、`ProChart` 与 `VebkChartsResolver`）。
3. **`ProSearch` 优先采用容器响应式属性**（`collapsed-rows` + `min-column-width` 替代固定视口列数）。

### 运行内置 Codemod 迁移工具

组件库仓库内置零依赖迁移脚本 `scripts/codemod-v1.mjs`，支持先 `--dry-run` 预览再 `--write` 落盘：

```bash
# 1. 干跑预览待迁移文件与建议告警（默认不改写磁盘）
pnpm codemod:v1 ./src

# 2. 确认无误后自动执行改写
pnpm codemod:v1 ./src --write
```

---

## 4. A11y 无障碍与键盘导航标准

`v1.0.0 GA` 已完成核心交互组件 WAI-ARIA 语义与键盘操作审计：

- `ProSplitLayout`：分栏拖拽条提供 `role="separator"`、`aria-orientation="vertical"`、`aria-valuenow/min/max`，支持方向键 `ArrowLeft` / `ArrowRight`（16px 步进）及 `Home` / `End` 调整宽度，折叠按钮提供 `aria-expanded`。
- `ProFilterViews`：视图组提供 `role="group"`，各视图胶囊暴露 `aria-pressed` 并支持 `Enter` / `Space` 键盘切换。
- `ProStatCard`：开启 `clickable` 后自动注入 `role="button"`、`tabindex="0"` 与 `Enter` / `Space` 键盘触发。
- `ProValueDisplay`：脱敏明文小眼睛切换按钮提供 `aria-pressed` 与多语言 `aria-label`。
- `ProImport`：拖拽上传区提供 `role="button"`、`tabindex="0"` 与 `Enter` / `Space` 唤起文件选择框。
- `ProTable` / `ProChart`：列设置排序与固定操作按钮具备完整 `aria-label` / `aria-pressed`，虚拟表格与图表容器具备 `role="region"` / `role="img"` 语义标识。

---

## 5. 渲染性能基准 (`pnpm bench`)

可通过 `pnpm build && pnpm bench` 在任意机器复现标准性能基准测试：

- `buildCsvContent`（10,000 行 × 8 列）：预算 ≤ `180 ms`
- `parseCsvContent`（10,000 行 × 8 列）：预算 ≤ `180 ms`
- `formatMoney` + `formatPercent` + `formatDate`（50,000 次）：预算 ≤ `650 ms`
- `desensitizeValue`（50,000 次）：预算 ≤ `300 ms`
- `mixHexColor` 主题色阶计算（10,000 组）：预算 ≤ `200 ms`

---

## 6. 内部业务线灰度试点验收清单

供内部核心业务线接入 `v1.0.0` 时执行准出核对：

- [ ] 业务仓库完成 `pnpm codemod:v1 ./src` 扫描，0 未处理的兼容告警
- [ ] 配置 `VebkResolver()`（及按需 `VebkChartsResolver()`），确认生产构建产物无冗余全量引入
- [ ] 在侧边栏收起/展开、左树右表及抽屉内嵌场景下验证 `ProSearch` 与 `ProTable` 容器宽度响应式无溢出
- [ ] 在亮/暗双主题及品牌色切换下核验表格、表单与经营看板图表对比度清晰
- [ ] 至少 2 条核心业务线灰度运行 ≥ 2 周，0 P0/P1 缺陷反馈
