# 快速开始

`@vebk/ui` 基于 **Vue 3.4+**、**TypeScript 5** 与 **Element Plus 2.8+** 构建，提供面向企业中后台的高内聚业务组件与无头 Hooks。

## 方式一：使用 `@vebk/create` 一分钟初始化项目（推荐）

无需手工拼接路由、按需 Resolver、主题预设与权限底座，交互式脚手架支持按需勾选 RBAC 权限、`@vebk/charts`、`@vebk/screen` 与中英文 i18n：

```bash
# 交互式创建企业中后台项目
pnpm create @vebk my-admin

# 非交互极速创建（完整预设 / 极简 CRUD 模板）
pnpm create @vebk my-admin --yes
pnpm create @vebk my-crud --minimal --yes
```

也可以先直接打开 [在线 SFC Playground](/playground) 或 [CloudPulse 在线 Demo](https://socalledpf.github.io/vue3-element-business-kit/demo/) 零安装体验。

## 方式二：在已有项目中安装

```bash
pnpm add @vebk/ui element-plus @element-plus/icons-vue
```

## 完整引入

```ts
import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import VebkUI from '@vebk/ui'
import '@vebk/ui/dist/index.css'
import App from './App.vue'

const app = createApp(App)
app.use(ElementPlus)
app.use(VebkUI, {
  globalConfig: {
    emptyText: '-',
  },
})
app.mount('#app')
```

## Volar 全局类型提示

在业务项目的 `tsconfig.json` 中加入：

```json
{
  "compilerOptions": {
    "types": ["@vebk/ui/global"]
  }
}
```

## 延伸阅读

- [架构设计 (Architecture)](/guide/architecture)：深入了解 Monorepo 分层、跨包上下文穿透、按需样式闭包、构建体积预算与安全防线
- [按需引入 (Resolver)](/guide/on-demand)：配合 `unplugin-vue-components` 自动按需导入组件与样式
- [业务工具集 (`@vebk/ui/utils`)](/guide/utils)：树结构、国标表单校验器、安全文件下载与 `BigInt` 财务计算工具
