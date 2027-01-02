<script setup lang="ts">
import { h, nextTick, ref } from 'vue'
import {
  ElButton,
  ElEmpty,
  ElMessage,
  ElMessageBox,
  ElTag,
} from 'element-plus'
import { Delete, Download, Plus, Refresh } from '@element-plus/icons-vue'
import { clearDictCache, ProDictTag, useProDialog } from '@vebk/ui'
import type {
  DictTagType,
  ProActionItem,
  ProFormOption,
  ProFormSchema,
  ProTable,
  ProTableColumn,
  VebkDictItem,
} from '@vebk/ui'
import {
  createDictData,
  createDictType,
  deleteDictData,
  deleteDictTypes,
  exportDictData,
  exportDictTypes,
  getDictData,
  getDictType,
  listDictData,
  listDictTypes,
  refreshDictCache,
  updateDictData,
  updateDictType,
} from '@/api/system'
import { useDictStore } from '@/stores/dict'
import type {
  SysDictData,
  SysDictDataForm,
  SysDictDataQuery,
  SysDictType,
  SysDictTypeForm,
  SysDictTypeQuery,
} from '@/types/system'
import { buildSystemTimeRange } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const dialog = useProDialog()
const dictStore = useDictStore()

const typeTableRef = ref<InstanceType<typeof ProTable>>()
const dataTableRef = ref<InstanceType<typeof ProTable>>()

const selectedDictType = ref<SysDictType | null>(null)
const refreshingCache = ref(false)
const exportingTypes = ref(false)
const exportingData = ref(false)

const LIST_CLASS_OPTIONS: ProFormOption[] = [
  { label: '默认 (default)', value: 'default' },
  { label: '主要 (primary)', value: 'primary' },
  { label: '成功 (success)', value: 'success' },
  { label: '信息 (info)', value: 'info' },
  { label: '警告 (warning)', value: 'warning' },
  { label: '危险 (danger)', value: 'danger' },
]

const VALID_TAG_TYPES = new Set<DictTagType>(['primary', 'success', 'info', 'warning', 'danger'])

function mapListClassToTagType(listClass?: string): DictTagType {
  if (!listClass || listClass === 'default') return 'info'
  return VALID_TAG_TYPES.has(listClass as DictTagType) ? (listClass as DictTagType) : 'info'
}

function toPreviewDictOption(label: string, value: string, listClass?: string): VebkDictItem {
  return {
    label: label || '示例标签',
    value: value || 'preview',
    tagType: mapListClassToTagType(listClass),
  }
}

