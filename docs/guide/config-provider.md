# 全局配置与暗黑主题

## ProConfigProvider 全局注入

在应用根组件中通过 `ProConfigProvider` 一次性配置后端分页字段协议、字典请求函数、权限校验器与默认上传器：

```vue
<template>
  <ProConfigProvider
    :table="{ pageField: 'pageNum', pageSizeField: 'pageSize', listField: 'rows', totalField: 'total' }"
    :dict="{ request: fetchDictByType, cacheTtl: 300000 }"
    :permission="{ hasPermission: (code, mode) => authStore.check(code, mode) }"
    :upload="{ request: uploadToOss }"
  >
    <RouterView />
  </ProConfigProvider>
</template>
```

## 暗黑模式与主题定制

组件库全部样式均通过 `--vebk-*` 变量映射到 Element Plus 的 `--el-*` CSS Variables：

- 引入 `element-plus/theme-chalk/dark/css-vars.css` 并在 `<html>` 上切换 `dark` 类名即可零配置支持暗黑模式。
- 覆写 `--el-color-primary` 或 `--vebk-*` 变量即可定制企业品牌主题色。
