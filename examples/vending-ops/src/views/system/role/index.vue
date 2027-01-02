<script setup lang="ts">
import { h, nextTick, reactive, ref } from 'vue'
import {
  ElButton,
  ElCheckbox,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElRadio,
  ElRadioGroup,
  ElSelect,
  ElSwitch,
  ElTag,
  ElTree,
} from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import {
  CircleCheck,
  Delete,
  Download,
  Plus,
  UserFilled,
} from '@element-plus/icons-vue'
import { ProDictTag } from '@vebk/ui'
import type {
  ProActionItem,
  ProFormSchema,
  ProTable,
  ProTableColumn,
  VebkDictItem,
} from '@vebk/ui'
import {
  cancelAuthUser,
  cancelAuthUserAll,
  changeRoleStatus,
  createRole,
  deleteRoles,
  exportRoles,
  getMenuTreeSelect,
  getRole,
  getRoleDeptTree,
  getRoleMenuTreeSelect,
  listAllocatedUsers,
  listRoles,
  listUnallocatedUsers,
  selectAuthUserAll,
  updateRole,
  updateRoleDataScope,
} from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import type { TreeSelect } from '@/types/api'
import type {
  RoleAuthUserQuery,
  RoleDataScope,
  SysRole,
  SysRoleForm,
  SysRoleQuery,
  SysUser,
} from '@/types/system'
import { buildSystemTimeRange } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const authStore = useAuthStore()

const tableRef = ref<InstanceType<typeof ProTable>>()
const exporting = ref(false)
const statusLoadingMap = reactive<Record<number, boolean>>({})

const isAdminRole = (row: SysRole): boolean => row.roleId === 1 || Boolean(row.admin)

const DATA_SCOPE_OPTIONS: VebkDictItem[] = [
  { label: '全部数据权限', value: '1', tagType: 'primary' },
  { label: '自定数据权限', value: '2', tagType: 'warning' },
  { label: '本部门数据权限', value: '3', tagType: 'success' },
  { label: '本部门及以下数据权限', value: '4', tagType: 'info' },
  { label: '仅本人数据权限', value: '5', tagType: 'danger' },
]

