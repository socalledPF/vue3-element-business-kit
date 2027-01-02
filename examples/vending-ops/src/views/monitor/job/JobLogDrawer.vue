<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElButton, ElMessage, ElTag } from 'element-plus'
import { Delete, DocumentCopy, Download, View } from '@element-plus/icons-vue'
import type {
  ProActionItem,
  ProDescriptionItem,
  ProFormSchema,
  ProTableColumn,
  ProTableExpose,
} from '@vebk/ui'
import { copyToClipboard } from '@vebk/ui/utils'
import {
  cleanJobLogs,
  deleteJobLogs,
  exportJobLogs,
  getJobLog,
  listJobLogs,
} from '@/api/monitor'
import type { SysJobLog, SysJobLogQuery } from '@/types/monitor'
import { buildSystemTimeRange } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const props = defineProps<{
  modelValue: boolean
  jobName?: string
  jobGroup?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', visible: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val),
})

const tableRef = ref<ProTableExpose<SysJobLog>>()
const searchModel = ref<Record<string, unknown>>({})
const selectedRows = ref<SysJobLog[]>([])
const detailOpen = ref(false)
const detailLoading = ref(false)
const detailRow = ref<SysJobLog | null>(null)

const drawerTitle = computed(() =>
  props.jobName ? `调度日志 - ${props.jobName}` : '定时任务调度日志',
)

const drawerSubtitle = computed(() =>
  props.jobName
    ? '仅展示当前任务的执行记录，可随时清空筛选查看全部日志'
    : '展示全量 Quartz 调度执行日志与异常堆栈',
)

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'jobName',
    label: '任务名称',
    valueType: 'input',
    placeholder: '请输入任务名称',
  },
  {
    prop: 'jobGroup',
    label: '任务组名',
    valueType: 'select',
    dictType: 'sys_job_group',
    placeholder: '请选择任务组名',
  },
  {
    prop: 'status',
    label: '执行状态',
    valueType: 'select',
    dictType: 'sys_common_status',
    placeholder: '请选择执行状态',
  },
  {
    prop: 'dateRange',
    label: '执行时间',
    valueType: 'datetimerange',
    colSpan: 2,
    fieldProps: {
      startPlaceholder: '开始时间',
      endPlaceholder: '结束时间',
      valueFormat: 'YYYY-MM-DD HH:mm:ss',
    },
  },
]

