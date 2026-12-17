# `@vebk/screen-designer` 可视化大屏编排器

`@vebk/screen-designer` 是 `@vebk/screen` Phase 3 官方独立发布的可视化低代码大屏编排器。它直接复用 `@vebk/screen` 的 `ScreenSchema` 协议、`registerScreenWidget()` 响应式组件注册表与 `ScreenRenderer` 渲染内核，**导出的 JSON 零改动即可直接交给 `ScreenRenderer` 渲染**，同时对 `@vebk/screen` 核心包保持 **0 字节体积增长**。

::: tip 在线零门槛体验
- **[打开全屏在线大屏编排工作台 (/screen-studio)](/screen-studio)**：直接拖拽编排 24 列栅格 / 1920x1080 自由画布、动态注册宿主自定义物料、切换主题与导出 JSON 实时预览。
- **[在在线 SFC Playground 中边写代码边体验](/playground?preset=screen-designer-studio)**：实时修改代码验证 `ScreenDesigner` 与 `registerScreenWidget()` 集成。
:::

## 核心特性

- **实时响应宿主自定义物料**：内部订阅 `@vebk/screen` 的 `listScreenWidgets()` 响应式注册表，宿主在任意时机调用 `registerScreenWidget()` 注册业务组件后，新组件会实时出现在左侧物料库并支持拖入与导出。
- **双模式布局编排**：同时支持 **24 列响应式栅格模式（`grid`）** 与 **1:1 绝对坐标自由画布模式（`canvas`）**；自由画布模式内置反缩放拖拽、角/边缩放手柄、栅格步长吸附与兄弟组件磁吸参考线。
- **图层树、属性面板与撤销重做**：支持图层上下移动、复制/删除、6 向画布快捷对齐、组件 Props JSON 校验编辑以及最多 50 步撤销/重做与键盘快捷键（`Ctrl+Z` / `Ctrl+Y` / `Delete` / 方向键微调）。
- **9 款标题边框、9 款容器边框与 HUD 装饰同步编排**：画布设置与节点属性面板原生支持 `ScreenHeader` 全部 9 款矢量边框、`ScreenPanel` 全部 9 款容器边框（画布默认 + 单节点覆写）、`装饰与 HUD` 物料分类（`ScreenDecoration` 6 类元素快捷配置）以及默认关闭、按需开启的 `animated` 流光动效开关，并内置 3 套预置模板（含「星舰 HUD 矢量边框指挥舱」）。
- **三套主题实时预览与 `ScreenRenderer` 一键还原**：顶栏可一键切换 `cyber-dark` / `ops-graphite` / `executive-light` 并即时预览，点击「实时预览」直接挂载 `@vebk/screen` 的 `ScreenRenderer` 验证生产级渲染效果。
- **零重依赖与微前端安全**：内置 Schema JSON 校验导入/导出弹窗渲染在设计器根节点内部，无 `body` 级浮层逃逸，天然兼容 `qiankun` / `Wujie` / Shadow DOM 与 Node SSR。

## 安装

```bash
pnpm add @vebk/screen @vebk/screen-designer
```

## 快速接入

```vue
<script setup lang="ts">
import { ref } from 'vue'
import * as echarts from 'echarts'
import { ScreenRenderer } from '@vebk/screen'
import { ScreenDesigner, createDefaultScreenSchema } from '@vebk/screen-designer'
import type { ScreenSchema } from '@vebk/screen-designer'
import '@vebk/screen/dist/index.css'
import '@vebk/screen-designer/dist/index.css'

const schema = ref<ScreenSchema>(createDefaultScreenSchema())
const previewOnly = ref(false)
</script>

<template>
  <ScreenDesigner
    v-if="!previewOnly"
    v-model="schema"
    :echarts="echarts"
    height="760px"
  />
  <!-- 导出的 schema 零改动直通 ScreenRenderer -->
  <ScreenRenderer
    v-else
    :schema="schema"
    :echarts="echarts"
    height="760px"
  />
</template>
```

## 宿主自定义物料实时接入

宿主应用只需调用 `@vebk/screen` 的 `registerScreenWidget()`，设计器左侧「宿主自定义」分组会自动响应出现，无需重启或重载设计器：

