<script setup lang="ts">
import { ElMessage } from 'element-plus'
import type { ProStepFormStep, ProTabFormTab } from '@vebk/ui'

const steps: ProStepFormStep[] = [
  {
    key: 'base',
    title: '基础信息',
    schemas: [{ prop: 'name', label: '项目名称', required: true }],
  },
  {
    key: 'quota',
    title: '配额确认',
    schemas: [{ prop: 'budget', label: '预算(元)', valueType: 'number', defaultValue: 20000 }],
  },
]

const tabs: ProTabFormTab[] = [
  {
    name: 'basic',
    label: '基本配置',
    schemas: [{ prop: 'tenant', label: '租户名', required: true }],
  },
  {
    name: 'notify',
    label: '通知策略',
    schemas: [{ prop: 'email', label: '告警邮箱', required: true }],
  },
]
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 24px">
    <ProStepForm
      :steps="steps"
      :on-finish="async (v: Record<string, any>) => ElMessage.success(`分步完成：${JSON.stringify(v)}`)"
    />
    <ProTabForm
      :tabs="tabs"
      :initial-values="{ tenant: '演示租户', email: '' }"
      :on-submit="async (v: Record<string, any>) => ElMessage.success(`跨页提交：${JSON.stringify(v)}`)"
    />
  </div>
</template>
