# ProSelect 远程分页选择器

专为大数据量与远程检索场景打造的增强选择器，支持防抖远程搜索、分页「加载更多」、**已选值跨页回显标签补全 (`resolveSelected`)**、自定义 `fieldNames` 与基于 `ElSelectV2` 的千级/万级虚拟滚动。

## 基础用法

:::demo 支持远程分页检索、已选 ID 不在首页时的自动回显补全，以及一键开启 virtual 虚拟滚动
pro-select/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `modelValue` | 绑定值（单选或多选数组） | `any` | - |
| `request` | 远程分页请求函数 | `({ keyword, page, pageSize }) => Promise<{ list, total?, hasMore? } \| any[]>` | - |
| `resolveSelected` | 跨页已选值回显补全函数 | `(values) => Promise<any[]>` | - |
| `options` / `dictType` | 静态选项或全局字典编码 | `any[]` / `string` | - |
| `fieldNames` | 自定义 `label`/`value`/`disabled` 字段名 | `ProSelectFieldNames` | - |
| `virtual` | 切换为 `ElSelectV2` 虚拟滚动列表 | `boolean` | `false` |
| `pageSize` / `debounceMs` | 分页条数 / 远程检索防抖毫秒数 | `number` | `20` / `250` |
