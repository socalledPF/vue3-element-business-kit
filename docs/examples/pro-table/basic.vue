<script setup lang="ts">
import { ElMessage } from 'element-plus'
import type { ProTableColumn } from '@vebk/ui'

const mockRows = [
  { id: 1, name: '林致远', dept: 'rd', status: 'active', phone: '13810204100', salary: 24000 },
  { id: 2, name: '苏婉清', dept: 'pm', status: 'pending', phone: '13922335566', salary: 21500 },
  { id: 3, name: '陈墨白', dept: 'ops', status: 'disabled', phone: '13788996655', salary: 18500 },
]

const columns: ProTableColumn[] = [
  { prop: 'name', label: '姓名', search: true, copyable: true },
  { prop: 'dept', label: '部门', valueType: 'dict', dictType: 'department', search: true },
  { prop: 'status', label: '状态', valueType: 'dict', dictType: 'user_status', dictMode: 'dot', search: true },
  { prop: 'phone', label: '手机号', desensitize: 'phone' },
  { prop: 'salary', label: '月薪', valueType: 'money', align: 'right' },
  {
    prop: 'actions',
    label: '操作',
    valueType: 'action',
    width: 150,
    actions: (row) => [
      { key: 'edit', label: '编辑', onClick: () => ElMessage.info(`编辑 ${row.name}`) },
      { key: 'del', label: '删除', type: 'danger', confirm: `确认删除 ${row.name}？`, onClick: () => ElMessage.success('已删除') },
    ],
  },
]

async function fetchUsers(params: Record<string, any>) {
  const list = mockRows.filter((item) => {
    if (params.name && !item.name.includes(params.name)) return false
    if (params.dept && item.dept !== params.dept) return false
    if (params.status && item.status !== params.status) return false
    return true
  })
  return { list, total: list.length }
}
</script>

<template>
  <ProTable
    title="团队成员"
    row-key="id"
    :columns="columns"
    :request="fetchUsers"
    :pagination="{ pageSize: 10 }"
    persistence-key="docs-pro-table-basic"
  />
</template>
