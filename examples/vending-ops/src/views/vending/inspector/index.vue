<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElIcon,
  ElImage,
  ElMessage,
  ElSwitch,
  ElUpload,
} from 'element-plus'
import type { UploadFile, UploadInstance, UploadRawFile } from 'element-plus'
import {
  Delete,
  Download,
  Edit,
  Hide,
  Plus,
  Upload,
  UploadFilled,
  View,
} from '@element-plus/icons-vue'
import { ProDescriptions, ProDictTag, useProDialog, useProDrawer } from '@vebk/ui'
import type {
  ProActionItem,
  ProDescriptionItem,
  ProFormSchema,
  ProTableColumn,
  ProTableExpose,
} from '@vebk/ui'
import { createPhoneRule, desensitizeValue } from '@vebk/ui/utils'
import {
  createInspector,
  deleteInspectors,
  downloadInspectorImportTemplate,
  exportInspectors,
  getInspector,
  importInspectors,
  listInspectors,
  updateInspector,
} from '@/api/vending'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import type { Inspector, InspectorForm, InspectorQuery } from '@/types/vending'
import { resolveAssetUrl, toBackendAssetPath } from '@/utils/asset'
import { parseImportErrorLines } from '@/utils/importErrors'
import { createRuoYiTableRequest } from '@/utils/table'

const AREA_OPTIONS = [
  { label: '东区', value: '东区' },
  { label: '南区', value: '南区' },
  { label: '西区', value: '西区' },
  { label: '北区', value: '北区' },
]

const authStore = useAuthStore()
const dictStore = useDictStore()
const { open: openDialog } = useProDialog()
const { open: openDrawer } = useProDrawer()

const tableRef = ref<ProTableExpose<Inspector>>()
const totalInspectors = ref(0)
const maskPhonesGlobally = ref(true)
const revealedPhoneMap = reactive<Record<number, boolean>>({})

// Import dialog state
const importDialogVisible = ref(false)
const importUploadRef = ref<UploadInstance>()
const importFile = ref<File | null>(null)
const importUpdateSupport = ref(false)
const importSubmitting = ref(false)
const importTemplateLoading = ref(false)
const importSuccessLines = ref<string[]>([])
const importErrorLines = ref<string[]>([])

const canExport = computed(() => authStore.can('vending:inspector:export'))

const inspectorTableRequest = createRuoYiTableRequest<Inspector>(
  (query) => listInspectors(query as InspectorQuery),
  undefined,
  {
    defaultSort: { column: 'inspectorId', order: 'desc' },
  },
)

function isPhoneMasked(inspectorId: number): boolean {
  if (!maskPhonesGlobally.value) return false
  return !revealedPhoneMap[inspectorId]
}

function toggleRowPhoneMask(inspectorId: number) {
  revealedPhoneMap[inspectorId] = !revealedPhoneMap[inspectorId]
}

function formatDisplayedPhone(row: Inspector): string {
  if (!row.phone) return '-'
  return isPhoneMasked(row.inspectorId) ? desensitizeValue(row.phone, 'phone') : row.phone
}

function getInitialLabel(name?: string): string {
  const trimmed = (name ?? '').trim()
  return trimmed ? trimmed.slice(0, 1) : '巡'
}

const searchSchemas = computed<ProFormSchema[]>(() => [
  {
    prop: 'inspectorCode',
    label: '巡检员编号',
    valueType: 'input',
    placeholder: '请输入编号',
  },
  {
    prop: 'inspectorName',
    label: '姓名',
    valueType: 'input',
    placeholder: '请输入巡检员姓名',
  },
  {
    prop: 'phone',
    label: '手机号',
    valueType: 'input',
    placeholder: '请输入手机号',
  },
  {
    prop: 'areaName',
    label: '负责片区',
    valueType: 'select',
    options: AREA_OPTIONS,
    placeholder: '全部片区',
  },
  {
    prop: 'status',
    label: '在岗状态',
    valueType: 'select',
    dictType: 'sys_normal_disable',
    placeholder: '全部状态',
  },
])

