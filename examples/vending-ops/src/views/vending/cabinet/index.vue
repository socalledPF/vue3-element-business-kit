<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue'
import {
  ElAlert,
  ElBadge,
  ElButton,
  ElCheckbox,
  ElCollapseTransition,
  ElIcon,
  ElMessage,
  ElTag,
  ElUpload,
} from 'element-plus'
import type { UploadFile, UploadInstance, UploadRawFile } from 'element-plus'
import {
  Delete,
  Download,
  Edit,
  Filter,
  Plus,
  Upload,
  UploadFilled,
  View,
} from '@element-plus/icons-vue'
import {
  countQueryRules,
  createQueryGroup,
  evaluateQueryGroup,
  ProDescriptions,
  ProDiff,
  ProDictTag,
  ProForm,
  useProDrawer,
} from '@vebk/ui'
import type {
  ProActionItem,
  ProDescriptionItem,
  ProDiffField,
  ProFilterView,
  ProFormExpose,
  ProFormSchema,
  ProQueryField,
  ProQueryGroup,
  ProTableColumn,
  ProTableExpose,
} from '@vebk/ui'
import { createPhoneRule } from '@vebk/ui/utils'
import {
  createCabinet,
  deleteCabinets,
  downloadCabinetImportTemplate,
  exportCabinets,
  getCabinet,
  importCabinets,
  listCabinets,
  updateCabinet,
} from '@/api/vending'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import type { Cabinet, CabinetForm, CabinetQuery } from '@/types/vending'
import { parseImportErrorLines } from '@/utils/importErrors'
import { buildVendingRangeParams } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const AREA_OPTIONS = [
  { label: '东区', value: '东区' },
  { label: '南区', value: '南区' },
  { label: '西区', value: '西区' },
  { label: '北区', value: '北区' },
]

const authStore = useAuthStore()
const dictStore = useDictStore()
const { open: openDrawer } = useProDrawer()

const tableRef = ref<ProTableExpose<Cabinet>>()
const serverTotal = ref(0)
const serverPageCount = ref(0)
const clientMatchedCount = ref(0)

// Expandable compound AST query builder state
const queryBuilderExpanded = ref(false)
const draftQueryAst = ref<ProQueryGroup>(createQueryGroup('and', []))
const appliedQueryAst = ref<ProQueryGroup>(createQueryGroup('and', []))
const activeAstRuleCount = computed(() => countQueryRules(appliedQueryAst.value))

// Import dialog state
const importDialogVisible = ref(false)
const importUploadRef = ref<UploadInstance>()
const importFile = ref<File | null>(null)
const importUpdateSupport = ref(false)
const importSubmitting = ref(false)
const importTemplateLoading = ref(false)
const importSuccessLines = ref<string[]>([])
const importErrorLines = ref<string[]>([])

function formatLocalDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getExpiringRange(days = 90): [string, string] {
  const today = new Date()
  const future = new Date(today.getTime() + days * 24 * 60 * 60 * 1000)
  return [formatLocalDate(today), formatLocalDate(future)]
}

function daysUntilExpiry(validUntil?: string): number | null {
  if (!validUntil) return null
  const ms = Date.parse(`${validUntil}T00:00:00`)
  if (Number.isNaN(ms)) return null
  const now = new Date()
  const todayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  return Math.ceil((ms - todayMs) / (24 * 60 * 60 * 1000))
}

function mapCabinetQueryParams(raw: Record<string, unknown>): Record<string, unknown> {
  const { validUntilRange, ...rest } = raw
  const rangeParams = buildVendingRangeParams(
    'ValidUntil',
    Array.isArray(validUntilRange) ? [validUntilRange[0], validUntilRange[1]] : null,
  )
  const query: Record<string, unknown> = { ...rest }
  if (Object.keys(rangeParams).length > 0) {
    query.params = rangeParams
  }
  return query
}

const baseCabinetRequest = createRuoYiTableRequest<Cabinet>(
  (query) => listCabinets(query as CabinetQuery),
  mapCabinetQueryParams,
  {
    defaultSort: { column: 'cabinetId', order: 'desc' },
  },
)

