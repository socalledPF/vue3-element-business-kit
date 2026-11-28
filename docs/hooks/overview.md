# 业务 Hooks 总览

`@vebk/ui` 将复杂状态逻辑抽离为可独立使用的无头 Hooks，既驱动内部组件，也可直接服务于定制业务页面。

## 核心 Hooks 清单

| Hook | 职责说明 | 核心特性 |
| --- | --- | --- |
| `useRequest` | 异步请求状态管理 | 竞态过期丢弃、防抖、失败重试、`refresh`/`cancel`/`mutate` |
| `useTable` | 表格无头状态引擎 | 自动分页、筛选重置、排序、自定义响应适配、本地数据分页切片 |
| `useDict` | 业务字典加载器 | 全局 TTL 缓存、**并发请求去重**、`getLabel`/`getTagType`/`refresh` |
| `usePermission` | 细粒度权限判定 | 绑定 `ProConfigProvider.permission`，支持 `some`/`every` 组合模式 |
| `useModal` | 弹窗状态控制 | 管理 `visible`/`payload`/`confirmLoading` 与异步防连点 `runConfirm` |
| `useFormDraft` | 表单草稿暂存 | 自动防抖持久化至 `localStorage`/`sessionStorage`，支持 TTL 过期与一键恢复 |
| `useProDialog` / `useProDrawer` | 命令式容器调用 | 自动继承当前组件树上下文与嵌套 `ProConfigProvider` |
| `useLocale` | 响应式国际化 | `t(path, params)` 支持 `{key}` 参数插值 |

## 使用示例

```ts
import { useDict, useRequest } from '@vebk/ui'

const { options, getLabel, loading } = useDict('user_status')

const { data, runAsync } = useRequest(fetchUserDetail, {
  retryCount: 2,
  debounceMs: 200,
})
```
