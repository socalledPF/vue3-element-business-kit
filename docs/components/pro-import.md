# ProImport 批量导入向导

标准化的三步批量数据导入流程（**下载模板并上传 → 逐行校验预览与错误高亮 → 确认导入结果**），内置零依赖 RFC-4180 CSV 生成与解析器，同时开放 `parseFile` 与 `validateRows` 钩子以无痛对接外部 Excel（如 SheetJS / ExcelJS）或服务端查重校验。

## 基础用法

:::demo 支持直接下载 CSV 模板、上传或点击按钮注入示例 CSV，预览页支持「仅看异常行」过滤与错误单元格提示
pro-import/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `columns` | 导入列定义与校验规则（`required`/`type`/`pattern`/`validator`/`example`） | `ProImportColumn[]` | `[]` |
| `mode` | 渲染形态：`inline` 内嵌或 `dialog` 弹窗模式 | `'inline' \| 'dialog'` | `'inline'` |
| `allowPartialImport` | 存在异常行时是否允许仅提交有效行 | `boolean` | `true` |
| `parseFile` | 自定义文件解析器（用于接入 `.xlsx` 解析库） | `(file: File) => Promise<Recordable[]>` | 内置 CSV 解析 |
| `validateRows` | 异步跨行/服务端查重校验钩子 | `(rows) => Promise<Record<number, Record<string, string>>>` | - |
| `onImport` | 确认导入有效数据的异步回调 | `(validRows) => MaybePromise<any>` | - |
