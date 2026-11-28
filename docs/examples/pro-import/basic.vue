<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage } from 'element-plus'
import type { ProImportColumn } from '@vebk/ui'
import { ProImport } from '@vebk/ui'

const importRef = ref<InstanceType<typeof ProImport>>()

const columns: ProImportColumn[] = [
  { prop: 'name', label: '姓名', required: true, example: '林致远' },
  { prop: 'phone', label: '手机号', type: 'phone', required: true, example: '13810204100' },
  { prop: 'salary', label: '月薪', type: 'number', required: true, example: 24000 },
]

function loadSampleCsv() {
  const sample = [
    '姓名,手机号,月薪',
    '林致远,13810204100,24000',
    '异常行,12345,abc',
    '苏婉清,13922335566,21500',
  ].join('\n')
  void importRef.value?.parseText(sample)
}

async function handleImport(rows: Record<string, any>[]) {
  await new Promise((r) => setTimeout(r, 300))
  ElMessage.success(`已导入 ${rows.length} 条有效记录`)
}
</script>

<template>
  <div>
    <div style="margin-bottom: 12px">
      <ElButton size="small" type="primary" plain @click="loadSampleCsv">
        一键注入示例 CSV（含 1 条异常行）体验校验预览
      </ElButton>
    </div>
    <ProImport ref="importRef" :columns="columns" :on-import="handleImport" />
  </div>
</template>
