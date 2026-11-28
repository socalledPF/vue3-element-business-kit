# ProDialog 业务弹窗

面向表单提交与异步确认场景深度增强的弹窗组件，支持声明式内置 `ProForm` 联动、异步确认自动防连点 loading 锁、全屏切换，以及命令式 `openProDialog` / `useProDialog`。

## 基础用法

:::demo 声明式与命令式 useProDialog 双模式提交，自动校验并管理确认按钮 loading
pro-dialog/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `modelValue` | 控制显示状态 (`v-model`) | `boolean` | `false` |
| `title` / `subtitle` | 弹窗主/副标题 | `string` | - |
| `width` | 弹窗宽度 | `string \| number` | `'560px'` |
| `formSchemas` | 内置配置化表单字段 | `ProFormSchema[]` | - |
| `initialValues` | 内置表单初始值 | `Recordable` | - |
| `onConfirm` | 异步确认回调，返回 `false` 阻止关闭 | `(values?) => MaybePromise<any \| false>` | - |
| `showFullscreen` | 是否显示头部全屏按钮 | `boolean` | `true` |
