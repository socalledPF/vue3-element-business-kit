<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { ProFormSchema } from '@vebk/ui'

const result = ref<Record<string, any> | null>(null)

const schemas: ProFormSchema[] = [
  { prop: 'name', label: '应用名称', required: true },
  {
    prop: 'deployMode',
    label: '部署方式',
    valueType: 'radio',
    defaultValue: 'cloud',
    options: [
      { label: '公有云', value: 'cloud' },
      { label: '私有部署', value: 'private' },
    ],
  },
  {
    prop: 'endpoint',
    label: '私网地址',
    required: (m) => m.deployMode === 'private',
    hidden: (m) => m.deployMode !== 'private',
  },
  { prop: 'dept', label: '归属部门', valueType: 'select', dictType: 'department', required: true },
]

function onSubmit(values: Record<string, any>) {
  result.value = values
  ElMessage.success('提交成功')
}
</script>

<template>
  <div>
    <ProForm :schemas="schemas" :columns="2" show-footer @submit="onSubmit" />
    <pre v-if="result" style="margin-top: 12px; font-size: 12px">{{ JSON.stringify(result, null, 2) }}</pre>
  </div>
</template>