function buildInspectorFormSchemas(): ProFormSchema[] {
  return [
    {
      prop: 'inspectorCode',
      label: '巡检员编号',
      valueType: 'input',
      required: true,
      placeholder: '例如 INS-001 (唯一, 最多32位)',
      rules: [{ max: 32, message: '巡检员编号不能超过 32 个字符', trigger: 'blur' }],
      fieldProps: { maxlength: 32 },
    },
    {
      prop: 'inspectorName',
      label: '姓名',
      valueType: 'input',
      required: true,
      placeholder: '请输入巡检员姓名',
      rules: [{ max: 32, message: '姓名不能超过 32 个字符', trigger: 'blur' }],
      fieldProps: { maxlength: 32 },
    },
    {
      prop: 'phone',
      label: '手机号',
      valueType: 'input',
      required: true,
      placeholder: '请输入 11 位大陆手机号',
      rules: [createPhoneRule({ required: true, message: '请输入正确的 11 位大陆手机号' })],
      fieldProps: { maxlength: 11 },
    },
    {
      prop: 'areaName',
      label: '负责片区',
      valueType: 'select',
      required: true,
      options: AREA_OPTIONS,
    },
    {
      prop: 'hireDate',
      label: '入职日期',
      valueType: 'date',
      fieldProps: {
        valueFormat: 'YYYY-MM-DD',
        format: 'YYYY-MM-DD',
        style: { width: '100%' },
      },
    },
    {
      prop: 'status',
      label: '在岗状态',
      valueType: 'radio',
      dictType: 'sys_normal_disable',
      defaultValue: '0',
    },
    {
      prop: 'photoImage',
      label: '巡检员证件照',
      valueType: 'upload',
      colSpan: 24,
      fieldProps: {
        listType: 'picture-card',
        valueFormat: 'string',
        limit: 1,
        accept: 'image/png,image/jpeg,image/webp,image/gif',
        maxSize: 5,
        compressImage: true,
        tip: '通过 /common/upload 自动上传并保存 fileName；删除已有图片后保存将清空证件照',
      },
    },
    {
      prop: 'remark',
      label: '备注',
      valueType: 'textarea',
      colSpan: 24,
      placeholder: '可填写负责线路、班次或值守说明',
      fieldProps: {
        rows: 3,
        maxlength: 200,
        showWordLimit: true,
      },
    },
  ]
}

function toInspectorPayload(values: Record<string, any>, inspectorId?: number): InspectorForm {
  const rawPhoto = typeof values.photoImage === 'string' ? values.photoImage.trim() : ''
  const payload: InspectorForm = {
    ...(inspectorId !== undefined ? { inspectorId } : {}),
    inspectorCode: String(values.inspectorCode ?? '').trim(),
    inspectorName: String(values.inspectorName ?? '').trim(),
    phone: String(values.phone ?? '').trim(),
    areaName: String(values.areaName ?? '').trim(),
    // Always persist backend `/profile/...` fileName, or "" when cleared
    photoImage: rawPhoto ? toBackendAssetPath(rawPhoto) : '',
    status: values.status ?? '0',
    remark: typeof values.remark === 'string' ? values.remark.trim() : '',
  }
  if (typeof values.hireDate === 'string' && values.hireDate) {
    payload.hireDate = values.hireDate
  }
  return payload
}

