# ProActionBar 操作栏

专为表格操作列与详情页动作区设计，集成权限自动过滤、超出数量折叠至「更多」下拉菜单、二次确认弹窗及异步点击防连点 loading。

## 基础用法

:::demo 超过 maxVisible 的操作自动收拢到更多下拉菜单，并支持异步 loading 与二次确认
pro-action-bar/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `actions` | 操作项定义数组 | `ProActionItem[]` | `[]` |
| `row` / `index` | 透传当前行数据与索引 | `any` / `number` | - |
| `maxVisible` | 平铺展示的最大数量，超出自动折叠 | `number` | `3` |
| `mode` | 按钮风格 | `'link' \| 'button'` | `'link'` |
| `divider` | `link` 模式下是否显示竖线分隔符 | `boolean` | `true` |
