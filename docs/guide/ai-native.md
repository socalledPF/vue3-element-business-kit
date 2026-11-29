# AI-Native 研发套件

为帮助内部各业务线通过 AI 编码助手（Cursor、Claude Code、Antigravity、Copilot 等）以高准确率直接生成符合 `@vebk/ui` 规范的标准中后台业务代码，组件库在构建管线中自动产出三类 AI 契约资产：

## 1. `llms.txt`（标准文档索引）

每次执行 `pnpm build` 时，构建脚本自动扫描 `@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 全部导出组件与无头 Hooks，生成符合 [llmstxt.org](https://llmstxt.org) 规范的精简上下文文件：

- npm 包内导出：`@vebk/ui/llms.txt`（位于 `packages/ui/llms.txt`）
- 文档站静态路径：`/llms.txt`（位于 `docs/public/llms.txt`）

## 2. `component-schema.json`（机器可读组件契约）

包内同步导出 `@vebk/ui/component-schema.json`，完整声明了 `@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 的组件分类、核心 Props、Slots、Expose 方法与反模式规则，供内部脚手架、低代码画布或 AI Tool 校验生成代码。

```ts
import schema from '@vebk/ui/component-schema.json'

console.log(schema.components.map((c) => c.name))
```

## 3. Coding Agent Skills (`skills/vebk-ui` & `skills/vebk-screen`)

仓库根目录内置两套可直接分发的 Agent Skills：

- `skills/vebk-ui/SKILL.md`：涵盖 `ProTable` + `ProForm` + `useProDialog` + `ProDrawer` 标准 CRUD 黄金范式、`@vebk/charts` 按需注入规范、`useTheme` 多品牌主题预设与常见误用防坑清单。
- `skills/vebk-screen/SKILL.md`：涵盖 `@vebk/screen` 大屏缩放与 GIS/3D 非缩放层架构、`useScreenData` 7×24 轮询与断网保底、`useScreenLinkage` 跨组件下钻以及 `ScreenRenderer` Schema JSON 黄金配方。

业务仓库只需将 `skills/vebk-ui/` 与 `skills/vebk-screen/` 复制或软链接至项目的 `.agents/skills/` 或全局 Agent Skill 目录即可自动生效。
