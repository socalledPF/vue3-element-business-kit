# Contributing to `@vebk/*` (`vue3-element-business-kit`)

感谢你关注并参与 `@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 开源生态建设！在提交 Issue 或 Pull Request 之前，请先阅读本指南。

> 建议先浏览 [架构设计文档](./docs/guide/architecture.md) 与 [迭代路线图](./ROADMAP.md)，了解包边界、重依赖隔离与工具函数克制原则。

---

## 一、本地开发环境准备

### 环境要求
- **Node.js**：`>= 20.19.0`（推荐 `v22 LTS`）
- **pnpm**：`>= 9.0.0`（仓库声明 `packageManager: pnpm@12.14.0`）

### 安装与启动

```bash
# 1. 克隆并安装根 Monorepo 依赖
git clone https://github.com/socalledPF/vue3-element-business-kit.git
cd vue3-element-business-kit
pnpm install

# 2. 启动本地 Playground 联调沙箱 (http://localhost:5174)
pnpm dev

# 3. 启动 VitePress 交互式文档站 (http://localhost:5175)
pnpm docs:dev

# 4. 启动独立外部消费者 Demo — CloudPulse Console (http://localhost:5180)
pnpm --dir examples/admin-demo install
pnpm --dir examples/admin-demo dev
```

---

## 二、目录与包边界约束

修改或新增功能前，请遵守以下核心红线：

1. **重依赖隔离**：`@vebk/ui` 严禁直接依赖 `echarts`、`xlsx`、GIS 地图或流媒体播放器；图表能力归属 `packages/charts`，大屏能力归属 `packages/screen`。
2. **工具函数克制**：新增中后台业务工具统一放入 `packages/utils/src/` 并经由 `@vebk/ui/utils`（`kit.ts`）子路径暴露，不引入通用集合/日期/加密重轮子。
3. **样式与无障碍规范**：组件样式采用 Dart Sass `@use` 与 `vebk-*` BEM 规范，颜色变量映射到 Element Plus `--el-*` 与 `html.dark`；交互控件需具备键盘导航与 WAI-ARIA 属性。
4. **跨包上下文穿透**：跨独立打包产物共享的 Vue `InjectionKey` 必须使用 `Symbol.for(...)`（例如 `VEBK_CONFIG_CONTEXT_KEY`）。

---

## 三、提交规范与 Changeset 版本记录

### Commit Message 规范（Conventional Commits）
- `feat(table): support column width persistence`
- `fix(screen): prevent stage flex-shrink in scaled modes`
- `docs(guide): add architecture overview`
- `test(utils): cover leap-year ID card validation`
- `chore(release): @vebk/ui@1.1.0`

### 记录版本变更 (Changesets)
凡是涉及对外发布包（`@vebk/ui`、`@vebk/charts`、`@vebk/screen`）的功能新增或缺陷修复，请在 PR 中执行：

```bash
pnpm changeset
```

按交互提示选择受影响的包、变更类型（`patch` / `minor` / `major`）并填写简洁的英文变更摘要。合并到 `main` 后，发版流水线会自动执行 `pnpm version-packages`（同步更新 `package.json`、`CHANGELOG.md` 与 `src/version.ts`）并附带 OIDC Provenance 发布至 npm。

---

## 四、提交 PR 前必须通过的本地检查清单

```bash
# 1. 类型检查、ESLint 与 Stylelint
pnpm typecheck
pnpm lint
pnpm lint:style

# 2. 单元测试与覆盖率门禁 (核心包 Statements / Lines >= 85%)
pnpm test:coverage

# 3. 三包产物构建、.d.ts 防私有路径泄漏校验与 9 项 gzip 体积预算检查
pnpm build

# 4. 文档站与性能基准校验
pnpm docs:build
pnpm bench

# 5. Playwright 真实浏览器回归（涉及组件布局、交互、主题或大屏改动时必跑）
pnpm test:e2e
# Windows 本地可直接复用系统 Edge 浏览器：
# $env:PW_CHANNEL='msedge'; pnpm test:e2e
```

---

## 五、问题反馈与社区行为

- **提报 Bug**：请使用 [Bug Report](.github/ISSUE_TEMPLATE/bug-report.yml) 模板，附带 Vue / Element Plus 版本、复现步骤与容器宽度。
- **新组件/能力建议**：请使用 [Component / Feature Request](.github/ISSUE_TEMPLATE/component-request.yml) 模板，说明跨场景复用价值。
- **行为准则与安全响应**：所有社区互动请遵守 [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)，安全漏洞请按 [SECURITY.md](./SECURITY.md) 私密上报。
