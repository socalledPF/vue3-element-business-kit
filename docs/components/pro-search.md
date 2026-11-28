# ProSearch 查询栏

基于 **容器宽度感知（`ResizeObserver`）+ CSS Grid** 构建的自适应列表搜索栏，不同容器宽度下自动调整每行列数，支持默认收起态单行紧凑排布、满行自动换行右对齐、回车查询与字段 `transform` 转换。

## 基础用法

:::demo 根据容器宽度自动调整每行列数与默认收起数量，收起态操作按钮同行右对齐，展开满行时自动换行右对齐
pro-search/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `schemas` | 查询字段定义 | `ProFormSchema[]` | `[]` |
| `defaultCollapsed` | 默认是否收起 | `boolean` | `true` |
| `collapsedRows` | 收起态保留的行数（自动按当前列数计算可见字段数） | `number` | `1` |
| `defaultVisibleCount` | 显式指定收起态展示字段数量（传入时优先于 `collapsedRows`） | `number` | - |
| `columns` | 每行最大列数（`responsive: false` 时为固定列数） | `number` | `4` |
| `responsive` | 是否开启基于容器宽度的响应式列数计算 | `boolean` | `true` |
| `minColumnWidth` | 响应式模式下每列最小宽度 (`px`) | `number` | `280` |
| `actionPosition` | 操作栏布局：`inline`（有空位同行、满行换行右对齐）/ `new-line`（始终独立底行右对齐） | `'inline' \| 'new-line'` | `'inline'` |
| `card` | 是否展示卡片容器样式 | `boolean` | `true` |
| `resetImmediate` | 重置后是否立即触发 `search` | `boolean` | `true` |
