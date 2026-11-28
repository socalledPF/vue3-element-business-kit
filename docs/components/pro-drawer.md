# ProDrawer 业务抽屉

提供与 `ProDialog` 一致的表单校验联动、异步提交 loading 防重锁与命令式 `openProDrawer` / `useProDrawer` 能力，适用于侧滑详情查看与复杂配置编辑。

## 基础用法

:::demo 声明式与命令式 useProDrawer 示例
pro-drawer/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `modelValue` | 控制显示状态 (`v-model`) | `boolean` | `false` |
| `title` / `subtitle` | 抽屉主/副标题 | `string` | - |
| `size` | 抽屉尺寸 | `string \| number` | `'520px'` |
| `direction` | 打开方向 | `'rtl' \| 'ltr' \| 'ttb' \| 'btt'` | `'rtl'` |
| `formSchemas` | 内置表单 Schema | `ProFormSchema[]` | - |
| `onConfirm` | 异步确认回调 | `(values?) => MaybePromise<any \| false>` | - |
