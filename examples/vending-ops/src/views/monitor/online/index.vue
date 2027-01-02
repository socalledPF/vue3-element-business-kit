<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage, ElTag } from 'element-plus'
import { SwitchButton } from '@element-plus/icons-vue'
import type {
  ProActionItem,
  ProFormSchema,
  ProTableColumn,
  ProTableExpose,
} from '@vebk/ui'
import { formatDate } from '@vebk/ui/utils'
import { forceLogout, listOnlineUsers } from '@/api/monitor'
import type { OnlineUserQuery, SysUserOnline } from '@/types/monitor'

const tableRef = ref<ProTableExpose<SysUserOnline>>()
const searchModel = ref<Record<string, unknown>>({})
const selectedRows = ref<SysUserOnline[]>([])
const onlineTotal = ref(0)
const tableLoading = ref(false)

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'ipaddr',
    label: '登录地址',
    valueType: 'input',
    placeholder: '请输入登录 IP 地址',
  },
  {
    prop: 'userName',
    label: '用户名称',
    valueType: 'input',
    placeholder: '请输入用户名称',
  },
]

const columns: ProTableColumn<SysUserOnline>[] = [
  {
    type: 'index',
    label: '序号',
    width: 64,
    align: 'center',
  },
  {
    prop: 'tokenId',
    label: '会话编号',
    minWidth: 190,
    copyable: true,
    showOverflowTooltip: true,
  },
  {
    prop: 'userName',
    label: '用户名称',
    minWidth: 120,
  },
  {
    prop: 'deptName',
    label: '所属部门',
    minWidth: 130,
  },
  {
    prop: 'ipaddr',
    label: '登录地址',
    minWidth: 135,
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
    prop: 'loginTime',
    label: '登录时间',
    width: 178,
    formatter: (row) => formatDate(row.loginTime, 'YYYY-MM-DD HH:mm:ss', '-'),
  },
  {
    key: 'actions',
    label: '操作',
    width: 100,
    fixed: 'right',
    align: 'center',
    valueType: 'action',
    actions: (row) => [
      {
        key: 'forceLogout',
        label: '强退',
        type: 'danger',
        icon: SwitchButton,
        permission: 'monitor:online:forceLogout',
        confirm: {
          mode: 'messagebox',
          title: '强制下线确认',
          message: `确认要强退在线用户 "${row.userName}" (登录 IP: ${row.ipaddr || '-'}) 吗？`,
          type: 'warning',
        },
        onClick: () => handleForceLogout(row),
      },
    ],
  },
]

const toolbarActions = computed<ProActionItem[]>(() => [
  {
    key: 'batchForceLogout',
    label: `批量强退 (${selectedRows.value.length})`,
    type: 'danger',
    icon: SwitchButton,
    permission: 'monitor:online:forceLogout',
    disabled: selectedRows.value.length === 0,
    confirm: {
      mode: 'messagebox',
      title: '批量强制下线确认',
      message: `确认要强制下线选中的 ${selectedRows.value.length} 个在线会话吗？`,
      type: 'warning',
    },
    onClick: handleBatchForceLogout,
  },
])

function buildOnlineQuery(rawParams: Record<string, unknown>): OnlineUserQuery {
  const query: OnlineUserQuery = {}
  const ipaddr = typeof rawParams.ipaddr === 'string' ? rawParams.ipaddr.trim() : ''
  const userName = typeof rawParams.userName === 'string' ? rawParams.userName.trim() : ''
  if (ipaddr) query.ipaddr = ipaddr
  if (userName) query.userName = userName
  return query
}

/**
 * `/monitor/online/list` returns all active Redis sessions without server pagination;
 * slice cleanly on the client while preserving the true server `total`.
 */
async function fetchOnlineUsers(rawParams: Record<string, unknown>) {
  tableLoading.value = true
  try {
    const pageNum = Math.max(1, Number(rawParams.pageNum ?? rawParams.page ?? 1) || 1)
    const pageSize = Math.max(1, Number(rawParams.pageSize ?? 10) || 10)
    const query = buildOnlineQuery(rawParams)
    const res = await listOnlineUsers(query)
    const allRows = Array.isArray(res.rows) ? res.rows : []
    const total =
      typeof res.total === 'number' && Number.isFinite(res.total) ? res.total : allRows.length
    const maxPage = Math.max(1, Math.ceil(allRows.length / pageSize))
    const safePage = Math.min(pageNum, maxPage)
    const start = (safePage - 1) * pageSize
    const pagedRows = allRows.slice(start, start + pageSize)
    return {
      list: pagedRows,
      data: pagedRows,
      total,
    }
  } finally {
    tableLoading.value = false
  }
}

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

function handleSelectionChange(rows: SysUserOnline[]) {
  selectedRows.value = rows
}

function handleLoadSuccess(_list: SysUserOnline[], total: number) {
  onlineTotal.value = total
}

async function handleForceLogout(row: SysUserOnline) {
  await forceLogout(row.tokenId)
  ElMessage.success(`已强退用户 "${row.userName}"`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function handleBatchForceLogout() {
  const targets = [...selectedRows.value]
  if (targets.length === 0) return
  for (const row of targets) {
    await forceLogout(row.tokenId)
  }
  ElMessage.success(`已强制下线 ${targets.length} 个在线会话`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}
</script>

<template>
  <ProPageLayout
    title="在线用户监控"
    subtitle="实时检索当前活跃的 Redis 登录会话，支持按 IP 与账号筛选及安全强退"
    :card-header="false"
  >
    <div class="vo-monitor-stack">
      <ProSearch
        v-model="searchModel"
        :schemas="searchSchemas"
        :loading="tableLoading"
        :reset-immediate="false"
        @search="handleSearch"
        @reset="handleReset"
      />

      <ProTable
        ref="tableRef"
        :columns="columns"
        :request="fetchOnlineUsers"
        row-key="tokenId"
        :search="false"
        :pagination="{ currentPage: 1, pageSize: 10, pageSizes: [10, 20, 50, 100] }"
        selection
        stripe
        border
        @selection-change="handleSelectionChange"
        @load-success="handleLoadSuccess"
      >
        <template #toolbar-left>
          <div class="vo-toolbar-group">
            <ProActionBar
              :actions="toolbarActions"
              mode="button"
              size="default"
              :max-visible="3"
            />
            <ElTag type="success" effect="plain" class="tabular-nums">
              当前在线会话 {{ onlineTotal }} 个
            </ElTag>
          </div>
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

.vo-toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
</style>
