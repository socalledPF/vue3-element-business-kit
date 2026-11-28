# ProPageLayout & ProSplitLayout 页面框架

提供企业中后台统一页面骨架：
- **`ProPageLayout`**：面包屑、返回按钮、标题/副标题、右上角操作区、页头 Tabs（含角标）以及吸底操作条 (`#footer`)。
- **`ProSplitLayout`**：标准左树右表 / 主从分栏布局，支持拖拽调整宽度 (`resizable`)、一键折叠侧栏 (`collapsible`) 与窄屏自动上下堆叠。

## 基础用法

:::demo 组合使用 ProPageLayout 与 ProSplitLayout 快速搭建标准中后台页面骨架
pro-page-layout/basic
:::

## ProPageLayout Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `title` / `subtitle` | 页面主/副标题 | `string` | - |
| `breadcrumbs` | 面包屑导航配置 | `ProBreadcrumbItem[]` | `[]` |
| `showBack` | 是否显示返回图标按钮 | `boolean` | `false` |
| `tabs` / `activeTab` | 页头页签及 `v-model:activeTab` | `ProPageTabItem[]` / `string` | `[]` |
| `stickyFooter` | `#footer` 插槽是否吸底固定 | `boolean` | `true` |

## ProSplitLayout Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `leftTitle` | 左侧栏标题 | `string` | - |
| `leftWidth` / `minLeftWidth` / `maxLeftWidth` | 左侧初始与拖拽范围宽度 (`px`) | `number` | `260` / `180` / `480` |
| `collapsible` / `resizable` | 允许折叠侧栏 / 允许鼠标拖拽分栏宽度 | `boolean` | `true` / `true` |