async function handleCreateInspector() {
  await openDialog({
    title: '新增巡检员',
    subtitle: '录入片区巡检员基础档案并上传证件照',
    width: '680px',
    formSchemas: buildInspectorFormSchemas(),
    initialValues: {
      areaName: '东区',
      status: '0',
      photoImage: '',
    },
    formProps: {
      columns: 2,
      labelWidth: '96px',
    },
    confirmText: '确认新增',
    onConfirm: async (values) => {
      if (!values) return false
      try {
        await createInspector(toInspectorPayload(values))
        ElMessage.success('巡检员创建成功')
        await tableRef.value?.refresh()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleEditInspector(row: Inspector) {
  const res = await getInspector(row.inspectorId)
  const fresh = res.data ?? row

  await openDialog({
    title: `编辑巡检员 - ${fresh.inspectorName}`,
    subtitle: `编号: ${fresh.inspectorCode}`,
    width: '680px',
    formSchemas: buildInspectorFormSchemas(),
    initialValues: {
      inspectorId: fresh.inspectorId,
      inspectorCode: fresh.inspectorCode,
      inspectorName: fresh.inspectorName,
      phone: fresh.phone,
      areaName: fresh.areaName,
      hireDate: fresh.hireDate ?? '',
      status: fresh.status ?? '0',
      photoImage: fresh.photoImage ? resolveAssetUrl(fresh.photoImage) : '',
      remark: fresh.remark ?? '',
    },
    formProps: {
      columns: 2,
      labelWidth: '96px',
    },
    confirmText: '保存修改',
    onConfirm: async (values) => {
      if (!values) return false
      try {
        await updateInspector(toInspectorPayload(values, fresh.inspectorId))
        ElMessage.success(`巡检员 ${fresh.inspectorName} 信息已更新`)
        await tableRef.value?.refresh()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleViewInspector(row: Inspector) {
  const res = await getInspector(row.inspectorId)
  const detail = res.data ?? row
  const photoUrl = resolveAssetUrl(detail.photoImage)

  const descItems: ProDescriptionItem<Inspector>[] = [
    { prop: 'inspectorCode', label: '巡检员编号', copyable: true },
    { prop: 'inspectorName', label: '姓名' },
    {
      prop: 'phone',
      label: '手机号',
      desensitize: 'phone',
      desensitizeToggleable: true,
    },
    { prop: 'areaName', label: '负责片区' },
    { prop: 'hireDate', label: '入职日期', valueType: 'date' },
    {
      prop: 'status',
      label: '在岗状态',
      render: ({ value }) =>
        h(ProDictTag, { value, dictType: 'sys_normal_disable', mode: 'dot' }),
    },
    { prop: 'createBy', label: '创建人' },
    { prop: 'createTime', label: '创建时间', valueType: 'datetime' },
    { prop: 'updateBy', label: '最近修改人' },
    { prop: 'updateTime', label: '最近修改时间', valueType: 'datetime' },
    { prop: 'remark', label: '备注', span: 2 },
  ]

  await openDrawer({
    title: `巡检员档案 - ${detail.inspectorName}`,
    subtitle: detail.inspectorCode,
    size: '600px',
    showFooter: false,
    content: () =>
      h('div', { class: 'vo-inspector-detail-stack' }, [
        h('div', { class: 'vo-inspector-detail-hero' }, [
          photoUrl
            ? h(ElImage, {
                src: photoUrl,
                previewSrcList: [photoUrl],
                fit: 'cover',
                previewTeleported: true,
                class: 'vo-inspector-hero-img',
              })
            : h('div', { class: 'vo-inspector-hero-fallback' }, getInitialLabel(detail.inspectorName)),
          h('div', { class: 'vo-inspector-hero-meta' }, [
            h('div', { class: 'vo-inspector-hero-name' }, detail.inspectorName),
            h(
              'div',
              { class: 'vo-inspector-hero-sub' },
              `${detail.inspectorCode} | ${detail.areaName}`,
            ),
          ]),
        ]),
        h(ProDescriptions, {
          data: detail,
          items: descItems,
          column: 2,
          border: true,
          card: false,
        }),
      ]),
  })
}

async function handleDeleteSingle(row: Inspector) {
  await deleteInspectors(row.inspectorId)
  ElMessage.success(`已删除巡检员 ${row.inspectorName}`)
  await tableRef.value?.refresh()
}

async function handleBatchDelete(rows: Inspector[], clear: () => void) {
  if (!rows.length) return
  await deleteInspectors(rows.map((r) => r.inspectorId))
  ElMessage.success(`已批量删除 ${rows.length} 名巡检员`)
  clear()
  await tableRef.value?.refresh()
}

async function handleExportInspectors(params?: Record<string, unknown>) {
  const raw = params ?? tableRef.value?.getSearchParams() ?? {}
  await exportInspectors(raw as InspectorQuery)
  ElMessage.success('巡检员档案导出已开始')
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
    await downloadInspectorImportTemplate()
    ElMessage.success('已下载巡检员导入模板')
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
    const res = await importInspectors(importFile.value, importUpdateSupport.value)
    importSuccessLines.value = parseImportErrorLines(res.msg || '批量导入成功')
    ElMessage.success('巡检员数据导入完成')
    await tableRef.value?.refresh()
    return false
  } catch (err) {
    // CRITICAL: Refresh table on partial commit error (code 500) and render lines safely as plain text.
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
    label: '新增巡检员',
    type: 'primary',
    icon: Plus,
    permission: 'vending:inspector:add',
    onClick: handleCreateInspector,
  },
  {
    key: 'import',
    label: '批量导入',
    icon: Upload,
    permission: 'vending:inspector:import',
    onClick: openImportDialog,
  },
  {
    key: 'export',
    label: '导出 Excel',
    icon: Download,
    permission: 'vending:inspector:export',
    onClick: () => handleExportInspectors(),
  },
])

function buildSelectionActions(rows: Inspector[], clear: () => void): ProActionItem[] {
  return [
    {
      key: 'batch-delete',
      label: `批量删除 (${rows.length})`,
      type: 'danger',
      icon: Delete,
      permission: 'vending:inspector:remove',
      confirm: {
        mode: 'messagebox',
        title: '确认批量删除',
        message: `确认永久删除所选的 ${rows.length} 名巡检员档案吗？此操作不可撤销。`,
        type: 'warning',
      },
      onClick: () => handleBatchDelete(rows, clear),
    },
  ]
}

const columns = computed<ProTableColumn<Inspector>[]>(() => [
  {
    prop: 'photoImage',
    label: '证件照',
    width: 82,
    align: 'center',
    render: ({ row }) => {
      const url = resolveAssetUrl(row.photoImage)
      if (!url) {
        return h('div', { class: 'vo-avatar-fallback' }, getInitialLabel(row.inspectorName))
      }
      return h(ElImage, {
        src: url,
        previewSrcList: [url],
        fit: 'cover',
        previewTeleported: true,
        class: 'vo-avatar-thumb',
      })
    },
  },
  {
    prop: 'inspectorCode',
    label: '巡检员编号',
    width: 140,
    sortable: 'custom',
    copyable: true,
    valueType: 'link',
    onLinkClick: (row) => {
      void handleViewInspector(row)
    },
  },
  {
    prop: 'inspectorName',
    label: '姓名',
    minWidth: 120,
  },
  {
    prop: 'phone',
    label: '联系电话',
    width: 174,
    render: ({ row }) => {
      const masked = isPhoneMasked(row.inspectorId)
      return h('div', { class: 'vo-phone-cell tabular-nums' }, [
        h('span', formatDisplayedPhone(row)),
        row.phone && maskPhonesGlobally.value
          ? h(
              ElButton,
              {
                link: true,
                type: 'primary',
                size: 'small',
                title: masked ? '显示完整手机号' : '隐藏手机号',
                onClick: (e: MouseEvent) => {
                  e.stopPropagation()
                  toggleRowPhoneMask(row.inspectorId)
                },
              },
              () => h(ElIcon, { size: 14 }, () => h(masked ? View : Hide)),
            )
          : null,
      ])
    },
  },
  {
    prop: 'areaName',
    label: '负责片区',
    width: 110,
    sortable: 'custom',
  },
  {
    prop: 'hireDate',
    label: '入职日期',
    width: 124,
    sortable: 'custom',
    valueType: 'date',
  },
  {
    prop: 'status',
    label: '在岗状态',
    width: 110,
    valueType: 'dict',
    dictType: 'sys_normal_disable',
    dictMode: 'dot',
  },
  {
    prop: 'remark',
    label: '备注',
    minWidth: 180,
    showOverflowTooltip: true,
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
        onClick: () => handleViewInspector(row),
      },
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        icon: Edit,
        permission: 'vending:inspector:edit',
        onClick: () => handleEditInspector(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        icon: Delete,
        permission: 'vending:inspector:remove',
        confirm: {
          mode: 'popconfirm',
          message: `确认删除巡检员 ${row.inspectorName} (${row.inspectorCode}) 吗？`,
        },
        onClick: () => handleDeleteSingle(row),
      },
    ],
  },
])

onMounted(() => {
  void dictStore.fetchDict('sys_normal_disable')
})
</script>

<template>
  <ProPageLayout
    title="巡检员管理"
    :subtitle="`片区巡检团队档案管理 | 在册 ${totalInspectors} 人 | 支持手机号脱敏切换、证件照上传与 Excel 批量导入导出`"
    :card-header="false"
  >
    <ProTable
      ref="tableRef"
      title="巡检员花名册"
      row-key="inspectorId"
      :columns="columns"
      :request="inspectorTableRequest"
      :search="true"
      :search-schemas="searchSchemas"
      :search-props="{
        defaultCollapsed: false,
        labelWidth: '86px',
      }"
      :selection="true"
      :column-resizable="true"
      persistence-key="vo-inspector-table"
      :exportable="canExport"
      :export-config="{
        request: (params) => handleExportInspectors(params),
      }"
      border
      stripe
      @load-success="(_list, total) => (totalInspectors = total)"
    >
      <template #toolbar-right>
        <div class="vo-mask-switch">
          <span class="vo-mask-label">手机号脱敏</span>
          <ElSwitch v-model="maskPhonesGlobally" size="small" />
        </div>
        <ProActionBar :actions="toolbarActions" mode="button" :max-visible="4" />
      </template>

      <template #selection-actions="{ rows, clear }">
        <ProActionBar
          :actions="buildSelectionActions(rows as Inspector[], clear)"
          mode="button"
        />
      </template>
    </ProTable>

    <ProDialog
      v-model="importDialogVisible"
      title="批量导入巡检员 (Excel)"
      subtitle="注意: 证件照 (photoImage) 仅支持导出，导入模板不包含图片列"
      width="560px"
      confirm-text="开始导入"
      cancel-text="关闭"
      :confirm-loading="importSubmitting"
      :on-confirm="handleSubmitImport"
    >
      <div class="vo-import-body">
        <div class="vo-import-top">
          <span class="vo-import-hint">支持 .xlsx / .xls 文件，手机号须为 11 位大陆号码</span>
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
          若巡检员编号已存在，则覆盖更新已有档案 (updateSupport)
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
.vo-mask-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid var(--vo-border);
  background-color: var(--vo-surface-bg);
}

.vo-mask-label {
  font-size: 12px;
  color: var(--vo-ink-secondary);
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
.vo-avatar-thumb {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: 1px solid var(--vo-border);
  display: block;
  margin: 0 auto;
  cursor: zoom-in;
}

.vo-avatar-fallback {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  margin: 0 auto;
  background-color: var(--el-color-primary-light-8);
  color: var(--el-color-primary);
  font-size: 13px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.vo-phone-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.vo-inspector-detail-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vo-inspector-detail-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px;
  border-radius: 8px;
  border: 1px solid var(--vo-border);
  background-color: var(--el-fill-color-lighter);
}

.vo-inspector-hero-img {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  border: 2px solid var(--vo-surface-bg);
  flex-shrink: 0;
  cursor: zoom-in;
}

.vo-inspector-hero-fallback {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background-color: var(--el-color-primary);
  color: #ffffff;
  font-size: 22px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.vo-inspector-hero-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.vo-inspector-hero-name {
  font-size: 16px;
  font-weight: 700;
  color: var(--vo-ink);
}

.vo-inspector-hero-sub {
  font-size: 12px;
  color: var(--vo-ink-muted);
}
</style>
