# ProQueryBuilder 嵌套规则筛选器

零重依赖的可视化 **AND / OR / NOT** 嵌套规则树条件构造器，支持可控最大嵌套深度（`maxDepth`）、复用字典/选择/数值/日期/布尔输入控件，并可一键序列化为标准规则 AST 或扁平查询参数直通 `ProTable` 与 `ProFilterViews`。

## 快速上手

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ProQueryBuilder, ProTable, evaluateQueryGroup } from '@vebk/ui'
import type { ProQueryField, ProQueryGroup } from '@vebk/ui'

const fields: ProQueryField[] = [
  { prop: 'name', label: '客户名称', type: 'text' },
  { prop: 'status', label: '账户状态', type: 'dict', dictType: 'account_status' },
  { prop: 'amount', label: '合同金额', type: 'number' },
  { prop: 'createdAt', label: '签约日期', type: 'date' },
  { prop: 'vip', label: 'VIP 客户', type: 'boolean' },
]

const queryAst = ref<ProQueryGroup>({
  id: 'root',
  combinator: 'and',
  rules: [{ id: 'r1', field: 'status', operator: 'eq', value: 'active' }],
})

const tableRef = ref<InstanceType<typeof ProTable>>()

function handleApply(ast: ProQueryGroup, params: Record<string, any>) {
  tableRef.value?.search(params)
}
</script>

<template>
  <ProQueryBuilder
    v-model="queryAst"
    :fields="fields"
    :max-depth="3"
    show-footer
    @apply="handleApply"
  />
</template>
```

## 纯函数规则引擎

`@vebk/ui` 同时导出无头 AST 工具，支持前后端共享或本地静态数据过滤：

- `createQueryGroup(combinator, rules, id, not)` / `createQueryRule(field, id, overrides)`：构建标准规则节点。
- `normalizeQueryGroup(input, maxDepth)`：原型链安全清洗并限制最大嵌套深度。
- `evaluateQueryGroup(group, record)`：支持全部 15 种操作符的本地记录求值器。
- `flattenQueryGroupToParams(group, options)`：输出 `{ queryAst, ...simpleEqFields }`，可直接传入 `ProTable.search()` 与 `ProFilterViews`。
- `countQueryRules(group)`：统计规则树中的叶子条件总数。

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `modelValue` | 双向绑定的嵌套规则树 AST | `ProQueryGroup` | 空 `and` 规则组 |
| `fields` | 可筛选字段元数据（支持 `text`/`number`/`select`/`dict`/`date`/`datetime`/`boolean`） | `ProQueryField[]` | `[]` |
| `maxDepth` | 允许的最大嵌套组深度 | `number` | `3` |
| `allowNot` | 是否允许在条件组上切换 `NOT` 取反 | `boolean` | `true` |
| `size` | 控件尺寸（继承 `ProConfigProvider`） | `'large' \| 'default' \| 'small'` | - |
| `card` | 是否包裹卡片样式容器 | `boolean` | `true` |
| `readonly` / `disabled` | 只读或禁用状态 | `boolean` | `false` |
| `showFooter` / `showApply` / `showReset` | 底部「重置规则 / 应用筛选」操作栏开关 | `boolean` | `false` / `true` / `true` |

## Expose

| 方法 | 说明 |
| --- | --- |
| `getQuery()` / `setQuery(group)` | 获取清洗后的 AST 快照或整体替换规则树 |
| `reset()` | 重置为空规则组并触发 `reset` 事件 |
| `toQueryParams(options?)` | 转换为可直通 `ProTable` / `ProFilterViews` 的查询参数对象 |
| `countRules()` | 返回当前有效条件总数 |
