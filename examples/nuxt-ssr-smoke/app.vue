<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTheme } from '@vebk/ui'
import type { ProDescriptionItem, ProFormSchema, ProTableColumn, VebkDictItem } from '@vebk/ui'
import { moneyToChinese, safeSum } from '@vebk/ui/utils'

interface SsrOrderRow {
  id: number
  orderNo: string
  customer: string
  status: 'active' | 'pending'
  amount: number
}

const theme = useTheme({
  initialPreset: 'enterprise-indigo',
  persistenceKey: 'nuxt-ssr-smoke-theme',
  ssrSafe: true,
})

const orders = ref<SsrOrderRow[]>([
  { id: 1, orderNo: 'NUXT-001', customer: '星辰云科技', status: 'active', amount: 12800.1 },
  { id: 2, orderNo: 'NUXT-002', customer: '启明金融集团', status: 'pending', amount: 6400.2 },
])

const totalAmount = computed(() => safeSum(orders.value.map((item) => item.amount)))

const statusOptions: VebkDictItem[] = [
  { label: '已履约', value: 'active', tagType: 'success' },
  { label: '待审核', value: 'pending', tagType: 'warning' },
]

const columns: ProTableColumn<SsrOrderRow>[] = [
  { prop: 'orderNo', label: '订单号', width: 140 },
  { prop: 'customer', label: '签约客户', search: true },
  {
    prop: 'status',
    label: '状态',
    valueType: 'dict',
    dictOptions: statusOptions,
    dictMode: 'dot',
    width: 120,
  },
  { prop: 'amount', label: '合同金额', valueType: 'money', summary: 'sum', width: 160 },
]

const formSchemas: ProFormSchema[] = [
  { prop: 'customer', label: '客户名称', required: true },
  { prop: 'status', label: '履约状态', valueType: 'select', options: statusOptions },
]

const descItems: ProDescriptionItem[] = [
  { prop: 'env', label: '运行模式' },
  { prop: 'sumText', label: 'BigInt 大写总额' },
]

const descData = computed(() => ({
  env: 'Nuxt 3 Universal SSR',
  sumText: moneyToChinese(totalAmount.value),
}))
</script>

<template>
  <ProConfigProvider>
    <div style="max-width: 1120px; margin: 0 auto; padding: 24px">
      <ProPageLayout
        title="Nuxt 3 SSR 零水合冒烟页"
        :subtitle="`当前主题预设：${theme.preset.value} | 金额合计：¥${totalAmount}`"
      >
        <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 16px">
          <ProStatCard title="SSR 订单总额" :value="totalAmount" prefix="¥" :trend="12.6" />
          <ProStatCard title="履约率" value="99.8%" :trend="0.4" />
        </div>

        <ProDescriptions :data="descData" :items="descItems" :column="2" border style="margin-bottom: 16px" />

        <ProFilterViews
          persistence-key="nuxt-ssr-views"
          :preset-views="[{ id: 'active', name: '已履约订单', params: { status: 'active' } }]"
          style="margin-bottom: 12px"
        />

        <ProTable
          row-key="id"
          persistence-key="nuxt-ssr-table"
          :columns="columns"
          :data="orders"
          show-summary
        />

        <div style="margin-top: 16px">
          <ProForm :schemas="formSchemas" :columns="2" :show-footer="false" />
        </div>

        <div style="margin-top: 16px; border-radius: 8px; overflow: hidden">
          <ScreenHeader title="Nuxt SSR 大屏顶栏" :show-clock="true" />
        </div>
      </ProPageLayout>
    </div>
  </ProConfigProvider>
</template>
