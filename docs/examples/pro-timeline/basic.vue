<script setup lang="ts">
import { ref } from 'vue'
import type { ProTimelineItem } from '@vebk/ui'

const reverse = ref(false)
const items: ProTimelineItem[] = [
  {
    id: 1,
    title: '提交年度预算变更申请',
    operator: '林致远',
    role: '研发负责人',
    timestamp: '2026-12-10 09:30:00',
    status: 'approved',
    tag: '已提交',
    description: '申请扩容生产集群 GPU 推理节点，预计提升峰值吞吐 40%。',
    meta: [
      { label: '审批单号', value: 'AP-2026-0815' },
      { label: '预算金额', value: '¥128,000.00' },
    ],
    detail: { cluster: 'cn-east-prod', nodes: 8, budget: 128000 },
  },
  {
    id: 2,
    title: '财务 BP 复核退回补充',
    operator: '陈知行',
    role: '财务 BP',
    timestamp: '2026-12-10 11:20:00',
    status: 'rejected',
    tag: '待补充',
    description: '请补充供应商三家比价单及季度 ROI 测算明细。',
  },
  {
    id: 3,
    title: '补充附件并重新流转 CFO 审批',
    operator: '苏清澜',
    role: 'CFO',
    timestamp: '2026-12-10 15:05:00',
    status: 'processing',
    tag: '审批中',
    attachments: [{ name: '三方比价评估表.pdf', url: 'https://example.com/compare.pdf' }],
  },
]
</script>

<template>
  <div>
    <div style="margin-bottom: 12px">
      <ElSwitch v-model="reverse" active-text="倒序排列" />
    </div>
    <ProTimeline
      :items="items"
      :reverse="reverse"
      show-filter
      card
      :status-labels="{ approved: '已通过', rejected: '已驳回', processing: '审批中' }"
    />
  </div>
</template>
