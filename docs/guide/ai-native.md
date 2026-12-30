# AI-Native 研发套件

为帮助业务团队通过 AI 编码助手（Cursor、Claude Code、Antigravity、Windsurf、Copilot 等）以高准确率直接生成符合 `@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 规范的标准代码，组件库提供四位一体的 AI-Native 研发基础设施：

## 1. 本地 MCP Server (`@vebk/mcp`)

`@vebk/mcp` 是官方独立的 Model Context Protocol (MCP) 服务，内置离线快照（`component-schema.json` + `llms.txt`），无需联网、毫秒级响应，内网开发机亦可直接使用。

### Cursor / Antigravity / Windsurf 配置 (`mcp.json`)

```json
{
  "mcpServers": {
    "vebk": {
      "command": "npx",
      "args": ["-y", "@vebk/mcp"]
    }
  }
}
```

### Claude Code CLI 一键接入

```bash
claude mcp add vebk -- npx -y @vebk/mcp
```

### 内置能力一览

- **8 个只读只检 Tools**：
  - `vebk_list_components`：按包名或分类分页浏览全生态全部组件
  - `vebk_get_component`：查询精确 Props / Slots / Expose / 按需 Resolver 配置及反模式提示（支持别名与拼写纠错建议）
  - `vebk_search_catalog`：跨组件、Hooks、`@vebk/ui/utils` 与防坑守则的全文排序检索
  - `vebk_list_hooks_and_utils`：检索全部无头 Hooks 与企业级工具/适配器分组及选型边界
  - `vebk_generate_page_scaffold`：一键生成 7 类企业标准页 SFC 脚手架（`crud-table`、`split-org-crud`、`step-wizard`、`tab-settings`、`analytics-dashboard`、`big-screen-command`、`batch-import`）
  - `vebk_audit_code`：静态审计 Vue / TS 代码片段，自动识别包边界违规、命令式浮层上下文丢失、浮点金额汇总漂移等问题并给出修复建议
  - `vebk_generate_screen_schema`（AI-Native 3.0）：根据自然语言业务需求直接生成带 24 列栅格 + 1920x1080 绝对坐标、9 款纯矢量边框与 `ScreenDecoration` 的标准 `ScreenSchema` JSON，零改动直通 `/screen-studio` 与 `<ScreenRenderer>`
  - `vebk_validate_screen_schema`（AI-Native 3.0）：按 `@vebk/screen-designer` 安全协议校验 `ScreenSchema` JSON，自动剥离 `__proto__`/`constructor`/`prototype` 并校验 `--vebk-screen-*` 令牌白名单与节点坐标
- **3 个 Resources**：`vebk://llms.txt`、`vebk://component-schema.json`、`vebk://anti-patterns`
- **2 个 Prompts**：`create_crud_page`、`create_big_screen`

## 2. `llms.txt`（标准文档索引）

每次执行 `pnpm build` 时，构建脚本自动扫描 `@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 全部导出组件与无头 Hooks，生成符合 [llmstxt.org](https://llmstxt.org) 规范的精简上下文文件：

- npm 包内导出：`@vebk/ui/llms.txt`（位于 `packages/ui/llms.txt`）
- 文档站静态路径：`/llms.txt`（位于 `docs/public/llms.txt`）

## 3. `component-schema.json`（机器可读组件契约）

包内同步导出 `@vebk/ui/component-schema.json`，完整声明了 `@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 的组件分类、核心 Props、Slots、Expose 方法与反模式规则，供 `@vebk/mcp`、脚手架或低代码画布消费：

```ts
import schema from '@vebk/ui/component-schema.json'

console.log(schema.components.map((c) => c.name))
```

## 4. Coding Agent Skills (`skills/vebk-ui` & `skills/vebk-screen`)

仓库根目录内置两套可直接分发的 Agent Skills：

- `skills/vebk-ui/SKILL.md`：涵盖 `ProTable` + `ProForm` + `useProDialog` + `ProDrawer` 标准 CRUD 黄金范式、`@vebk/charts` 按需注入规范、`useTheme` 多品牌主题预设与常见误用防坑清单。
- `skills/vebk-screen/SKILL.md`：涵盖 `@vebk/screen` 大屏缩放与 GIS/3D 非缩放层架构、`useScreenData` 7×24 轮询与断网保底、`useScreenLinkage` 跨组件下钻以及 `ScreenRenderer` Schema JSON 黄金配方。

业务仓库只需将 `skills/vebk-ui/` 与 `skills/vebk-screen/` 复制或软链接至项目的 `.agents/skills/` 或全局 Agent Skill 目录即可自动生效。
