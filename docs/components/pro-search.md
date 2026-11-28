# ProSearch 查询栏

基于响应式栅格与 `ProForm` 字段引擎构建的列表搜索栏，内置自动折叠/展开、回车查询与字段转换。

## 基础用法

:::demo 超出 defaultVisibleCount 的筛选项自动折叠，支持日期区间 transform 拆分
pro-search/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `schemas` | 查询字段定义 | `ProFormSchema[]` | `[]` |
| `defaultCollapsed` | 默认是否收起 | `boolean` | `true` |
| `defaultVisibleCount` | 收起态展示字段数量 | `number` | `3` |
| `columns` | 桌面端每行栅格列数 | `number` | `4` |
| `card` | 是否展示卡片容器样式 | `boolean` | `true` |
| `resetImmediate` | 重置后是否立即触发 `search` | `boolean` | `true` |
