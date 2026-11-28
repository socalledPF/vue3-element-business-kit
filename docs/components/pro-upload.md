# ProUpload 文件上传

增强封装 `ElUpload`，原生支持 3 种双向绑定数据形态（`list` / `urls` / `string`）、文件类型与体积前置拦截、内置 `ElImageViewer` 大图预览与只读态展示。

## 基础用法

:::demo 拖拽上传 + 自动格式与大小校验，v-model 直接绑定 URL 字符串数组
pro-upload/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `modelValue` | 已上传文件列表 / URL 数组 / 逗号字符串 | `ProUploadModelValue` | - |
| `valueFormat` | 双向绑定数据格式 | `'list' \| 'urls' \| 'string'` | `'list'` |
| `listType` | 展示形态 | `'text' \| 'picture' \| 'picture-card' \| 'avatar' \| 'drag'` | `'text'` |
| `accept` | 允许的文件扩展名或 MIME 类型 | `string` | - |
| `maxSize` | 单文件体积上限 (MB) | `number` | `10` |
| `limit` | 最大允许上传数量 | `number` | - |
| `readonly` | 只读预览态 | `boolean` | `false` |
| `request` | 自定义上传函数（默认继承 `ProConfigProvider.upload.request`） | `Function` | - |
