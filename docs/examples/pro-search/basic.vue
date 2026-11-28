<script setup lang="ts">
import { ref } from 'vue'
import type { ProFormSchema } from '@vebk/ui'

const lastParams = ref<Record<string, any>>({})

const schemas: ProFormSchema[] = [
  { prop: 'keyword', label: '关键词' },
  { prop: 'status', label: '状态', valueType: 'select', dictType: 'user_status' },
  { prop: 'dept', label: '部门', valueType: 'select', dictType: 'department' },
  {
    prop: 'dateRange',
    label: '创建日期',
    valueType: 'daterange',
    transform: (val: string[]) => (Array.isArray(val) ? { start: val[0], end: val[1] } : {}),
  },
]
</script>

<template>
  <div>
    <ProSearch :schemas="schemas" :default-visible-count="2" @search="(v: Record<string, any>) => (lastParams = v)" />
    <div style="margin-top: 12px; font-size: 12px; color: var(--el-text-color-secondary)">
      查询参数：{{ JSON.stringify(lastParams) }}
    </div>
  </div>
</template>
