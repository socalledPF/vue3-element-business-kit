<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElCard, ElMessage } from 'element-plus'
import type { FormItemRule } from 'element-plus'
import { Edit, Plus, View } from '@element-plus/icons-vue'
import { useProDialog } from '@vebk/ui'
import { createBusinessValidators, moneyToChinese } from '@vebk/ui/utils'
import type {
  ProDescriptionItem,
  ProFormSchema,
  ProPageTabItem,
  ProTable,
  ProTableColumn,
} from '@vebk/ui'
import {
  mockFetchOrders,
  mockFetchRemoteCustomers,
  mockResolveCustomersByIds,
  mockSaveOrder,
  ordersRef,
  virtualLedgerRows,
  virtualSkuOptions,
} from '../mock/db'
import type { LedgerRow, OrderRecord } from '../mock/db'

const activeTab = ref('all')
const tableRef = ref<InstanceType<typeof ProTable>>()
const { open: openDialog } = useProDialog()

const selectedCustomerId = ref<number | undefined>(2001)
const selectedSku = ref<string | undefined>('SKU-0001')
const detailOpen = ref(false)
const activeOrder = ref<OrderRecord | null>(null)

const pageTabs = computed<ProPageTabItem[]>(() => [
  { name: 'all', label: '全部订单', badge: ordersRef.value.length },
  {
    name: 'pending',
    label: '待履约',
    badge: ordersRef.value.filter((o) => o.status === 'pending').length,
  },
  {
    name: 'paid',
    label: '已回款',
    badge: ordersRef.value.filter((o) => o.status === 'paid').length,
  },
  { name: 'virtual', label: '10,000 行财务流水 (虚拟滚动)', badge: '10k' },
])

const orderParams = computed(() =>
  activeTab.value === 'all' || activeTab.value === 'virtual'
    ? {}
    : { status: activeTab.value },
)

function handleTabChange(next: string) {
  activeTab.value = next
  if (next !== 'virtual') {
    void tableRef.value?.reload()
  }
}

const v = createBusinessValidators({ trigger: 'blur' })

const orderFormSchemas: ProFormSchema[] = [
  {
    prop: 'customerId',
    label: '签约客户',
    valueType: 'pro-select',
    required: true,
    fieldProps: {
      request: mockFetchRemoteCustomers,
      resolveSelected: mockResolveCustomersByIds,
      pageSize: 6,
      placeholder: '输入客户名称远程分页检索',
    },
  },
  {
    prop: 'skuCode',
    label: '云产品规格',
    valueType: 'pro-select',
    required: true,
    fieldProps: {
      options: virtualSkuOptions,
      virtual: true,
      placeholder: '从 2,000 个 SKU 中快速检索',
    },
  },
  {
    prop: 'region',
    label: '部署区域',
    valueType: 'select',
    dictType: 'cloud_region',
    required: true,
  },
  {
    prop: 'status',
    label: '履约状态',
    valueType: 'select',
    dictType: 'order_status',
    required: true,
  },
  {
    prop: 'amount',
    label: '合同金额',
    valueType: 'number',
    defaultValue: 96000,
    // Cast bridges published @vebk/ui@1.1.0 BusinessFormRule variance (fixed in source for 1.1.1)
    rules: [v.moneyRange({ required: true, min: 1000, max: 100_000_000 }) as FormItemRule],
    fieldProps: { min: 1000, step: 5000 },
  },
  { prop: 'remark', label: '交付备注', valueType: 'textarea' },
]

async function openOrderModal(record?: OrderRecord) {
  await openDialog({
    title: record ? `编辑订单 — ${record.orderNo}` : '新建云订阅订单',
    subtitle: '内嵌 ProSelect 远程分页客户检索与 2,000 项虚拟 SKU 选择器',
    width: '560px',
    formSchemas: orderFormSchemas,
    initialValues: record
      ? { ...record }
      : {
          customerId: selectedCustomerId.value ?? 2001,
          skuCode: selectedSku.value ?? 'SKU-0001',
          region: 'cn-east-1',
          status: 'pending',
          amount: 120000,
        },
    onConfirm: async (values) => {
      const saved = await mockSaveOrder(values ?? {}, record?.id)
      ElMessage.success(record ? `已更新订单 ${saved.orderNo}` : `已创建订单 ${saved.orderNo}`)
      await tableRef.value?.refresh()
      return saved
    },
  })
}

const orderColumns: ProTableColumn<OrderRecord>[] = [
  {
    prop: 'orderNo',
    label: '订单编号',
    width: 152,
    fixed: 'left',
    search: { placeholder: '订单号或客户名' },
    valueType: 'link',
    onLinkClick: (row) => {
      activeOrder.value = row
      detailOpen.value = true
    },
  },
  { prop: 'customerName', label: '签约客户', minWidth: 150 },
  { prop: 'skuName', label: '云产品规格', minWidth: 190 },
  {
    prop: 'region',
    label: '部署区域',
    width: 142,
    valueType: 'dict',
    dictType: 'cloud_region',
    search: true,
  },
  {
    prop: 'status',
    label: '履约状态',
    width: 112,
    valueType: 'dict',
    dictType: 'order_status',
    dictMode: 'dot',
    editable: true,
  },
  {
    prop: 'amount',
    label: '合同金额',
    width: 138,
    valueType: 'money',
    align: 'right',
    editable: true,
    summary: 'sum',
  },
  { prop: 'paidRate', label: '回款进度', width: 102, valueType: 'percent', align: 'right', summary: 'avg' },
  { prop: 'owner', label: '客户经理', width: 96 },
  {
    prop: 'actions',
    label: '操作',
    width: 160,
    fixed: 'right',
    valueType: 'action',
    actions: (row, idx) => [
      {
        key: 'edit',
        label: '行内编辑',
        icon: Edit,
        permission: 'order:edit',
        onClick: () => tableRef.value?.startEdit(row, idx),
      },
      {
        key: 'view',
        label: '详情',
        icon: View,
        onClick: () => {
          activeOrder.value = row
          detailOpen.value = true
        },
      },
    ],
  },
]

