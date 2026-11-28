<script setup lang="ts">
import { ElMessage } from 'element-plus'
import type { ProActionItem } from '@vebk/ui'

const actions: ProActionItem[] = [
  { key: 'view', label: '查看', onClick: () => ElMessage.info('触发查看') },
  {
    key: 'sync',
    label: '异步同步',
    onClick: async () => {
      await new Promise((r) => setTimeout(r, 600))
      ElMessage.success('同步完成')
    },
  },
  { key: 'export', label: '导出报表', onClick: () => ElMessage.info('触发导出') },
  {
    key: 'delete',
    label: '删除记录',
    type: 'danger',
    confirm: '删除后无法恢复，确认继续吗？',
    onClick: () => ElMessage.warning('已执行删除'),
  },
]
</script>

<template>
  <ProActionBar :actions="actions" :max-visible="2" />
</template>