async function cabinetTableRequest(rawParams: Record<string, unknown>) {
  const res = await baseCabinetRequest(rawParams)
  serverTotal.value = res.total
  serverPageCount.value = res.list.length

  if (countQueryRules(appliedQueryAst.value) > 0) {
    const filtered = res.list.filter((row) =>
      evaluateQueryGroup(appliedQueryAst.value, row as unknown as Record<string, unknown>),
    )
    clientMatchedCount.value = filtered.length
    return {
      data: filtered,
      list: filtered,
      total: res.total,
    }
  }

  clientMatchedCount.value = res.list.length
  return res
}

const presetFilterViews = computed<ProFilterView[]>(() => [
  {
    id: 'normal',
    name: '正常运营',
    preset: true,
    params: { status: '0' },
  },
  {
    id: 'disabled',
    name: '已停用',
    preset: true,
    params: { status: '1' },
  },
  {
    id: 'expiring',
    name: '临期预警 (90天内)',
    preset: true,
    params: { validUntilRange: getExpiringRange(90) },
  },
])

const filterViewsConfig = computed(() => ({
  presetViews: presetFilterViews.value,
  showAll: true,
  allText: '全部货柜',
  savable: true,
  persistenceKey: 'vo-cabinet-filter-views',
}))

const searchSchemas = computed<ProFormSchema[]>(() => [
  {
    prop: 'cabinetCode',
    label: '货柜编码',
    valueType: 'input',
    placeholder: '请输入货柜编码',
  },
  {
    prop: 'cabinetName',
    label: '货柜名称',
    valueType: 'input',
    placeholder: '请输入货柜名称',
  },
  {
    prop: 'cabinetType',
    label: '货柜类型',
    valueType: 'select',
    dictType: 'vd_cabinet_type',
    placeholder: '全部类型',
  },
  {
    prop: 'areaName',
    label: '所属片区',
    valueType: 'select',
    options: AREA_OPTIONS,
    placeholder: '全部片区',
  },
  {
    prop: 'status',
    label: '运营状态',
    valueType: 'select',
    dictType: 'sys_normal_disable',
    placeholder: '全部状态',
  },
  {
    prop: 'validUntilRange',
    label: '合同到期日',
    valueType: 'daterange',
    colSpan: 2,
    tooltip: '后端区间筛选须同时指定开始日期与结束日期',
    fieldProps: {
      startPlaceholder: '开始日期',
      endPlaceholder: '结束日期',
      valueFormat: 'YYYY-MM-DD',
      format: 'YYYY-MM-DD',
    },
  },
])

const queryBuilderFields = computed<ProQueryField[]>(() => [
  { prop: 'cabinetCode', label: '货柜编码', type: 'text' },
  { prop: 'cabinetName', label: '货柜名称', type: 'text' },
  { prop: 'cabinetType', label: '货柜类型', type: 'dict', dictType: 'vd_cabinet_type' },
  { prop: 'areaName', label: '所属片区', type: 'select', options: AREA_OPTIONS },
  { prop: 'slotCount', label: '货道数量', type: 'number' },
  { prop: 'status', label: '运营状态', type: 'dict', dictType: 'sys_normal_disable' },
  { prop: 'contactName', label: '现场联系人', type: 'text' },
  { prop: 'validUntil', label: '合同到期日', type: 'date' },
])

function handleApplyQueryAst(group: ProQueryGroup) {
  appliedQueryAst.value = group
  void tableRef.value?.refresh()
}

function handleResetQueryAst() {
  const empty = createQueryGroup('and', [])
  draftQueryAst.value = empty
  appliedQueryAst.value = empty
  void tableRef.value?.refresh()
}

