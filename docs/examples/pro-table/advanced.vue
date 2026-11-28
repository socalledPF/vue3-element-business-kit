<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { ProTableColumn } from '@vebk/ui'
import { ProTable } from '@vebk/ui'

const tableRef = ref<InstanceType<typeof ProTable>>()

const rows = ref([
  { id: 1, name: '林致远', dept: 'rd', salary: 24000, kpi: 0.92, note: '负责核心中台组件库架构' },
  { id: 2, name: '苏婉清', dept: 'pm', salary: 21500, kpi: 0.88, note: '主导企业表单体验规范' },
  { id: 3, name: '陈墨白', dept: 'ops', salary: 18500, kpi: 0.95, note: '负责多业务线增长运营' },
])

const columns: ProTableColumn[] = [
  { prop: 'name', label: '姓名', editable: { required: true } },
  { prop: 'dept', label: '部门', valueType: 'dict', dictType: 'department', editable: true },
  { prop: 'salary', label: '月薪', valueType: 'money', align: 'right', editable: true, summary: 'sum' },
  { prop: 'kpi', label: '绩效', valueType: 'percent', align: 'right', summary: 'avg' },
  {
    prop: 'actions',
    label: '操作',
    valueType: 'action',
    width: 140,
    actions: (row, index) => [
      {
        key: 'edit',
        label: '行内编辑',
        onClick: () => tableRef.value?.startEdit(row, index),
      },
    ],
  },
]

async function handleSave(row: Record<string, any>) {
  await new Promise((r) => setTimeout(r, 250))
  ElMessage.success(`已保存 ${row.name}（月薪 ¥${row.salary}）`)
}
</script>

<template>
  <ProTable
    ref="tableRef"
    title="行内编辑 + 展开子表 + 汇总 + CSV 导出"
    row-key="id"
    :columns="columns"
    :data="rows"
    :pagination="false"
    :editable="{ mode: 'single', onSave: handleSave }"
    show-expand
    exportable
    :export-config="{ filename: 'team-salary' }"
  >
    <template #expand="{ row }">
      <div style="padding: 8px 16px; font-size: 13px; color: var(--el-text-color-regular)">
        <strong>职责说明：</strong>{{ row.note }}
      </div>
    </template>
  </ProTable>
</template>
