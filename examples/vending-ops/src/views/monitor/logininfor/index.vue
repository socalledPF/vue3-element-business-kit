<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Delete, Download, Unlock } from '@element-plus/icons-vue'
import { ProDictTag } from '@vebk/ui'
import type {
  ProActionItem,
  ProFormSchema,
  ProTableColumn,
  ProTableExpose,
} from '@vebk/ui'
import {
  cleanLogininfors,
  deleteLogininfors,
  exportLogininfors,
  listLogininfors,
  unlockLoginUser,
} from '@/api/monitor'
import { useDictStore } from '@/stores/dict'
import type { SysLogininfor, SysLogininforQuery } from '@/types/monitor'
import { buildSystemTimeRange } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const dictStore = useDictStore()

const tableRef = ref<ProTableExpose<SysLogininfor>>()
const searchModel = ref<Record<string, unknown>>({})
const selectedRows = ref<SysLogininfor[]>([])

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'userName',
    label: '用户名称',
    valueType: 'input',
    placeholder: '请输入登录用户名称',
  },
  {
    prop: 'ipaddr',
    label: '登录地址',
    valueType: 'input',
    placeholder: '请输入登录主机 IP',
  },
  {
    prop: 'status',
    label: '登录状态',
    valueType: 'select',
    dictType: 'sys_common_status',
    placeholder: '请选择登录状态',
  },
  {
    prop: 'loginTimeRange',
    label: '登录时间',
    valueType: 'datetimerange',
    colSpan: 2,
    fieldProps: {
      startPlaceholder: '开始时间',
      endPlaceholder: '结束时间',
      valueFormat: 'YYYY-MM-DD HH:mm:ss',
    },
  },
]

