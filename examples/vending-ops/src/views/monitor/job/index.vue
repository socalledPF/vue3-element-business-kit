<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue'
import { ElButton, ElMessage, ElMessageBox, ElSwitch, ElTag } from 'element-plus'
import {
  Delete,
  Download,
  Edit,
  Plus,
  Tickets,
  VideoPlay,
  View,
} from '@element-plus/icons-vue'
import type {
  ProActionItem,
  ProDescriptionItem,
  ProFormExpose,
  ProFormSchema,
  ProTableColumn,
  ProTableExpose,
} from '@vebk/ui'
import {
  changeJobStatus,
  createJob,
  deleteJobs,
  exportJobs,
  getJob,
  listJobs,
  runJobOnce,
  updateJob,
} from '@/api/monitor'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import type { SysJob, SysJobForm, SysJobQuery } from '@/types/monitor'
import { createRuoYiTableRequest } from '@/utils/table'
import JobLogDrawer from './JobLogDrawer.vue'

const authStore = useAuthStore()
const dictStore = useDictStore()

const tableRef = ref<ProTableExpose<SysJob>>()
const jobFormRef = ref<ProFormExpose>()
const searchModel = ref<Record<string, unknown>>({})
const selectedRows = ref<SysJob[]>([])
const statusSwitching = reactive<Record<number, boolean>>({})

const formDialogOpen = ref(false)
const formSubmitting = ref(false)
const editingJobId = ref<number | null>(null)
const jobFormModel = ref<Record<string, unknown>>(createEmptyJobForm())

const detailDrawerOpen = ref(false)
const detailLoading = ref(false)
const detailJob = ref<SysJob | null>(null)

const logDrawerOpen = ref(false)
const logFilterJobName = ref('')
const logFilterJobGroup = ref('')

const canChangeStatus = computed(() => authStore.can('monitor:job:changeStatus'))

const MISFIRE_LABELS: Record<string, string> = {
  '0': '默认策略',
  '1': '立即执行',
  '2': '执行一次',
  '3': '放弃执行',
}

const CONCURRENT_LABELS: Record<string, string> = {
  '0': '允许并发',
  '1': '禁止并发',
}

const CRON_PRESETS = [
  { label: '每 10 秒', expr: '0/10 * * * * ?' },
  { label: '每 5 分钟', expr: '0 0/5 * * * ?' },
  { label: '每小时整点', expr: '0 0 * * * ?' },
  { label: '每日凌晨 2 点', expr: '0 0 2 * * ?' },
]

function createEmptyJobForm(): Record<string, unknown> {
  return {
    jobName: '',
    jobGroup: 'DEFAULT',
    invokeTarget: '',
    cronExpression: '',
    misfirePolicy: '1',
    concurrent: '1',
    status: '1',
    remark: '',
  }
}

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
    label: '任务状态',
    valueType: 'select',
    dictType: 'sys_job_status',
    placeholder: '请选择任务状态',
  },
]

const jobFormSchemas: ProFormSchema[] = [
  {
    prop: 'jobName',
    label: '任务名称',
    valueType: 'input',
    required: true,
    placeholder: '请输入任务名称',
    fieldProps: { maxlength: 64, showWordLimit: true },
    rules: [
      { required: true, message: '请输入任务名称', trigger: 'blur' },
      { max: 64, message: '任务名称不能超过 64 个字符', trigger: 'blur' },
    ],
  },
  {
    prop: 'jobGroup',
    label: '任务分组',
    valueType: 'select',
    dictType: 'sys_job_group',
    required: true,
    placeholder: '请选择任务分组',
    rules: [{ required: true, message: '请选择任务分组', trigger: 'change' }],
  },
  {
    prop: 'invokeTarget',
    label: '调用方法',
    valueType: 'input',
    colSpan: 24,
    required: true,
    tooltip: 'Bean 调用示例: ryTask.ryParams(\'ry\') | Class 调用示例: com.ruoyi.quartz.task.RyTask.ryNoParams',
    placeholder: '请输入白名单 Bean 或类方法调用字符串',
    fieldProps: { maxlength: 500 },
    rules: [
      { required: true, message: '请输入调用目标字符串', trigger: 'blur' },
      { max: 500, message: '调用目标不能超过 500 个字符', trigger: 'blur' },
    ],
  },
  {
    prop: 'cronExpression',
    label: 'Cron 表达式',
    valueType: 'input',
    colSpan: 24,
    required: true,
    placeholder: '请输入 Quartz Cron 表达式，例如 0/10 * * * * ?',
    fieldProps: { maxlength: 255 },
    rules: [
      { required: true, message: '请输入 Cron 执行表达式', trigger: 'blur' },
      { max: 255, message: 'Cron 表达式不能超过 255 个字符', trigger: 'blur' },
    ],
  },
  {
    prop: 'misfirePolicy',
    label: '执行策略',
    valueType: 'radio',
    colSpan: 24,
    options: [
      { label: '立即执行', value: '1' },
      { label: '执行一次', value: '2' },
      { label: '放弃执行', value: '3' },
    ],
  },
  {
    prop: 'concurrent',
    label: '是否并发',
    valueType: 'radio',
    options: [
      { label: '允许', value: '0' },
      { label: '禁止', value: '1' },
    ],
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'radio',
    dictType: 'sys_job_status',
  },
  {
    prop: 'remark',
    label: '备注说明',
    valueType: 'textarea',
    colSpan: 24,
    placeholder: '请输入任务备注（选填）',
    fieldProps: { rows: 2, maxlength: 500, showWordLimit: true },
  },
]

