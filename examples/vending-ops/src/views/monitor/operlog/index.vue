<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue'
import { ElButton, ElMessage, ElTag } from 'element-plus'
import { Delete, DocumentCopy, Download, View } from '@element-plus/icons-vue'
import { ProDictTag } from '@vebk/ui'
import type {
  ProActionItem,
  ProDescriptionItem,
  ProFormSchema,
  ProTableColumn,
  ProTableExpose,
} from '@vebk/ui'
import { copyToClipboard } from '@vebk/ui/utils'
import {
  cleanOperLogs,
  deleteOperLogs,
  exportOperLogs,
  listOperLogs,
} from '@/api/monitor'
import { useDictStore } from '@/stores/dict'
import type { SysOperLog, SysOperLogQuery } from '@/types/monitor'
import { buildSystemTimeRange } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const dictStore = useDictStore()

const tableRef = ref<ProTableExpose<SysOperLog>>()
const searchModel = ref<Record<string, unknown>>({})
const selectedRows = ref<SysOperLog[]>([])
const detailDrawerOpen = ref(false)
const detailRow = ref<SysOperLog | null>(null)

const OPERATOR_TYPE_LABELS: Record<number, string> = {
  0: '其它终端',
  1: '后台用户',
  2: '手机端用户',
}

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'title',
    label: '系统模块',
    valueType: 'input',
    placeholder: '请输入系统模块名称',
  },
  {
    prop: 'operName',
    label: '操作人员',
    valueType: 'input',
    placeholder: '请输入操作人员账号',
  },
  {
    prop: 'operIp',
    label: '操作地址',
    valueType: 'input',
    placeholder: '请输入操作主机 IP',
  },
  {
    prop: 'businessType',
    label: '操作类型',
    valueType: 'select',
    dictType: 'sys_oper_type',
    placeholder: '请选择操作类型',
  },
  {
    prop: 'status',
    label: '操作状态',
    valueType: 'select',
    dictType: 'sys_common_status',
    placeholder: '请选择操作状态',
  },
  {
    prop: 'operTimeRange',
    label: '操作时间',
    valueType: 'datetimerange',
    colSpan: 2,
    fieldProps: {
      startPlaceholder: '开始时间',
      endPlaceholder: '结束时间',
      valueFormat: 'YYYY-MM-DD HH:mm:ss',
    },
  },
]