// Role search & table
const searchSchemas: ProFormSchema[] = [
  {
    prop: 'roleName',
    label: '角色名称',
    valueType: 'input',
    placeholder: '请输入角色名称',
  },
  {
    prop: 'roleKey',
    label: '权限字符',
    valueType: 'input',
    placeholder: '请输入权限字符',
  },
  {
    prop: 'status',
    label: '角色状态',
    valueType: 'select',
    dictType: 'sys_normal_disable',
    placeholder: '全部状态',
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

function mapRoleQueryParams(raw: Record<string, unknown>): Record<string, unknown> {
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

const tableRequest = createRuoYiTableRequest<SysRole>(
  (params) => listRoles(params as SysRoleQuery),
  mapRoleQueryParams,
)

const columns: ProTableColumn<SysRole>[] = [
  {
    prop: 'roleId',
    label: '角色编号',
    width: 88,
    align: 'center',
  },
  {
    prop: 'roleName',
    label: '角色名称',
    minWidth: 140,
  },
  {
    prop: 'roleKey',
    label: '权限字符',
    minWidth: 140,
    copyable: true,
  },
  {
    prop: 'roleSort',
    label: '显示顺序',
    width: 96,
    align: 'center',
  },
  {
    prop: 'dataScope',
    label: '数据范围',
    width: 164,
    valueType: 'dict',
    dictOptions: DATA_SCOPE_OPTIONS,
  },
  {
    prop: 'status',
    label: '状态',
    width: 132,
    align: 'center',
    render: ({ row }) =>
      h('div', { class: 'vo-status-cell' }, [
        h(ElSwitch, {
          modelValue: row.status ?? '0',
          activeValue: '0',
          inactiveValue: '1',
          size: 'small',
          loading: Boolean(statusLoadingMap[row.roleId]),
          disabled: isAdminRole(row) || !authStore.can('system:role:edit'),
          'onUpdate:modelValue': (val: string | number | boolean) => {
            void handleStatusToggle(row, String(val) as '0' | '1')
          },
        }),
        h(ProDictTag, {
          value: row.status ?? '0',
          dictType: 'sys_normal_disable',
          mode: 'text',
        }),
      ]),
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
    width: 248,
    fixed: 'right',
    actionMaxVisible: 3,
    actions: (row): ProActionItem<SysRole>[] => [
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:role:edit',
        disabled: isAdminRole(row),
        tooltip: isAdminRole(row) ? '超级管理员角色受保护' : undefined,
        onClick: () => openRoleDrawer(row),
      },
      {
        key: 'dataScope',
        label: '数据权限',
        type: 'primary',
        icon: CircleCheck,
        permission: 'system:role:edit',
        disabled: isAdminRole(row),
        onClick: () => openDataScopeDrawer(row),
      },
      {
        key: 'authUser',
        label: '分配用户',
        type: 'primary',
        icon: UserFilled,
        permission: 'system:role:edit',
        disabled: isAdminRole(row),
        onClick: () => openAuthUserDrawer(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:role:remove',
        disabled: isAdminRole(row),
        confirm: {
          mode: 'messagebox',
          title: '确认删除',
          message: `确定要删除角色 "${row.roleName}" 吗？`,
          type: 'warning',
        },
        onClick: () => handleDeleteRoles([row.roleId]),
      },
    ],
  },
]

// Tree utility helpers
function collectTreeIds(nodes: TreeSelect[]): number[] {
  const result: number[] = []
  for (const node of nodes) {
    result.push(node.id)
    if (node.children?.length) {
      result.push(...collectTreeIds(node.children))
    }
  }
  return result
}

function toggleTreeExpand(treeRef: InstanceType<typeof ElTree> | undefined, expanded: boolean) {
  if (!treeRef) return
  const nodesMap = (treeRef.store as unknown as { nodesMap?: Record<string, { expanded: boolean }> })
    ?.nodesMap
  if (!nodesMap) return
  for (const key of Object.keys(nodesMap)) {
    nodesMap[key].expanded = expanded
  }
}

// Inline status change
async function handleStatusToggle(row: SysRole, nextStatus: '0' | '1') {
  if (isAdminRole(row)) return
  const actionText = nextStatus === '0' ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(
      `确认要${actionText}角色 "${row.roleName}" 吗？`,
      '状态变更确认',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
  } catch {
    return
  }

  statusLoadingMap[row.roleId] = true
  try {
    await changeRoleStatus(row.roleId, nextStatus)
    row.status = nextStatus
    ElMessage.success(`已${actionText}角色 ${row.roleName}`)
  } finally {
    statusLoadingMap[row.roleId] = false
  }
}

// ---------- Create / Edit Role Drawer ----------
const roleDrawerVisible = ref(false)
const roleDrawerLoading = ref(false)
const roleDrawerSubmitting = ref(false)
const roleIsEdit = ref(false)
const roleFormRef = ref<FormInstance>()
const menuTreeRef = ref<InstanceType<typeof ElTree>>()
const menuTreeData = ref<TreeSelect[]>([])
const menuExpandAll = ref(false)
const menuSelectAll = ref(false)

const roleForm = reactive<SysRoleForm>({
  roleId: undefined,
  roleName: '',
  roleKey: '',
  roleSort: 0,
  status: '0',
  menuCheckStrictly: true,
  deptCheckStrictly: true,
  menuIds: [],
  remark: '',
})

const roleRules: FormRules = {
  roleName: [
    { required: true, message: '请输入角色名称', trigger: 'blur' },
    { max: 30, message: '角色名称不能超过 30 个字符', trigger: 'blur' },
  ],
  roleKey: [
    { required: true, message: '请输入权限字符', trigger: 'blur' },
    { max: 100, message: '权限字符不能超过 100 个字符', trigger: 'blur' },
  ],
  roleSort: [{ required: true, message: '请输入显示顺序', trigger: 'blur' }],
}

async function openRoleDrawer(row?: SysRole) {
  roleIsEdit.value = Boolean(row)
  roleDrawerVisible.value = true
  roleDrawerLoading.value = true
  menuExpandAll.value = false
  menuSelectAll.value = false
  menuTreeData.value = []

  try {
    if (row) {
      const [detailRes, menuRes] = await Promise.all([
        getRole(row.roleId),
        getRoleMenuTreeSelect(row.roleId),
      ])
      const detail = detailRes.data ?? row
      roleForm.roleId = detail.roleId
      roleForm.roleName = detail.roleName
      roleForm.roleKey = detail.roleKey
      roleForm.roleSort = detail.roleSort ?? 0
      roleForm.status = detail.status ?? '0'
      roleForm.menuCheckStrictly = detail.menuCheckStrictly ?? true
      roleForm.deptCheckStrictly = detail.deptCheckStrictly ?? true
      roleForm.remark = detail.remark ?? ''
      menuTreeData.value = menuRes.menus ?? []

      await nextTick()
      roleFormRef.value?.clearValidate()
      menuTreeRef.value?.setCheckedKeys([], false)
      for (const id of menuRes.checkedKeys ?? []) {
        menuTreeRef.value?.setChecked(id, true, false)
      }
    } else {
      const menuRes = await getMenuTreeSelect()
      roleForm.roleId = undefined
      roleForm.roleName = ''
      roleForm.roleKey = ''
      roleForm.roleSort = 0
      roleForm.status = '0'
      roleForm.menuCheckStrictly = true
      roleForm.deptCheckStrictly = true
      roleForm.remark = ''
      menuTreeData.value = menuRes.data ?? []

      await nextTick()
      roleFormRef.value?.clearValidate()
      menuTreeRef.value?.setCheckedKeys([], false)
    }
  } finally {
    roleDrawerLoading.value = false
  }
}

function handleMenuExpandToggle(val: string | number | boolean) {
  toggleTreeExpand(menuTreeRef.value, Boolean(val))
}

function handleMenuSelectAllToggle(val: string | number | boolean) {
  if (!menuTreeRef.value) return
  const allIds = val ? collectTreeIds(menuTreeData.value) : []
  menuTreeRef.value.setCheckedKeys(allIds, false)
}

function getMergedMenuIds(): number[] {
  if (!menuTreeRef.value) return []
  const checked = menuTreeRef.value.getCheckedKeys()
  const halfChecked = menuTreeRef.value.getHalfCheckedKeys()
  return Array.from(new Set([...checked, ...halfChecked].map(Number)))
}

async function handleRoleConfirm() {
  if (!roleFormRef.value) return false
  const valid = await roleFormRef.value.validate().catch(() => false)
  if (!valid) return false

  roleDrawerSubmitting.value = true
  try {
    const payload: SysRoleForm = {
      roleId: roleForm.roleId,
      roleName: roleForm.roleName.trim(),
      roleKey: roleForm.roleKey.trim(),
      roleSort: Number(roleForm.roleSort ?? 0),
      status: roleForm.status ?? '0',
      menuCheckStrictly: Boolean(roleForm.menuCheckStrictly),
      deptCheckStrictly: Boolean(roleForm.deptCheckStrictly),
      menuIds: getMergedMenuIds(),
      remark: roleForm.remark ?? '',
    }
    if (roleIsEdit.value) {
      await updateRole(payload)
      ElMessage.success('角色更新成功')
    } else {
      await createRole(payload)
      ElMessage.success('角色创建成功')
    }
    void tableRef.value?.reload()
    return true
  } catch {
    return false
  } finally {
    roleDrawerSubmitting.value = false
  }
}

// ---------- Data Scope Drawer ----------
const dataScopeVisible = ref(false)
const dataScopeLoading = ref(false)
const dataScopeSubmitting = ref(false)
const deptTreeRef = ref<InstanceType<typeof ElTree>>()
const roleDeptTree = ref<TreeSelect[]>([])
const deptExpandAll = ref(true)
const deptSelectAll = ref(false)

const dataScopeForm = reactive<{
  roleId: number
  roleName: string
  roleKey: string
  dataScope: RoleDataScope
  deptCheckStrictly: boolean
}>({
  roleId: 0,
  roleName: '',
  roleKey: '',
  dataScope: '1',
  deptCheckStrictly: true,
})

async function openDataScopeDrawer(row: SysRole) {
  dataScopeVisible.value = true
  dataScopeLoading.value = true
  deptExpandAll.value = true
  deptSelectAll.value = false
  roleDeptTree.value = []

  try {
    const [detailRes, deptRes] = await Promise.all([
      getRole(row.roleId),
      getRoleDeptTree(row.roleId),
    ])
    const detail = detailRes.data ?? row
    dataScopeForm.roleId = detail.roleId
    dataScopeForm.roleName = detail.roleName
    dataScopeForm.roleKey = detail.roleKey
    dataScopeForm.dataScope = detail.dataScope ?? '1'
    dataScopeForm.deptCheckStrictly = detail.deptCheckStrictly ?? true
    roleDeptTree.value = deptRes.depts ?? []

    await nextTick()
    if (deptTreeRef.value) {
      deptTreeRef.value.setCheckedKeys([], false)
      for (const id of deptRes.checkedKeys ?? []) {
        deptTreeRef.value.setChecked(id, true, false)
      }
    }
  } finally {
    dataScopeLoading.value = false
  }
}

function handleDeptExpandToggle(val: string | number | boolean) {
  toggleTreeExpand(deptTreeRef.value, Boolean(val))
}

function handleDeptSelectAllToggle(val: string | number | boolean) {
  if (!deptTreeRef.value) return
  const allIds = val ? collectTreeIds(roleDeptTree.value) : []
  deptTreeRef.value.setCheckedKeys(allIds, false)
}

function getMergedDeptIds(): number[] {
  if (dataScopeForm.dataScope !== '2' || !deptTreeRef.value) return []
  const checked = deptTreeRef.value.getCheckedKeys()
  const halfChecked = deptTreeRef.value.getHalfCheckedKeys()
  return Array.from(new Set([...checked, ...halfChecked].map(Number)))
}

async function handleDataScopeConfirm() {
  dataScopeSubmitting.value = true
  try {
    await updateRoleDataScope({
      roleId: dataScopeForm.roleId,
      dataScope: dataScopeForm.dataScope,
      deptCheckStrictly: Boolean(dataScopeForm.deptCheckStrictly),
      deptIds: getMergedDeptIds(),
    })
    ElMessage.success('数据权限已保存')
    void tableRef.value?.refresh()
    return true
  } catch {
    return false
  } finally {
    dataScopeSubmitting.value = false
  }
}

// ---------- Allocated Users Drawer + Unallocated Picker ----------
const authUserDrawerVisible = ref(false)
const authUserRole = ref<SysRole | null>(null)
const allocatedTableRef = ref<InstanceType<typeof ProTable>>()

const unallocatedDialogVisible = ref(false)
const unallocatedTableRef = ref<InstanceType<typeof ProTable>>()
const unallocatedSelectedIds = ref<number[]>([])
const assigningUsers = ref(false)

const authUserSearchSchemas: ProFormSchema[] = [
  {
    prop: 'userName',
    label: '用户名称',
    valueType: 'input',
    placeholder: '请输入用户名称',
  },
  {
    prop: 'phonenumber',
    label: '手机号码',
    valueType: 'input',
    placeholder: '请输入手机号码',
  },
]

const allocatedRequest = createRuoYiTableRequest<SysUser>(
  (params) => listAllocatedUsers(params as unknown as RoleAuthUserQuery),
  (raw) => ({
    ...raw,
    roleId: authUserRole.value?.roleId ?? 0,
  }),
)

const unallocatedRequest = createRuoYiTableRequest<SysUser>(
  (params) => listUnallocatedUsers(params as unknown as RoleAuthUserQuery),
  (raw) => ({
    ...raw,
    roleId: authUserRole.value?.roleId ?? 0,
  }),
)

const allocatedColumns: ProTableColumn<SysUser>[] = [
  { prop: 'userName', label: '用户名称', minWidth: 110 },
  { prop: 'nickName', label: '用户昵称', minWidth: 110 },
  { prop: 'email', label: '邮箱', minWidth: 150 },
  { prop: 'phonenumber', label: '手机', width: 124 },
  {
    prop: 'status',
    label: '状态',
    width: 86,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_normal_disable',
  },
  {
    key: 'action',
    label: '操作',
    valueType: 'action',
    width: 100,
    fixed: 'right',
    actions: (row): ProActionItem<SysUser>[] => [
      {
        key: 'cancel',
        label: '取消授权',
        type: 'danger',
        permission: 'system:role:edit',
        confirm: {
          mode: 'messagebox',
          title: '取消授权确认',
          message: `确认要取消用户 "${row.userName}" 的当前角色授权吗？`,
          type: 'warning',
        },
        onClick: async () => {
          if (!authUserRole.value) return
          await cancelAuthUser(row.userId, authUserRole.value.roleId)
          ElMessage.success('已取消该用户角色授权')
          void allocatedTableRef.value?.reload()
        },
      },
    ],
  },
]

const unallocatedColumns: ProTableColumn<SysUser>[] = [
  { prop: 'userName', label: '用户名称', minWidth: 110 },
  { prop: 'nickName', label: '用户昵称', minWidth: 110 },
  { prop: 'email', label: '邮箱', minWidth: 150 },
  { prop: 'phonenumber', label: '手机', width: 124 },
  {
    prop: 'status',
    label: '状态',
    width: 86,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_normal_disable',
  },
  { prop: 'createTime', label: '创建时间', width: 162 },
]

function openAuthUserDrawer(row: SysRole) {
  authUserRole.value = row
  authUserDrawerVisible.value = true
  void nextTick(() => {
    void allocatedTableRef.value?.reload()
  })
}

async function handleBatchCancelAuthUsers(rows: SysUser[]) {
  if (!authUserRole.value || rows.length === 0) return
  try {
    await ElMessageBox.confirm(
      `确认批量取消选中的 ${rows.length} 位用户的角色授权吗？`,
      '批量取消授权',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await cancelAuthUserAll(
    authUserRole.value.roleId,
    rows.map((u) => u.userId),
  )
  ElMessage.success(`已取消 ${rows.length} 位用户的授权`)
  allocatedTableRef.value?.clearSelection()
  void allocatedTableRef.value?.reload()
}

function openUnallocatedPicker() {
  unallocatedSelectedIds.value = []
  unallocatedDialogVisible.value = true
  void nextTick(() => {
    unallocatedTableRef.value?.clearSelection()
    void unallocatedTableRef.value?.reload()
  })
}

function handleUnallocatedSelectionChange(rows: SysUser[]) {
  unallocatedSelectedIds.value = rows.map((u) => u.userId)
}

async function handleSelectUsersConfirm() {
  if (!authUserRole.value) return false
  if (unallocatedSelectedIds.value.length === 0) {
    ElMessage.warning('请至少选择一位待分配的用户')
    return false
  }
  assigningUsers.value = true
  try {
    await selectAuthUserAll(authUserRole.value.roleId, unallocatedSelectedIds.value)
    ElMessage.success(`已为 ${unallocatedSelectedIds.value.length} 位用户分配角色`)
    void allocatedTableRef.value?.reload()
    return true
  } catch {
    return false
  } finally {
    assigningUsers.value = false
  }
}

// Delete & Export Roles
async function handleDeleteRoles(ids: number[]) {
  const deletable = ids.filter((id) => id !== 1)
  if (deletable.length === 0) {
    ElMessage.warning('超级管理员角色不可删除')
    return
  }
  await deleteRoles(deletable)
  ElMessage.success(`已删除 ${deletable.length} 条角色记录`)
  tableRef.value?.clearSelection()
  void tableRef.value?.reload()
}

async function handleBatchDelete(rows: SysRole[]) {
  const deletable = rows.filter((r) => !isAdminRole(r)).map((r) => r.roleId)
  if (deletable.length === 0) {
    ElMessage.warning('超级管理员角色受保护，无可删除项')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${deletable.length} 个角色吗？`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await handleDeleteRoles(deletable)
}

async function handleExport() {
  if (exporting.value) return
  exporting.value = true
  try {
    const rawSearch = tableRef.value?.getSearchParams() ?? {}
    const mapped = mapRoleQueryParams(rawSearch) as SysRoleQuery
    await exportRoles(mapped)
    ElMessage.success('角色数据导出成功')
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <ProPageLayout
    title="角色管理"
    subtitle="维护角色权限标识、菜单功能权限树、自定义部门数据权限范围及已授权用户"
    :card-header="false"
  >
    <ProTable
      ref="tableRef"
      :columns="columns"
      :request="tableRequest"
      row-key="roleId"
      :search="true"
      :search-schemas="searchSchemas"
      :search-props="{ defaultCollapsed: false, columns: 3, labelWidth: '76px' }"
      selection
      border
      persistence-key="vending-ops:system-role"
    >
      <template #toolbar-left>
        <div class="vo-toolbar-group">
          <ElButton
            v-permission="'system:role:add'"
            type="primary"
            :icon="Plus"
            @click="openRoleDrawer()"
          >
            新增角色
          </ElButton>
          <ElButton
            v-permission="'system:role:export'"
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
          v-permission="'system:role:remove'"
          type="danger"
          size="small"
          :icon="Delete"
          @click="handleBatchDelete(rows as SysRole[])"
        >
          批量删除
        </ElButton>
      </template>
    </ProTable>

    <!-- Create / Edit Role Drawer -->
    <ProDrawer
      v-model="roleDrawerVisible"
      :title="roleIsEdit ? `编辑角色: ${roleForm.roleName}` : '新增角色'"
      subtitle="配置角色基础信息及菜单功能权限树"
      size="580px"
      :confirm-loading="roleDrawerSubmitting"
      :on-confirm="handleRoleConfirm"
    >
      <ElForm
        ref="roleFormRef"
        v-loading="roleDrawerLoading"
        :model="roleForm"
        :rules="roleRules"
        label-width="92px"
      >
        <ElFormItem label="角色名称" prop="roleName">
          <ElInput v-model="roleForm.roleName" maxlength="30" placeholder="请输入角色名称" />
        </ElFormItem>

        <ElFormItem label="权限字符" prop="roleKey">
          <ElInput v-model="roleForm.roleKey" maxlength="100" placeholder="如: common / auditor" />
        </ElFormItem>

        <ElFormItem label="显示顺序" prop="roleSort">
          <ElInputNumber v-model="roleForm.roleSort" :min="0" controls-position="right" />
        </ElFormItem>

        <ElFormItem label="角色状态" prop="status">
          <ElRadioGroup v-model="roleForm.status">
            <ElRadio value="0">正常</ElRadio>
            <ElRadio value="1">停用</ElRadio>
          </ElRadioGroup>
        </ElFormItem>

        <ElFormItem label="菜单权限">
          <div class="vo-tree-box">
            <div class="vo-tree-controls">
              <ElCheckbox v-model="menuExpandAll" @change="handleMenuExpandToggle">
                展开/折叠
              </ElCheckbox>
              <ElCheckbox v-model="menuSelectAll" @change="handleMenuSelectAllToggle">
                全选/全不选
              </ElCheckbox>
              <ElCheckbox v-model="roleForm.menuCheckStrictly">
                父子联动
              </ElCheckbox>
            </div>
            <div class="vo-tree-scroll">
              <ElTree
                ref="menuTreeRef"
                :data="menuTreeData"
                show-checkbox
                node-key="id"
                :check-strictly="!roleForm.menuCheckStrictly"
                :props="{ label: 'label', children: 'children' }"
                empty-text="正在加载菜单树..."
              />
            </div>
          </div>
        </ElFormItem>

        <ElFormItem label="备注说明" prop="remark">
          <ElInput
            v-model="roleForm.remark"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="请输入角色说明"
          />
        </ElFormItem>
      </ElForm>
    </ProDrawer>

    <!-- Data Scope Drawer -->
    <ProDrawer
      v-model="dataScopeVisible"
      title="分配数据权限"
      :subtitle="`角色: ${dataScopeForm.roleName} (${dataScopeForm.roleKey})`"
      size="540px"
      :confirm-loading="dataScopeSubmitting"
      :on-confirm="handleDataScopeConfirm"
    >
      <ElForm v-loading="dataScopeLoading" :model="dataScopeForm" label-width="92px">
        <ElFormItem label="角色名称">
          <ElInput :model-value="dataScopeForm.roleName" disabled />
        </ElFormItem>

        <ElFormItem label="权限字符">
          <ElInput :model-value="dataScopeForm.roleKey" disabled />
        </ElFormItem>

        <ElFormItem label="权限范围">
          <ElSelect v-model="dataScopeForm.dataScope" style="width: 100%">
            <ElOption
              v-for="opt in DATA_SCOPE_OPTIONS"
              :key="String(opt.value)"
              :label="opt.label"
              :value="String(opt.value)"
            />
          </ElSelect>
        </ElFormItem>

        <ElFormItem v-show="dataScopeForm.dataScope === '2'" label="数据权限">
          <div class="vo-tree-box">
            <div class="vo-tree-controls">
              <ElCheckbox v-model="deptExpandAll" @change="handleDeptExpandToggle">
                展开/折叠
              </ElCheckbox>
              <ElCheckbox v-model="deptSelectAll" @change="handleDeptSelectAllToggle">
                全选/全不选
              </ElCheckbox>
              <ElCheckbox v-model="dataScopeForm.deptCheckStrictly">
                父子联动
              </ElCheckbox>
            </div>
            <div class="vo-tree-scroll">
              <ElTree
                ref="deptTreeRef"
                :data="roleDeptTree"
                show-checkbox
                default-expand-all
                node-key="id"
                :check-strictly="!dataScopeForm.deptCheckStrictly"
                :props="{ label: 'label', children: 'children' }"
                empty-text="暂无部门数据"
              />
            </div>
          </div>
        </ElFormItem>
      </ElForm>
    </ProDrawer>

    <!-- Allocated Users Drawer -->
    <ProDrawer
      v-model="authUserDrawerVisible"
      title="分配用户"
      :subtitle="authUserRole ? `当前角色: ${authUserRole.roleName} (${authUserRole.roleKey})` : ''"
      size="780px"
      :show-footer="false"
    >
      <ProTable
        v-if="authUserDrawerVisible && authUserRole"
        ref="allocatedTableRef"
        :columns="allocatedColumns"
        :request="allocatedRequest"
        row-key="userId"
        :search="true"
        :search-schemas="authUserSearchSchemas"
        :search-props="{ defaultCollapsed: false, columns: 2, labelWidth: '74px', card: false }"
        :card="false"
        selection
        border
      >
        <template #toolbar-left>
          <div class="vo-toolbar-group">
            <ElButton
              v-permission="'system:role:edit'"
              type="primary"
              :icon="Plus"
              @click="openUnallocatedPicker"
            >
              添加用户
            </ElButton>
            <ElTag v-if="authUserRole" type="info" effect="plain">
              角色 ID: {{ authUserRole.roleId }}
            </ElTag>
          </div>
        </template>

        <template #selection-actions="{ rows }">
          <ElButton
            v-permission="'system:role:edit'"
            type="danger"
            size="small"
            @click="handleBatchCancelAuthUsers(rows as SysUser[])"
          >
            批量取消授权
          </ElButton>
        </template>
      </ProTable>
    </ProDrawer>

    <!-- Unallocated Users Picker Dialog -->
    <ProDialog
      v-model="unallocatedDialogVisible"
      title="选择待分配用户"
      :subtitle="authUserRole ? `将选中用户批量授权至角色: ${authUserRole.roleName}` : ''"
      width="760px"
      confirm-text="确认授权"
      :confirm-loading="assigningUsers"
      :on-confirm="handleSelectUsersConfirm"
    >
      <ProTable
        v-if="unallocatedDialogVisible && authUserRole"
        ref="unallocatedTableRef"
        :columns="unallocatedColumns"
        :request="unallocatedRequest"
        row-key="userId"
        :search="true"
        :search-schemas="authUserSearchSchemas"
        :search-props="{ defaultCollapsed: false, columns: 2, labelWidth: '74px', card: false }"
        :card="false"
        :toolbar="{ refresh: true, density: false, columnSetting: false, fullscreen: false }"
        selection
        border
        @selection-change="handleUnallocatedSelectionChange"
      />
    </ProDialog>
  </ProPageLayout>
</template>

<style scoped>
.vo-toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vo-tree-box {
  width: 100%;
  border: 1px solid var(--vo-border);
  border-radius: 6px;
  padding: 10px 12px;
  background-color: var(--vo-surface-bg);
}

.vo-tree-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--vo-border);
}

.vo-tree-scroll {
  max-height: 300px;
  overflow-y: auto;
}
</style>

<style>
.vo-status-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
