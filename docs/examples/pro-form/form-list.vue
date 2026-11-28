<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage, ElSwitch } from 'element-plus'
import type { ProFormSchema } from '@vebk/ui'

const readonly = ref(false)
const output = ref<Record<string, any> | null>(null)

const schemas: ProFormSchema[] = [
  { prop: 'projectName', label: '项目名称', required: true, colSpan: 12 },
  { prop: 'contactPhone', label: '负责人手机', desensitize: 'phone', colSpan: 12 },
  {
    prop: 'milestones',
    label: '里程碑清单',
    valueType: 'list',
    colSpan: 24,
    itemSchemas: [
      { prop: 'title', label: '阶段名称', required: true },
      { prop: 'owner', label: '负责人', required: true },
      { prop: 'budget', label: '预算(元)', valueType: 'number', defaultValue: 5000 },
    ],
    fieldProps: {
      min: 1,
      max: 5,
      itemTitle: '里程碑',
      creatorButtonText: '添加里程碑',
    },
  },
]

const initialValues = {
  projectName: '企业组件库 v0.2',
  contactPhone: '13810204100',
  milestones: [{ title: '质量防线与表格深化', owner: '林致远', budget: 12000 }],
}

function onSubmit(values: Record<string, any>) {
  output.value = values
  ElMessage.success('校验通过并已清除草稿')
}
</script>

<template>
  <div>
    <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px; font-size: 13px">
      <span>只读脱敏预览：</span>
      <ElSwitch v-model="readonly" size="small" />
    </div>

    <ProForm
      :schemas="schemas"
      :initial-values="initialValues"
      :readonly="readonly"
      draft-key="docs-pro-form-list-demo"
      show-footer
      @submit="onSubmit"
    />

    <pre v-if="output" style="margin-top: 12px; font-size: 12px">{{ JSON.stringify(output, null, 2) }}</pre>
  </div>
</template>
