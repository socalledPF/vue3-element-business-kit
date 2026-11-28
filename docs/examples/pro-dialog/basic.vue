<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage } from 'element-plus'
import type { ProFormSchema } from '@vebk/ui'
import { useProDialog } from '@vebk/ui'

const visible = ref(false)
const { open } = useProDialog()

const schemas: ProFormSchema[] = [
  { prop: 'name', label: '角色名称', required: true },
  { prop: 'code', label: '角色编码', required: true },
]

async function handleDeclarativeConfirm(values?: Record<string, any>) {
  await new Promise((r) => setTimeout(r, 400))
  ElMessage.success(`声明式提交：${JSON.stringify(values)}`)
}

async function handleImperativeOpen() {
  const res = await open({
    title: '命令式创建角色',
    subtitle: '自动继承当前组件上下文与 ProConfigProvider',
    formSchemas: schemas,
    onConfirm: async (values) => {
      await new Promise((r) => setTimeout(r, 400))
      return values
    },
  })
  if (res.confirmed) {
    ElMessage.success(`命令式提交：${JSON.stringify(res.data)}`)
  }
}
</script>

<template>
  <div style="display: flex; gap: 12px">
    <ElButton type="primary" @click="visible = true">声明式表单弹窗</ElButton>
    <ElButton @click="handleImperativeOpen">命令式 useProDialog</ElButton>

    <ProDialog
      v-model="visible"
      title="新增角色"
      :form-schemas="schemas"
      :on-confirm="handleDeclarativeConfirm"
    />
  </div>
</template>
