<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Plus, View } from '@element-plus/icons-vue'
import { useProDrawer } from '@vebk/ui'
import type {
  ProActionItem,
  ProDescriptionItem,
  ProFormSchema,
  ProTable,
  ProTableColumn,
} from '@vebk/ui'
import {
  createNotice,
  deleteNotices,
  getNotice,
  listNotices,
  updateNotice,
} from '@/api/system'
import { useAppStore } from '@/stores/app'
import type { SysNotice, SysNoticeForm, SysNoticeQuery } from '@/types/system'
import { createRuoYiTableRequest } from '@/utils/table'

const drawer = useProDrawer()
const appStore = useAppStore()
const tableRef = ref<InstanceType<typeof ProTable>>()

// Preview Drawer state
const previewVisible = ref(false)
const previewLoading = ref(false)
const previewNotice = ref<SysNotice | null>(null)

/**
 * Safely converts notice HTML/rich text into readable plain text without using v-html.
 */
function formatNoticePlainText(raw?: string | null): string {
  if (!raw) return '暂无正文内容'
  const withBreaks = raw
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
  const stripped = withBreaks.replace(/<[^>]+>/g, '')
  const decoded = stripped
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return decoded || '暂无正文内容'
}

const previewContentText = computed(() =>
  formatNoticePlainText(previewNotice.value?.noticeContent),
)

const previewDescItems: ProDescriptionItem[] = [
  { prop: 'noticeTitle', label: '公告标题', span: 2 },
  {
    prop: 'noticeType',
    label: '公告类型',
    valueType: 'dict',
    dictType: 'sys_notice_type',
  },
  {
    prop: 'status',
    label: '公告状态',
    valueType: 'dict',
    dictType: 'sys_notice_status',
  },
  { prop: 'createBy', label: '创建者' },
  { prop: 'createTime', label: '创建时间' },
  { prop: 'updateBy', label: '最近更新人' },
  { prop: 'updateTime', label: '最近更新时间' },
  { prop: 'remark', label: '备注说明', span: 2 },
]

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'noticeTitle',
    label: '公告标题',
    valueType: 'input',
    placeholder: '请输入公告标题',
  },
  {
    prop: 'noticeType',
    label: '公告类型',
    valueType: 'select',
    dictType: 'sys_notice_type',
    placeholder: '全部类型',
  },
  {
    prop: 'createBy',
    label: '创建者',
    valueType: 'input',
    placeholder: '请输入创建者账号',
  },
]

const tableRequest = createRuoYiTableRequest<SysNotice>((params) =>
  listNotices(params as SysNoticeQuery),
)