const orderDetailItems: ProDescriptionItem<OrderRecord>[] = [
  { prop: 'orderNo', label: '订单编号', copyable: true },
  { prop: 'customerName', label: '签约客户' },
  { prop: 'skuCode', label: 'SKU 编码', copyable: true },
  { prop: 'skuName', label: '规格名称' },
  { prop: 'region', label: '部署区域', valueType: 'dict', dictType: 'cloud_region' },
  { prop: 'status', label: '履约状态', valueType: 'dict', dictType: 'order_status', dictMode: 'dot' },
  { prop: 'amount', label: '合同金额', valueType: 'money' },
  {
    prop: 'amountChinese',
    label: '金额大写',
    formatter: (_val, row) => moneyToChinese(row.amount, '-'),
  },
  { prop: 'paidRate', label: '回款进度', valueType: 'percent' },
  { prop: 'owner', label: '客户经理' },
  { prop: 'createdAt', label: '下单时间', valueType: 'datetime' },
  { prop: 'remark', label: '交付备注', span: 2 },
]

const ledgerColumns: ProTableColumn<LedgerRow>[] = [
  { prop: 'txNo', label: '流水单号', width: 148, fixed: 'left' },
  { prop: 'tenant', label: '结算租户', width: 156 },
  { prop: 'region', label: '云区域', width: 136, valueType: 'dict', dictType: 'cloud_region' },
  { prop: 'department', label: '归属部门', width: 124, valueType: 'dict', dictType: 'department' },
  { prop: 'status', label: '核销状态', width: 106, valueType: 'dict', dictType: 'order_status', dictMode: 'dot' },
  { prop: 'amount', label: '结算金额', width: 128, valueType: 'money', align: 'right' },
  { prop: 'settlementRate', label: '履约核销率', width: 108, valueType: 'percent', align: 'right' },
  { prop: 'bookedAt', label: '记账时间', width: 172, valueType: 'datetime' },
]
</script>

<template>
  <ProPageLayout
    title="商业订单与万级财务流水"
    subtitle="演示 ProPageLayout 多页签、ProSelect 远程分页回显与 2,000 SKU 虚拟下拉，以及 ProTable 10,000 行虚拟滚动"
    :tabs="pageTabs"
    :active-tab="activeTab"
    @tab-change="handleTabChange"
  >
    <template #extra>
      <ElButton
        v-permission="'order:edit'"
        type="primary"
        :icon="Plus"
        @click="openOrderModal()"
      >
        新建订阅订单
      </ElButton>
    </template>

    <div v-if="activeTab !== 'virtual'" class="orders-stack">
      <ElCard shadow="never" class="orders-select-card">
        <div class="orders-select-grid">
          <div class="orders-select-field">
            <div class="orders-field-label">ProSelect 远程分页客户检索（支持跨页 ID 自动回显）</div>
            <ProSelect
              v-model="selectedCustomerId"
              :request="mockFetchRemoteCustomers"
              :resolve-selected="mockResolveCustomersByIds"
              :page-size="5"
              placeholder="输入客户名检索"
            />
          </div>
          <div class="orders-select-field">
            <div class="orders-field-label">ProSelect 2,000 项 SKU 虚拟下拉 (virtual=true)</div>
            <ProSelect
              v-model="selectedSku"
              :options="virtualSkuOptions"
              virtual
              placeholder="快速筛选 2,000 项云规格"
            />
          </div>
        </div>
      </ElCard>

      <ProTable
        ref="tableRef"
        title="云订阅订单台账"
        row-key="id"
        :columns="orderColumns"
        :request="mockFetchOrders"
        :default-params="orderParams"
        :pagination="{ pageSize: 8, pageSizes: [8, 16, 30] }"
        :editable="{
          mode: 'single',
          onSave: async (row) => {
            await mockSaveOrder(row, row.id)
            ElMessage.success(`订单 ${row.orderNo} 已保存`)
          },
        }"
        exportable
        :export-config="{ filename: 'cloudpulse-orders' }"
      />
    </div>

    <ProTable
      v-else
      title="集团万级财务对账流水（virtual=true 虚拟滚动）"
      subtitle="一次性装载 10,000 条真实流水，底层基于 ElTableV2 与统一字典/金额格式化渲染"
      :columns="ledgerColumns"
      :data="virtualLedgerRows"
      :search="false"
      :pagination="false"
      virtual
      :virtual-height="460"
      :row-height="46"
    />

    <ProDrawer
      v-model="detailOpen"
      :title="activeOrder ? `订单详情 — ${activeOrder.orderNo}` : '订单详情'"
      size="580px"
      :show-footer="false"
    >
      <ProDescriptions
        v-if="activeOrder"
        :data="activeOrder"
        :items="orderDetailItems"
        :column="2"
        border
      />
    </ProDrawer>
  </ProPageLayout>
</template>

<style scoped>
.orders-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.orders-select-card {
  border-color: var(--cp-border);
}

.orders-select-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.orders-select-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.orders-field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--cp-ink-secondary);
}

@media (max-width: 768px) {
  .orders-select-grid {
    grid-template-columns: 1fr;
  }
}
</style>
