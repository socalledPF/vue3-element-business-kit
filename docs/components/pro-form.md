# ProForm 配置化表单

由强类型 `ProFormSchema` 驱动的企业级表单（同时导出 `SchemaForm` 别名），内置 18+ 种控件渲染、动态显隐/禁用/必填、异步级联依赖、提交数据 `transform` 与只读预览模式。

## 基础用法

:::demo 支持动态条件显隐、动态必填规则自动生成与字典选项绑定
pro-form/basic
:::

## 动态数组子表单 (`ProFormList`)、只读脱敏与草稿暂存

:::demo 配置 valueType: 'list' 自动渲染 ProFormList（支持增删/复制/上下移与嵌套校验），同时支持字段级 permission、只读脱敏与 draftKey 自动草稿暂存
pro-form/form-list
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `schemas` | 表单字段 Schema 列表（支持 `permission`、`desensitize`、`valueType: 'list'`） | `ProFormSchema[]` | `[]` |
| `modelValue` | 受控双向绑定对象 | `Recordable` | - |
| `initialValues` | 非受控模式初始值 | `Recordable` | - |
| `columns` | 默认每行列数 | `number` | `1` |
| `labelWidth` / `labelPosition` | 标签宽度与对齐位置 | `string \| number` / `'left' \| 'right' \| 'top'` | `'100px'` / `'right'` |
| `labelOverflow` | 长标签溢出处理策略（`wrap` 紧凑平衡双行，超 2 行截断并提示；`ellipsis` 单行省略 + 溢出自动 Tooltip；也支持在单条 `schema` 上独立覆写） | `'wrap' \| 'ellipsis'` | `'wrap'` |
| `readonly` | 一键切换只读预览态（敏感字段支持脱敏与明文切换） | `boolean` | `false` |
| `draftKey` / `draftStorage` | 开启表单草稿自动暂存与恢复提示栏 | `string` / `'local' \| 'session'` | - |
| `showFooter` | 是否展示底部提交/重置按钮 | `boolean` | `false` |

## Expose

`validate`、`validateField`、`resetFields`、`clearValidate`、`getFieldsValue(applyTransform?)`、`setFieldsValue`、`scrollToField`、`saveDraft`、`restoreDraft`、`clearDraft`。
