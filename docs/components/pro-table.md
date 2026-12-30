# ProTable 高级表格

融合 `ProSearch` 查询栏、业务工具栏（刷新/密度/列设置持久化/全屏）、多选批量条、`ElTable` 与 `ElPagination` 的一体化企业级 CRUD 表格。

## 基础用法

:::demo 单份 columns 同时驱动查询栏、字典渲染、脱敏、金额格式化与行操作栏，并支持列配置持久化
pro-table/basic
:::

## 行内编辑、展开子表、汇总行与导出

:::demo 点击「行内编辑」进入行编辑并自动切换为保存/取消操作，支持展开子表、自动汇总行及工具栏一键 CSV/自定义导出
pro-table/advanced
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `columns` | 列配置（支持统一配置表格、搜索、`editable`、`summary` 及嵌套 `children` 多级分组表头） | `ProTableColumn[]` | `[]` |
| `request` | 远程分页请求函数 | `(params) => Promise<any>` | - |
| `data` | 静态数据源（无 `request` 时生效） | `TRow[]` | - |
| `rowKey` | 行数据唯一键 | `string \| ((row) => string)` | - |
| `title` / `subtitle` | 工具栏标题与副标题 | `string` | - |
| `pagination` | 分页开关或初始分页配置 | `boolean \| TablePaginationOption` | `true` |
| `search` | 是否展示顶部搜索栏 | `boolean` | `true` |
| `selection` / `reserveSelection` | 快捷开启勾选列 / 跨页保持多选状态 | `boolean` | `false` / 有 `rowKey` 时自动开启 |
| `showIndex` / `showExpand` | 快捷开启序号列 / 展开子表列（配合 `#expand` 插槽） | `boolean` | `false` |
| `editable` | 行内编辑配置（单行/多行、`onSave`/`onCancel`） | `boolean \| ProTableEditableConfig` | `false` |
| `showSummary` / `summaryMethod` | 开启汇总行（列配置 `summary: 'sum' \| 'avg' \| 'count'` 自动聚合格式化） | `boolean` / `Function` | `false` |
| `exportable` / `exportConfig` | 开启工具栏导出（内置 UTF-8 CSV 或注入异步服务端/Excel 导出器） | `boolean` / `ProTableExportConfig` | `false` |
| `filterViews` | 内置顶部筛选视图条（支持预设与本地持久化视图） | `ProFilterViewsProps` | - |
| `virtual` | 开启万级大数据虚拟滚动模式（底层基于 `ElAutoResizer` + `ElTableV2`） | `boolean` | `false` |
| `virtualHeight` / `rowHeight` | 虚拟表格容器高度（px）与单行行高（px） | `number` | `480` / `48` |
| `persistenceKey` | 列显隐/顺序/固定与拖拽列宽的本地持久化键 | `string` | - |
| `columnResizable` | 开启列宽拖拽调整（支持普通列与多级分组子列，配合 `persistenceKey` 自动持久化并随「重置列」复原） | `boolean` | `false` |
| `columnDraggable` | 开启表头与列设置面板的拖拽列排序（自动与显隐、固定态、列宽统一写入 `persistenceKey`） | `boolean` | `false` |
| `syncUrl` | 联动 `parseQuery` / `stringifyQuery` 双向同步查询参数、分页与排序至 URL Query（保留无关参数与 Hash，SSR 安全） | `boolean \| ProTableSyncUrlConfig` | `false` |

## Expose

| 方法 | 说明 |
| --- | --- |
| `refresh()` | 保持当前页码刷新数据 |
| `reload()` | 重置至第 1 页并重新请求 |
| `reset()` | 重置搜索条件、排序与页码并刷新 |
| `getSelectionRows()` / `clearSelection()` | 获取或清空当前已选行数组 |
| `startEdit(row, idx)` / `saveEdit(row, idx)` / `cancelEdit(row, idx)` / `isEditing(row, idx)` | 控制行内编辑生命周期 |
| `exportData()` | 手动触发数据导出 |
| `reorderColumns(fromKey, toKey)` / `resetColumnSettings()` | 程序化重排列顺序或一键重置列持久化配置 |
