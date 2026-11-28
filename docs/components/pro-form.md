# ProForm 配置化表单

由强类型 `ProFormSchema` 驱动的企业级表单（同时导出 `SchemaForm` 别名），内置 18+ 种控件渲染、动态显隐/禁用/必填、异步级联依赖、提交数据 `transform` 与只读预览模式。

## 基础用法

:::demo 支持动态条件显隐、动态必填规则自动生成与字典选项绑定
pro-form/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `schemas` | 表单字段 Schema 列表 | `ProFormSchema[]` | `[]` |
| `modelValue` | 受控双向绑定对象 | `Recordable` | - |
| `initialValues` | 非受控模式初始值 | `Recordable` | - |
| `columns` | 默认每行列数 | `number` | `1` |
| `readonly` | 一键切换只读预览态 | `boolean` | `false` |
| `showFooter` | 是否展示底部提交/重置按钮 | `boolean` | `false` |

## Expose

`validate`、`validateField`、`resetFields`、`clearValidate`、`getFieldsValue(applyTransform?)`、`setFieldsValue`、`scrollToField`。
