# ProStepForm & ProTabForm 流程与多页签表单

面向长表单与复杂配置流程的组合容器：
- **`ProStepForm`**：按步骤分段填写与逐步校验，回退保留已填值，终步汇总提交并接管异步 loading 锁。
- **`ProTabForm`**：多标签页共享同一数据模型，提交时执行**跨页统一校验**，在存在校验错误的 Tab 上渲染红色数量角标并自动跳转定位。

## 基础用法

:::demo 上方演示分步向导校验，下方直接点击提交即可体验 ProTabForm 自动跳转错误页签并展示错误数角标
pro-step-form/basic
:::

## Props 概览

| 组件 | 核心 Props |
| --- | --- |
| `ProStepForm` | `steps`、`modelValue`、`initialValues`、`current`、`clickable`、`onStepChange`、`onFinish` |
| `ProTabForm` | `tabs`、`modelValue`、`initialValues`、`activeTab`、`type`、`showFooter`、`onSubmit` |
