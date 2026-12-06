<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElMessage } from 'element-plus'
import type { FormItemRule } from 'element-plus'
import { Delete, Edit, Plus, Upload, View } from '@element-plus/icons-vue'
import { useProDialog } from '@vebk/ui'
import { createBusinessValidators, moneyToChinese } from '@vebk/ui/utils'
import type {
  ProDescriptionItem,
  ProFilterView,
  ProFormSchema,
  ProImportColumn,
  ProTable,
  ProTableColumn,
} from '@vebk/ui'
import {
  DEPARTMENTS,
  membersRef,
  mockBatchSaveMembers,
  mockDeleteMembers,
  mockFetchMembers,
  mockSaveMember,
} from '../mock/db'
import type { MemberRecord } from '../mock/db'

const tableRef = ref<InstanceType<typeof ProTable>>()
const { open: openDialog } = useProDialog()

const selectedDept = ref('all')
const detailOpen = ref(false)
const activeMember = ref<MemberRecord | null>(null)
const importOpen = ref(false)

const deptCounts = computed<Record<string, number>>(() => {
  const map: Record<string, number> = { all: membersRef.value.length }
  for (const m of membersRef.value) {
    map[m.department] = (map[m.department] ?? 0) + 1
  }
  return map
})

const defaultTableParams = computed(() =>
  selectedDept.value === 'all' ? {} : { department: selectedDept.value },
)

function selectDepartment(deptKey: string) {
  selectedDept.value = deptKey
  void tableRef.value?.reload()
}

const presetViews: ProFilterView[] = [
  { id: 'active-rd', name: '在职研发骨干', params: { status: 'active', department: 'rd' } },
  { id: 'probation', name: '试用期关注', params: { status: 'probation' } },
]

const v = createBusinessValidators({ trigger: 'blur' })

const memberFormSchemas: ProFormSchema[] = [
  { prop: 'g_basic', label: '基础档案', valueType: 'group' },
  { prop: 'name', label: '员工姓名', required: true, colSpan: 12 },
  {
    prop: 'department',
    label: '所属部门',
    valueType: 'select',
    dictType: 'department',
    required: true,
    colSpan: 12,
  },
  {
    prop: 'role',
    label: '岗位级别',
    valueType: 'select',
    dictType: 'role_type',
    required: true,
    colSpan: 12,
  },
  {
    prop: 'status',
    label: '在职状态',
    valueType: 'select',
    dictType: 'user_status',
    required: true,
    colSpan: 12,
  },
  { prop: 'g_contact', label: '联系与薪酬', valueType: 'group' },
  // Cast bridges published @vebk/ui@1.1.0 BusinessFormRule variance (fixed in source for 1.1.1)
  { prop: 'phone', label: '手机号', rules: [v.phone({ required: true }) as FormItemRule], colSpan: 12 },
  { prop: 'email', label: '企业邮箱', rules: [v.email({ required: true }) as FormItemRule], colSpan: 12 },
  {
    prop: 'salary',
    label: '月薪标准',
    valueType: 'number',
    defaultValue: 20000,
    rules: [v.moneyRange({ required: true, min: 4000, max: 200000 }) as FormItemRule],
    colSpan: 12,
    fieldProps: { min: 4000, step: 1000 },
  },
  { prop: 'remark', label: '岗位说明', valueType: 'textarea', colSpan: 24 },
]

const importColumns: ProImportColumn[] = [
  { prop: 'name', label: '员工姓名', required: true, example: '陆明远' },
  { prop: 'department', label: '部门编码', required: true, example: 'rd' },
  { prop: 'phone', label: '手机号', type: 'phone', required: true, example: '13811112222' },
  { prop: 'salary', label: '月薪', type: 'number', required: true, example: 24000 },
]

const detailItems: ProDescriptionItem<MemberRecord>[] = [
  { prop: 'code', label: '员工工号', copyable: true },
  { prop: 'name', label: '姓名' },
  { prop: 'status', label: '在职状态', valueType: 'dict', dictType: 'user_status', dictMode: 'dot' },
  { prop: 'department', label: '所属部门', valueType: 'dict', dictType: 'department' },
  { prop: 'role', label: '岗位级别', valueType: 'dict', dictType: 'role_type' },
  { prop: 'salary', label: '月薪标准', valueType: 'money' },
  {
    prop: 'salaryChinese',
    label: '月薪大写',
    span: 2,
    formatter: (_val, row) => moneyToChinese(row.salary, '-'),
  },
  { prop: 'phone', label: '手机号', desensitize: 'phone', copyable: true },
  { prop: 'email', label: '企业邮箱', desensitize: 'email', copyable: true },
  { prop: 'idCard', label: '身份证号', desensitize: 'idCard', span: 2 },
  { prop: 'kpiRate', label: '季度绩效', valueType: 'percent' },
  { prop: 'joinedAt', label: '入职时间', valueType: 'datetime' },
  { prop: 'remark', label: '岗位说明', span: 2 },
]

