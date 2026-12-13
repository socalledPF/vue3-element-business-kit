export interface PlaygroundPreset {
  id: string
  title: string
  category: string
  description: string
  code: string
}

export const PLAYGROUND_PRESETS: PlaygroundPreset[] = [
  {
    id: 'pro-table-crud',
    title: 'ProTable 企业级 CRUD + 精准汇总',
    category: '@vebk/ui',
    description: '查询栏容器响应式自适应、字典状态点、行内编辑、BigInt 精准汇总与 useProDialog 新建弹窗',
    code: `<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage } from 'element-plus'
import { ProTable, useProDialog } from '@vebk/ui'
import type { ProFormSchema, ProTableColumn } from '@vebk/ui'
import { createBusinessValidators, moneyToChinese, safeSum } from '@vebk/ui/utils'

interface OrderRow {
  id: number
  orderNo: string
  customer: string
  status: 'active' | 'pending' | 'disabled'
  amount: number
}

const tableRef = ref<InstanceType<typeof ProTable>>()
const { open } = useProDialog()
const v = createBusinessValidators({ trigger: 'blur' })

const rows = ref<OrderRow[]>([
  { id: 1, orderNo: 'ORD-2026-001', customer: '星辰云科技', status: 'active', amount: 128000.15 },
  { id: 2, orderNo: 'ORD-2026-002', customer: '启明金融集团', status: 'pending', amount: 86500.2 },
  { id: 3, orderNo: 'ORD-2026-003', customer: '远航物流股份', status: 'active', amount: 64200.65 },
])

const formSchemas: ProFormSchema[] = [
  { prop: 'customer', label: '客户名称', required: true },
  { prop: 'status', label: '履约状态', valueType: 'select', dictType: 'user_status', required: true },
  {
    prop: 'amount',
    label: '合同金额',
    valueType: 'number',
    defaultValue: 50000,
    rules: [v.moneyRange({ required: true, min: 100, max: 100000000 })],
  },
]

const columns: ProTableColumn<OrderRow>[] = [
  { prop: 'orderNo', label: '订单编号', width: 150 },
  { prop: 'customer', label: '签约客户', search: true, editable: { required: true } },
  {
    prop: 'status',
    label: '状态',
    valueType: 'dict',
    dictType: 'user_status',
    dictMode: 'dot',
    search: true,
    width: 110,
  },
  { prop: 'amount', label: '合同金额', valueType: 'money', summary: 'sum', width: 150 },
  {
    prop: 'actions',
    label: '操作',
    valueType: 'action',
    width: 160,
    actions: (row, index) => [
      { key: 'edit', label: '行内编辑', onClick: () => tableRef.value?.startEdit(row, index) },
      {
        key: 'del',
        label: '删除',
        type: 'danger',
        confirm: \`确定删除订单 \${row.orderNo} 吗？\`,
        onClick: async () => {
          rows.value = rows.value.filter((item) => item.id !== row.id)
          await tableRef.value?.reload()
        },
      },
    ],
  },
]

async function fetchOrders(params: Record<string, any>) {
  let list = [...rows.value]
  if (params.customer) {
    list = list.filter((r) => r.customer.includes(String(params.customer)))
  }
  if (params.status) {
    list = list.filter((r) => r.status === params.status)
  }
  return { list, total: list.length }
}

async function handleCreate() {
  await open({
    title: '新建订阅订单',
    formSchemas,
    initialValues: { status: 'active', amount: 50000 },
    onConfirm: async (values) => {
      const id = Date.now()
      rows.value.unshift({
        id,
        orderNo: \`ORD-2026-0\${rows.value.length + 1}\`,
        customer: values.customer,
        status: values.status,
        amount: Number(values.amount),
      })
      const total = safeSum(rows.value.map((item) => item.amount))
      ElMessage.success(\`创建成功 | 合计大写：\${moneyToChinese(total)}\`)
      await tableRef.value?.reload()
    },
  })
}
</script>

<template>
  <ProTable
    ref="tableRef"
    row-key="id"
    :columns="columns"
    :request="fetchOrders"
    show-summary
    exportable
  >
    <template #toolbar-left>
      <ElButton type="primary" @click="handleCreate">新建订单</ElButton>
    </template>
  </ProTable>
</template>
`,
  },
  {
    id: 'pro-form-utils',
    title: 'ProForm + @vebk/ui/utils 国标校验与财务精度',
    category: '@vebk/ui/utils',
    description: '体验手机号/邮箱/统一社会信用代码/金额区间校验与人民币大写实时换算',
    code: `<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElAlert, ElMessage } from 'element-plus'
import { ProForm } from '@vebk/ui'
import type { ProFormSchema } from '@vebk/ui'
import { createBusinessValidators, moneyToChinese, safeAdd } from '@vebk/ui/utils'

const v = createBusinessValidators({ trigger: 'blur' })

const formModel = ref<Record<string, any>>({
  company: '智汇企业云有限公司',
  phone: '13800138000',
  email: 'finance@vebk.dev',
  baseAmount: 12000.1,
  taxAmount: 720.2,
})

const totalAmount = computed(() =>
  safeAdd(formModel.value.baseAmount || 0, formModel.value.taxAmount || 0),
)

const schemas: ProFormSchema[] = [
  { prop: 'company', label: '签约企业', required: true, colSpan: 12 },
  { prop: 'phone', label: '联系人手机', rules: [v.phone({ required: true })], colSpan: 12 },
  { prop: 'email', label: '财务邮箱', rules: [v.email({ required: true })], colSpan: 12 },
  {
    prop: 'baseAmount',
    label: '不含税金额',
    valueType: 'number',
    rules: [v.moneyRange({ required: true, min: 0, max: 10000000 })],
    colSpan: 12,
  },
  {
    prop: 'taxAmount',
    label: '税额',
    valueType: 'number',
    rules: [v.moneyRange({ required: true, min: 0, max: 1000000 })],
    colSpan: 12,
  },
]

function handleSubmit(values: Record<string, any>) {
  ElMessage.success(\`校验通过：\${values.company} | 含税总额 ¥\${totalAmount.value}\`)
}
</script>

<template>
  <div class="demo-stack">
    <ElAlert
      type="success"
      :closable="false"
      :title="\`BigInt 精准含税合计：¥\${totalAmount}（\${moneyToChinese(totalAmount)}）\`"
    />
    <ProForm v-model="formModel" :schemas="schemas" :columns="2" show-footer @submit="handleSubmit" />
  </div>
</template>

<style scoped>
.demo-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
</style>
`,
  },
  {
    id: 'split-tree-table',
    title: 'ProSplitLayout 左树右表 + listToTree',
    category: '@vebk/ui',
    description: '拖拽分栏 + 折叠侧边树 + @vebk/ui/utils O(n) 扁平转树与保留祖先节点搜索',
    code: `<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElInput, ElTree } from 'element-plus'
import { ProSplitLayout, ProTable } from '@vebk/ui'
import type { ProTableColumn } from '@vebk/ui'
import { filterTree, listToTree } from '@vebk/ui/utils'

const keyword = ref('')
const activeDept = ref('hq')
const tableRef = ref<InstanceType<typeof ProTable>>()

const flatNodes = [
  { id: 'hq', parentId: null, name: '集团总部' },
  { id: 'rd', parentId: 'hq', name: '技术研发中心' },
  { id: 'fe', parentId: 'rd', name: '前端基础架构组' },
  { id: 'pm', parentId: 'hq', name: '产品规划部' },
]

const treeData = computed(() => {
  const tree = listToTree(flatNodes, { idKey: 'id', parentIdKey: 'parentId' })
  return keyword.value ? filterTree(tree, (n) => n.name.includes(keyword.value)) : tree
})

const members = [
  { id: 1, name: '陈知行', dept: 'fe', role: '架构师' },
  { id: 2, name: '林婉清', dept: 'pm', role: '产品总监' },
  { id: 3, name: '赵承志', dept: 'rd', role: '后端专家' },
]

const columns: ProTableColumn[] = [
  { prop: 'name', label: '姓名', search: true },
  { prop: 'dept', label: '部门编码' },
  { prop: 'role', label: '岗位' },
]

const params = computed(() => (activeDept.value === 'hq' ? {} : { dept: activeDept.value }))

async function fetchMembers(q: Record<string, any>) {
  const list = members.filter(
    (m) =>
      (!q.dept || m.dept === q.dept) && (!q.name || m.name.includes(String(q.name))),
  )
  return { list, total: list.length }
}
</script>

<template>
  <ProSplitLayout left-title="组织架构" :left-width="220" collapsible resizable>
    <template #left>
      <ElInput v-model="keyword" placeholder="筛选组织..." clearable style="margin-bottom: 10px" />
      <ElTree
        :data="treeData"
        node-key="id"
        default-expand-all
        highlight-current
        :props="{ label: 'name', children: 'children' }"
        @node-click="(node: { id: string }) => { activeDept = node.id; tableRef?.reload() }"
      />
    </template>

    <ProTable ref="tableRef" row-key="id" :columns="columns" :request="fetchMembers" :params="params" />
  </ProSplitLayout>
</template>
`,
  },
  {
    id: 'pro-charts-kpi',
    title: '@vebk/charts 经营指标卡与趋势图',
    category: '@vebk/charts',
    description: '零重依赖核心 + 按需注入 ECharts 的 ProStatCard 与 ProChart 看板',
    code: `<script setup lang="ts">
import { computed, ref } from 'vue'
import * as echarts from 'echarts'
import { ElRadioButton, ElRadioGroup } from 'element-plus'
import { ProChart, ProStatCard } from '@vebk/charts'

const range = ref<'week' | 'month'>('week')

const option = computed(() => ({
  tooltip: { trigger: 'axis' },
  grid: { left: 42, right: 16, top: 24, bottom: 26 },
  xAxis: {
    type: 'category',
    data: range.value === 'week' ? ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] : ['1月', '2月', '3月', '4月', '5月', '6月'],
  },
  yAxis: { type: 'value' },
  series: [
    {
      name: '活跃租户',
      type: 'line',
      smooth: true,
      areaStyle: { opacity: 0.16 },
      data: range.value === 'week' ? [320, 382, 415, 460, 512, 548, 610] : [180, 240, 310, 420, 510, 610],
    },
  ],
}))
</script>

<template>
  <div class="charts-demo">
    <div class="kpi-row">
      <ProStatCard title="月度订阅营收" :value="1864200" prefix="¥" :trend="14.2" :sparkline="[120, 138, 152, 168, 186]" />
      <ProStatCard title="活跃企业租户" :value="610" suffix="家" :trend="9.6" :sparkline="[320, 382, 460, 548, 610]" />
    </div>
    <ProChart title="租户增长趋势" :option="option" :echarts="echarts" height="260px">
      <template #extra>
        <ElRadioGroup v-model="range" size="small">
          <ElRadioButton value="week">近 7 天</ElRadioButton>
          <ElRadioButton value="month">近 6 月</ElRadioButton>
        </ElRadioGroup>
      </template>
    </ProChart>
  </div>
</template>

<style scoped>
.charts-demo {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
</style>
`,
  },
  {
    id: 'screen-cockpit',
    title: '@vebk/screen 指挥舱大屏体验',
    category: '@vebk/screen',
    description: '实时切换三套企业大屏主题，驱动 ScreenRenderer 渲染翻牌指标与排行条',
    code: `<script setup lang="ts">
import { computed, ref } from 'vue'
import * as echarts from 'echarts'
import { ElRadioButton, ElRadioGroup } from 'element-plus'
import { ScreenRenderer } from '@vebk/screen'
import type { ScreenSchema, ScreenThemeKey } from '@vebk/screen'

const theme = ref<ScreenThemeKey>('cyber-dark')

const schema = computed<ScreenSchema>(() => ({
  id: 'playground-screen',
  title: 'CloudPulse 实时运营指挥舱',
  subtitle: 'SFC Playground 实时编辑预览',
  theme: theme.value,
  headerVariant: 'tech',
  scaleMode: 'fit',
  designWidth: 1920,
  designHeight: 1080,
  gridColumns: 24,
  gridGap: 16,
  gridRowTemplate: '150px minmax(0, 1fr)',
  nodes: [
    {
      id: 'm1',
      type: 'metric-card',
      grid: { colSpan: 8 },
      props: { title: '实时订阅 GMV', value: 5286400, prefix: '¥', trend: 15.8, tileMode: true },
    },
    {
      id: 'm2',
      type: 'metric-card',
      grid: { colSpan: 8 },
      props: { title: '在线集群节点', value: 248, unit: '台', trend: 6.4 },
    },
    {
      id: 'm3',
      type: 'metric-card',
      grid: { colSpan: 8 },
      props: { title: '核心 SLA', value: 99.99, unit: '%', decimals: 2, trend: 0.01 },
    },
    {
      id: 'rank',
      type: 'rank-bar',
      title: '区域营收贡献排行',
      grid: { colSpan: 24 },
      props: {
        items: [
          { label: '华东一区', value: 1860, unit: '万' },
          { label: '华南一区', value: 1420, unit: '万' },
          { label: '华北二区', value: 1180, unit: '万' },
          { label: '新加坡亚太', value: 826, unit: '万' },
        ],
      },
    },
  ],
}))
</script>

<template>
  <div class="screen-box">
    <div class="bar">
      <ElRadioGroup v-model="theme" size="small">
        <ElRadioButton value="cyber-dark">赛博深空</ElRadioButton>
        <ElRadioButton value="command-blue">指挥深蓝</ElRadioButton>
        <ElRadioButton value="emerald-ops">态势翡翠</ElRadioButton>
      </ElRadioGroup>
    </div>
    <div class="stage">
      <ScreenRenderer :schema="schema" :echarts="echarts" height="360px" />
    </div>
  </div>
</template>

<style scoped>
.screen-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.stage {
  border-radius: 10px;
  overflow: hidden;
  background: #060b19;
}
</style>
`,
  },
  {
    id: 'screen-designer-studio',
    title: 'ScreenDesigner 低代码大屏编排器',
    category: '@vebk/screen-designer',
    description: '双模式画布拖拽编排、动态注册宿主自定义物料、三套主题实时切换与零改动导出 ScreenRenderer JSON',
    code: `<script setup lang="ts">
import { defineComponent, h, ref } from 'vue'
import * as echarts from 'echarts'
import { ElButton, ElMessage } from 'element-plus'
import { registerScreenWidget } from '@vebk/screen'
import { ScreenDesigner, createDefaultScreenSchema } from '@vebk/screen-designer'

const schema = ref(createDefaultScreenSchema())

const CustomStatusCard = defineComponent({
  name: 'PgCustomStatusCard',
  props: {
    title: { type: String, default: '自定义健康监测卡' },
    region: { type: String, default: '华东集群' },
  },
  setup(props) {
    return () =>
      h(
        'div',
        {
          style: {
            padding: '14px',
            height: '100%',
            borderRadius: '8px',
            border: '1px solid var(--vebk-screen-border)',
            background: 'var(--vebk-screen-surface)',
            color: 'var(--vebk-screen-text)',
          },
        },
        [
          h('strong', { style: { color: 'var(--vebk-screen-accent)' } }, props.title),
          h('div', { style: { marginTop: '6px', fontSize: '12px' } }, props.region + ' | 延迟 16ms'),
        ],
      )
  },
})

function addCustomWidget() {
  registerScreenWidget('pg-custom-status', CustomStatusCard, {
    label: '自定义健康监测卡',
    category: 'custom',
    defaultSize: { colSpan: 8, rowSpan: 1 },
    defaultProps: { title: '自定义健康监测卡', region: '华东集群' },
  })
  ElMessage.success('已注册自定义物料，已实时出现在左侧物料库底部')
}
</script>

<template>
  <div class="designer-demo">
    <div class="designer-bar">
      <ElButton size="small" type="warning" plain @click="addCustomWidget">
        动态注册宿主自定义物料
      </ElButton>
    </div>
    <ScreenDesigner v-model="schema" :echarts="echarts" height="580px" />
  </div>
</template>

<style scoped>
.designer-demo {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.designer-bar {
  display: flex;
  justify-content: flex-end;
}
</style>
`,
  },
]

const MAX_ENCODED_CHARS = 65536

export function encodePlaygroundCode(source: string): string {
  const bytes = new TextEncoder().encode(source)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodePlaygroundCode(encoded: string): string | null {
  if (!encoded || encoded.length > MAX_ENCODED_CHARS) return null
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
    const binary = atob(normalized + pad)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}

export function extractCodeFromHash(hash: string): string | null {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash
  if (!clean) return null
  const params = new URLSearchParams(clean)
  const raw = params.get('code')
  if (!raw) return null
  return decodePlaygroundCode(raw)
}

export function buildShareHash(code: string): string {
  return `#code=${encodePlaygroundCode(code)}`
}
