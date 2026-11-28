# ProTable 高级表格

融合 `ProSearch` 查询栏、业务工具栏（刷新/密度/列设置持久化/全屏）、多选批量条、`ElTable` 与 `ElPagination` 的一体化企业级 CRUD 表格。

## 基础用法

:::demo 单份 columns 同时驱动查询栏、字典渲染、脱敏、金额格式化与行操作栏，并支持列配置持久化
pro-table/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `columns` | 列配置（支持统一配置表格与搜索） | `ProTableColumn[]` | `[]` |
| `request` | 远程分页请求函数 | `(params) => Promise<any>` | - |
| `data` | 静态数据源（无 `request` 时生效） | `TRow[]` | - |
| `rowKey` | 行数据唯一键 | `string \| ((row) => string)` | - |
| `title` / `subtitle` | 工具栏标题与副标题 | `string` | - |
| `pagination` | 分页开关或初始分页配置 | `boolean \| TablePaginationOption` | `true` |
| `search` | 是否展示顶部搜索栏 | `boolean` | `true` |
| `selection` / `showIndex` | 快捷开启勾选列 / 序号列 | `boolean` | `false` |
| `persistenceKey` | 列显隐/顺序/固定配置的本地持久化键 | `string` | - |

## Expose

| 方法 | 说明 |
| --- | --- |
| `refresh()` | 保持当前页码刷新数据 |
| `reload()` | 重置至第 1 页并重新请求 |
| `reset()` | 重置搜索条件、排序与页码并刷新 |
| `getSelectionRows()` | 获取当前已选行数组 |
| `clearSelection()` | 清空勾选状态 |
