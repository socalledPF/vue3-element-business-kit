---
name: vebk-ui
description: Build enterprise Vue 3 + Element Plus admin pages using @vebk/ui and @vebk/charts. Use this skill whenever creating or refactoring CRUD tables, schema forms, modals, drawers, detail views, batch imports, multi-step/tab forms, filter views, brand themes, or KPI dashboards in repositories consuming @vebk/ui.
---

# `@vebk/ui` Enterprise Development Skill

Follow these conventions to generate idiomatic, concise, zero-boilerplate Vue 3 + TypeScript business pages with `@vebk/ui` and `@vebk/charts`.

## 1. Component Selection Matrix

| Business Need | Always Use | Avoid Reinventing |
| --- | --- | --- |
| List page (search + toolbar + table + pagination + export) | `ProTable` (supports grouped `children` headers, `columnDraggable`, `columnResizable`, `persistenceKey`, `syncUrl`) | Manual `ElForm` + `ElTable` + `ElPagination` glue |
| 10,000+ row large list | `ProTable` with `virtual` prop (`virtualHeight`, `rowHeight`) | Raw `ElTable` DOM rendering |
| Standalone collapsible filter bar | `ProSearch` (container-responsive Grid) | Viewport `ElRow`/`ElCol` hacks |
| Nested AND / OR / NOT advanced query rules | `ProQueryBuilder` (`fields`, `maxDepth`, `flattenQueryGroupToParams`, `evaluateQueryGroup`) | Custom recursive rule forms |
| Saved filter presets / user views | `ProFilterViews` (or `ProTable :filter-views`) | Custom tag bars + `localStorage` code |
| Config-driven create/edit form | `ProForm` (`SchemaForm`) + `ProFormList` (`valueType: 'list'`) | Hand-written 20+ `<ElFormItem>` blocks |
| Remote paginated / 1000+ item select | `ProSelect` (`request`, `resolveSelected`, `virtual`) | Raw `ElSelect` without backfill |
| Multi-step wizard or cross-tab form | `ProStepForm` / `ProTabForm` | Manual step validation loops |
| Modal / Drawer form submission | `ProDialog` / `ProDrawer` or `useProDialog()` / `useProDrawer()` | Raw `ElDialog` with manual loading refs |
| Batch CSV / Excel upload & validation | `ProImport` (`columns`, `parseFile`, `validateRows`) | Custom file-reader + preview table |
| Standard admin page / tree+table split | `ProPageLayout` + `ProSplitLayout` | Ad-hoc flex wrappers |
| Detail drawer / page with masking | `ProDescriptions` (`desensitize`, `copyable`, `valueType`) | Manual `ElDescriptions` formatting |
| Approval history / operation audit logs | `ProTimeline` (`showFilter`, `maxVisible`, `detail`, `meta`) | Custom `ElTimeline` + filter glue |
| Before/after JSON or form field diff | `ProDiff` + `computeStructuredDiff` (`fields`, `mode`, `onlyChanged`) | Manual object comparison tables |
| Big file chunked upload / image compression | `ProUpload` (`chunked`, `compressImage`) | Ad-hoc slicing & canvas glue |
| Status tags / row action menus | `ProDictTag` + `ProActionBar` (`permission`, `confirm`) | Repeated `v-if` + `ElDropdown` |
| KPI cards & ECharts dashboards | `@vebk/charts` (`ProStatCard`, `ProChart`) | Bundling ECharts into core UI |
| Brand theme / density / dark mode | `useTheme` (`VEBK_THEME_PRESETS`, `setPreset`, `setDark`) | Hardcoded CSS overrides |

## 2. Mandatory Guardrails (Anti-Patterns)

1. **Always configure `ProConfigProvider` once at app root**: inject `table` response mapping, `dict.request` (automatic TTL cache + concurrent deduplication), `permission.hasPermission`, and `upload.request`.
2. **Use `useProDialog()` / `useProDrawer()` inside `<script setup>`** instead of raw `openProDialog()` whenever the modal needs access to nested `ProConfigProvider`, Pinia, or Vue Router context.
3. **Never write separate column arrays for Search and Table**: define `search: true` or `search: { ... }` directly on `ProTableColumn`.
4. **Use `valueType` formatting consistently**: `'dict'`, `'money'`, `'percent'`, `'date'`, `'datetime'`, `'tag'`, `'link'`, `'action'`, plus `copyable` and `desensitize` (`'phone' | 'idCard' | 'email' | 'bankCard' | 'name'`).
5. **Keep `@vebk/charts` isolated**: install `echarts` only in apps that render `ProChart`. For lightweight KPI cards with sparklines, `ProStatCard` requires zero ECharts dependency.
6. **Use `@vebk/ui/utils` for shared enterprise helpers**: tree conversions (`listToTree` / `filterTree`), Chinese national-standard validators (`createBusinessValidators`), safe downloads (`downloadBlob`), and exact BigInt financial arithmetic (`safeSum` / `moneyToChinese`).

## 3. Golden Reference Pattern: Complete CRUD Module

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage } from 'element-plus'
import { ProTable, ProImport, ProDrawer, ProDescriptions, useProDialog } from '@vebk/ui'
import type { ProTableColumn, ProFormSchema } from '@vebk/ui'

const tableRef = ref<InstanceType<typeof ProTable>>()
const { open } = useProDialog()

const formSchemas: ProFormSchema[] = [
  { prop: 'name', label: 'Name', required: true },
  { prop: 'status', label: 'Status', valueType: 'select', dictType: 'user_status', required: true },
]

const columns: ProTableColumn[] = [
  { prop: 'name', label: 'Name', search: true, editable: { required: true } },
  { prop: 'status', label: 'Status', valueType: 'dict', dictType: 'user_status', dictMode: 'dot', search: true },
  { prop: 'phone', label: 'Phone', desensitize: 'phone', copyable: true },
  { prop: 'salary', label: 'Salary', valueType: 'money', summary: 'sum', editable: true },
  {
    prop: 'actions',
    label: 'Actions',
    valueType: 'action',
    actions: (row, idx) => [
      { key: 'inline', label: 'Quick Edit', permission: 'user:edit', onClick: () => tableRef.value?.startEdit(row, idx) },
      { key: 'delete', label: 'Delete', type: 'danger', permission: 'user:delete', confirm: 'Confirm delete?', onClick: async () => { /* api.delete(row.id) */ } },
    ],
  },
]

async function openCreate() {
  await open({
    title: 'Create Record',
    formSchemas,
    onConfirm: async (values) => {
      // await api.create(values)
      ElMessage.success('Saved')
      await tableRef.value?.refresh()
    },
  })
}
</script>
```
