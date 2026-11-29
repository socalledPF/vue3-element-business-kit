# vue3-element-business-kit (`@vebk/ui`)

基于 **Vue 3 + TypeScript + Element Plus** 构建的企业级前端业务组件库 Monorepo，提供高内聚业务组件、无头 Hooks、按需解析器、交互式文档站与完整构建/测试工程化体系。

## Workspace Architecture

- `packages/ui` (`@vebk/ui`): 主发布入口（ESM / CJS / UMD / CSS / `.d.ts` / Volar `global.d.ts` / `@vebk/ui/resolver` / `llms.txt` / `component-schema.json`）
- `packages/charts` (`@vebk/charts`): 可选数据分析扩展包（`ProStatCard` + `ProChart`，`echarts` 为可选 peerDependency，零污染主包）
- `packages/screen` (`@vebk/screen`): 企业级大屏可视化套件（12 个 `Screen*` 组件 + `ScreenRenderer` Schema JSON 引擎 + 4 个大屏运行时 Hooks）
- `packages/components` (`@vebk/components`): 18 大核心业务组件（`ProConfigProvider`, `ProTable`, `ProSearch`, `ProForm`/`SchemaForm`, `ProFormList`, `ProSelect`, `ProStepForm`, `ProTabForm`, `ProImport`, `ProPageLayout`, `ProSplitLayout`, `ProFilterViews`, `ProDialog`, `ProDrawer`, `ProDescriptions`, `ProDictTag`, `ProActionBar`, `ProUpload`）+ `v-permission` 指令 + 命令式弹窗/抽屉
- `packages/hooks` (`@vebk/hooks`): `useGlobalConfig`, `useRequest`, `useTable`, `useDict`, `usePermission`, `useModal`, `useFormDraft`, `useTheme`, `useLocale`, `useNamespace`
- `packages/theme` (`@vebk/theme`): SCSS BEM 样式体系与 `--vebk-*` CSS Variables（原生兼容 Element Plus 主题与暗黑模式）
- `packages/locale` (`@vebk/locale`): `zh-cn` / `en` 国际化语言包
- `packages/utils` (`@vebk/utils`): 格式化、脱敏、安全 URL、CSV 编解码、路径读写、剪贴板与组件安装器
- `packages/resolver` (`@vebk/resolver`): `unplugin-vue-components` 自动按需导入解析器（`VebkResolver` / `VebkChartsResolver` / `VebkScreenResolver`）
- `internal/build` (`@vebk/build`): 多包产物构建、gzip 体积预算门禁与 AI 契约生成管线
- `docs`: VitePress 交互式文档站（内置 `:::demo` 实时预览与源码高亮）
- `playground`: 本地企业中后台 CRUD、经营看板与 3 大企业大屏综合联调应用
- `skills`: 内置 Coding Agent Skills（`skills/vebk-ui/SKILL.md` 与 `skills/vebk-screen/SKILL.md`）

## Common Commands

```bash
# 启动本地 Playground 综合演示
pnpm dev

# 启动 VitePress 交互式文档站
pnpm docs:dev

# 类型检查 / 代码检查 / 样式检查
pnpm typecheck
pnpm lint
pnpm lint:style

# 运行 Vitest 单元测试
pnpm test

# 构建 @vebk/ui 全部发布产物
pnpm build

# 构建文档站与 Playground
pnpm docs:build
pnpm playground:build
```

## Roadmap & Governance

- 迭代路线图与里程碑验收标准：查看 [ROADMAP.md](./ROADMAP.md) 或文档站 `/guide/roadmap`
- CI / 发版工作流：`.github/workflows/ci.yml`、`.github/workflows/release.yml`
- 需求与缺陷模板：`.github/ISSUE_TEMPLATE/` 与 `.github/pull_request_template.md`