function openDetail(row: MemberRecord) {
  activeMember.value = row
  detailOpen.value = true
}

async function openCreateOrEdit(record?: MemberRecord) {
  await openDialog({
    title: record ? `编辑员工 — ${record.name}` : '新增企业员工',
    subtitle: '由 useProDialog() 驱动，自动继承当前 ProConfigProvider 字典与权限上下文',
    width: '660px',
    formSchemas: memberFormSchemas,
    formProps: { columns: 2, labelWidth: '88px' },
    initialValues: record
      ? { ...record }
      : {
          department: selectedDept.value === 'all' ? 'rd' : selectedDept.value,
          role: 'member',
          status: 'active',
          salary: 20000,
        },
    onConfirm: async (values) => {
      const saved = await mockSaveMember(values ?? {}, record?.id)
      ElMessage.success(record ? `已更新成员 ${saved.name}` : `已入职建档 ${saved.name}`)
      await tableRef.value?.refresh()
      return saved
    },
  })
}

async function handleBatchDelete(rows: Record<string, any>[], clear: () => void) {
  await mockDeleteMembers(rows.map((r) => Number(r.id)))
  ElMessage.success(`已批量移除 ${rows.length} 名员工`)
  clear()
  await tableRef.value?.refresh()
}

async function handleBatchImport(rows: Record<string, any>[]) {
  await mockBatchSaveMembers(rows)
  ElMessage.success(`已成功批量导入 ${rows.length} 名员工`)
  await tableRef.value?.refresh()
}

const columns: ProTableColumn<MemberRecord>[] = [
  { prop: 'code', label: '工号', width: 112, copyable: true, fixed: 'left' },
  {
    prop: 'name',
    label: '姓名',
    minWidth: 105,
    search: { placeholder: '输入姓名或工号' },
    valueType: 'link',
    onLinkClick: (row) => openDetail(row),
  },
  {
    prop: 'department',
    label: '所属部门',
    minWidth: 128,
    valueType: 'dict',
    dictType: 'department',
    search: true,
    editable: true,
  },
  {
    prop: 'role',
    label: '岗位级别',
    minWidth: 112,
    valueType: 'dict',
    dictType: 'role_type',
    search: true,
  },
  {
    prop: 'status',
    label: '在职状态',
    width: 108,
    valueType: 'dict',
    dictType: 'user_status',
    dictMode: 'dot',
    search: true,
    editable: true,
  },
  { prop: 'phone', label: '手机号', width: 152, desensitize: 'phone', copyable: true },
  {
    prop: 'salary',
    label: '月薪标准',
    width: 136,
    valueType: 'money',
    sortable: 'custom',
    align: 'right',
    editable: true,
    summary: 'sum',
  },
  { prop: 'kpiRate', label: '绩效达标', width: 104, valueType: 'percent', align: 'right', summary: 'avg' },
  {
    prop: 'actions',
    label: '操作',
    width: 210,
    fixed: 'right',
    valueType: 'action',
    actionMaxVisible: 2,
    actions: (row, index) => [
      {
        key: 'inline-edit',
        label: '行内编辑',
        icon: Edit,
        permission: 'member:edit',
        onClick: () => {
          tableRef.value?.startEdit(row, index)
        },
      },
      {
        key: 'detail',
        label: '详情',
        icon: View,
        permission: 'member:view',
        onClick: () => openDetail(row),
      },
      {
        key: 'modal-edit',
        label: '弹窗编辑',
        icon: Edit,
        permission: 'member:edit',
        onClick: () => {
          void openCreateOrEdit(row)
        },
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        icon: Delete,
        permission: 'member:delete',
        confirm: {
          mode: 'messagebox',
          message: `删除后不可恢复，确认移除成员「${row.name}」吗？`,
          type: 'error',
        },
        onClick: async () => {
          await mockDeleteMembers([row.id])
          ElMessage.success(`已删除 ${row.name}`)
          await tableRef.value?.refresh()
        },
      },
    ],
  },
]
</script>