function buildCabinetFormSchemas(getValidFrom: () => unknown): ProFormSchema[] {
  return [
    {
      prop: 'group-basic',
      label: '基础档案',
      valueType: 'group',
    },
    {
      prop: 'cabinetCode',
      label: '货柜编码',
      valueType: 'input',
      required: true,
      placeholder: '例如 VD-E-001 (唯一, 最多32位)',
      rules: [{ max: 32, message: '货柜编码长度不能超过 32 个字符', trigger: 'blur' }],
      fieldProps: { maxlength: 32 },
    },
    {
      prop: 'cabinetName',
      label: '货柜名称',
      valueType: 'input',
      required: true,
      placeholder: '请输入售货柜名称',
      rules: [{ max: 64, message: '货柜名称长度不能超过 64 个字符', trigger: 'blur' }],
      fieldProps: { maxlength: 64 },
    },
    {
      prop: 'cabinetType',
      label: '货柜类型',
      valueType: 'select',
      dictType: 'vd_cabinet_type',
      required: true,
    },
    {
      prop: 'areaName',
      label: '所属片区',
      valueType: 'select',
      required: true,
      options: AREA_OPTIONS,
    },
    {
      prop: 'slotCount',
      label: '货道总数',
      valueType: 'number',
      required: true,
      defaultValue: 40,
      rules: [
        {
          trigger: ['blur', 'change'],
          validator: (_rule, val, callback) => {
            const num = Number(val)
            if (!Number.isInteger(num) || num < 1 || num > 200) {
              callback(new Error('货道总数必须为 1 至 200 之间的整数'))
              return
            }
            callback()
          },
        },
      ],
      fieldProps: {
        min: 1,
        max: 200,
        step: 1,
        precision: 0,
        style: { width: '100%' },
      },
    },
    {
      prop: 'status',
      label: '运营状态',
      valueType: 'radio',
      dictType: 'sys_normal_disable',
      defaultValue: '0',
    },
    {
      prop: 'group-ops',
      label: '点位与合同效期',
      valueType: 'group',
    },
    {
      prop: 'address',
      label: '点位地址',
      valueType: 'input',
      colSpan: 24,
      placeholder: '详细部署楼宇、楼层及点位描述 (最多200字)',
      rules: [{ max: 200, message: '点位地址不能超过 200 个字符', trigger: 'blur' }],
      fieldProps: { maxlength: 200 },
    },
    {
      prop: 'contactName',
      label: '点位联系人',
      valueType: 'input',
      placeholder: '请输入现场负责人姓名',
      rules: [{ max: 32, message: '联系人长度不能超过 32 个字符', trigger: 'blur' }],
      fieldProps: { maxlength: 32 },
    },
    {
      prop: 'contactPhone',
      label: '联系电话',
      valueType: 'input',
      placeholder: '11 位大陆手机号 (选填)',
      rules: [createPhoneRule({ required: false, message: '请输入正确的 11 位大陆手机号' })],
      fieldProps: { maxlength: 11 },
    },
    {
      prop: 'validFrom',
      label: '合同起效日',
      valueType: 'date',
      fieldProps: {
        valueFormat: 'YYYY-MM-DD',
        format: 'YYYY-MM-DD',
        style: { width: '100%' },
      },
    },
    {
      prop: 'validUntil',
      label: '合同到期日',
      valueType: 'date',
      rules: [
        {
          trigger: 'change',
          validator: (_rule, val, callback) => {
            const from = getValidFrom()
            if (typeof val === 'string' && val && typeof from === 'string' && from && val < from) {
              callback(new Error('合同到期日不能早于合同起效日'))
              return
            }
            callback()
          },
        },
      ],
      fieldProps: {
        valueFormat: 'YYYY-MM-DD',
        format: 'YYYY-MM-DD',
        style: { width: '100%' },
      },
    },
    {
      prop: 'remark',
      label: '备注说明',
      valueType: 'textarea',
      colSpan: 24,
      placeholder: '补充点位电源、网络或运维注意事项',
      fieldProps: {
        rows: 3,
        maxlength: 250,
        showWordLimit: true,
      },
    },
  ]
}