const columns: ProTableColumn<SysJob>[] = [
  {
    prop: 'jobId',
    label: '任务编号',
    width: 90,
    align: 'center',
  },
  {
    prop: 'jobName',
    label: '任务名称',
    minWidth: 160,
  },
  {
    prop: 'jobGroup',
    label: '任务组名',
    width: 115,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_job_group',
  },
  {
    prop: 'invokeTarget',
    label: '调用目标字符串',
    minWidth: 210,
    copyable: true,
  },
  {
    prop: 'cronExpression',
    label: 'Cron 执行表达式',
    minWidth: 160,
    copyable: true,
  },
  {
    prop: 'nextValidTime',
    label: '下次执行时间',
    width: 178,
    render: ({ row }) =>
      h('span', { class: 'tabular-nums vo-next-time' }, row.nextValidTime || '-'),
  },
  {
    prop: 'status',
    label: '状态',
    width: 96,
    align: 'center',
    render: ({ row }) =>
      h(ElSwitch, {
        modelValue: row.status ?? '1',
        activeValue: '0',
        inactiveValue: '1',
        loading: Boolean(statusSwitching[row.jobId]),
        disabled: !canChangeStatus.value || Boolean(statusSwitching[row.jobId]),
        onChange: (val: string | number | boolean) => {
          void handleStatusChange(row, String(val) as '0' | '1')
        },
      }),
  },
  {
    key: 'actions',
    label: '操作',
    width: 240,
    fixed: 'right',
    align: 'center',
    valueType: 'action',
    actionMaxVisible: 3,
    actions: (row) => [
      {
        key: 'edit',
        label: '修改',
        type: 'primary',
        icon: Edit,
        permission: 'monitor:job:edit',
        onClick: () => openEditDialog(row),
      },
      {
        key: 'run',
        label: '执行一次',
        type: 'success',
        icon: VideoPlay,
        permission: 'monitor:job:changeStatus',
        confirm: {
          mode: 'messagebox',
          title: '立即执行确认',
          message: `确认要立即执行一次定时任务 "${row.jobName}" 吗？`,
          type: 'warning',
        },
        onClick: () => handleRunOnce(row),
      },
      {
        key: 'detail',
        label: '详情',
        type: 'info',
        icon: View,
        permission: 'monitor:job:query',
        onClick: () => openDetailDrawer(row),
      },
      {
        key: 'log',
        label: '调度日志',
        type: 'primary',
        icon: Tickets,
        permission: 'monitor:job:list',
        onClick: () => openJobLogs(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        icon: Delete,
        permission: 'monitor:job:remove',
        confirm: {
          mode: 'messagebox',
          title: '删除任务确认',
          message: `确认要删除定时任务 "${row.jobName}" (编号 #${row.jobId}) 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteSingle(row),
      },
    ],
  },
]

const detailItems: ProDescriptionItem<SysJob>[] = [
  { prop: 'jobId', label: '任务编号' },
  { prop: 'jobName', label: '任务名称' },
  { prop: 'jobGroup', label: '任务分组', valueType: 'dict', dictType: 'sys_job_group' },
  { prop: 'status', label: '任务状态', valueType: 'dict', dictType: 'sys_job_status' },
  { prop: 'cronExpression', label: 'Cron 表达式', copyable: true },
  { prop: 'nextValidTime', label: '下次执行时间' },
  {
    prop: 'misfirePolicy',
    label: '执行策略',
    formatter: (val) => MISFIRE_LABELS[String(val ?? '0')] || String(val ?? '-'),
  },
  {
    prop: 'concurrent',
    label: '是否并发',
    formatter: (val) => CONCURRENT_LABELS[String(val ?? '1')] || String(val ?? '-'),
  },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateTime', label: '更新时间' },
  { prop: 'invokeTarget', label: '调用目标字符串', span: 2, copyable: true },
  { prop: 'remark', label: '备注说明', span: 2 },
]

const toolbarActions = computed<ProActionItem[]>(() => [
  {
    key: 'create',
    label: '新增任务',
    type: 'primary',
    icon: Plus,
    permission: 'monitor:job:add',
    onClick: openCreateDialog,
  },
  {
    key: 'batchDelete',
    label: `批量删除 (${selectedRows.value.length})`,
    type: 'danger',
    icon: Delete,
    permission: 'monitor:job:remove',
    disabled: selectedRows.value.length === 0,
    confirm: {
      mode: 'messagebox',
      title: '批量删除确认',
      message: `确认要删除选中的 ${selectedRows.value.length} 个定时任务吗？`,
      type: 'warning',
    },
    onClick: handleBatchDelete,
  },
  {
    key: 'export',
    label: '导出',
    type: 'default',
    icon: Download,
    permission: 'monitor:job:export',
    onClick: handleExport,
  },
  {
    key: 'logs',
    label: '调度日志',
    type: 'info',
    icon: Tickets,
    permission: 'monitor:job:list',
    onClick: () => openJobLogs(),
  },
])

function buildFilterQuery(raw: Record<string, unknown>): SysJobQuery {
  const query: SysJobQuery = {}
  if (typeof raw.jobName === 'string' && raw.jobName.trim()) {
    query.jobName = raw.jobName.trim()
  }
  if (typeof raw.jobGroup === 'string' && raw.jobGroup.trim()) {
    query.jobGroup = raw.jobGroup.trim()
  }
  if (typeof raw.status === 'string' && raw.status.trim()) {
    query.status = raw.status.trim()
  }
  return query
}

const fetchJobs = createRuoYiTableRequest<SysJob>(
  (params) => listJobs(params as SysJobQuery),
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

function handleSelectionChange(rows: SysJob[]) {
  selectedRows.value = rows
}

function openCreateDialog() {
  editingJobId.value = null
  jobFormModel.value = createEmptyJobForm()
  formDialogOpen.value = true
}

async function openEditDialog(row: SysJob) {
  editingJobId.value = row.jobId
  const res = await getJob(row.jobId)
  const detail = res.data ?? row
  jobFormModel.value = {
    jobId: detail.jobId,
    jobName: detail.jobName || '',
    jobGroup: detail.jobGroup || 'DEFAULT',
    invokeTarget: detail.invokeTarget || '',
    cronExpression: detail.cronExpression || '',
    misfirePolicy: detail.misfirePolicy ?? '1',
    concurrent: detail.concurrent ?? '1',
    status: detail.status ?? '1',
    remark: detail.remark || '',
  }
  formDialogOpen.value = true
}

function applyCronPreset(expr: string) {
  jobFormModel.value = {
    ...jobFormModel.value,
    cronExpression: expr,
  }
  jobFormRef.value?.setFieldsValue({ cronExpression: expr })
}

async function handleSubmitJob() {
  if (!jobFormRef.value || formSubmitting.value) return
  const valid = await jobFormRef.value.validate().catch(() => false)
  if (!valid) return

  const values = jobFormRef.value.getFieldsValue(true) as SysJobForm
  formSubmitting.value = true
  try {
    if (editingJobId.value !== null) {
      await updateJob({ ...values, jobId: editingJobId.value })
      ElMessage.success('定时任务已更新')
    } else {
      await createJob(values)
      ElMessage.success('定时任务已创建')
    }
    formDialogOpen.value = false
    await tableRef.value?.refresh()
  } finally {
    formSubmitting.value = false
  }
}

async function handleStatusChange(row: SysJob, nextStatus: '0' | '1') {
  if (!canChangeStatus.value || statusSwitching[row.jobId]) return
  const actionLabel = nextStatus === '0' ? '启用' : '暂停'
  try {
    await ElMessageBox.confirm(
      `确认要${actionLabel}定时任务 "${row.jobName}" 吗？`,
      '状态切换确认',
      {
        type: 'warning',
        confirmButtonText: '确认',
        cancelButtonText: '取消',
      },
    )
  } catch {
    return
  }

  statusSwitching[row.jobId] = true
  try {
    await changeJobStatus(row.jobId, nextStatus)
    row.status = nextStatus
    ElMessage.success(`已${actionLabel}任务 "${row.jobName}"`)
    await tableRef.value?.refresh()
  } finally {
    statusSwitching[row.jobId] = false
  }
}

async function handleRunOnce(row: SysJob) {
  await runJobOnce(row.jobId, row.jobGroup)
  ElMessage.success(`已触发执行任务 "${row.jobName}"`)
}

async function openDetailDrawer(row: SysJob) {
  detailJob.value = row
  detailDrawerOpen.value = true
  detailLoading.value = true
  try {
    const res = await getJob(row.jobId)
    if (res.data) {
      detailJob.value = res.data
    }
  } finally {
    detailLoading.value = false
  }
}

function openJobLogs(row?: SysJob) {
  logFilterJobName.value = row?.jobName ?? ''
  logFilterJobGroup.value = row?.jobGroup ?? ''
  logDrawerOpen.value = true
}

function openLogsFromDetail() {
  if (!detailJob.value) return
  const target = detailJob.value
  detailDrawerOpen.value = false
  openJobLogs(target)
}

async function handleDeleteSingle(row: SysJob) {
  await deleteJobs(row.jobId)
  ElMessage.success(`已删除任务 "${row.jobName}"`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleBatchDelete() {
  const ids = selectedRows.value.map((item) => item.jobId)
  if (ids.length === 0) return
  await deleteJobs(ids)
  ElMessage.success(`已删除 ${ids.length} 个定时任务`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleExport() {
  await exportJobs(buildFilterQuery(searchModel.value))
  ElMessage.success('正在下载定时任务导出文件')
}

onMounted(() => {
  void Promise.all([
    dictStore.fetchDict('sys_job_group'),
    dictStore.fetchDict('sys_job_status'),
    dictStore.fetchDict('sys_common_status'),
  ])
})
</script>

<template>
  <ProPageLayout
    title="定时任务调度"
    subtitle="管理后台 Quartz 定时任务、Cron 调度表达式、启停控制与历史调度日志"
    :card-header="false"
  >
    <template #extra>
      <ElButton
        v-permission="'monitor:job:list'"
        :icon="Tickets"
        @click="openJobLogs()"
      >
        查看全部调度日志
      </ElButton>
    </template>

    <div class="vo-monitor-stack">
      <ProSearch
        v-model="searchModel"
        :schemas="searchSchemas"
        :reset-immediate="false"
        @search="handleSearch"
        @reset="handleReset"
      />

      <ProTable
        ref="tableRef"
        :columns="columns"
        :request="fetchJobs"
        row-key="jobId"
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
            :max-visible="5"
          />
        </template>
      </ProTable>
    </div>

    <ProDialog
      v-model="formDialogOpen"
      :title="editingJobId !== null ? '修改定时任务' : '新增定时任务'"
      width="680px"
      :confirm-loading="formSubmitting"
      destroy-on-close
      @confirm="handleSubmitJob"
    >
      <ProForm
        ref="jobFormRef"
        v-model="jobFormModel"
        :schemas="jobFormSchemas"
        :columns="2"
        label-width="112px"
        :show-footer="false"
      />

      <div class="vo-cron-helper">
        <span class="vo-cron-helper-label">常用 Cron 快捷填入:</span>
        <ElTag
          v-for="preset in CRON_PRESETS"
          :key="preset.expr"
          size="small"
          effect="plain"
          class="vo-cron-tag"
          @click="applyCronPreset(preset.expr)"
        >
          {{ preset.label }} ({{ preset.expr }})
        </ElTag>
      </div>
    </ProDialog>

    <ProDrawer
      v-model="detailDrawerOpen"
      title="定时任务详情"
      :subtitle="detailJob ? `${detailJob.jobName} (#${detailJob.jobId})` : ''"
      size="640px"
      :show-footer="false"
      destroy-on-close
    >
      <div v-loading="detailLoading" class="vo-detail-wrap">
        <ProDescriptions
          v-if="detailJob"
          :data="detailJob"
          :items="detailItems"
          :column="2"
          border
          :card="false"
        />
        <div v-if="detailJob" class="vo-detail-actions">
          <ElButton
            v-permission="'monitor:job:list'"
            type="primary"
            :icon="Tickets"
            @click="openLogsFromDetail"
          >
            查看此任务调度日志
          </ElButton>
        </div>
      </div>
    </ProDrawer>

    <JobLogDrawer
      v-model="logDrawerOpen"
      :job-name="logFilterJobName"
      :job-group="logFilterJobGroup"
    />
  </ProPageLayout>
</template>

<style scoped>
.vo-monitor-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-cron-helper {
  margin-top: 4px;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px dashed var(--vo-border);
  background-color: var(--el-fill-color-light);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vo-cron-helper-label {
  font-size: 12px;
  color: var(--vo-ink-secondary);
}

.vo-cron-tag {
  cursor: pointer;
}

.vo-detail-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vo-detail-actions {
  display: flex;
  justify-content: flex-end;
}
</style>

<style>
.vo-next-time {
  font-size: 12px;
  color: var(--vo-ink-secondary);
}
</style>