<template>
  <ProPageLayout
    title="组织架构与员工花名册"
    subtitle="演示 ProSplitLayout + ProTable（搜索/视图/行内编辑/脱敏/汇总/导出/列持久化）+ useProDialog + ProDrawer + ProImport"
    :card-header="false"
  >
    <ProSplitLayout left-title="组织架构" :left-width="232" :min-left-width="190" :max-left-width="320">
      <template #left>
        <div class="org-dept-list">
          <button
            v-for="dept in DEPARTMENTS"
            :key="dept.key"
            type="button"
            class="org-dept-item"
            :class="{ 'is-active': selectedDept === dept.key }"
            @click="selectDepartment(dept.key)"
          >
            <div class="org-dept-main">
              <span class="org-dept-name">{{ dept.label }}</span>
              <span class="org-dept-sub">{{ dept.code }} | 负责人 {{ dept.leader }}</span>
            </div>
            <span class="org-dept-count tabular-nums">{{ deptCounts[dept.key] ?? 0 }}</span>
          </button>
        </div>
      </template>

      <ProTable
        ref="tableRef"
        title="成员列表"
        subtitle="支持拖拽左侧组织树分割线、切换筛选视图与导出脱敏 CSV"
        row-key="id"
        :columns="columns"
        :request="mockFetchMembers"
        :default-params="defaultTableParams"
        :pagination="{ pageSize: 8, pageSizes: [8, 15, 30] }"
        :editable="{
          mode: 'single',
          onSave: async (row) => {
            await mockSaveMember(row, row.id)
            ElMessage.success(`已保存修改：${row.name}`)
          },
        }"
        selection
        reserve-selection
        show-index
        show-expand
        exportable
        :export-config="{ filename: 'cloudpulse-members' }"
        :filter-views="{
          presetViews,
          persistenceKey: 'cloudpulse-member-views',
        }"
        persistence-key="cloudpulse-member-table"
      >
        <template #expand="{ row }">
          <div class="org-expand-row">
            <span><strong>企业邮箱：</strong>{{ row.email }}</span>
            <span><strong>入职时间：</strong>{{ row.joinedAt }}</span>
            <span><strong>岗位说明：</strong>{{ row.remark || '暂无说明' }}</span>
          </div>
        </template>

        <template #toolbar-right>
          <ElButton
            v-permission="'member:import'"
            :icon="Upload"
            @click="importOpen = true"
          >
            批量导入
          </ElButton>
          <ElButton
            v-permission="'member:create'"
            type="primary"
            :icon="Plus"
            @click="openCreateOrEdit()"
          >
            新增员工
          </ElButton>
        </template>

        <template #selection-actions="{ rows, clear }">
          <ElButton
            v-permission="'member:delete'"
            type="danger"
            size="small"
            @click="handleBatchDelete(rows, clear)"
          >
            批量移除 ({{ rows.length }})
          </ElButton>
        </template>
      </ProTable>
    </ProSplitLayout>

    <ProDrawer
      v-model="detailOpen"
      :title="activeMember ? `员工档案 — ${activeMember.name}` : '员工档案'"
      subtitle="敏感字段默认脱敏，点击眼睛图标可临时切换明文"
      size="620px"
      :show-footer="false"
    >
      <ProDescriptions
        v-if="activeMember"
        :data="activeMember"
        :items="detailItems"
        :column="2"
        border
      />
    </ProDrawer>

    <ProImport
      v-model="importOpen"
      mode="dialog"
      title="批量导入企业员工"
      :columns="importColumns"
      template-filename="cloudpulse-member-template.csv"
      :on-import="handleBatchImport"
    />
  </ProPageLayout>
</template>

<style scoped>
.org-dept-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.org-dept-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 9px 10px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.org-dept-item:hover {
  background-color: var(--el-fill-color-light);
}

.org-dept-item.is-active {
  border-color: var(--el-color-primary-light-5);
  background-color: var(--el-color-primary-light-9);
}

.org-dept-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.org-dept-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--cp-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.org-dept-item.is-active .org-dept-name {
  color: var(--el-color-primary);
}

.org-dept-sub {
  font-size: 11px;
  color: var(--cp-ink-muted);
}

.org-dept-count {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  background-color: var(--el-fill-color);
  color: var(--cp-ink-secondary);
}

.org-expand-row {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  padding: 8px 20px;
  font-size: 13px;
  color: var(--cp-ink-secondary);
}
</style>
