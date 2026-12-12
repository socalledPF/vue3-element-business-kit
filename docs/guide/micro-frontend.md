# 微前端沙箱兼容 (`qiankun` / `Wujie` / Shadow DOM)

在大型集团中后台架构中，`@vebk/ui`、`@vebk/charts` 与 `@vebk/screen` 常以微前端子应用（如 **qiankun**、**Wujie / Shadow DOM**、**MicroApp**）形态挂载到主应用基座。自 `v1.4.0` 起，套件全链路内置了**作用域主题、作用域浮层挂载与 Shadow DOM 自适应观测**能力，确保子应用之间以及子应用与宿主基座之间零样式污染、零浮层逃逸、卸载零残留。

## 1. 微前端接入四大常见痛点与解决方案

| 微前端痛点 | 根因 | `@vebk/*` 内置方案 |
| --- | --- | --- |
| 多子应用主题色/暗黑模式互相覆盖 | `useTheme()` / `applyTheme()` 默认写入全局 `document.documentElement` | 传入 `target`（子应用根容器 DOM / 选择器 / `ShadowRoot`），CSS 变量与 `.dark` 仅作用于子应用子树 |
| 命令式弹窗/抽屉逃逸至宿主 `document.body` | `openProDialog` / `openProDrawer` / `ElDialog` 默认挂载到 `document.body`，导致脱离 qiankun 样式沙箱或 Shadow DOM | 通过 `ProConfigProvider :overlay="{ appendTo }"` 统一指定浮层容器；`useProDialog` / `useProDrawer` 在 Shadow DOM 中还可自动识别当前 `ShadowRoot` |
| Shadow DOM / 容器级暗黑切换时图表不同步 | 仅监听 `document.documentElement` 的 `class` 无法感知 `[data-vebk-scope].dark` 或 `:host(.dark)` | `ProChart` 自动向上观测 `document.documentElement`、`[data-vebk-scope]` / `[data-qiankun]` 及 `ShadowRoot.host` |
| 子应用 CSS 变量在 Shadow DOM 内失效 | 全局 `:root` 选择器无法穿透 Shadow Boundary | `@vebk/theme` 基础变量与暗黑阴影 Token 同步声明了 `:root`、`:host`、`[data-vebk-scope]` 与 `:host(.dark)`、`[data-vebk-scope].dark` |

---

## 2. `qiankun` 子应用完整接入示例

在 qiankun（无论是 `experimentalStyleIsolation` 还是 `strictStyleIsolation`）中，将子应用挂载点（例如 `#subapp-root`）标记 `data-vebk-scope`，并同时传给 `useTheme` 和 `ProConfigProvider` 的 `overlay.appendTo`：

```vue
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ProConfigProvider, useProDialog, useTheme } from '@vebk/ui'

const scopeRef = ref<HTMLElement>()
const overlayTarget = () => scopeRef.value ?? '#subapp-root'

// 1. 作用域主题：CSS 变量与 dark 类仅写入 scopeRef，绝不污染主应用 <html>
const { dark, setDark, setPreset } = useTheme({
  initialPreset: 'emerald',
  target: () => scopeRef.value ?? null,
})

// 2. 命令式弹窗自动继承 ProConfigProvider.overlay.appendTo，挂载至子应用内部
const { open } = useProDialog()
function openScopedModal() {
  open({
    title: '审批单编辑',
    formSchemas: [{ prop: 'remark', label: '审批意见', required: true }],
    onConfirm: async (values) => {
      console.log('scoped submit:', values)
    },
  })
}

onMounted(() => {
  // scopeRef 挂载后立即同步一次作用域变量（useTheme 内部也会自动执行 onMounted 同步）
  setPreset('emerald')
})
</script>

<template>
  <div id="subapp-root" ref="scopeRef" data-vebk-scope>
    <ProConfigProvider :overlay="{ appendTo: overlayTarget }">
      <ElButton type="primary" @click="openScopedModal">打开作用域弹窗</ElButton>
      <ElSwitch :model-value="dark" @update:model-value="(v) => setDark(Boolean(v))" />
      <RouterView />
    </ProConfigProvider>
  </div>
</template>
```

