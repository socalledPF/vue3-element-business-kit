# 快速开始

`@vebk/ui` 基于 **Vue 3.4+**、**TypeScript 5** 与 **Element Plus 2.8+** 构建，提供面向企业中后台的高内聚业务组件与无头 Hooks。

## 安装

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