const columns: ProTableColumn<SysLogininfor>[] = [
  {
    prop: 'infoId',
    label: '访问编号',
    width: 96,
    align: 'center',
    sortable: 'custom',
  },
  {
    prop: 'userName',
    label: '用户名称',
    minWidth: 120,
    sortable: 'custom',
  },
  {
    prop: 'ipaddr',
    label: '登录地址',
    width: 138,
    copyable: true,
  },
  {
    prop: 'loginLocation',
    label: '登录地点',
    minWidth: 130,
  },
  {
    prop: 'browser',
    label: '浏览器',
    minWidth: 120,
  },
  {
    prop: 'os',
    label: '操作系统',
    minWidth: 120,
  },
  {
    prop: 'status',
    label: '登录状态',
    width: 100,
    align: 'center',
    render: ({ row }) =>
      h(ProDictTag, {
        value: row.status,
        dictType: 'sys_common_status',
      }),
  },
  {
    prop: 'msg',
    label: '描述信息',
    minWidth: 180,
  },
  {
    prop: 'loginTime',
    label: '访问时间',
    width: 175,
    sortable: 'custom',
  },
  {
    key: 'actions',
    label: '操作',
    width: 135,
    fixed: 'right',
    align: 'center',
    valueType: 'action',
    actions: (row) => [
      {
        key: 'unlock',
        label: '解锁',
        type: 'warning',
        icon: Unlock,
        permission: 'monitor:logininfor:unlock',
        confirm: {
          mode: 'messagebox',
          title: '账号解锁确认',
          message: `确认要解除用户 "${row.userName}" 的登录密码重试锁定状态吗？`,
          type: 'warning',
        },
        onClick: () => handleUnlockUser(row.userName),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        icon: Delete,
        permission: 'monitor:logininfor:remove',
        confirm: {
          mode: 'messagebox',
          title: '删除登录日志确认',
          message: `确认要删除登录日志 #${row.infoId} 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteSingle(row),
      },
    ],
  },
]

const singleSelectedUser = computed(() =>
  selectedRows.value.length === 1 ? selectedRows.value[0].userName : '',
)

const toolbarActions = computed<ProActionItem[]>(() => [
  {
    key: 'unlockSelected',
    label: '解锁账号',
    type: 'warning',
    icon: Unlock,
    permission: 'monitor:logininfor:unlock',
    disabled: selectedRows.value.length !== 1,
    tooltip:
      selectedRows.value.length !== 1
        ? '请勾选单条登录日志以解锁对应账号'
        : `解锁账号 ${singleSelectedUser.value}`,
    confirm: {
      mode: 'messagebox',
      title: '账号解锁确认',
      message: `确认要解锁用户 "${singleSelectedUser.value}" 的登录锁定状态吗？`,
      type: 'warning',
    },
    onClick: async () => {
      if (!singleSelectedUser.value) return
      await handleUnlockUser(singleSelectedUser.value)
    },
  },
  {
    key: 'batchDelete',
    label: `删除 (${selectedRows.value.length})`,
    type: 'danger',
    icon: Delete,
    permission: 'monitor:logininfor:remove',
    disabled: selectedRows.value.length === 0,
    confirm: {
      mode: 'messagebox',
      title: '批量删除确认',
      message: `确认要删除选中的 ${selectedRows.value.length} 条登录日志吗？`,
      type: 'warning',
    },
    onClick: handleBatchDelete,
  },
  {
    key: 'clean',
    label: '清空日志',
    type: 'danger',
    icon: Delete,
    permission: 'monitor:logininfor:remove',
    confirm: {
      mode: 'messagebox',
      title: '清空登录日志确认',
      message: '确认要清空全部系统登录日志吗？此操作不可恢复。',
      type: 'warning',
    },
    onClick: handleCleanAll,
  },
  {
    key: 'export',
    label: '导出',
    type: 'default',
    icon: Download,
    permission: 'monitor:logininfor:export',
    onClick: handleExport,
  },
])

function buildFilterQuery(raw: Record<string, unknown>): SysLogininforQuery {
  const { loginTimeRange, ...rest } = raw
  const query: SysLogininforQuery = {}
  if (typeof rest.userName === 'string' && rest.userName.trim()) {
    query.userName = rest.userName.trim()
  }
  if (typeof rest.ipaddr === 'string' && rest.ipaddr.trim()) {
    query.ipaddr = rest.ipaddr.trim()
  }
  if (typeof rest.status === 'string' && rest.status.trim()) {
    query.status = rest.status.trim()
  }
  const timeRange = buildSystemTimeRange(
    Array.isArray(loginTimeRange) ? [loginTimeRange[0], loginTimeRange[1]] : null,
    { appendDayTime: true },
  )
  if (Object.keys(timeRange).length > 0) {
    query.params = timeRange
  }
  return query
}

const fetchLogininfors = createRuoYiTableRequest<SysLogininfor>(
  (params) => listLogininfors(params as SysLogininforQuery),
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

function handleSelectionChange(rows: SysLogininfor[]) {
  selectedRows.value = rows
}

async function handleUnlockUser(userName: string) {
  await unlockLoginUser(userName)
  ElMessage.success(`账号 "${userName}" 已解除登录锁定`)
  tableRef.value?.clearSelection()
}

async function handleDeleteSingle(row: SysLogininfor) {
  await deleteLogininfors(row.infoId)
  ElMessage.success(`已删除登录日志 #${row.infoId}`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleBatchDelete() {
  const ids = selectedRows.value.map((item) => item.infoId)
  if (ids.length === 0) return
  await deleteLogininfors(ids)
  ElMessage.success(`已删除 ${ids.length} 条登录日志`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleCleanAll() {
  await cleanLogininfors()
  ElMessage.success('已清空全部登录日志')
  tableRef.value?.clearSelection()
  await tableRef.value?.reload()
}

async function handleExport() {
  await exportLogininfors(buildFilterQuery(searchModel.value))
  ElMessage.success('正在下载登录日志导出文件')
}

onMounted(() => {
  void dictStore.fetchDict('sys_common_status')
})
</script>

<template>
  <ProPageLayout
    title="登录日志"
    subtitle="追踪账号登录状态、终端环境指纹，并对密码错误锁定的账号执行一键解锁"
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
        :request="fetchLogininfors"
        row-key="infoId"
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
  </ProPageLayout>
</template>

<style scoped>
.vo-monitor-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
</style>
