<script setup lang="ts">
import type { ProDescriptionItem } from '@vebk/ui'

const order = {
  orderNo: 'ORD-20261128-0091',
  status: 'active',
  amount: 12800.5,
  phone: '13812348000',
  email: 'finance@enterprise.io',
  createdAt: '2026-11-28 14:20:00',
}

const items: ProDescriptionItem[] = [
  { prop: 'orderNo', label: '订单编号', copyable: true },
  { prop: 'status', label: '状态', valueType: 'dict', dictType: 'user_status', dictMode: 'dot' },
  { prop: 'amount', label: '实付金额', valueType: 'money' },
  { prop: 'phone', label: '联系电话', desensitize: 'phone', copyable: true },
  { prop: 'email', label: '通知邮箱', desensitize: 'email' },
  { prop: 'createdAt', label: '下单时间', valueType: 'datetime' },
]
</script>

<template>
  <ProDescriptions title="订单基础信息" :data="order" :items="items" :column="2" border />
</template>
