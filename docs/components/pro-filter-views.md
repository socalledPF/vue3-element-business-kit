# ProFilterViews 筛选视图

支持预设高频筛选视图与用户自定义「保存当前筛选为视图」（内置 `localStorage` 持久化或异步服务端回调），可直接作为独立组件使用，或通过 `ProTable` 的 `filterViews` 属性一键挂载。

## 基础用法

:::demo 点击预设视图快速切换筛选参数，点击「保存视图」将当前条件持久化为自定义标签
pro-filter-views/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `modelValue` | 当前选中视图 ID | `string` | `'__all__'` |
| `presetViews` | 预设系统视图列表 | `ProFilterView[]` | `[]` |
| `currentParams` | 当前激活的筛选条件对象（保存视图时自动快照） | `Recordable` | `{}` |
| `persistenceKey` | 本地持久化键（自动读写 `localStorage`） | `string` | - |
| `onSaveView` / `onDeleteView` | 自定义服务端持久化钩子 | `Function` | - |
