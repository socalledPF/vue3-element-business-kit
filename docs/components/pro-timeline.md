# ProTimeline 操作日志与审批时间轴

面向企业审批流流转记录、工单轨迹与操作审计日志的高内聚时间轴组件，内置状态胶囊筛选、角色与操作人展示、结构化元数据标签、安全附件链接、详情 JSON 折叠展开与长列表 `maxVisible` 收起/展开能力。

## 基础用法

:::demo 支持状态筛选胶囊、正/倒序切换、卡片样式与详情载荷展开
pro-timeline/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `items` | 时间轴节点数据列表 | `ProTimelineItem[]` | `[]` |
| `reverse` | 是否倒序展示 | `boolean` | `false` |
| `maxVisible` | 默认最多展示条数，超出自动显示「展开其余 N 条」按钮 | `number` | - |
| `showFilter` | 是否展示顶部状态筛选胶囊栏（含键盘 `aria-pressed`） | `boolean` | `false` |
| `statusLabels` | 自定义各状态显示文案映射 | `Partial<Record<ProTimelineStatus, string>>` | - |
| `dateFormat` | 时间戳格式化模板 | `string` | `'YYYY-MM-DD HH:mm:ss'` |
| `card` | 是否以卡片样式包裹每个节点内容 | `boolean` | `false` |
| `compact` | 紧凑间距模式 | `boolean` | `false` |
| `clickable` | 开启节点点击与键盘 Enter / Space 激活事件 | `boolean` | `false` |
| `emptyText` | 空数据文案 | `string` | 国际化默认文案 |

## Events & Slots

- **Events**：`item-click(item, index)`、`filter-change(status)`
- **Slots**：`#dot`、`#item`、`#extra`、`#detail`、`#empty`
- **Expose**：`expanded`、`activeStatus`、`toggleExpand()`