const columns: ProTableColumn<SysJobLog>[] = [
  {
    prop: 'jobLogId',
    label: '日志编号',
    width: 90,
    align: 'center',
  },
  {
    prop: 'jobName',
    label: '任务名称',
    minWidth: 140,
  },
  {
    prop: 'jobGroup',
    label: '任务组名',
    width: 110,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_job_group',
  },
  {
    prop: 'invokeTarget',
    label: '调用目标字符串',
    minWidth: 190,
  },
  {
    prop: 'jobMessage',
    label: '日志信息',
    minWidth: 210,
  },
  {
    prop: 'status',
    label: '执行状态',
    width: 96,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_common_status',
  },
  {
    prop: 'createTime',
    label: '执行时间',
    width: 175,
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
        permission: 'monitor:job:query',
        onClick: () => openLogDetail(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        icon: Delete,
        permission: 'monitor:job:remove',
        confirm: {
          mode: 'messagebox',
          title: '删除日志确认',
          message: `确认要删除调度日志 #${row.jobLogId} 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteSingle(row),
      },
    ],
  },
]

const detailItems: ProDescriptionItem<SysJobLog>[] = [
  { prop: 'jobLogId', label: '日志序号' },
  { prop: 'jobName', label: '任务名称' },
  { prop: 'jobGroup', label: '任务分组', valueType: 'dict', dictType: 'sys_job_group' },
  { prop: 'status', label: '执行状态', valueType: 'dict', dictType: 'sys_common_status' },
  { prop: 'createTime', label: '执行时间' },
  {
    prop: 'startTime',
    label: '耗时窗口',
    formatter: (_val, data) =>
      data.startTime || data.endTime ? `${data.startTime || '-'} ~ ${data.endTime || '-'}` : '-',
  },
  { prop: 'invokeTarget', label: '调用方法', span: 2, copyable: true },
  { prop: 'jobMessage', label: '日志信息', span: 2 },
]

const toolbarActions = computed<ProActionItem[]>(() => [
  {
    key: 'batchDelete',
    label: `删除 (${selectedRows.value.length})`,
    type: 'danger',
    icon: Delete,
    permission: 'monitor:job:remove',
    disabled: selectedRows.value.length === 0,
    confirm: {
      mode: 'messagebox',
      title: '批量删除确认',
      message: `确认要删除选中的 ${selectedRows.value.length} 条调度日志吗？`,
      type: 'warning',
    },
    onClick: handleBatchDelete,
  },
  {
    key: 'clean',
    label: '清空日志',
    type: 'danger',
    icon: Delete,
    permission: 'monitor:job:remove',
    confirm: {
      mode: 'messagebox',
      title: '清空调度日志确认',
      message: '确认要清空全部定时任务调度日志吗？此操作不可恢复。',
      type: 'warning',
    },
    onClick: handleCleanAll,
  },
  {
    key: 'export',
    label: '导出',
    type: 'default',
    icon: Download,
    permission: 'monitor:job:export',
    onClick: handleExport,
  },
])

function mapSearchToQuery(raw: Record<string, unknown>): SysJobLogQuery {
  const { dateRange, ...rest } = raw
  const query: SysJobLogQuery = {}
  if (typeof rest.jobName === 'string' && rest.jobName.trim()) {
    query.jobName = rest.jobName.trim()
  }
  if (typeof rest.jobGroup === 'string' && rest.jobGroup.trim()) {
    query.jobGroup = rest.jobGroup.trim()
  }
  if (typeof rest.status === 'string' && rest.status.trim()) {
    query.status = rest.status.trim()
  }
  if (typeof rest.invokeTarget === 'string' && rest.invokeTarget.trim()) {
    query.invokeTarget = rest.invokeTarget.trim()
  }
  const timeRange = buildSystemTimeRange(
    Array.isArray(dateRange) ? [dateRange[0], dateRange[1]] : null,
    { appendDayTime: true },
  )
  if (Object.keys(timeRange).length > 0) {
    query.params = timeRange
  }
  return query
}

const fetchJobLogs = createRuoYiTableRequest<SysJobLog>(
  (params) => listJobLogs(params as SysJobLogQuery),
  (base) => {
    const { pageNum, pageSize, orderByColumn, isAsc, ...filters } = base
    return {
      ...mapSearchToQuery(filters),
      ...(pageNum !== undefined ? { pageNum } : {}),
      ...(pageSize !== undefined ? { pageSize } : {}),
      ...(orderByColumn !== undefined ? { orderByColumn } : {}),
      ...(isAsc !== undefined ? { isAsc } : {}),
    }
  },
)

watch(visible, (isOpen) => {
  if (!isOpen) {
    selectedRows.value = []
    return
  }
  const initialFilters: Record<string, unknown> = {}
  if (props.jobName) initialFilters.jobName = props.jobName
  if (props.jobGroup) initialFilters.jobGroup = props.jobGroup
  searchModel.value = initialFilters
})

watch(tableRef, (inst) => {
  if (!inst || !visible.value) return
  inst.clearSelection()
  void inst.search({ ...searchModel.value })
})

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

function handleSelectionChange(rows: SysJobLog[]) {
  selectedRows.value = rows
}

async function openLogDetail(row: SysJobLog) {
  detailRow.value = row
  detailOpen.value = true
  detailLoading.value = true
  try {
    const res = await getJobLog(row.jobLogId)
    if (res.data) {
      detailRow.value = res.data
    }
  } finally {
    detailLoading.value = false
  }
}

async function handleDeleteSingle(row: SysJobLog) {
  await deleteJobLogs(row.jobLogId)
  ElMessage.success(`已删除调度日志 #${row.jobLogId}`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleBatchDelete() {
  const ids = selectedRows.value.map((item) => item.jobLogId)
  if (ids.length === 0) return
  await deleteJobLogs(ids)
  ElMessage.success(`已删除 ${ids.length} 条调度日志`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleCleanAll() {
  await cleanJobLogs()
  ElMessage.success('已清空全部调度日志')
  tableRef.value?.clearSelection()
  await tableRef.value?.reload()
}

async function handleExport() {
  await exportJobLogs(mapSearchToQuery(searchModel.value))
  ElMessage.success('正在下载调度日志导出文件')
}

async function handleCopyException() {
  const text = detailRow.value?.exceptionInfo || ''
  if (!text) return
  const ok = await copyToClipboard(text)
  if (ok) {
    ElMessage.success('异常堆栈已复制到剪贴板')
  }
}
</script>

<template>
  <ProDrawer
    v-model="visible"
    :title="drawerTitle"
    :subtitle="drawerSubtitle"
    size="78%"
    :show-footer="false"
    destroy-on-close
  >
    <div class="vo-job-log-stack">
      <ProSearch
        v-model="searchModel"
        :schemas="searchSchemas"
        :columns="3"
        :default-collapsed="false"
        :reset-immediate="false"
        :card="false"
        @search="handleSearch"
        @reset="handleReset"
      />

      <ProTable
        ref="tableRef"
        :columns="columns"
        :request="fetchJobLogs"
        :immediate="false"
        row-key="jobLogId"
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

    <ProDialog
      v-model="detailOpen"
      title="调度日志详情"
      :subtitle="detailRow ? `日志编号 #${detailRow.jobLogId}` : ''"
      width="720px"
      :show-footer="false"
      destroy-on-close
    >
      <div v-loading="detailLoading" class="vo-log-detail-stack">
        <ProDescriptions
          v-if="detailRow"
          :data="detailRow"
          :items="detailItems"
          :column="2"
          border
          :card="false"
        />

        <div v-if="detailRow" class="vo-exception-panel">
          <div class="vo-exception-head">
            <div class="vo-exception-title">
              <span>异常信息</span>
              <ElTag
                size="small"
                :type="detailRow.exceptionInfo ? 'danger' : 'success'"
                effect="plain"
              >
                {{ detailRow.exceptionInfo ? '存在异常堆栈' : '无异常' }}
              </ElTag>
            </div>
            <ElButton
              v-if="detailRow.exceptionInfo"
              link
              type="primary"
              size="small"
              :icon="DocumentCopy"
              @click="handleCopyException"
            >
              复制堆栈
            </ElButton>
          </div>
          <pre
            class="vo-exception-code"
            :class="{ 'is-error': Boolean(detailRow.exceptionInfo) }"
          ><code>{{ detailRow.exceptionInfo || '本次调度正常完成，未产生异常信息。' }}</code></pre>
        </div>
      </div>
    </ProDialog>
  </ProDrawer>
</template>

<style scoped>
.vo-job-log-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vo-log-detail-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-exception-panel {
  border: 1px solid var(--vo-border);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--vo-surface-bg);
}

.vo-exception-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--vo-border);
  background-color: var(--el-fill-color-light);
}

.vo-exception-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--vo-ink);
}

.vo-exception-code {
  margin: 0;
  padding: 12px 14px;
  max-height: 300px;
  overflow: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--vo-ink-secondary);
}

.vo-exception-code.is-error {
  color: var(--el-color-danger);
}
</style>
