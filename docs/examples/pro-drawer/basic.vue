<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage } from 'element-plus'
import type { ProFormSchema } from '@vebk/ui'
import { useProDrawer } from '@vebk/ui'

const visible = ref(false)
const { open } = useProDrawer()

const schemas: ProFormSchema[] = [
  { prop: 'title', label: '工单标题', required: true },
  { prop: 'desc', label: '处理说明', valueType: 'textarea' },
]

async function handleImperativeDrawer() {
  const res = await open({
    title: '命令式工单抽屉',
    formSchemas: schemas,
    onConfirm: async (values) => {
      await new Promise((r) => setTimeout(r, 300))
      return values
    },
  })
  if (res.confirmed) {
    ElMessage.success(`已提交：${res.data?.title}`)
  }
}
</script>

<template>
  <div style="display: flex; gap: 12px">
    <ElButton type="primary" @click="visible = true">打开声明式抽屉</ElButton>
    <ElButton @click="handleImperativeDrawer">命令式 useProDrawer</ElButton>

    <ProDrawer
      v-model="visible"
      title="快速创建工单"
      :form-schemas="schemas"
      :on-confirm="async (v?: Record<string, any>) => ElMessage.success(`提交成功：${v?.title}`)"
    />
  </div>
</template>
