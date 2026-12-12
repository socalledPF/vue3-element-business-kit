<script setup lang="ts">
import type { ProDiffField } from '@vebk/ui'

const beforeData = {
  customer: '星辰云科技',
  amount: 100000,
  status: 'draft',
  phone: '13812345678',
  remark: '首期试用协议',
}

const afterData = {
  customer: '星辰云科技',
  amount: 128000,
  status: 'approved',
  phone: '13812349999',
  owner: '林致远',
}

const fields: ProDiffField[] = [
  { prop: 'customer', label: '签约客户' },
  { prop: 'amount', label: '合同金额', valueType: 'money' },
  {
    prop: 'status',
    label: '审批状态',
    valueType: 'dict',
    dictOptions: [
      { label: '草稿', value: 'draft' },
      { label: '已生效', value: 'approved' },
    ],
  },
  { prop: 'phone', label: '联系人手机', desensitize: 'phone' },
  { prop: 'remark', label: '旧版备注' },
  { prop: 'owner', label: '合同负责人' },
]
</script>

<template>
  <ProDiff
    title="合同审批字段变更对比"
    :before="beforeData"
    :after="afterData"
    :fields="fields"
  />
</template>