const cabinetDiffFields = computed<ProDiffField[]>(() => [
  { prop: 'cabinetCode', label: '货柜编码' },
  { prop: 'cabinetName', label: '货柜名称' },
  {
    prop: 'cabinetType',
    label: '货柜类型',
    valueType: 'dict',
    dictOptions: dictStore.getDict('vd_cabinet_type'),
  },
  { prop: 'areaName', label: '所属片区' },
  { prop: 'slotCount', label: '货道总数' },
  {
    prop: 'status',
    label: '运营状态',
    valueType: 'dict',
    dictOptions: dictStore.getDict('sys_normal_disable'),
  },
  { prop: 'address', label: '点位地址' },
  { prop: 'contactName', label: '点位联系人' },
  { prop: 'contactPhone', label: '联系电话', desensitize: 'phone' },
  { prop: 'validFrom', label: '合同起效日', valueType: 'date' },
  { prop: 'validUntil', label: '合同到期日', valueType: 'date' },
  { prop: 'remark', label: '备注说明' },
])

function toCabinetEditPayload(values: Record<string, any>, cabinetId?: number): CabinetForm {
  const payload: CabinetForm = {
    ...(cabinetId !== undefined ? { cabinetId } : {}),
    cabinetCode: String(values.cabinetCode ?? '').trim(),
    cabinetName: String(values.cabinetName ?? '').trim(),
    cabinetType: values.cabinetType,
    areaName: String(values.areaName ?? '').trim(),
    slotCount: Number(values.slotCount),
    status: values.status ?? '0',
    address: typeof values.address === 'string' ? values.address.trim() : '',
    contactName: typeof values.contactName === 'string' ? values.contactName.trim() : '',
    contactPhone: typeof values.contactPhone === 'string' ? values.contactPhone.trim() : '',
    remark: typeof values.remark === 'string' ? values.remark.trim() : '',
  }
  if (typeof values.validFrom === 'string' && values.validFrom) {
    payload.validFrom = values.validFrom
  }
  if (typeof values.validUntil === 'string' && values.validUntil) {
    payload.validUntil = values.validUntil
  }
  return payload
}

