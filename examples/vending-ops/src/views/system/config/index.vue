<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Download, Plus, Refresh } from '@element-plus/icons-vue'
import { useProDialog } from '@vebk/ui'
import type {
  ProActionItem,
  ProFormSchema,
  ProTable,
  ProTableColumn,
} from '@vebk/ui'
import {
  createConfig,
  deleteConfigs,
  exportConfigs,
  getConfig,
  listConfigs,
  refreshConfigCache,
  updateConfig,
} from '@/api/system'
import type { SysConfig, SysConfigForm, SysConfigQuery } from '@/types/system'
import { buildSystemTimeRange } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const dialog = useProDialog()
const tableRef = ref<InstanceType<typeof ProTable>>()

const exporting = ref(false)
const refreshingCache = ref(false)

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'configName',
    label: '参数名称',
    valueType: 'input',
    placeholder: '请输入参数名称',
  },
  {
    prop: 'configKey',
    label: '参数键名',
    valueType: 'input',
    placeholder: '请输入参数键名',
  },
  {
    prop: 'configType',
    label: '系统内置',
    valueType: 'select',
    dictType: 'sys_yes_no',
    placeholder: '全部',
  },
  {
    prop: 'createTime',
    label: '创建时间',
    valueType: 'daterange',
    colSpan: 2,
    fieldProps: {
      startPlaceholder: '开始日期',
      endPlaceholder: '结束日期',
      valueFormat: 'YYYY-MM-DD',
      format: 'YYYY-MM-DD',
    },
  },
]

function mapConfigQuery(raw: Record<string, unknown>): Record<string, unknown> {
  const { createTime, ...rest } = raw
  const query: Record<string, unknown> = { ...rest }
  const timeParams = buildSystemTimeRange(
    createTime as [unknown, unknown] | { begin?: unknown; end?: unknown } | undefined,
  )
  if (Object.keys(timeParams).length > 0) {
    query.params = timeParams
  }
  return query
}

const tableRequest = createRuoYiTableRequest<SysConfig>(
  (params) => listConfigs(params as SysConfigQuery),
  mapConfigQuery,
)

