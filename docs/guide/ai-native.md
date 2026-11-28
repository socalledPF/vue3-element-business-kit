# AI-Native 研发套件

为帮助内部各业务线通过 AI 编码助手（Cursor、Claude Code、Antigravity、Copilot 等）以高准确率直接生成符合 `@vebk/ui` 规范的标准中后台业务代码，组件库在构建管线中自动产出三类 AI 契约资产：

## 1. `llms.txt`（标准文档索引）

每次执行 `pnpm build` 时，构建脚本自动扫描所有导出的组件、无头 Hooks 与 `@vebk/charts` 扩展包，生成符合 [llmstxt.org](https://llmstxt.org) 规范的精简上下文文件：

- npm 包内导出：`@vebk/ui/llms.txt`（位于 `packages/ui/llms.txt`）
- 文档站静态路径：`/llms.txt`（位于 `docs/public/llms.txt`）

## 2. `component-schema.json`（机器可读组件契约）

包内同步导出 `@vebk/ui/component-schema.json`，完整声明了组件分类、必填 Props、核心 Props 列表、Expose 方法、Resolver 映射以及 `@vebk/charts` 扩展包信息，供内部脚手架、低代码画布或 AI Tool 校验生成代码。

```ts
import schema from '@vebk/ui/component-schema.json'

console.log(schema.components.map((c) => c.name))
```

## 3. Coding Agent Skill (`skills/vebk-ui/SKILL.md`)

仓库根目录内置可直接分发的 Agent Skill（`skills/vebk-ui/SKILL.md`），涵盖：

- `ProTable` + `ProForm` + `useProDialog` + `ProDrawer` 标准 CRUD 页面黄金范式；
- `@vebk/charts` 经营看板与 `echarts` 按需注入规范（避免污染核心主包）；
- `useTheme` 多品牌主题预设与 `ProTable virtual` 万级虚拟滚动最佳实践；
- 常见 AI 误用防坑清单（如避免混用 `ElTable` 裸分页、`ProSearch` 优先使用 `collapsedRows` / `minColumnWidth` 容器响应式配置）。

业务仓库只需将 `skills/vebk-ui/` 复制或软链接至项目的 `.agents/skills/vebk-ui/` 或全局 Agent Skill 目录即可自动生效。
