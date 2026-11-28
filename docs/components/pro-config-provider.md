# ProConfigProvider 全局配置

为子树统一提供国际化、默认尺寸、表格协议适配、字典缓存、权限判断与文件上传配置，支持多层嵌套继承与局部覆写。

## 基础用法

:::demo 动态切换中英文语言包与默认空值占位符
pro-config-provider/basic
:::

## Props

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| `locale` | 组件库语言包 | `VebkLocale` | `zhCn` |
| `size` | 全局组件尺寸 | `'large' \| 'default' \| 'small'` | `'default'` |
| `emptyText` | 空值占位文案 | `string` | `'-'` |
| `table` | 全局表格分页字段与响应适配 | `VebkTableConfig` | - |
| `dict` | 全局字典请求器与缓存 TTL | `VebkDictConfig` | `{ cacheTtl: 300000 }` |
| `permission` | 全局权限校验函数 | `VebkPermissionConfig` | - |
| `upload` | 全局上传适配器与请求头 | `VebkUploadConfig` | - |
| `useElConfigProvider` | 是否自动包裹 `ElConfigProvider` | `boolean` | `true` |
| `elLocale` | 透传给 Element Plus 的语言包 | `Recordable` | - |
