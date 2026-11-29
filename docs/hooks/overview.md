# 业务 Hooks 总览

`@vebk/ui` 将复杂状态逻辑抽离为可独立使用的无头 Hooks，既驱动内部组件，也可直接服务于定制业务页面。

## 核心 Hooks 清单（`@vebk/ui`）

| Hook | 职责说明 | 核心特性 |
| --- | --- | --- |
| `useGlobalConfig` | 全局配置上下文读取 | 响应式读取当前最近的 `ProConfigProvider` 合并配置 |
| `useRequest` | 异步请求状态管理 | 竞态过期丢弃、防抖、失败重试、`refresh`/`cancel`/`mutate` |
| `useTable` | 表格无头状态引擎 | 自动分页、筛选重置、排序、自定义响应适配、本地数据分页切片 |
| `useDict` | 业务字典加载器 | 全局 TTL 缓存、**并发请求去重**、`getLabel`/`getTagType`/`refresh` |
| `usePermission` | 细粒度权限判定 | 绑定 `ProConfigProvider.permission`，支持 `some`/`every` 组合模式 |
| `useModal` | 弹窗状态控制 | 管理 `visible`/`payload`/`confirmLoading` 与异步防连点 `runConfirm` |
| `useFormDraft` | 表单草稿暂存 | 自动防抖持久化至 `localStorage`/`sessionStorage`，支持 TTL 过期与一键恢复 |
| `useTheme` | 多品牌主题引擎 | 品牌色阶生成、预设切换、紧凑/默认/宽松密度、暗黑模式与本地持久化 |
| `useProDialog` / `useProDrawer` | 命令式容器调用 | 自动继承当前组件树上下文与嵌套 `ProConfigProvider` |
| `useLocale` / `useNamespace` | 响应式国际化与 BEM | `t(path, params)` 参数插值与统一 `vebk-*` 命名空间 |

## 大屏运行时 Hooks（`@vebk/screen`）

| Hook | 职责说明 | 核心特性 |
| --- | --- | --- |
| `useScreenData` | 7×24 实时数据引擎 | 链式防重叠轮询、WS/SSE 增量合并、`visibilitychange` 节能暂停、断网 `stale` 保底与演示兜底 |
| `useScreenScale` | 缩放与反缩放坐标 | `fit`/`fill`/`scroll-y`/`responsive` 四模式与 `toCanvasPoint` 坐标反算 |
| `useScreenLinkage` | 跨组件下钻联动 | 统一筛选条件池、`emitDrill`/`onDrill` 订阅与演示模式开关 |
| `useScreenTheme` | 大屏主题令牌 | 科技深海 / 运维石墨 / 政企亮色三套主题与图表调色盘联动 |

## 使用示例

```ts
import { useDict, useRequest } from '@vebk/ui'

const { options, getLabel, loading } = useDict('user_status')

const { data, runAsync } = useRequest(fetchUserDetail, {
  retryCount: 2,
  debounceMs: 200,
})
```
