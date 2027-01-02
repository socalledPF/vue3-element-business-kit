<script setup lang="ts">
import { ref } from 'vue'
import { ElButton, ElMessage, ElMessageBox } from 'element-plus'
import { Delete, Download, Plus } from '@element-plus/icons-vue'
import { useProDialog } from '@vebk/ui'
import type {
  ProActionItem,
  ProFormSchema,
  ProTable,
  ProTableColumn,
} from '@vebk/ui'
import {
  createPost,
  deletePosts,
  exportPosts,
  getPost,
  listPosts,
  updatePost,
} from '@/api/system'
import type { SysPost, SysPostForm, SysPostQuery } from '@/types/system'
import { createRuoYiTableRequest } from '@/utils/table'

const dialog = useProDialog()
const tableRef = ref<InstanceType<typeof ProTable>>()
const exporting = ref(false)

const searchSchemas: ProFormSchema[] = [
  {
    prop: 'postCode',
    label: '岗位编码',
    valueType: 'input',
    placeholder: '请输入岗位编码',
  },
  {
    prop: 'postName',
    label: '岗位名称',
    valueType: 'input',
    placeholder: '请输入岗位名称',
  },
  {
    prop: 'status',
    label: '岗位状态',
    valueType: 'select',
    dictType: 'sys_normal_disable',
    placeholder: '全部状态',
  },
]

const tableRequest = createRuoYiTableRequest<SysPost>((params) =>
  listPosts(params as SysPostQuery),
)

const columns: ProTableColumn<SysPost>[] = [
  {
    prop: 'postId',
    label: '岗位编号',
    width: 96,
    align: 'center',
  },
  {
    prop: 'postCode',
    label: '岗位编码',
    minWidth: 140,
    copyable: true,
  },
  {
    prop: 'postName',
    label: '岗位名称',
    minWidth: 150,
  },
  {
    prop: 'postSort',
    label: '显示顺序',
    width: 100,
    align: 'center',
  },
  {
    prop: 'status',
    label: '状态',
    width: 100,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_normal_disable',
  },
  {
    prop: 'createTime',
    label: '创建时间',
    width: 170,
  },
  {
    prop: 'remark',
    label: '备注',
    minWidth: 170,
  },
  {
    key: 'action',
    label: '操作',
    valueType: 'action',
    width: 156,
    fixed: 'right',
    actions: (row): ProActionItem<SysPost>[] => [
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:post:edit',
        onClick: () => openPostDialog(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:post:remove',
        confirm: {
          mode: 'messagebox',
          title: '确认删除岗位',
          message: `确定要删除岗位 "${row.postName}" (${row.postCode}) 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeletePosts([row.postId]),
      },
    ],
  },
]

const postFormSchemas: ProFormSchema[] = [
  {
    prop: 'postName',
    label: '岗位名称',
    valueType: 'input',
    required: true,
    fieldProps: { maxlength: 50, showWordLimit: true },
  },
  {
    prop: 'postCode',
    label: '岗位编码',
    valueType: 'input',
    required: true,
    fieldProps: { maxlength: 64, showWordLimit: true },
  },
  {
    prop: 'postSort',
    label: '岗位顺序',
    valueType: 'number',
    required: true,
    fieldProps: { min: 0, max: 9999 },
  },
  {
    prop: 'status',
    label: '岗位状态',
    valueType: 'radio',
    dictType: 'sys_normal_disable',
  },
  {
    prop: 'remark',
    label: '备注说明',
    valueType: 'textarea',
    fieldProps: { rows: 3, maxlength: 500, showWordLimit: true },
  },
]

async function openPostDialog(row?: SysPost) {
  const isEdit = Boolean(row)
  let detail: SysPost | undefined = row

  if (isEdit && row) {
    try {
      const res = await getPost(row.postId)
      detail = res.data ?? row
    } catch {
      return
    }
  }

  const initialValues: Record<string, unknown> = isEdit && detail
    ? {
        postId: detail.postId,
        postName: detail.postName,
        postCode: detail.postCode,
        postSort: detail.postSort ?? 0,
        status: detail.status ?? '0',
        remark: detail.remark ?? '',
      }
    : {
        postName: '',
        postCode: '',
        postSort: 0,
        status: '0',
        remark: '',
      }

  await dialog.open({
    title: isEdit ? `编辑岗位: ${detail?.postName}` : '新增岗位',
    width: '520px',
    formSchemas: postFormSchemas,
    initialValues,
    formProps: { labelWidth: '88px' },
    onConfirm: async (values) => {
      if (!values) return false
      const payload: SysPostForm = {
        postId: isEdit && detail ? detail.postId : undefined,
        postName: String(values.postName ?? '').trim(),
        postCode: String(values.postCode ?? '').trim(),
        postSort: Number(values.postSort ?? 0),
        status: (values.status as '0' | '1') ?? '0',
        remark: String(values.remark ?? ''),
      }
      try {
        if (isEdit) {
          await updatePost(payload)
          ElMessage.success('岗位更新成功')
        } else {
          await createPost(payload)
          ElMessage.success('岗位创建成功')
        }
        void tableRef.value?.reload()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleDeletePosts(ids: number[]) {
  if (ids.length === 0) return
  await deletePosts(ids)
  ElMessage.success(`已删除 ${ids.length} 条岗位记录`)
  tableRef.value?.clearSelection()
  void tableRef.value?.reload()
}

async function handleBatchDelete(rows: SysPost[]) {
  if (rows.length === 0) return
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${rows.length} 个岗位吗？`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await handleDeletePosts(rows.map((r) => r.postId))
}

async function handleExport() {
  if (exporting.value) return
  exporting.value = true
  try {
    const query = (tableRef.value?.getSearchParams() ?? {}) as SysPostQuery
    await exportPosts(query)
    ElMessage.success('岗位数据导出成功')
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <ProPageLayout
    title="岗位管理"
    subtitle="维护组织岗位编码、岗位名称、显示顺序与启用状态"
    :card-header="false"
  >
    <ProTable
      ref="tableRef"
      :columns="columns"
      :request="tableRequest"
      row-key="postId"
      :search="true"
      :search-schemas="searchSchemas"
      :search-props="{ defaultCollapsed: false, columns: 4, labelWidth: '76px' }"
      selection
      border
      persistence-key="vending-ops:system-post"
    >
      <template #toolbar-left>
        <div class="vo-toolbar-group">
          <ElButton
            v-permission="'system:post:add'"
            type="primary"
            :icon="Plus"
            @click="openPostDialog()"
          >
            新增岗位
          </ElButton>
          <ElButton
            v-permission="'system:post:export'"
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
          v-permission="'system:post:remove'"
          type="danger"
          size="small"
          :icon="Delete"
          @click="handleBatchDelete(rows as SysPost[])"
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