// ---------- Left Pane: SysDictType ----------
const typeSearchSchemas: ProFormSchema[] = [
  {
    prop: 'dictName',
    label: '名称',
    valueType: 'input',
    placeholder: '字典名称',
  },
  {
    prop: 'dictType',
    label: '类型',
    valueType: 'input',
    placeholder: '字典类型编码',
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'select',
    dictType: 'sys_normal_disable',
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

function mapDictTypeQuery(raw: Record<string, unknown>): Record<string, unknown> {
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

const dictTypeRequest = createRuoYiTableRequest<SysDictType>(
  (params) => listDictTypes(params as SysDictTypeQuery),
  mapDictTypeQuery,
)

const dictTypeColumns: ProTableColumn<SysDictType>[] = [
  {
    prop: 'dictName',
    label: '字典名称',
    minWidth: 120,
  },
  {
    prop: 'dictType',
    label: '字典类型',
    minWidth: 145,
    render: ({ row }) =>
      h(
        ElTag,
        {
          size: 'small',
          type: selectedDictType.value?.dictType === row.dictType ? 'primary' : 'info',
          effect: selectedDictType.value?.dictType === row.dictType ? 'dark' : 'plain',
          style: 'cursor: pointer;',
          onClick: () => selectDictTypeRow(row),
        },
        () => row.dictType,
      ),
  },
  {
    prop: 'status',
    label: '状态',
    width: 78,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_normal_disable',
  },
  {
    key: 'action',
    label: '操作',
    valueType: 'action',
    width: 112,
    fixed: 'right',
    actions: (row): ProActionItem<SysDictType>[] => [
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:dict:edit',
        onClick: () => openDictTypeDialog(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:dict:remove',
        confirm: {
          mode: 'messagebox',
          title: '确认删除字典类型',
          message: `确定要删除字典类型 "${row.dictName}" (${row.dictType}) 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteDictTypes([row.dictId]),
      },
    ],
  },
]

function selectDictTypeRow(row: SysDictType | null) {
  if (!row) {
    selectedDictType.value = null
    return
  }
  const hadSelection = selectedDictType.value !== null
  const changed = selectedDictType.value?.dictType !== row.dictType
  selectedDictType.value = row
  if (hadSelection && changed) {
    void nextTick(() => {
      dataTableRef.value?.clearSelection()
      void dataTableRef.value?.reload()
    })
  }
}

function handleDictTypeLoaded(rows: SysDictType[]) {
  if (rows.length === 0) {
    selectedDictType.value = null
    return
  }
  const matched = selectedDictType.value
    ? rows.find((item) => item.dictType === selectedDictType.value?.dictType)
    : undefined
  if (matched) {
    selectedDictType.value = matched
    return
  }
  selectDictTypeRow(rows[0])
}

const dictTypeTableProps = {
  highlightCurrentRow: true,
  onRowClick: (row: SysDictType) => {
    selectDictTypeRow(row)
  },
}

const dictTypeFormSchemas: ProFormSchema[] = [
  {
    prop: 'dictName',
    label: '字典名称',
    valueType: 'input',
    required: true,
    fieldProps: { maxlength: 100, showWordLimit: true },
  },
  {
    prop: 'dictType',
    label: '字典类型',
    valueType: 'input',
    required: true,
    placeholder: '小写字母开头，仅含小写字母/数字/下划线',
    fieldProps: { maxlength: 100 },
    rules: [
      {
        pattern: /^[a-z][a-z0-9_]*$/,
        message: '字典类型须以小写字母开头，且只能包含小写字母、数字和下划线',
        trigger: 'blur',
      },
    ],
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'radio',
    dictType: 'sys_normal_disable',
  },
  {
    prop: 'remark',
    label: '备注',
    valueType: 'textarea',
    fieldProps: { rows: 3, maxlength: 500, showWordLimit: true },
  },
]

async function openDictTypeDialog(row?: SysDictType) {
  const isEdit = Boolean(row)
  let detail: SysDictType | undefined = row

  if (isEdit && row) {
    try {
      const res = await getDictType(row.dictId)
      detail = res.data ?? row
    } catch {
      return
    }
  }

  const initialValues: Record<string, unknown> = isEdit && detail
    ? {
        dictId: detail.dictId,
        dictName: detail.dictName,
        dictType: detail.dictType,
        status: detail.status ?? '0',
        remark: detail.remark ?? '',
      }
    : {
        dictName: '',
        dictType: '',
        status: '0',
        remark: '',
      }

  await dialog.open({
    title: isEdit ? `编辑字典类型: ${detail?.dictName}` : '新增字典类型',
    width: '520px',
    formSchemas: dictTypeFormSchemas,
    initialValues,
    formProps: { labelWidth: '88px' },
    onConfirm: async (values) => {
      if (!values) return false
      const payload: SysDictTypeForm = {
        dictId: isEdit && detail ? detail.dictId : undefined,
        dictName: String(values.dictName ?? '').trim(),
        dictType: String(values.dictType ?? '').trim(),
        status: (values.status as '0' | '1') ?? '0',
        remark: String(values.remark ?? ''),
      }
      try {
        if (isEdit) {
          await updateDictType(payload)
          ElMessage.success('字典类型更新成功')
        } else {
          await createDictType(payload)
          ElMessage.success('字典类型创建成功')
        }
        dictStore.invalidateDict(payload.dictType)
        clearDictCache(payload.dictType)
        void typeTableRef.value?.reload()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleDeleteDictTypes(ids: number[]) {
  if (ids.length === 0) return
  await deleteDictTypes(ids)
  dictStore.invalidateDict()
  clearDictCache()
  ElMessage.success(`已删除 ${ids.length} 条字典类型`)
  typeTableRef.value?.clearSelection()
  void typeTableRef.value?.reload()
}

async function handleBatchDeleteTypes(rows: SysDictType[]) {
  if (rows.length === 0) return
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${rows.length} 个字典类型吗？`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await handleDeleteDictTypes(rows.map((r) => r.dictId))
}

async function handleRefreshCache() {
  if (refreshingCache.value) return
  refreshingCache.value = true
  try {
    await refreshDictCache()
    dictStore.invalidateDict()
    clearDictCache()
    ElMessage.success('后端字典缓存与前端字典缓存已同步刷新')
  } finally {
    refreshingCache.value = false
  }
}

async function handleExportTypes() {
  if (exportingTypes.value) return
  exportingTypes.value = true
  try {
    const raw = typeTableRef.value?.getSearchParams() ?? {}
    await exportDictTypes(mapDictTypeQuery(raw) as SysDictTypeQuery)
    ElMessage.success('字典类型导出成功')
  } finally {
    exportingTypes.value = false
  }
}

// ---------- Right Pane: SysDictData ----------
const dataSearchSchemas: ProFormSchema[] = [
  {
    prop: 'dictLabel',
    label: '字典标签',
    valueType: 'input',
    placeholder: '请输入字典标签',
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'select',
    dictType: 'sys_normal_disable',
    placeholder: '全部',
  },
]

const dictDataRequest = createRuoYiTableRequest<SysDictData>(
  (params) => listDictData(params as SysDictDataQuery),
  (raw) => ({
    ...raw,
    dictType: selectedDictType.value?.dictType,
  }),
)

const dictDataColumns: ProTableColumn<SysDictData>[] = [
  {
    prop: 'dictCode',
    label: '编码',
    width: 78,
    align: 'center',
  },
  {
    prop: 'dictLabel',
    label: '字典标签 (样式预览)',
    minWidth: 150,
    render: ({ row }) =>
      h(ProDictTag, {
        value: row.dictValue,
        options: [toPreviewDictOption(row.dictLabel, row.dictValue, row.listClass)],
      }),
  },
  {
    prop: 'dictValue',
    label: '字典键值',
    minWidth: 112,
    copyable: true,
  },
  {
    prop: 'dictSort',
    label: '排序',
    width: 74,
    align: 'center',
  },
  {
    prop: 'listClass',
    label: '回显样式',
    width: 98,
    align: 'center',
    render: ({ row }) =>
      h('span', { class: 'vo-code-text' }, row.listClass || 'default'),
  },
  {
    prop: 'status',
    label: '状态',
    width: 86,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_normal_disable',
  },
  {
    prop: 'remark',
    label: '备注',
    minWidth: 130,
  },
  {
    key: 'action',
    label: '操作',
    valueType: 'action',
    width: 126,
    fixed: 'right',
    actions: (row): ProActionItem<SysDictData>[] => [
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:dict:edit',
        onClick: () => openDictDataDialog(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:dict:remove',
        confirm: {
          mode: 'messagebox',
          title: '确认删除字典项',
          message: `确定要删除字典项 "${row.dictLabel}" (${row.dictValue}) 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteDictData([row.dictCode]),
      },
    ],
  },
]

const dictDataFormSchemas: ProFormSchema[] = [
  {
    prop: 'dictType',
    label: '字典类型',
    valueType: 'input',
    disabled: true,
    colSpan: 12,
  },
  {
    prop: 'dictSort',
    label: '显示排序',
    valueType: 'number',
    required: true,
    colSpan: 12,
    fieldProps: { min: 0, max: 9999 },
  },
  {
    prop: 'dictLabel',
    label: '数据标签',
    valueType: 'input',
    required: true,
    colSpan: 12,
    fieldProps: { maxlength: 100 },
  },
  {
    prop: 'dictValue',
    label: '数据键值',
    valueType: 'input',
    required: true,
    colSpan: 12,
    fieldProps: { maxlength: 100 },
  },
  {
    prop: 'listClass',
    label: '回显样式',
    valueType: 'select',
    colSpan: 12,
    options: LIST_CLASS_OPTIONS,
  },
  {
    prop: '_preview',
    label: '标签预览',
    valueType: 'custom',
    colSpan: 12,
    render: ({ model }) =>
      h('div', { style: 'display: inline-flex; align-items: center; gap: 10px; min-height: 32px;' }, [
        h(ProDictTag, {
          value: String(model.dictValue || 'preview'),
          options: [
            toPreviewDictOption(
              String(model.dictLabel || '示例标签'),
              String(model.dictValue || 'preview'),
              String(model.listClass || 'default'),
            ),
          ],
        }),
        h(ProDictTag, {
          value: String(model.dictValue || 'preview'),
          mode: 'dot',
          options: [
            toPreviewDictOption(
              String(model.dictLabel || '示例标签'),
              String(model.dictValue || 'preview'),
              String(model.listClass || 'default'),
            ),
          ],
        }),
      ]),
  },
  {
    prop: 'cssClass',
    label: '样式属性',
    valueType: 'input',
    colSpan: 12,
    placeholder: '可选自定义 CSS 类名',
  },
  {
    prop: 'isDefault',
    label: '系统默认',
    valueType: 'radio',
    colSpan: 12,
    options: [
      { label: '是', value: 'Y' },
      { label: '否', value: 'N' },
    ],
  },
  {
    prop: 'status',
    label: '状态',
    valueType: 'radio',
    dictType: 'sys_normal_disable',
    colSpan: 24,
  },
  {
    prop: 'remark',
    label: '备注说明',
    valueType: 'textarea',
    colSpan: 24,
    fieldProps: { rows: 3, maxlength: 500, showWordLimit: true },
  },
]

async function openDictDataDialog(row?: SysDictData) {
  const currentType = selectedDictType.value?.dictType
  if (!currentType) {
    ElMessage.warning('请先在左侧选择一个字典类型')
    return
  }

  const isEdit = Boolean(row)
  let detail: SysDictData | undefined = row

  if (isEdit && row) {
    try {
      const res = await getDictData(row.dictCode)
      detail = res.data ?? row
    } catch {
      return
    }
  }

  const initialValues: Record<string, unknown> = isEdit && detail
    ? {
        dictCode: detail.dictCode,
        dictType: detail.dictType || currentType,
        dictLabel: detail.dictLabel,
        dictValue: detail.dictValue,
        dictSort: detail.dictSort ?? 0,
        listClass: detail.listClass || 'default',
        cssClass: detail.cssClass ?? '',
        isDefault: detail.isDefault ?? 'N',
        status: detail.status ?? '0',
        remark: detail.remark ?? '',
      }
    : {
        dictType: currentType,
        dictLabel: '',
        dictValue: '',
        dictSort: 0,
        listClass: 'primary',
        cssClass: '',
        isDefault: 'N',
        status: '0',
        remark: '',
      }

  await dialog.open({
    title: isEdit ? `编辑字典项: ${detail?.dictLabel}` : `新增字典项 (${currentType})`,
    width: '600px',
    formSchemas: dictDataFormSchemas,
    initialValues,
    formProps: { columns: 2, labelWidth: '88px' },
    onConfirm: async (values) => {
      if (!values) return false
      const payload: SysDictDataForm = {
        dictCode: isEdit && detail ? detail.dictCode : undefined,
        dictType: currentType,
        dictLabel: String(values.dictLabel ?? '').trim(),
        dictValue: String(values.dictValue ?? '').trim(),
        dictSort: Number(values.dictSort ?? 0),
        listClass: String(values.listClass || 'default'),
        cssClass: String(values.cssClass ?? '').trim(),
        isDefault: (values.isDefault as 'Y' | 'N') ?? 'N',
        status: (values.status as '0' | '1') ?? '0',
        remark: String(values.remark ?? ''),
      }
      try {
        if (isEdit) {
          await updateDictData(payload)
          ElMessage.success('字典项更新成功')
        } else {
          await createDictData(payload)
          ElMessage.success('字典项创建成功')
        }
        dictStore.invalidateDict(currentType)
        clearDictCache(currentType)
        void dataTableRef.value?.reload()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleDeleteDictData(codes: number[]) {
  if (codes.length === 0) return
  await deleteDictData(codes)
  if (selectedDictType.value?.dictType) {
    dictStore.invalidateDict(selectedDictType.value.dictType)
    clearDictCache(selectedDictType.value.dictType)
  }
  ElMessage.success(`已删除 ${codes.length} 条字典项`)
  dataTableRef.value?.clearSelection()
  void dataTableRef.value?.reload()
}

async function handleBatchDeleteData(rows: SysDictData[]) {
  if (rows.length === 0) return
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${rows.length} 条字典项吗？`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await handleDeleteDictData(rows.map((r) => r.dictCode))
}

async function handleExportData() {
  if (!selectedDictType.value || exportingData.value) return
  exportingData.value = true
  try {
    const raw = dataTableRef.value?.getSearchParams() ?? {}
    await exportDictData({
      ...(raw as SysDictDataQuery),
      dictType: selectedDictType.value.dictType,
    })
    ElMessage.success('字典数据导出成功')
  } finally {
    exportingData.value = false
  }
}
</script>

<template>
  <ProPageLayout
    title="字典管理"
    subtitle="双栏联动维护字典类型与字典项数据，支持实时回显样式预览与前后端缓存同步刷新"
    :card-header="false"
  >
    <ProSplitLayout
      left-title="字典类型"
      :left-width="500"
      :min-left-width="380"
      :max-left-width="720"
    >
      <template #left-extra>
        <ElButton
          v-permission="'system:dict:remove'"
          link
          type="warning"
          size="small"
          :icon="Refresh"
          :loading="refreshingCache"
          @click="handleRefreshCache"
        >
          刷新缓存
        </ElButton>
      </template>

      <template #left>
        <ProTable
          ref="typeTableRef"
          :columns="dictTypeColumns"
          :request="dictTypeRequest"
          row-key="dictId"
          :search="true"
          :search-schemas="typeSearchSchemas"
          :search-props="{
            defaultCollapsed: true,
            columns: 2,
            minColumnWidth: 200,
            labelWidth: '68px',
            card: false,
          }"
          :card="false"
          :toolbar="{ refresh: true, density: false, columnSetting: false, fullscreen: false }"
          :table-props="dictTypeTableProps"
          selection
          border
          @load-success="handleDictTypeLoaded"
        >
          <template #toolbar-left>
            <div class="vo-toolbar-group">
              <ElButton
                v-permission="'system:dict:add'"
                type="primary"
                size="small"
                :icon="Plus"
                @click="openDictTypeDialog()"
              >
                新增类型
              </ElButton>
              <ElButton
                v-permission="'system:dict:export'"
                size="small"
                :icon="Download"
                :loading="exportingTypes"
                @click="handleExportTypes"
              >
                导出
              </ElButton>
            </div>
          </template>

          <template #selection-actions="{ rows }">
            <ElButton
              v-permission="'system:dict:remove'"
              type="danger"
              size="small"
              :icon="Delete"
              @click="handleBatchDeleteTypes(rows as SysDictType[])"
            >
              批量删除
            </ElButton>
          </template>
        </ProTable>
      </template>

      <div class="vo-dict-right">
        <div class="vo-dict-banner">
          <div class="vo-dict-banner-left">
            <span class="vo-dict-banner-title">字典项数据</span>
            <template v-if="selectedDictType">
              <ElTag type="primary" effect="light">{{ selectedDictType.dictName }}</ElTag>
              <ElTag type="info" effect="plain">{{ selectedDictType.dictType }}</ElTag>
            </template>
            <span v-else class="vo-dict-banner-muted">请在左侧点击选择一个字典类型</span>
          </div>
        </div>

        <ProTable
          v-if="selectedDictType"
          ref="dataTableRef"
          :columns="dictDataColumns"
          :request="dictDataRequest"
          row-key="dictCode"
          :search="true"
          :search-schemas="dataSearchSchemas"
          :search-props="{ defaultCollapsed: false, columns: 3, labelWidth: '72px' }"
          selection
          border
          persistence-key="vending-ops:system-dict-data"
        >
          <template #toolbar-left>
            <div class="vo-toolbar-group">
              <ElButton
                v-permission="'system:dict:add'"
                type="primary"
                :icon="Plus"
                @click="openDictDataDialog()"
              >
                新增字典项
              </ElButton>
              <ElButton
                v-permission="'system:dict:export'"
                :icon="Download"
                :loading="exportingData"
                @click="handleExportData"
              >
                导出数据
              </ElButton>
            </div>
          </template>

          <template #selection-actions="{ rows }">
            <ElButton
              v-permission="'system:dict:remove'"
              type="danger"
              size="small"
              :icon="Delete"
              @click="handleBatchDeleteData(rows as SysDictData[])"
            >
              批量删除
            </ElButton>
          </template>
        </ProTable>

        <div v-else class="vo-dict-empty">
          <ElEmpty description="请从左侧列表选择字典类型查看并管理其字典项" />
        </div>
      </div>
    </ProSplitLayout>
  </ProPageLayout>
</template>

<style scoped>
.vo-toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vo-dict-right {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vo-dict-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-radius: 8px;
  border: 1px solid var(--vo-border);
  background-color: var(--vo-surface-bg);
}

.vo-dict-banner-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vo-dict-banner-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--vo-ink);
}

.vo-dict-banner-muted {
  font-size: 13px;
  color: var(--vo-ink-muted);
}

.vo-dict-empty {
  padding: 48px 16px;
  border-radius: 8px;
  border: 1px solid var(--vo-border);
  background-color: var(--vo-surface-bg);
}
</style>

<style>
.vo-code-text {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  color: var(--vo-ink-secondary);
}
</style>
