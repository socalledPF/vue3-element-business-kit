import type { ScaffoldPatternKey } from './types'

export interface GenerateScaffoldParams {
  pattern: ScaffoldPatternKey
  entityName?: string
  fields?: string[]
  includeUtils?: boolean
  includePermissions?: boolean
}

export interface GeneratedScaffold {
  pattern: ScaffoldPatternKey
  title: string
  packages: string[]
  filename: string
  notes: string[]
  code: string
}

function toSafeIdentifier(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9]/g, '').replace(/^\d+/, '')
  if (!cleaned) return 'Order'
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
}

export function generatePageScaffold(params: GenerateScaffoldParams): GeneratedScaffold {
  const entity = toSafeIdentifier(params.entityName || 'Order')
  const lower = entity.toLowerCase()
  const includeUtils = params.includeUtils ?? true
  const includePermissions = params.includePermissions ?? true
  const customFields =
    params.fields && params.fields.length > 0 ? params.fields : ['name', 'status', 'amount']

  switch (params.pattern) {
    case 'crud-table': {
      const permAttr = includePermissions ? ` v-permission="'${lower}:create'"` : ''
      const permAction = includePermissions ? ` permission: '${lower}:delete',` : ''
      const utilImport = includeUtils
        ? "import { createBusinessValidators, moneyToChinese, safeSum } from '@vebk/ui/utils'\n"
        : ''
      const validatorLine = includeUtils
        ? "const v = createBusinessValidators({ trigger: 'blur' })\n"
        : ''
      const fieldCols = customFields
        .map((field) => {
          const lit = JSON.stringify(field).replace(/</g, '\\u003c')
          if (field.toLowerCase().includes('status')) {
            return `  { prop: ${lit}, label: ${lit}, valueType: 'dict', dictType: '${lower}_status', dictMode: 'dot', search: true },`
          }
          if (field.toLowerCase().includes('amount') || field.toLowerCase().includes('price')) {
            return `  { prop: ${lit}, label: ${lit}, valueType: 'money', summary: 'sum' },`
          }
          return `  { prop: ${lit}, label: ${lit}, search: true, editable: { required: true } },`
        })
        .join('\n')

      return {
        pattern: 'crud-table',
        title: `${entity} Enterprise CRUD Page`,
        packages: includeUtils ? ['@vebk/ui', '@vebk/ui/utils'] : ['@vebk/ui'],
        filename: `${entity}ManageView.vue`,
        notes: [
          'Uses ProTable unified columns (search + valueType + inline edit + BigInt summary + exportable).',
          'Uses useProDialog() inside <script setup> to inherit ancestor ProConfigProvider context.',
          ...(includeUtils
            ? ['Integrates @vebk/ui/utils createBusinessValidators, safeSum, and moneyToChinese.']
            : []),
        ],
        code: `<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage } from 'element-plus'
import { ProDrawer, ProDescriptions, ProPageLayout, ProTable, useProDialog } from '@vebk/ui'
import type { ProFormSchema, ProTableColumn } from '@vebk/ui'
${utilImport}
interface ${entity}Record {
  id: number
  [key: string]: any
}

const tableRef = ref<InstanceType<typeof ProTable>>()
const { open } = useProDialog()
const detailVisible = ref(false)
const activeRow = ref<${entity}Record | null>(null)
${validatorLine}
const formSchemas: ProFormSchema[] = [
  { prop: 'name', label: '名称', required: true },
  { prop: 'status', label: '状态', valueType: 'select', dictType: '${lower}_status', required: true },
  {
    prop: 'amount',
    label: '金额',
    valueType: 'number',
    ${includeUtils ? 'rules: [v.moneyRange({ required: true, min: 0, max: 100_000_000 })],' : 'required: true,'}
  },
]

const columns: ProTableColumn<${entity}Record>[] = [
${fieldCols}
  {
    prop: 'actions',
    label: '操作',
    valueType: 'action',
    width: 200,
    actions: (row, index) => [
      {
        key: 'detail',
        label: '详情',
        onClick: () => {
          activeRow.value = row
          detailVisible.value = true
        },
      },
      {
        key: 'inline-edit',
        label: '行内编辑',
        onClick: () => tableRef.value?.startEdit(row, index),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',${permAction}
        confirm: '确认删除该记录？',
        onClick: async () => {
          ElMessage.success(\`已删除 #\${row.id}\`)
          await tableRef.value?.reload()
        },
      },
    ],
  },
]

async function fetchList(params: Record<string, any>) {
  // Replace with your backend API call
  return {
    list: [{ id: 1, name: '${entity}-001', status: 'active', amount: 12800.5 }],
    total: 1,
    params,
  }
}

async function handleCreate() {
  await open({
    title: '新建${entity}',
    formSchemas,
    onConfirm: async (values) => {
      ${includeUtils ? "const total = safeSum([values.amount ?? 0]); ElMessage.success(`提交成功 (${moneyToChinese(total)})`)" : "ElMessage.success('提交成功')"}
      await tableRef.value?.reload()
    },
  })
}
</script>

<template>
  <ProPageLayout title="${entity} 管理" subtitle="由 ProTable + useProDialog 驱动">
    <template #extra>
      <ElButton${permAttr} type="primary" @click="handleCreate">新建${entity}</ElButton>
    </template>

    <ProTable
      ref="tableRef"
      row-key="id"
      :columns="columns"
      :request="fetchList"
      show-summary
      exportable
      persistence-key="${lower}-table"
    />

    <ProDrawer v-model="detailVisible" title="${entity} 详情" size="520px">
      <ProDescriptions v-if="activeRow" :data="activeRow" :column="2" border />
    </ProDrawer>
  </ProPageLayout>
</template>`,
      }
    }

    case 'split-org-crud':
      return {
        pattern: 'split-org-crud',
        title: `${entity} Split Master-Detail Tree + Table`,
        packages: ['@vebk/ui', '@vebk/ui/utils'],
        filename: `${entity}SplitView.vue`,
        notes: [
          'Combines ProSplitLayout (collapsible/resizable left tree) with ProTable.',
          'Uses listToTree() and filterTree() from @vebk/ui/utils for O(n) tree conversion.',
        ],
        code: `<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElInput, ElTree } from 'element-plus'
import { ProPageLayout, ProSplitLayout, ProTable } from '@vebk/ui'
import type { ProTableColumn } from '@vebk/ui'
import { filterTree, listToTree } from '@vebk/ui/utils'

const keyword = ref('')
const selectedOrgId = ref<string>('root')
const tableRef = ref<InstanceType<typeof ProTable>>()

const flatOrgs = [
  { id: 'root', parentId: null, name: '总部' },
  { id: 'rd', parentId: 'root', name: '技术研发' },
  { id: 'ops', parentId: 'root', name: '业务运营' },
]

const treeData = computed(() => {
  const tree = listToTree(flatOrgs, { idKey: 'id', parentIdKey: 'parentId' })
  return keyword.value ? filterTree(tree, (node) => node.name.includes(keyword.value)) : tree
})

const columns: ProTableColumn[] = [
  { prop: 'name', label: '名称', search: true },
  { prop: 'orgId', label: '所属节点' },
]

const params = computed(() => (selectedOrgId.value === 'root' ? {} : { orgId: selectedOrgId.value }))

async function fetchRows(query: Record<string, any>) {
  return { list: [{ id: 1, name: '${entity} 示例', orgId: query.orgId ?? 'rd' }], total: 1 }
}
</script>

<template>
  <ProPageLayout title="${entity} 树表联动">
    <ProSplitLayout left-title="组织架构" :left-width="240" collapsible resizable>
      <template #left>
        <ElInput v-model="keyword" placeholder="搜索节点" clearable style="margin-bottom: 10px" />
        <ElTree
          :data="treeData"
          node-key="id"
          default-expand-all
          highlight-current
          :props="{ label: 'name', children: 'children' }"
          @node-click="(node: { id: string }) => { selectedOrgId = node.id; tableRef?.reload() }"
        />
      </template>

      <ProTable ref="tableRef" row-key="id" :columns="columns" :request="fetchRows" :params="params" />
    </ProSplitLayout>
  </ProPageLayout>
</template>`,
      }

    case 'step-wizard':
      return {
        pattern: 'step-wizard',
        title: `${entity} Multi-Step Wizard Form`,
        packages: ['@vebk/ui'],
        filename: `${entity}WizardView.vue`,
        notes: [
          'Uses ProStepForm with per-step validation and merged final payload.',
        ],
        code: `<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { ProPageLayout, ProStepForm } from '@vebk/ui'
import type { ProStepFormItem } from '@vebk/ui'

const steps: ProStepFormItem[] = [
  {
    key: 'basic',
    title: '基础信息',
    schemas: [
      { prop: 'name', label: '${entity}名称', required: true },
      { prop: 'owner', label: '负责人', required: true },
    ],
  },
  {
    key: 'config',
    title: '预算与风控',
    schemas: [
      { prop: 'budget', label: '预算金额', valueType: 'number', required: true },
      { prop: 'remark', label: '审批备注', valueType: 'textarea' },
    ],
  },
]

async function handleFinish(values: Record<string, any>) {
  ElMessage.success(\`提交成功：\${values.name}\`)
}
</script>

<template>
  <ProPageLayout title="${entity} 分步审批向导">
    <ProStepForm :steps="steps" :on-finish="handleFinish" />
  </ProPageLayout>
</template>`,
      }

    case 'tab-settings':
      return {
        pattern: 'tab-settings',
        title: `${entity} Multi-Tab Settings Form`,
        packages: ['@vebk/ui'],
        filename: `${entity}SettingsView.vue`,
        notes: [
          'Uses ProTabForm for cross-tab validation with automatic error badges and jump-to-error-tab.',
        ],
        code: `<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { ProPageLayout, ProTabForm } from '@vebk/ui'
import type { ProTabFormItem } from '@vebk/ui'

const tabs: ProTabFormItem[] = [
  {
    name: 'general',
    label: '基础配置',
    schemas: [
      { prop: 'siteName', label: '系统名称', required: true },
      { prop: 'timezone', label: '默认时区', defaultValue: 'Asia/Shanghai' },
    ],
  },
  {
    name: 'security',
    label: '安全策略',
    schemas: [
      { prop: 'sessionTimeout', label: '会话超时(分钟)', valueType: 'number', defaultValue: 30, required: true },
      { prop: 'enableAudit', label: '开启审计日志', valueType: 'switch', defaultValue: true },
    ],
  },
]

async function handleSubmit(values: Record<string, any>) {
  ElMessage.success(\`已保存 \${Object.keys(values).length} 项配置\`)
}
</script>

<template>
  <ProPageLayout title="${entity} 多页签配置">
    <ProTabForm :tabs="tabs" :on-submit="handleSubmit" />
  </ProPageLayout>
</template>`,
      }

    case 'analytics-dashboard':
      return {
        pattern: 'analytics-dashboard',
        title: `${entity} Analytics Dashboard (@vebk/charts)`,
        packages: ['@vebk/ui', '@vebk/charts', 'echarts'],
        filename: `${entity}DashboardView.vue`,
        notes: [
          'Keeps echarts isolated inside @vebk/charts (never imported into @vebk/ui core).',
          'Remember to register setEChartsProvider(echarts) once in main.ts or pass :echarts prop.',
        ],
        code: `<script setup lang="ts">
import { computed } from 'vue'
import * as echarts from 'echarts'
import { ProPageLayout } from '@vebk/ui'
import { ProChart, ProStatCard } from '@vebk/charts'

const trendOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
  yAxis: { type: 'value' },
  series: [{ name: '${entity}', type: 'line', smooth: true, data: [120, 145, 162, 158, 194, 210, 248] }],
}))
</script>

<template>
  <ProPageLayout title="${entity} 经营分析看板">
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 16px">
      <ProStatCard title="总营收" :value="1285400" prefix="¥" :trend="12.4" :sparkline="[80, 92, 104, 118, 128]" />
      <ProStatCard title="活跃租户" :value="1480" suffix="家" :trend="6.8" :sparkline="[1200, 1280, 1360, 1420, 1480]" />
    </div>
    <ProChart title="${entity} 趋势" :option="trendOption" :echarts="echarts" height="320px" />
  </ProPageLayout>
</template>`,
      }

    case 'big-screen-command':
      return {
        pattern: 'big-screen-command',
        title: `${entity} 1920x1080 Big-Screen Command Center (@vebk/screen)`,
        packages: ['@vebk/screen', '@vebk/charts', 'echarts'],
        filename: `${entity}ScreenView.vue`,
        notes: [
          'Uses ScreenRenderer declarative schema with 1920x1080 fit scaling and cyber-dark preset.',
          'Supports live polling / WebSocket via dataSources and demoMode offline fallback.',
        ],
        code: `<script setup lang="ts">
import * as echarts from 'echarts'
import { ScreenRenderer } from '@vebk/screen'
import type { ScreenSchema } from '@vebk/screen'

const schema: ScreenSchema = {
  id: '${lower}-screen',
  title: '${entity} 实时指挥舱',
  subtitle: '1920x1080 企业大屏',
  theme: 'cyber-dark',
  headerVariant: 'tech',
  scaleMode: 'fit',
  designWidth: 1920,
  designHeight: 1080,
  gridColumns: 24,
  gridGap: 14,
  gridRowTemplate: '120px minmax(0, 1fr)',
  nodes: [
    {
      id: 'kpi-1',
      type: 'metric-card',
      grid: { colSpan: 8 },
      props: { title: '实时总额', value: 5286400, prefix: '¥', trend: 15.8, tileMode: true },
    },
    {
      id: 'kpi-2',
      type: 'metric-card',
      grid: { colSpan: 8 },
      props: { title: '在线节点', value: 128, unit: '台', trend: 4.1 },
    },
    {
      id: 'kpi-3',
      type: 'metric-card',
      grid: { colSpan: 8 },
      props: { title: 'SLA 可用性', value: 99.99, unit: '%', decimals: 2, trend: 0.01 },
    },
    {
      id: 'rank-1',
      type: 'rank-bar',
      title: '区域排行',
      grid: { colSpan: 24 },
      props: {
        items: [
          { label: '华东一区', value: 1860, unit: '万' },
          { label: '华南一区', value: 1420, unit: '万' },
          { label: '华北二区', value: 1180, unit: '万' },
        ],
      },
    },
  ],
}
</script>

<template>
  <div style="height: 100vh; background: #060b19">
    <ScreenRenderer :schema="schema" :echarts="echarts" height="100%" />
  </div>
</template>`,
      }

    case 'batch-import':
      return {
        pattern: 'batch-import',
        title: `${entity} Batch CSV/Excel Import Wizard`,
        packages: ['@vebk/ui'],
        filename: `${entity}ImportView.vue`,
        notes: [
          'Uses ProImport 3-step wizard (template download, row validation preview, batch confirm).',
          'Pass custom parseFile adapter to support .xlsx via xlsx/exceljs without bloating @vebk/ui core.',
        ],
        code: `<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { ProImport, ProPageLayout } from '@vebk/ui'
import type { ProImportColumn } from '@vebk/ui'

const columns: ProImportColumn[] = [
  { prop: 'name', label: '名称', required: true, example: '${entity}-A' },
  { prop: 'phone', label: '手机号', type: 'phone', required: true, example: '13800138000' },
  { prop: 'amount', label: '金额', type: 'number', required: true, example: 9800 },
]

async function handleImport(rows: Record<string, any>[]) {
  ElMessage.success(\`成功导入 \${rows.length} 条${entity}数据\`)
}
</script>

<template>
  <ProPageLayout title="${entity} 批量导入">
    <ProImport :columns="columns" :on-import="handleImport" allow-partial-import />
  </ProPageLayout>
</template>`,
      }
  }
}