const columns: ProTableColumn<SysOperLog>[] = [
  {
    prop: 'operId',
    label: '日志编号',
    width: 96,
    align: 'center',
    sortable: 'custom',
  },
  {
    prop: 'title',
    label: '系统模块',
    minWidth: 130,
  },
  {
    prop: 'businessType',
    label: '操作类型',
    width: 108,
    align: 'center',
    render: ({ row }) =>
      h(ProDictTag, {
        value: String(row.businessType),
        dictType: 'sys_oper_type',
      }),
  },
  {
    prop: 'requestMethod',
    label: '请求方式',
    width: 96,
    align: 'center',
    render: ({ row }) =>
      h(
        ElTag,
        {
          type: resolveMethodTagType(row.requestMethod),
          size: 'small',
          effect: 'plain',
        },
        () => row.requestMethod || '-',
      ),
  },
  {
    prop: 'operName',
    label: '操作人员',
    minWidth: 115,
    sortable: 'custom',
  },
  {
    prop: 'operIp',
    label: '操作地址',
    width: 135,
    copyable: true,
  },
  {
    prop: 'operLocation',
    label: '操作地点',
    minWidth: 120,
  },
  {
    prop: 'status',
    label: '操作状态',
    width: 96,
    align: 'center',
    render: ({ row }) =>
      h(ProDictTag, {
        value: String(row.status),
        dictType: 'sys_common_status',
      }),
  },
  {
    prop: 'costTime',
    label: '消耗时间',
    width: 110,
    align: 'right',
    sortable: 'custom',
    render: ({ row }) =>
      h(
        'span',
        {
          class: [
            'tabular-nums',
            'vo-cost-ms',
            { 'is-slow': Number(row.costTime || 0) >= 1000 },
          ],
        },
        `${row.costTime ?? 0} ms`,
      ),
  },
  {
    prop: 'operTime',
    label: '操作日期',
    width: 175,
    sortable: 'custom',
  },
  {
    key: 'actions',
    label: '操作',
    width: 130,
    fixed: 'right',
    align: 'center',
    valueType: 'action',
    actions: (row) => [
      {
        key: 'detail',
        label: '详细',
        type: 'primary',
        icon: View,
        onClick: () => openDetailDrawer(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        icon: Delete,
        permission: 'monitor:operlog:remove',
        confirm: {
          mode: 'messagebox',
          title: '删除操作日志确认',
          message: `确认要删除操作日志 #${row.operId} (${row.title}) 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteSingle(row),
      },
    ],
  },
]

const detailItems: ProDescriptionItem<SysOperLog>[] = [
  { prop: 'operId', label: '日志编号' },
  { prop: 'title', label: '系统模块' },
  { prop: 'businessType', label: '操作类型', slot: 'detailBusinessType' },
  { prop: 'status', label: '操作状态', slot: 'detailStatus' },
  {
    prop: 'operName',
    label: '操作账号',
    formatter: (_val, data) =>
      data.deptName ? `${data.operName} / ${data.deptName}` : data.operName || '-',
  },
  {
    prop: 'operatorType',
    label: '终端类别',
    formatter: (val) => OPERATOR_TYPE_LABELS[Number(val)] ?? String(val ?? '-'),
  },
  {
    prop: 'operIp',
    label: '操作主机',
    formatter: (_val, data) =>
      data.operLocation ? `${data.operIp} (${data.operLocation})` : data.operIp || '-',
  },
  {
    prop: 'costTime',
    label: '接口耗时',
    formatter: (val) => `${val ?? 0} ms`,
  },
  { prop: 'requestMethod', label: '请求方式' },
  { prop: 'operTime', label: '操作时间' },
  { prop: 'operUrl', label: '请求地址', span: 2, copyable: true },
  { prop: 'method', label: '调用方法', span: 2, copyable: true },
]

const toolbarActions = computed<ProActionItem[]>(() => [
  {
    key: 'batchDelete',
    label: `删除 (${selectedRows.value.length})`,
    type: 'danger',
    icon: Delete,
    permission: 'monitor:operlog:remove',
    disabled: selectedRows.value.length === 0,
    confirm: {
      mode: 'messagebox',
      title: '批量删除确认',
      message: `确认要删除选中的 ${selectedRows.value.length} 条操作日志吗？`,
      type: 'warning',
    },
    onClick: handleBatchDelete,
  },
  {
    key: 'clean',
    label: '清空日志',
    type: 'danger',
    icon: Delete,
    permission: 'monitor:operlog:remove',
    confirm: {
      mode: 'messagebox',
      title: '清空操作日志确认',
      message: '确认要清空全部系统操作日志吗？此操作不可恢复。',
      type: 'warning',
    },
    onClick: handleCleanAll,
  },
  {
    key: 'export',
    label: '导出',
    type: 'default',
    icon: Download,
    permission: 'monitor:operlog:export',
    onClick: handleExport,
  },
])

function resolveMethodTagType(method?: string): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
  const upper = (method || '').toUpperCase()
  if (upper === 'POST') return 'success'
  if (upper === 'PUT') return 'warning'
  if (upper === 'DELETE') return 'danger'
  if (upper === 'GET') return 'info'
  return 'primary'
}

function formatPayloadText(raw?: string): string {
  if (!raw) return ''
  const trimmed = raw.trim()
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      return JSON.stringify(JSON.parse(trimmed), null, 2)
    } catch {
      return raw
    }
  }
  return raw
}

const formattedOperParam = computed(() => formatPayloadText(detailRow.value?.operParam))
const formattedJsonResult = computed(() => formatPayloadText(detailRow.value?.jsonResult))

function buildFilterQuery(raw: Record<string, unknown>): SysOperLogQuery {
  const { operTimeRange, ...rest } = raw
  const query: SysOperLogQuery = {}
  if (typeof rest.title === 'string' && rest.title.trim()) {
    query.title = rest.title.trim()
  }
  if (typeof rest.operName === 'string' && rest.operName.trim()) {
    query.operName = rest.operName.trim()
  }
  if (typeof rest.operIp === 'string' && rest.operIp.trim()) {
    query.operIp = rest.operIp.trim()
  }
  if (rest.businessType !== undefined && rest.businessType !== null && rest.businessType !== '') {
    query.businessType = String(rest.businessType)
  }
  if (rest.status !== undefined && rest.status !== null && rest.status !== '') {
    query.status = String(rest.status)
  }
  const timeRange = buildSystemTimeRange(
    Array.isArray(operTimeRange) ? [operTimeRange[0], operTimeRange[1]] : null,
    { appendDayTime: true },
  )
  if (Object.keys(timeRange).length > 0) {
    query.params = timeRange
  }
  return query
}

const fetchOperLogs = createRuoYiTableRequest<SysOperLog>(
  (params) => listOperLogs(params as SysOperLogQuery),
  (base) => {
    const { pageNum, pageSize, orderByColumn, isAsc, ...filters } = base
    return {
      ...buildFilterQuery(filters),
      ...(pageNum !== undefined ? { pageNum } : {}),
      ...(pageSize !== undefined ? { pageSize } : {}),
      ...(orderByColumn !== undefined ? { orderByColumn } : {}),
      ...(isAsc !== undefined ? { isAsc } : {}),
    }
  },
)

function handleSearch(values: Record<string, unknown>) {
  searchModel.value = { ...values }
  tableRef.value?.clearSelection()
  void tableRef.value?.search({ ...values })
}

function handleReset() {
  searchModel.value = {}
  tableRef.value?.clearSelection()
  void tableRef.value?.reset()
}

function handleSelectionChange(rows: SysOperLog[]) {
  selectedRows.value = rows
}

function openDetailDrawer(row: SysOperLog) {
  detailRow.value = row
  detailDrawerOpen.value = true
}

async function handleDeleteSingle(row: SysOperLog) {
  await deleteOperLogs(row.operId)
  ElMessage.success(`已删除操作日志 #${row.operId}`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleBatchDelete() {
  const ids = selectedRows.value.map((item) => item.operId)
  if (ids.length === 0) return
  await deleteOperLogs(ids)
  ElMessage.success(`已删除 ${ids.length} 条操作日志`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleCleanAll() {
  await cleanOperLogs()
  ElMessage.success('已清空全部操作日志')
  tableRef.value?.clearSelection()
  await tableRef.value?.reload()
}

async function handleExport() {
  await exportOperLogs(buildFilterQuery(searchModel.value))
  ElMessage.success('正在下载操作日志导出文件')
}

async function handleCopyText(text: string, label: string) {
  if (!text) return
  const ok = await copyToClipboard(text)
  if (ok) {
    ElMessage.success(`${label}已复制到剪贴板`)
  }
}

onMounted(() => {
  void Promise.all([
    dictStore.fetchDict('sys_oper_type'),
    dictStore.fetchDict('sys_common_status'),
  ])
})
</script>

<template>
  <ProPageLayout
    title="操作日志"
    subtitle="审计全平台管理操作轨迹、耗时性能、请求载荷与异常详情"
    :card-header="false"
  >
    <div class="vo-monitor-stack">
      <ProSearch
        v-model="searchModel"
        :schemas="searchSchemas"
        :default-collapsed="false"
        :reset-immediate="false"
        @search="handleSearch"
        @reset="handleReset"
      />

      <ProTable
        ref="tableRef"
        :columns="columns"
        :request="fetchOperLogs"
        row-key="operId"
        :search="false"
        selection
        stripe
        border
        @selection-change="handleSelectionChange"
      >
        <template #toolbar-left>
          <ProActionBar
            :actions="toolbarActions"
            mode="button"
            size="default"
            :max-visible="4"
          />
        </template>
      </ProTable>
    </div>

    <ProDrawer
      v-model="detailDrawerOpen"
      title="操作日志详情"
      :subtitle="detailRow ? `日志编号 #${detailRow.operId} | ${detailRow.title}` : ''"
      size="700px"
      :show-footer="false"
      destroy-on-close
    >
      <div v-if="detailRow" class="vo-detail-stack">
        <ProDescriptions
          :data="detailRow"
          :items="detailItems"
          :column="2"
          border
          :card="false"
        >
          <template #detailBusinessType="{ data }">
            <ProDictTag :value="String(data.businessType)" dict-type="sys_oper_type" />
          </template>

          <template #detailStatus="{ data }">
            <ProDictTag :value="String(data.status)" dict-type="sys_common_status" />
          </template>
        </ProDescriptions>

        <div class="vo-payload-panel">
          <div class="vo-payload-head">
            <span>请求参数 (operParam)</span>
            <ElButton
              v-if="formattedOperParam"
              link
              type="primary"
              size="small"
              :icon="DocumentCopy"
              @click="handleCopyText(formattedOperParam, '请求参数')"
            >
              复制
            </ElButton>
          </div>
          <pre class="vo-payload-code"><code>{{ formattedOperParam || '(无请求参数)' }}</code></pre>
        </div>

        <div class="vo-payload-panel">
          <div class="vo-payload-head">
            <span>返回参数 (jsonResult)</span>
            <ElButton
              v-if="formattedJsonResult"
              link
              type="primary"
              size="small"
              :icon="DocumentCopy"
              @click="handleCopyText(formattedJsonResult, '返回参数')"
            >
              复制
            </ElButton>
          </div>
          <pre class="vo-payload-code"><code>{{ formattedJsonResult || '(无返回结果)' }}</code></pre>
        </div>

        <div
          v-if="detailRow.status === 1 || detailRow.errorMsg"
          class="vo-payload-panel is-error"
        >
          <div class="vo-payload-head">
            <span>异常信息 (errorMsg)</span>
            <ElButton
              v-if="detailRow.errorMsg"
              link
              type="danger"
              size="small"
              :icon="DocumentCopy"
              @click="handleCopyText(detailRow.errorMsg, '异常信息')"
            >
              复制
            </ElButton>
          </div>
          <pre class="vo-payload-code is-error"><code>{{ detailRow.errorMsg || '(未记录异常详情)' }}</code></pre>
        </div>
      </div>
    </ProDrawer>
  </ProPageLayout>
</template>

<style scoped>
.vo-monitor-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-detail-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-payload-panel {
  border: 1px solid var(--vo-border);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--vo-surface-bg);
}

.vo-payload-panel.is-error {
  border-color: var(--el-color-danger-light-5);
}

.vo-payload-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 14px;
  border-bottom: 1px solid var(--vo-border);
  background-color: var(--el-fill-color-light);
  font-size: 13px;
  font-weight: 600;
  color: var(--vo-ink);
}

.vo-payload-code {
  margin: 0;
  padding: 12px 14px;
  max-height: 260px;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--vo-ink-secondary);
}

.vo-payload-code.is-error {
  color: var(--el-color-danger);
}
</style>

<style>
.vo-cost-ms {
  font-size: 12px;
  color: var(--vo-ink-secondary);
}

.vo-cost-ms.is-slow {
  color: var(--el-color-warning);
  font-weight: 600;
}
</style>
