# ProDiff 结构化数据差异对比

零重依赖的表单字段与结构化 JSON 差异对比组件。既支持通过 `fields` 声明式复用金额 / 百分比 / 日期 / 字典 / 脱敏格式化规则，也支持省略 `fields` 后自动递归展开任意嵌套对象对比（内置循环引用保护与 `ignoreKeys` 过滤）。

## 基础用法

:::demo 支持双栏/行内对比切换、「仅看变更项」开关、增删改计数统计与一键复制 Diff JSON
pro-diff/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `before` | 变更前对象或任意快照数据 | `Recordable \| unknown` | - |
| `after` | 变更后对象或任意快照数据 | `Recordable \| unknown` | - |
| `fields` | 可选字段 Schema（含 `valueType`、`dictOptions`、`desensitize`、`formatter`、`hideIfUnchanged`）；不传时自动递归对比对象键路径 | `ProDiffField[]` | - |
| `mode` | 对比视图模式（支持 `v-model:mode`） | `'split' \| 'inline'` | `'split'` |
| `onlyChanged` | 是否仅展示存在变更的字段（支持 `v-model:onlyChanged`） | `boolean` | `false` |
| `showToolbar` | 是否展示顶部工具栏与统计徽章 | `boolean` | `true` |
| `showCopy` | 是否展示「复制 Diff JSON」按钮 | `boolean` | `true` |
| `title` | 对比标题 | `string` | - |
| `beforeTitle` / `afterTitle` | 自定义变更前 / 变更后列头 | `string` | 国际化默认文案 |
| `ignoreKeys` | 递归对比时忽略的键名或路径（如 `['updatedAt']`） | `string[]` | `[]` |
| `maxDepth` | 递归深度上限 | `number` | `6` |

## 纯函数导出 (`computeStructuredDiff`)

可在非 UI 场景（例如提交审批前生成变更摘要或操作日志）直接调用纯函数：

```ts
import { computeStructuredDiff } from '@vebk/ui'

const { entries, stats } = computeStructuredDiff(beforeObj, afterObj, {
  ignoreKeys: ['updatedAt'],
})
```

## Events, Slots & Expose

- **Events**：`update:mode`、`update:onlyChanged`
- **Slots**：`#toolbar-extra`、`#value="{ entry, side, value }"`
- **Expose**：`entries`、`stats`、`copyDiffJson()`