const columns: ProTableColumn<SysNotice>[] = [
  {
    prop: 'noticeId',
    label: '序号',
    width: 84,
    align: 'center',
  },
  {
    prop: 'noticeTitle',
    label: '公告标题',
    minWidth: 240,
    valueType: 'link',
    onLinkClick: (row) => {
      void openPreviewDrawer(row)
    },
  },
  {
    prop: 'noticeType',
    label: '公告类型',
    width: 112,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_notice_type',
  },
  {
    prop: 'status',
    label: '状态',
    width: 96,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_notice_status',
  },
  {
    prop: 'createBy',
    label: '创建者',
    width: 116,
  },
  {
    prop: 'createTime',
    label: '创建时间',
    width: 170,
  },
  {
    key: 'action',
    label: '操作',
    valueType: 'action',
    width: 196,
    fixed: 'right',
    actions: (row): ProActionItem<SysNotice>[] => [
      {
        key: 'preview',
        label: '预览',
        type: 'primary',
        icon: View,
        onClick: () => openPreviewDrawer(row),
      },
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:notice:edit',
        onClick: () => openNoticeDrawer(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:notice:remove',
        confirm: {
          mode: 'messagebox',
          title: '确认删除公告',
          message: `确定要删除公告 "${row.noticeTitle}" 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteNotices([row.noticeId]),
      },
    ],
  },
]

const noticeFormSchemas: ProFormSchema[] = [
  {
    prop: 'noticeTitle',
    label: '公告标题',
    valueType: 'input',
    required: true,
    colSpan: 24,
    fieldProps: { maxlength: 50, showWordLimit: true },
  },
  {
    prop: 'noticeType',
    label: '公告类型',
    valueType: 'select',
    dictType: 'sys_notice_type',
    required: true,
    colSpan: 12,
  },
  {
    prop: 'status',
    label: '公告状态',
    valueType: 'radio',
    dictType: 'sys_notice_status',
    colSpan: 12,
  },
  {
    prop: 'noticeContent',
    label: '公告内容',
    valueType: 'textarea',
    colSpan: 24,
    placeholder: '请输入通知或公告正文内容',
    fieldProps: { rows: 10 },
  },
  {
    prop: 'remark',
    label: '备注说明',
    valueType: 'textarea',
    colSpan: 24,
    fieldProps: { rows: 2, maxlength: 255, showWordLimit: true },
  },
]

async function openNoticeDrawer(row?: SysNotice) {
  const isEdit = Boolean(row)
  let detail: SysNotice | undefined = row

  if (isEdit && row) {
    try {
      const res = await getNotice(row.noticeId)
      detail = res.data ?? row
    } catch {
      return
    }
  }

  const initialValues: Record<string, unknown> = isEdit && detail
    ? {
        noticeId: detail.noticeId,
        noticeTitle: detail.noticeTitle,
        noticeType: detail.noticeType ?? '1',
        status: detail.status ?? '0',
        noticeContent: detail.noticeContent ?? '',
        remark: detail.remark ?? '',
      }
    : {
        noticeTitle: '',
        noticeType: '1',
        status: '0',
        noticeContent: '',
        remark: '',
      }

  await drawer.open({
    title: isEdit ? `编辑公告: ${detail?.noticeTitle}` : '新增通知公告',
    subtitle: '保存成功后将自动刷新顶部导航栏的通知铃铛列表',
    size: '640px',
    formSchemas: noticeFormSchemas,
    initialValues,
    formProps: { columns: 2, labelWidth: '88px' },
    onConfirm: async (values) => {
      if (!values) return false
      const payload: SysNoticeForm = {
        noticeId: isEdit && detail ? detail.noticeId : undefined,
        noticeTitle: String(values.noticeTitle ?? '').trim(),
        noticeType: String(values.noticeType ?? '1'),
        status: (values.status as '0' | '1') ?? '0',
        noticeContent: String(values.noticeContent ?? ''),
        remark: String(values.remark ?? ''),
      }
      try {
        if (isEdit) {
          await updateNotice(payload)
          ElMessage.success('公告更新成功')
        } else {
          await createNotice(payload)
          ElMessage.success('公告发布成功')
        }
        void tableRef.value?.reload()
        void appStore.fetchTopNotices()
        return true
      } catch {
        return false
      }
    },
  })
}

async function openPreviewDrawer(row: SysNotice) {
  previewVisible.value = true
  previewLoading.value = true
  previewNotice.value = row
  try {
    const res = await getNotice(row.noticeId)
    previewNotice.value = res.data ?? row
  } finally {
    previewLoading.value = false
  }
}

async function handleDeleteNotices(ids: number[]) {
  if (ids.length === 0) return
  await deleteNotices(ids)
  ElMessage.success(`已删除 ${ids.length} 条通知公告`)
  tableRef.value?.clearSelection()
  void tableRef.value?.reload()
  void appStore.fetchTopNotices()
}

async function handleBatchDelete(rows: SysNotice[]) {
  if (rows.length === 0) return
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${rows.length} 条通知公告吗？`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await handleDeleteNotices(rows.map((r) => r.noticeId))
}
</script>

<template>
  <ProPageLayout
    title="通知公告"
    subtitle="发布与维护系统通知及运营公告，变更实时同步至顶部通知中心"
    :card-header="false"
  >
    <ProTable
      ref="tableRef"
      :columns="columns"
      :request="tableRequest"
      row-key="noticeId"
      :search="true"
      :search-schemas="searchSchemas"
      :search-props="{ defaultCollapsed: false, columns: 4, labelWidth: '76px' }"
      selection
      border
      persistence-key="vending-ops:system-notice"
    >
      <template #toolbar-left>
        <div class="vo-toolbar-group">
          <ElButton
            v-permission="'system:notice:add'"
            type="primary"
            :icon="Plus"
            @click="openNoticeDrawer()"
          >
            新增公告
          </ElButton>
        </div>
      </template>

      <template #selection-actions="{ rows }">
        <ElButton
          v-permission="'system:notice:remove'"
          type="danger"
          size="small"
          :icon="Delete"
          @click="handleBatchDelete(rows as SysNotice[])"
        >
          批量删除
        </ElButton>
      </template>
    </ProTable>

    <!-- Safe Plain-Text Preview Drawer -->
    <ProDrawer
      v-model="previewVisible"
      title="公告详情预览"
      :subtitle="previewNotice ? `编号 #${previewNotice.noticeId}` : ''"
      size="620px"
      :show-footer="false"
    >
      <div v-loading="previewLoading" class="vo-notice-preview">
        <ProDescriptions
          v-if="previewNotice"
          :data="previewNotice"
          :items="previewDescItems"
          :column="2"
          border
          :card="false"
        />

        <div class="vo-notice-body-card">
          <div class="vo-notice-body-label">正文内容 (安全纯文本渲染)</div>
          <div class="vo-notice-body-text">{{ previewContentText }}</div>
        </div>
      </div>
    </ProDrawer>
  </ProPageLayout>
</template>

<style scoped>
.vo-toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vo-notice-preview {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.vo-notice-body-card {
  border: 1px solid var(--vo-border);
  border-radius: 8px;
  padding: 14px 16px;
  background-color: var(--el-fill-color-lighter);
}

.vo-notice-body-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--vo-ink-muted);
  margin-bottom: 10px;
}

.vo-notice-body-text {
  font-size: 14px;
  line-height: 1.75;
  color: var(--vo-ink);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