> [!TIP]
> 在 qiankun `unmount()` 生命周期卸载 Vue 应用时，`useProDialog` / `useProDrawer` 内部已注册 `onScopeDispose`，会自动销毁残留的 `[data-vebk-overlay-host]` 容器与虚拟节点，避免切换子应用后出现孤立浮层或内存泄漏。

---

## 3. `Wujie` / 原生 Shadow DOM 接入示例

当子应用运行在 Shadow DOM（如 Wujie、Web Components 或 qiankun `strictStyleIsolation`）中时：

1. 将 `@vebk/ui/dist/index.css`（及可选 `@vebk/charts/dist/index.css`、`@vebk/screen/dist/index.css`）注入 ShadowRoot 的 `<style>` 或 `adoptedStyleSheets`（所有基础 Token 已同时匹配 `:root` 与 `:host`）。
2. 将 `shadowRoot`（或 `shadowRoot.host`）直接传给 `useTheme({ target: shadowRoot })` / `applyTheme(state, { target: shadowRoot })`，样式变量会自动写入 `shadowRoot.host`，并通过 `:host(.dark)` 驱动暗黑模式。
3. 在 Shadow DOM 内部调用 `useProDialog()` / `useProDrawer()` 时，即使**不手动配置 `overlay.appendTo`**，组件也会通过 `getRootNode()` 自动检测当前处于 `ShadowRoot` 并将浮层挂载进该 `ShadowRoot`，不会逃逸到宿主 `document.body`。

```ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import VebkUI, { applyTheme } from '@vebk/ui'
import App from './App.vue'

export function mountInShadow(hostEl: HTMLElement) {
  const shadowRoot = hostEl.attachShadow({ mode: 'open' })
  const appRoot = document.createElement('div')
  appRoot.setAttribute('data-vebk-scope', '')
  shadowRoot.appendChild(appRoot)

  // 直接传入 shadowRoot：自动解析至 shadowRoot.host，零污染宿主 document.documentElement
  applyTheme(
    { preset: 'crimson', dark: true, density: 'compact' },
    { target: shadowRoot },
  )

  const app = createApp(App)
  app.use(ElementPlus).use(VebkUI)
  app.mount(appRoot)

  return () => app.unmount()
}
```

---

## 4. 同一页面多子应用并行隔离

当主应用同时展示两个独立微应用（例如左侧「财务结算子应用」使用 `emerald` 暗黑主题，右侧「风控审计子应用」使用 `crimson` 亮色主题）：

- 各自使用 `<div data-vebk-scope>` + 独立 `useTheme({ target })` + `<ProConfigProvider :overlay="{ appendTo }">`。
- 子应用内部的 `ProChart` 会自动向上查找最近的 `[data-vebk-scope]` / `[data-qiankun]` 或 `ShadowRoot.host` 监听 `.dark` / `data-theme="dark"` 变化，因此同一页面中**暗黑子应用的 ECharts 图表呈暗黑态、亮色子应用的 ECharts 图表呈亮色态**，互不干扰。

---

## 5. 关键 API 速查

| API | 新增选项 | 说明 |
| --- | --- | --- |
| `ProConfigProvider` | `overlay?: { appendTo?: string \| HTMLElement \| ShadowRoot \| (() => ...); appendToBody?: boolean }` | 统一控制子树内 `ProDialog` / `ProDrawer` 与 `useProDialog` / `useProDrawer` 的挂载目标 |
| `ProDialog` / `ProDrawer` | `appendTo?: VebkMountTarget` | 单实例覆盖全局 `overlay.appendTo` |
| `openProDialog` / `openProDrawer` | `appendTo?: VebkMountTarget` | 命令式调用显式指定挂载容器（支持 `ShadowRoot`） |
| `useTheme` / `applyTheme` | `target?: string \| HTMLElement \| ShadowRoot \| (() => ...)` | 将 `--el-color-primary*`、`--vebk-*`、`data-vebk-density` 与 `.dark` 隔离在指定容器 |
| `resolveMountTarget` | `(target?: VebkMountTarget) => HTMLElement \| ShadowRoot \| null` | 工具函数，安全解析选择器 / 函数 / DOM / ShadowRoot |
