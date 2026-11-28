# 多品牌主题预设 (`useTheme`)

`@vebk/ui` 内置企业多业务线 Design Token 主题系统，通过 `useTheme` 或无状态函数 `applyTheme` 即可一键切换品牌主色、Element Plus 完整明暗色阶（`--el-color-primary-light-3` ~ `light-9` 与 `dark-2`）、布局密度（`compact` / `default` / `comfortable`）、圆角半径以及暗黑模式，并支持 `localStorage` 自动持久化。

## 内置品牌预设 (`VEBK_THEME_PRESETS`)

| Preset Key | 名称 | 主色 | 圆角 | 适用业务线 |
| --- | --- | --- | --- | --- |
| `default` | Element 经典蓝 | `#409eff` | `6px` | 通用后台管理系统 |
| `enterprise-indigo` | 企服靛蓝 | `#3b5bdb` | `6px` | SaaS 控制台与 B2B 平台 |
| `emerald` | 金融翡翠绿 | `#0f9d58` | `6px` | 财务、资金结算与资产平台 |
| `amber` | 运营琥珀橙 | `#d97706` | `6px` | 增长运营与供应链工作台 |
| `crimson` | 风控绯红 | `#dc2626` | `4px` | 审计、风控与安全治理中心 |

## 使用方式

```vue
<script setup lang="ts">
import { useTheme } from '@vebk/ui'

const {
  preset,
  primaryColor,
  density,
  dark,
  componentSize,
  presets,
  setPreset,
  setPrimaryColor,
  setDensity,
  setDark,
  resetTheme,
} = useTheme({
  initialPreset: 'enterprise-indigo',
  persistenceKey: 'acme-admin',
})
</script>

<template>
  <ProConfigProvider :size="componentSize">
    <div style="display: flex; gap: 8px">
      <ElButton
        v-for="item in presets"
        :key="item.key"
        :type="preset === item.key ? 'primary' : 'default'"
        @click="setPreset(item.key)"
      >
        {{ item.name }}
      </ElButton>
      <ElSwitch :model-value="dark" @update:model-value="(v) => setDark(Boolean(v))" />
    </div>
  </ProConfigProvider>
</template>
```

## 非响应式直接注入 (`applyTheme`)

在应用入口或微前端子应用挂载前，可直接调用 `applyTheme` 同步注入 CSS 变量，避免首屏闪烁：

```ts
import { applyTheme } from '@vebk/ui'

applyTheme({
  preset: 'emerald',
  density: 'compact',
  dark: false,
})
```
