# ProDictTag 字典标签

自动对接 `ProConfigProvider.dict` 全局缓存与去重能力，支持单值、数组及分隔符字符串映射为 `Tag`、状态圆点 `Dot` 或纯文本。

## 基础用法

:::demo 同一 dictType 自动共享缓存并支持 tag / dot / text 三种展示形态
pro-dict-tag/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `value` | 字典值（单值、数组或分隔符字符串） | `ProDictTagValue` | - |
| `dictType` | 字典编码（触发 `useDict` 自动加载） | `string` | - |
| `options` | 静态选项覆盖 | `VebkDictItem[]` | - |
| `mode` | 渲染形态 | `'tag' \| 'dot' \| 'text'` | `'tag'` |
| `separator` | 字符串多值分隔符 | `string` | `','` |