const columns: ProTableColumn<SysConfig>[] = [
  {
    prop: 'configId',
    label: '参数主键',
    width: 92,
    align: 'center',
  },
  {
    prop: 'configName',
    label: '参数名称',
    minWidth: 168,
  },
  {
    prop: 'configKey',
    label: '参数键名',
    minWidth: 190,
    copyable: true,
  },
  {
    prop: 'configValue',
    label: '参数键值',
    minWidth: 140,
    copyable: true,
  },
  {
    prop: 'configType',
    label: '系统内置',
    width: 100,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_yes_no',
  },
  {
    prop: 'remark',
    label: '备注',
    minWidth: 180,
  },
  {
    prop: 'createTime',
    label: '创建时间',
    width: 168,
  },
  {
    key: 'action',
    label: '操作',
    valueType: 'action',
    width: 156,
    fixed: 'right',
    actions: (row): ProActionItem<SysConfig>[] => [
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:config:edit',
        onClick: () => openConfigDialog(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:config:remove',
        confirm: {
          mode: 'messagebox',
          title: '确认删除参数',
          message: `确定要删除参数 "${row.configName}" (${row.configKey}) 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteConfigs([row.configId]),
      },
    ],
  },
]

const configFormSchemas: ProFormSchema[] = [
  {
    prop: 'configName',
    label: '参数名称',
    valueType: 'input',
    required: true,
    fieldProps: { maxlength: 100, showWordLimit: true },
  },
  {
    prop: 'configKey',
    label: '参数键名',
    valueType: 'input',
    required: true,
    fieldProps: { maxlength: 100, showWordLimit: true },
  },
  {
    prop: 'configValue',
    label: '参数键值',
    valueType: 'input',
    required: true,
    fieldProps: { maxlength: 500 },
  },
  {
    prop: 'configType',
    label: '系统内置',
    valueType: 'radio',
    dictType: 'sys_yes_no',
  },
  {
    prop: 'remark',
    label: '备注说明',
    valueType: 'textarea',
    fieldProps: { rows: 3, maxlength: 500, showWordLimit: true },
  },
]

async function openConfigDialog(row?: SysConfig) {
  const isEdit = Boolean(row)
  let detail: SysConfig | undefined = row

  if (isEdit && row) {
    try {
      const res = await getConfig(row.configId)
      detail = res.data ?? row
    } catch {
      return
    }
  }

  const initialValues: Record<string, unknown> = isEdit && detail
    ? {
        configId: detail.configId,
        configName: detail.configName,
        configKey: detail.configKey,
        configValue: detail.configValue,
        configType: detail.configType ?? 'Y',
        remark: detail.remark ?? '',
      }
    : {
        configName: '',
        configKey: '',
        configValue: '',
        configType: 'Y',
        remark: '',
      }

  await dialog.open({
    title: isEdit ? `编辑参数: ${detail?.configName}` : '新增参数',
    width: '540px',
    formSchemas: configFormSchemas,
    initialValues,
    formProps: { labelWidth: '88px' },
    onConfirm: async (values) => {
      if (!values) return false
      const payload: SysConfigForm = {
        configId: isEdit && detail ? detail.configId : undefined,
        configName: String(values.configName ?? '').trim(),
        configKey: String(values.configKey ?? '').trim(),
        configValue: String(values.configValue ?? '').trim(),
        configType: (values.configType as 'Y' | 'N') ?? 'Y',
        remark: String(values.remark ?? ''),
      }
      try {
        if (isEdit) {
          await updateConfig(payload)
          ElMessage.success('参数更新成功')
        } else {
          await createConfig(payload)
          ElMessage.success('参数创建成功')
        }
        void tableRef.value?.reload()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleDeleteConfigs(ids: number[]) {
  if (ids.length === 0) return
  await deleteConfigs(ids)
  ElMessage.success(`已删除 ${ids.length} 条参数记录`)
  tableRef.value?.clearSelection()
  void tableRef.value?.reload()
}

async function handleBatchDelete(rows: SysConfig[]) {
  if (rows.length === 0) return
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${rows.length} 条系统参数吗？`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await handleDeleteConfigs(rows.map((r) => r.configId))
}

async function handleRefreshCache() {
  if (refreshingCache.value) return
  refreshingCache.value = true
  try {
    await refreshConfigCache()
    ElMessage.success('系统参数缓存刷新成功')
  } finally {
    refreshingCache.value = false
  }
}

async function handleExport() {
  if (exporting.value) return
  exporting.value = true
  try {
    const raw = tableRef.value?.getSearchParams() ?? {}
    await exportConfigs(mapConfigQuery(raw) as SysConfigQuery)
    ElMessage.success('参数配置导出成功')
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <ProPageLayout
    title="参数设置"
    subtitle="管理系统全局键值对参数、内置标记与 Redis 运行时缓存刷新"
    :card-header="false"
  >
    <ProTable
      ref="tableRef"
      :columns="columns"
      :request="tableRequest"
      row-key="configId"
      :search="true"
      :search-schemas="searchSchemas"
      :search-props="{ defaultCollapsed: false, columns: 3, labelWidth: '76px' }"
      selection
      border
      persistence-key="vending-ops:system-config"
    >
      <template #toolbar-left>
        <div class="vo-toolbar-group">
          <ElButton
            v-permission="'system:config:add'"
            type="primary"
            :icon="Plus"
            @click="openConfigDialog()"
          >
            新增参数
          </ElButton>
          <ElButton
            v-permission="'system:config:remove'"
            type="warning"
            plain
            :icon="Refresh"
            :loading="refreshingCache"
            @click="handleRefreshCache"
          >
            刷新缓存
          </ElButton>
          <ElButton
            v-permission="'system:config:export'"
            :icon="Download"
            :loading="exporting"
            @click="handleExport"
          >
            导出
          </ElButton>
        </div>
      </template>

      <template #selection-actions="{ rows }">
        <ElButton
          v-permission="'system:config:remove'"
          type="danger"
          size="small"
          :icon="Delete"
          @click="handleBatchDelete(rows as SysConfig[])"
        >
          批量删除
        </ElButton>
      </template>
    </ProTable>
  </ProPageLayout>
</template>

<style scoped>
.vo-toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