```ts
import { registerScreenWidget } from '@vebk/screen'
import CustomAlarmRadar from './CustomAlarmRadar.vue'

registerScreenWidget('custom-alarm-radar', CustomAlarmRadar, {
  label: '自定义告警雷达',
  category: 'custom',
  defaultSize: { colSpan: 8, rowSpan: 2 },
  defaultProps: {
    title: '核心机房态势雷达',
    threshold: 85,
  },
})
```

## Schema JSON 校验与导入导出协议

如果需要在服务端保存大屏配置或做版本回滚，可以直接使用独立导出的纯函数协议工具：

```ts
import {
  parseScreenSchema,
  serializeScreenSchema,
  validateScreenSchema,
} from '@vebk/screen-designer'

// 1. 导出标准 ScreenSchema JSON（可直接落库）
const json = serializeScreenSchema(schema.value, true)

// 2. 从字符串解析并校验（返回 errors 与非阻塞 warnings）
const result = parseScreenSchema(json)
if (result.valid && result.schema) {
  // 直接交给 <ScreenRenderer :schema="result.schema" /> 渲染
}

// 3. 对已有对象执行结构校验
const check = validateScreenSchema(rawObject)
```

## 无头编排器 Composable (`useScreenDesigner`)

当团队需要定制自有外观的工作台壳层时，可以直接使用无头状态机 `useScreenDesigner` 与纯几何函数：

```ts
import {
  computeResizedRect,
  computeSnapAlignment,
  useScreenDesigner,
} from '@vebk/screen-designer'

const designer = useScreenDesigner({
  gridSnap: 16,
  maxHistory: 50,
  onChange: (nextSchema) => {
    console.log('Schema updated:', nextSchema.nodes.length)
  },
})

designer.addWidget('metric-card', { title: '实时吞吐量' })
designer.updateScreenMeta({ layoutMode: 'canvas', theme: 'ops-graphite' })
const exported = designer.exportJson()
```

## `ScreenDesigner` API

### Props

| 属性 | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `modelValue` | `ScreenSchema` | 内置默认模板 | 双向绑定的 `ScreenSchema` 配置对象 |
| `dataSources` | `Record<string, UseScreenDataOptions>` | `-` | 透传给 `ScreenRenderer` 与画布预览的数据源注册表 |
| `echarts` | `EChartsLikeModule` | `-` | 可选按需传入的 ECharts 实例，供图表组件渲染 |
| `height` | `string \| number` | `'720px'` | 编排工作台容器高度 |
| `gridSnap` | `number` | `16` | 自由画布模式下的栅格对齐步长（px） |
| `maxHistory` | `number` | `50` | 撤销/重做历史栈最大深度 |
| `templates` | `DesignerPresetTemplate[]` | 3 套预置模板 | 自定义预置模板列表 |
| `demoMode` | `boolean` | `true` | 是否以演示态传递给 `ScreenRenderer` 实时预览 |
| `readonly` | `boolean` | `false` | 只读审阅模式（禁用增删改与拖拽） |

### Events

| 事件名 | 载荷 | 说明 |
| :--- | :--- | :--- |
| `update:modelValue` | `ScreenSchema` | Schema 变更时触发（支持 `v-model`） |
| `change` | `ScreenSchema` | 每次可撤销变更后触发 |
| `select` | `string \| null` | 当前选中节点 ID 变化时触发 |
| `export` | `string` | 在弹窗复制或下载 Schema JSON 时触发 |
| `import` | `ScreenSchema` | 校验并导入合法 Schema JSON 后触发 |

### Expose 方法

| 方法 | 签名 | 说明 |
| :--- | :--- | :--- |
| `getSchema` | `() => ScreenSchema` | 返回当前 Schema 的深拷贝快照 |
| `exportJson` | `(pretty?: boolean) => string` | 导出零改动直通 `ScreenRenderer` 的标准 JSON |
| `importJson` | `(jsonText: string) => SchemaValidationResult` | 校验并导入 JSON，返回错误与提示 |
| `addWidget` | `(type: string, options?: AddWidgetOptions) => ScreenNodeSchema \| null` | 向画布添加指定已注册物料 |
| `removeNode` | `(id: string) => boolean` | 删除指定节点 |
| `duplicateNode` | `(id: string) => ScreenNodeSchema \| null` | 复制指定节点 |
| `selectNode` | `(id: string \| null) => void` | 选中或取消选中节点 |
| `undo` / `redo` | `() => boolean` | 撤销 / 重做 |
| `togglePreview` | `(next?: boolean) => void` | 切换「设计态」与「`ScreenRenderer` 实时预览态」 |