async function handleCreateCabinet() {
  const liveValidFrom = ref<unknown>('')
  const schemas = buildCabinetFormSchemas(() => liveValidFrom.value)

  await openDrawer({
    title: '新增售货柜',
    subtitle: '表单支持本地草稿自动暂存，防止意外关闭导致录入丢失',
    size: '640px',
    resetFormOnClose: false,
    formSchemas: schemas,
    initialValues: {
      cabinetType: '1',
      areaName: '东区',
      slotCount: 40,
      status: '0',
    },
    formProps: {
      columns: 2,
      labelWidth: '96px',
      draftKey: 'vo-cabinet-create-draft',
      draftStorage: 'local',
      ...({
        onChange: (prop: string, val: unknown) => {
          if (prop === 'validFrom') liveValidFrom.value = val
        },
      } as Record<string, unknown>),
    },
    confirmText: '确认新增',
    onConfirm: async (values) => {
      if (!values) return false
      try {
        await createCabinet(toCabinetEditPayload(values))
        try {
          window.localStorage.removeItem('vebk:form-draft:vo-cabinet-create-draft')
        } catch {
          // Ignore storage errors
        }
        ElMessage.success('售货柜创建成功')
        await tableRef.value?.refresh()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleEditCabinet(row: Cabinet) {
  const res = await getCabinet(row.cabinetId)
  const fresh = res.data ?? row
  const original: Record<string, any> = {
    cabinetId: fresh.cabinetId,
    cabinetCode: fresh.cabinetCode,
    cabinetName: fresh.cabinetName,
    cabinetType: fresh.cabinetType,
    areaName: fresh.areaName,
    slotCount: fresh.slotCount,
    status: fresh.status ?? '0',
    address: fresh.address ?? '',
    contactName: fresh.contactName ?? '',
    contactPhone: fresh.contactPhone ?? '',
    validFrom: fresh.validFrom ?? '',
    validUntil: fresh.validUntil ?? '',
    remark: fresh.remark ?? '',
  }

  const liveModel = ref<Record<string, any>>({ ...original })
  const editFormRef = ref<ProFormExpose>()
  const schemas = buildCabinetFormSchemas(() => liveModel.value.validFrom)

  await openDrawer({
    title: `编辑售货柜 - ${fresh.cabinetCode}`,
    subtitle: '底部实时展示 ProDiff 变更对比；清空文本字段会同步覆盖为空串',
    size: '720px',
    confirmText: '保存修改',
    content: () =>
      h('div', { class: 'vo-drawer-edit-stack' }, [
        h(ProForm, {
          ref: editFormRef,
          modelValue: liveModel.value,
          'onUpdate:modelValue': (next: Record<string, any>) => {
            liveModel.value = { ...next }
          },
          schemas,
          columns: 2,
          labelWidth: '96px',
        }),
        h('div', { class: 'vo-drawer-diff-section' }, [
          h(ProDiff, {
            before: original,
            after: liveModel.value,
            fields: cabinetDiffFields.value,
            onlyChanged: true,
            mode: 'inline',
            title: '保存前变更预览 (ProDiff)',
            beforeTitle: '当前值',
            afterTitle: '修改后',
            emptyText: '尚未产生字段变更',
          }),
        ]),
      ]),
    onConfirm: async () => {
      const valid = await editFormRef.value?.validate()
      if (!valid) return false
      const values = editFormRef.value?.getFieldsValue(true) ?? liveModel.value
      try {
        await updateCabinet(toCabinetEditPayload(values, fresh.cabinetId))
        ElMessage.success(`售货柜 ${fresh.cabinetCode} 更新成功`)
        await tableRef.value?.refresh()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleViewCabinet(row: Cabinet) {
  const res = await getCabinet(row.cabinetId)
  const detail = res.data ?? row

  const descItems: ProDescriptionItem<Cabinet>[] = [
    { prop: 'cabinetCode', label: '货柜编码', copyable: true },
    { prop: 'cabinetName', label: '货柜名称' },
    {
      prop: 'cabinetType',
      label: '货柜类型',
      render: ({ value }) => h(ProDictTag, { value, dictType: 'vd_cabinet_type' }),
    },
    { prop: 'areaName', label: '所属片区' },
    {
      prop: 'slotCount',
      label: '货道总数',
      formatter: (val) => `${val ?? 0} 货道`,
    },
    {
      prop: 'status',
      label: '运营状态',
      render: ({ value }) =>
        h(ProDictTag, { value, dictType: 'sys_normal_disable', mode: 'dot' }),
    },
    { prop: 'contactName', label: '点位联系人' },
    {
      prop: 'contactPhone',
      label: '联系电话',
      desensitize: 'phone',
      desensitizeToggleable: true,
    },
    { prop: 'address', label: '点位地址', span: 2 },
    { prop: 'validFrom', label: '合同起效日', valueType: 'date' },
    { prop: 'validUntil', label: '合同到期日', valueType: 'date' },
    { prop: 'createBy', label: '创建人' },
    { prop: 'createTime', label: '创建时间', valueType: 'datetime' },
    { prop: 'updateBy', label: '最近修改人' },
    { prop: 'updateTime', label: '最近修改时间', valueType: 'datetime' },
    { prop: 'remark', label: '备注说明', span: 2 },
  ]

  await openDrawer({
    title: `售货柜档案详情 - ${detail.cabinetCode}`,
    subtitle: detail.cabinetName,
    size: '660px',
    showFooter: false,
    content: () =>
      h(ProDescriptions, {
        data: detail,
        items: descItems,
        column: 2,
        border: true,
        card: false,
      }),
  })
}

async function handleDeleteSingle(row: Cabinet) {
  await deleteCabinets(row.cabinetId)
  ElMessage.success(`已删除售货柜 ${row.cabinetCode}`)
  await tableRef.value?.refresh()
}

async function handleBatchDelete(rows: Cabinet[], clear: () => void) {
  if (!rows.length) return
  await deleteCabinets(rows.map((r) => r.cabinetId))
  ElMessage.success(`已批量删除 ${rows.length} 台售货柜`)
  clear()
  await tableRef.value?.refresh()
}

async function handleExportCabinets(params?: Record<string, unknown>) {
  const raw = params ?? tableRef.value?.getSearchParams() ?? {}
  const mapped = mapCabinetQueryParams(raw) as CabinetQuery
  await exportCabinets(mapped)
  ElMessage.success('售货柜台账导出已开始')
}

function openImportDialog() {
  importFile.value = null
  importUpdateSupport.value = false
  importSuccessLines.value = []
  importErrorLines.value = []
  importUploadRef.value?.clearFiles()
  importDialogVisible.value = true
}

function handleImportFileChange(file: UploadFile) {
  importFile.value = file.raw ?? null
  importSuccessLines.value = []
  importErrorLines.value = []
}

function handleImportFileExceed(files: File[]) {
  importUploadRef.value?.clearFiles()
  const next = files[0] as UploadRawFile | undefined
  if (next) {
    importUploadRef.value?.handleStart(next)
    importFile.value = next
  }
}

function handleImportFileRemove() {
  importFile.value = null
}

async function handleDownloadTemplate() {
  importTemplateLoading.value = true
  try {
    await downloadCabinetImportTemplate()
    ElMessage.success('已下载售货柜导入模板')
  } finally {
    importTemplateLoading.value = false
  }
}

async function handleSubmitImport(): Promise<boolean> {
  if (!importFile.value) {
    ElMessage.warning('请先选择要上传的 Excel (.xlsx / .xls) 文件')
    return false
  }

  importSubmitting.value = true
  importSuccessLines.value = []
  importErrorLines.value = []
  try {
    const res = await importCabinets(importFile.value, importUpdateSupport.value)
    importSuccessLines.value = parseImportErrorLines(res.msg || '批量导入成功')
    ElMessage.success('售货柜数据导入完成')
    await tableRef.value?.refresh()
    return false
  } catch (err) {
    // CRITICAL: RuoYi import commits valid rows even when returning code 500 for partial failures.
    // Always refresh the table and render error lines safely as plain text only.
    await tableRef.value?.refresh()
    const rawMsg = err instanceof Error ? err.message : String(err ?? '导入失败')
    const lines = parseImportErrorLines(rawMsg)
    importErrorLines.value = lines.length > 0 ? lines : ['导入失败，请核对文件内容']
    ElMessage.warning('导入存在部分失败项，有效数据已入库并刷新列表')
    return false
  } finally {
    importSubmitting.value = false
  }
}

const toolbarActions = computed<ProActionItem[]>(() => [
  {
    key: 'add',
    label: '新增货柜',
    type: 'primary',
    icon: Plus,
    permission: 'vending:cabinet:add',
    onClick: handleCreateCabinet,
  },
  {
    key: 'import',
    label: '批量导入',
    icon: Upload,
    permission: 'vending:cabinet:import',
    onClick: openImportDialog,
  },
  {
    key: 'export',
    label: '导出 Excel',
    icon: Download,
    permission: 'vending:cabinet:export',
    onClick: () => handleExportCabinets(),
  },
])

function buildSelectionActions(rows: Cabinet[], clear: () => void): ProActionItem[] {
  return [
    {
      key: 'batch-delete',
      label: `批量删除 (${rows.length})`,
      type: 'danger',
      icon: Delete,
      permission: 'vending:cabinet:remove',
      confirm: {
        mode: 'messagebox',
        title: '确认批量删除',
        message: `确认永久删除所选的 ${rows.length} 台售货柜档案吗？此操作不可撤销。`,
        type: 'warning',
      },
      onClick: () => handleBatchDelete(rows, clear),
    },
  ]
}

const columns = computed<ProTableColumn<Cabinet>[]>(() => [
  {
    prop: 'cabinetCode',
    label: '货柜编码',
    width: 148,
    fixed: 'left',
    sortable: 'custom',
    copyable: true,
    valueType: 'link',
    onLinkClick: (row) => {
      void handleViewCabinet(row)
    },
  },
  {
    prop: 'cabinetName',
    label: '货柜名称',
    minWidth: 168,
    showOverflowTooltip: true,
  },
  {
    prop: 'cabinetType',
    label: '货柜类型',
    width: 118,
    valueType: 'dict',
    dictType: 'vd_cabinet_type',
  },
  {
    prop: 'areaName',
    label: '所属片区',
    width: 100,
    sortable: 'custom',
  },
  {
    prop: 'slotCount',
    label: '货道数',
    width: 96,
    align: 'right',
    sortable: 'custom',
    summary: 'sum',
    render: ({ value }) => h('span', { class: 'tabular-nums' }, `${value ?? 0}`),
  },
  {
    key: 'ops-contact-group',
    label: '运维与联系信息',
    headerAlign: 'center',
    children: [
      {
        prop: 'contactName',
        label: '联系人',
        width: 105,
      },
      {
        prop: 'contactPhone',
        label: '联系电话',
        width: 152,
        desensitize: 'phone',
        desensitizeToggleable: true,
      },
      {
        prop: 'address',
        label: '部署点位地址',
        minWidth: 200,
        showOverflowTooltip: true,
      },
    ],
  },
  {
    key: 'contract-status-group',
    label: '合同效期与状态',
    headerAlign: 'center',
    children: [
      {
        prop: 'validFrom',
        label: '起效日期',
        width: 114,
        valueType: 'date',
      },
      {
        prop: 'validUntil',
        label: '到期日期',
        width: 156,
        sortable: 'custom',
        render: ({ value }) => {
          if (!value) return h('span', '-')
          const days = daysUntilExpiry(String(value))
          const badge =
            days !== null && days < 0
              ? h(ElTag, { size: 'small', type: 'danger', effect: 'light' }, () => '已到期')
              : days !== null && days <= 90
                ? h(
                    ElTag,
                    { size: 'small', type: 'warning', effect: 'light' },
                    () => `剩${days}天`,
                  )
                : null
          return h('div', { class: 'vo-expiry-cell tabular-nums' }, [
            h('span', String(value)),
            badge,
          ])
        },
      },
      {
        prop: 'status',
        label: '运营状态',
        width: 106,
        valueType: 'dict',
        dictType: 'sys_normal_disable',
        dictMode: 'dot',
      },
    ],
  },
  {
    key: 'actions',
    label: '操作',
    width: 175,
    fixed: 'right',
    valueType: 'action',
    actionMaxVisible: 3,
    actions: (row) => [
      {
        key: 'detail',
        label: '详情',
        icon: View,
        onClick: () => handleViewCabinet(row),
      },
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        icon: Edit,
        permission: 'vending:cabinet:edit',
        onClick: () => handleEditCabinet(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        icon: Delete,
        permission: 'vending:cabinet:remove',
        confirm: {
          mode: 'popconfirm',
          message: `确认删除售货柜 ${row.cabinetCode} 吗？`,
        },
        onClick: () => handleDeleteSingle(row),
      },
    ],
  },
])

const canExport = computed(() => authStore.can('vending:cabinet:export'))

onMounted(() => {
  void Promise.all([
    dictStore.fetchDict('vd_cabinet_type'),
    dictStore.fetchDict('sys_normal_disable'),
  ])
})
</script>

<template>
  <ProPageLayout
    title="售货柜管理"
    :subtitle="`全网售货柜台账管理 | 云端总计 ${serverTotal} 台 | 支持多级分组表头、列拖拽持久化、视图切换与复合规则钻取`"
    :card-header="false"
  >
    <div class="vo-cabinet-stack">
      <ElCollapseTransition>
        <div v-if="queryBuilderExpanded" class="vo-qb-wrap">
          <ProQueryBuilder
            v-model="draftQueryAst"
            :fields="queryBuilderFields"
            :max-depth="3"
            allow-not
            card
            apply-text="应用规则到当前页"
            reset-text="清空规则"
            @apply="handleApplyQueryAst"
            @reset="handleResetQueryAst"
          />
        </div>
      </ElCollapseTransition>

      <ElAlert
        v-if="activeAstRuleCount > 0"
        type="info"
        show-icon
        :closable="false"
      >
        <template #title>
          <div class="vo-ast-banner">
            <span>
              复合规则客户端钻取已激活 ({{ activeAstRuleCount }} 条条件): 当前页服务端加载
              {{ serverPageCount }} 条，规则命中 {{ clientMatchedCount }} 条
            </span>
            <ElButton link type="primary" size="small" @click="handleResetQueryAst">
              清除复合规则
            </ElButton>
          </div>
        </template>
      </ElAlert>

      <ProTable
        ref="tableRef"
        title="售货柜台账列表"
        row-key="cabinetId"
        :columns="columns"
        :request="cabinetTableRequest"
        :search="true"
        :search-schemas="searchSchemas"
        :search-props="{
          defaultCollapsed: false,
          collapsedRows: 2,
          labelWidth: '92px',
        }"
        :filter-views="filterViewsConfig"
        :selection="true"
        :column-draggable="true"
        :column-resizable="true"
        persistence-key="vo-cabinet-table"
        :sync-url="true"
        :exportable="canExport"
        :export-config="{
          request: (params) => handleExportCabinets(params),
        }"
        border
        stripe
      >
        <template #toolbar-right>
          <ElBadge :value="activeAstRuleCount" :hidden="activeAstRuleCount === 0" type="primary">
            <ElButton
              :type="queryBuilderExpanded ? 'primary' : 'default'"
              plain
              :icon="Filter"
              @click="queryBuilderExpanded = !queryBuilderExpanded"
            >
              高级规则筛选
            </ElButton>
          </ElBadge>
          <ProActionBar :actions="toolbarActions" mode="button" :max-visible="4" />
        </template>

        <template #selection-actions="{ rows, clear }">
          <ProActionBar
            :actions="buildSelectionActions(rows as Cabinet[], clear)"
            mode="button"
          />
        </template>
      </ProTable>
    </div>

    <ProDialog
      v-model="importDialogVisible"
      title="批量导入售货柜 (Excel)"
      subtitle="后端支持部分成功入库，导入失败明细将以纯文本逐行展示"
      width="560px"
      confirm-text="开始导入"
      cancel-text="关闭"
      :confirm-loading="importSubmitting"
      :on-confirm="handleSubmitImport"
    >
      <div class="vo-import-body">
        <div class="vo-import-top">
          <span class="vo-import-hint">仅支持 .xlsx / .xls 格式文件，请先下载官方模板按列填写</span>
          <ElButton
            link
            type="primary"
            :icon="Download"
            :loading="importTemplateLoading"
            @click="handleDownloadTemplate"
          >
            下载导入模板
          </ElButton>
        </div>

        <ElUpload
          ref="importUploadRef"
          drag
          action="#"
          :auto-upload="false"
          :limit="1"
          accept=".xlsx,.xls"
          :on-change="handleImportFileChange"
          :on-exceed="handleImportFileExceed"
          :on-remove="handleImportFileRemove"
        >
          <ElIcon class="el-icon--upload"><UploadFilled /></ElIcon>
          <div class="el-upload__text">将 Excel 文件拖到此处，或 <em>点击选择文件</em></div>
        </ElUpload>

        <ElCheckbox v-model="importUpdateSupport">
          若货柜编码已存在，则覆盖更新已有记录 (updateSupport)
        </ElCheckbox>

        <ElAlert
          v-if="importSuccessLines.length > 0"
          type="success"
          show-icon
          :closable="false"
          title="导入执行完成"
        >
          <ul class="vo-import-lines">
            <li v-for="(line, idx) in importSuccessLines" :key="idx">{{ line }}</li>
          </ul>
        </ElAlert>

        <ElAlert
          v-if="importErrorLines.length > 0"
          type="warning"
          show-icon
          :closable="false"
          title="部分或全部记录导入失败 (有效行已入库，列表已自动刷新)"
        >
          <ul class="vo-import-lines is-scroll">
            <li v-for="(line, idx) in importErrorLines" :key="idx">{{ line }}</li>
          </ul>
        </ElAlert>
      </div>
    </ProDialog>
  </ProPageLayout>
</template>

<style scoped>
.vo-cabinet-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vo-qb-wrap {
  width: 100%;
}

.vo-ast-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}

.vo-import-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-import-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.vo-import-hint {
  font-size: 12px;
  color: var(--vo-ink-muted);
}

.vo-import-lines {
  margin: 6px 0 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}

.vo-import-lines.is-scroll {
  max-height: 180px;
  overflow-y: auto;
}
</style>

<style>
.vo-expiry-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.vo-drawer-edit-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vo-drawer-diff-section {
  padding-top: 12px;
  border-top: 1px dashed var(--vo-border);
}
</style>
