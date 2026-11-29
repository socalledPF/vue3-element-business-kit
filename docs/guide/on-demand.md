# 按需引入 (VebkResolver)

`@vebk/ui` 原生支持 Tree-shaking，并提供符合 `unplugin-vue-components` 规范的 `VebkResolver`，可与 `ElementPlusResolver` 无缝协作。

## Vite 配置示例

```ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { VebkChartsResolver, VebkResolver, VebkScreenResolver } from '@vebk/ui/resolver'

export default defineConfig({
  plugins: [
    vue(),
    Components({
      resolvers: [
        ElementPlusResolver(),
        VebkResolver({
          importStyle: 'css', // 'css' | 'sass' | false
        }),
        VebkChartsResolver({
          importStyle: 'css', // 如安装了 @vebk/charts 可选启用
        }),
        VebkScreenResolver({
          importStyle: 'css', // 如安装了 @vebk/screen 可选启用
        }),
      ],
    }),
  ],
})
```

## 手动按需导入

```ts
import { ProTable, ProForm, useDict } from '@vebk/ui'
import '@vebk/ui/theme/base.css'
import '@vebk/ui/theme/components/pro-table.css'
```
