# ProDescriptions 详情展示

Schema 驱动的结构化详情组件，复用统一值格式化引擎，原生支持金额、日期、字典标签、敏感字段脱敏切换与一键复制。

## 基础用法

:::demo 展示金额、字典状态、脱敏明文切换与一键复制
pro-descriptions/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `data` | 详情数据对象 | `Recordable` | `{}` |
| `items` | 详情字段 Schema 列表 | `ProDescriptionItem[]` | `[]` |
| `title` | 标题文本 | `string` | - |
| `column` | 每行列数 | `number` | `3` |
| `border` | 是否显示边框 | `boolean` | `true` |
| `card` | 是否包裹卡片容器 | `boolean` | `false` |
