<script setup lang="ts">
import { computed, h, nextTick, onMounted, reactive, ref, watch } from 'vue'
import {
  ElAlert,
  ElButton,
  ElCheckbox,
  ElIcon,
  ElInput,
  ElMessage,
  ElMessageBox,
  ElProgress,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTree,
  ElUpload,
} from 'element-plus'
import type { TableInstance, UploadFile, UploadInstance } from 'element-plus'
import {
  Delete,
  Download,
  Key,
  Plus,
  Refresh,
  Search,
  Upload,
  UploadFilled,
  UserFilled,
} from '@element-plus/icons-vue'
import {
  ProDictTag,
  useProDialog,
  useProDrawer,
} from '@vebk/ui'
import type {
  ProActionItem,
  ProDescriptionItem,
  ProFormOption,
  ProFormSchema,
  ProTable,
  ProTableColumn,
} from '@vebk/ui'
import {
  checkPasswordStrength,
  createEmailRule,
  createPhoneRule,
} from '@vebk/ui/utils'
import {
  changeUserStatus,
  createUser,
  deleteUsers,
  downloadUserImportTemplate,
  exportUsers,
  getUser,
  getUserAuthRole,
  getUserDeptTree,
  importUsers,
  listUsers,
  resetUserPwd,
  updateUser,
  updateUserAuthRole,
} from '@/api/system'
import { useAuthStore } from '@/stores/auth'
import { ApiError } from '@/types/api'
import type { TreeSelect } from '@/types/api'
import type { SysRole, SysUser, SysUserForm, SysUserQuery } from '@/types/system'
import { parseImportErrorLines } from '@/utils/importErrors'
import { buildSystemTimeRange } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const authStore = useAuthStore()
const dialog = useProDialog()
const drawer = useProDrawer()

const tableRef = ref<InstanceType<typeof ProTable>>()
const deptTreeRef = ref<InstanceType<typeof ElTree>>()

// Dept Tree state
const deptLoading = ref(false)
const deptTree = ref<TreeSelect[]>([])
const deptKeyword = ref('')
const selectedDeptId = ref<number | undefined>(undefined)
const selectedDeptLabel = ref('')

// Action states
const exporting = ref(false)
const statusLoadingMap = reactive<Record<number, boolean>>({})

// Assign Role Drawer state
const authRoleVisible = ref(false)
const authRoleLoading = ref(false)
const authRoleSubmitting = ref(false)
const authRoleUser = ref<SysUser | null>(null)
const authRoleList = ref<SysRole[]>([])
const authRoleKeyword = ref('')
const authRoleSelectedIds = ref<number[]>([])
const authRoleTableRef = ref<TableInstance>()

// Import Dialog state
const importVisible = ref(false)
const importUploading = ref(false)
const importTemplateLoading = ref(false)
const importUpdateSupport = ref(false)
const importSelectedFile = ref<File | null>(null)
const importUploadRef = ref<UploadInstance>()
const importResultStatus = ref<'idle' | 'success' | 'error'>('idle')
const importResultLines = ref<string[]>([])

const isAdminUser = (row: SysUser): boolean => row.userId === 1 || Boolean(row.admin)

function mapTreeSelectToFormOptions(nodes: TreeSelect[]): ProFormOption[] {
  return nodes.map((node) => ({
    label: node.label,
    value: node.id,
    disabled: node.disabled,
    children: node.children?.length ? mapTreeSelectToFormOptions(node.children) : undefined,
  }))
}

const pwdMissingLabels: Record<string, string> = {
  length: '8-20 位长度',
  lower: '小写字母',
  upper: '大写字母',
  digit: '数字',
  symbol: '特殊符号',
}

function renderPasswordWithStrength(
  model: Record<string, any>,
  prop: string,
  placeholder: string,
  onInput?: (val: string) => void,
) {
  const pwd = typeof model[prop] === 'string' ? model[prop] : ''
  const strength = checkPasswordStrength(pwd, {
    minLength: 8,
    maxLength: 20,
    minCategories: 3,
  })
  const percent = pwd ? Math.min(100, Math.round((strength.score / 5) * 100)) : 0
  const color =
    strength.level === 'strong'
      ? '#0f9d58'
      : strength.level === 'medium'
        ? '#d97706'
        : '#dc2626'
  const levelLabel = !pwd
    ? '待评估'
    : strength.level === 'strong'
      ? '强'
      : strength.level === 'medium'
        ? '中'
        : '弱'
  const tagType =
    strength.level === 'strong' ? 'success' : strength.level === 'medium' ? 'warning' : 'danger'

  return h('div', { style: 'width: 100%; display: flex; flex-direction: column; gap: 8px;' }, [
    h(ElInput, {
      modelValue: pwd,
      type: 'password',
      showPassword: true,
      maxlength: 20,
      placeholder,
      'onUpdate:modelValue': (val: string) => {
        model[prop] = val
        onInput?.(val)
      },
    }),
    h(
      'div',
      {
        style:
          'padding: 8px 10px; border-radius: 6px; background: var(--el-fill-color-light); display: flex; flex-direction: column; gap: 6px;',
      },
      [
        h(
          'div',
          {
            style:
              'display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--vo-ink-secondary);',
          },
          [
            h('span', '密码强度评估'),
            h(ElTag, { size: 'small', type: pwd ? tagType : 'info' }, () => levelLabel),
          ],
        ),
        h(ElProgress, {
          percentage: percent,
          color,
          showText: false,
          strokeWidth: 5,
        }),
        pwd && strength.missing.length > 0
          ? h(
              'div',
              { style: 'font-size: 11px; color: var(--vo-ink-muted);' },
              `建议补充: ${strength.missing.map((k) => pwdMissingLabels[k] || k).join('、')}`,
            )
          : null,
      ],
    ),
  ])
}

// Search schemas
const searchSchemas: ProFormSchema[] = [
  {
    prop: 'userName',
    label: '用户名称',
    valueType: 'input',
    placeholder: '请输入登录账号',
  },
  {
    prop: 'phonenumber',
    label: '手机号码',
    valueType: 'input',
    placeholder: '请输入手机号码',
  },
  {
    prop: 'status',
    label: '账号状态',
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

function mapUserQueryParams(raw: Record<string, unknown>): Record<string, unknown> {
  const { createTime, ...rest } = raw
  const query: Record<string, unknown> = { ...rest }
  if (selectedDeptId.value !== undefined) {
    query.deptId = selectedDeptId.value
  }
  const timeParams = buildSystemTimeRange(
    createTime as [unknown, unknown] | { begin?: unknown; end?: unknown } | undefined,
  )
  if (Object.keys(timeParams).length > 0) {
    query.params = timeParams
  }
  return query
}

const tableRequest = createRuoYiTableRequest<SysUser>(
  (params) => listUsers(params as SysUserQuery),
  mapUserQueryParams,
)

const columns: ProTableColumn<SysUser>[] = [
  {
    prop: 'userId',
    label: '用户编号',
    width: 88,
    align: 'center',
  },
  {
    prop: 'userName',
    label: '用户名称',
    minWidth: 118,
    copyable: true,
  },
  {
    prop: 'nickName',
    label: '用户昵称',
    minWidth: 120,
  },
  {
    prop: 'dept.deptName',
    label: '所属部门',
    minWidth: 130,
  },
  {
    prop: 'sex',
    label: '性别',
    width: 78,
    align: 'center',
    valueType: 'dict',
    dictType: 'sys_user_sex',
  },
  {
    prop: 'phonenumber',
    label: '手机号码',
    width: 128,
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
          loading: Boolean(statusLoadingMap[row.userId]),
          disabled: isAdminUser(row) || !authStore.can('system:user:edit'),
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
    width: 240,
    fixed: 'right',
    actionMaxVisible: 3,
    actions: (row): ProActionItem<SysUser>[] => [
      {
        key: 'edit',
        label: '编辑',
        type: 'primary',
        permission: 'system:user:edit',
        disabled: isAdminUser(row),
        tooltip: isAdminUser(row) ? '超级管理员账号不可直接修改' : undefined,
        onClick: () => openUserDrawer(row),
      },
      {
        key: 'resetPwd',
        label: '重置密码',
        type: 'warning',
        icon: Key,
        permission: 'system:user:resetPwd',
        disabled: isAdminUser(row),
        onClick: () => openResetPwdDialog(row),
      },
      {
        key: 'authRole',
        label: '分配角色',
        type: 'primary',
        icon: UserFilled,
        permission: 'system:user:edit',
        disabled: isAdminUser(row),
        onClick: () => openAuthRoleDrawer(row),
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        permission: 'system:user:remove',
        disabled: isAdminUser(row),
        confirm: {
          mode: 'messagebox',
          title: '确认删除',
          message: `确定要删除用户 "${row.userName}" 吗？删除后不可恢复。`,
          type: 'warning',
        },
        onClick: () => handleDeleteUsers([row.userId]),
      },
    ],
  },
]

// Dept Tree methods
async function loadDeptTree() {
  deptLoading.value = true
  try {
    const res = await getUserDeptTree()
    deptTree.value = res.data ?? []
  } finally {
    deptLoading.value = false
  }
}

watch(deptKeyword, (val) => {
  deptTreeRef.value?.filter(val)
})

function filterDeptNode(value: string, data: Record<string, any>): boolean {
  if (!value) return true
  return String(data.label ?? '')
    .toLowerCase()
    .includes(value.toLowerCase())
}

function handleDeptNodeClick(node: TreeSelect) {
  if (selectedDeptId.value === node.id) {
    clearDeptFilter()
    return
  }
  selectedDeptId.value = node.id
  selectedDeptLabel.value = node.label
  void tableRef.value?.reload()
}

function clearDeptFilter() {
  selectedDeptId.value = undefined
  selectedDeptLabel.value = ''
  deptTreeRef.value?.setCurrentKey(undefined)
  void tableRef.value?.reload()
}

// Inline status toggle
async function handleStatusToggle(row: SysUser, nextStatus: '0' | '1') {
  if (isAdminUser(row)) return
  const actionText = nextStatus === '0' ? '启用' : '停用'
  try {
    await ElMessageBox.confirm(
      `确认要${actionText}用户 "${row.userName}" 吗？`,
      '状态变更确认',
      { type: 'warning', confirmButtonText: '确认', cancelButtonText: '取消' },
    )
  } catch {
    return
  }

  statusLoadingMap[row.userId] = true
  try {
    await changeUserStatus(row.userId, nextStatus)
    row.status = nextStatus
    ElMessage.success(`已${actionText}用户 ${row.userName}`)
  } finally {
    statusLoadingMap[row.userId] = false
  }
}

// Create / Edit User Drawer
async function openUserDrawer(row?: SysUser) {
  const isEdit = Boolean(row)
  if (deptTree.value.length === 0) {
    await loadDeptTree()
  }

  let detailRes
  try {
    detailRes = isEdit && row ? await getUser(row.userId) : await getUser()
  } catch {
    return
  }

  const deptOptions = mapTreeSelectToFormOptions(deptTree.value)
  const postOptions: ProFormOption[] = (detailRes.posts ?? []).map((p) => ({
    label: p.postName,
    value: p.postId,
    disabled: p.status === '1',
  }))
  const roleOptions: ProFormOption[] = (detailRes.roles ?? []).map((r) => ({
    label: r.roleName,
    value: r.roleId,
    disabled: r.status === '1',
  }))

  const user = detailRes.data
  const initialValues: Record<string, unknown> = isEdit && user
    ? {
        userId: user.userId,
        userName: user.userName,
        nickName: user.nickName,
        deptId: user.deptId,
        phonenumber: user.phonenumber ?? '',
        email: user.email ?? '',
        sex: user.sex ?? '0',
        status: user.status ?? '0',
        postIds: detailRes.postIds ?? [],
        roleIds: detailRes.roleIds ?? [],
        remark: user.remark ?? '',
      }
    : {
        deptId: selectedDeptId.value,
        userName: '',
        nickName: '',
        password: '',
        phonenumber: '',
        email: '',
        sex: '0',
        status: '0',
        postIds: [],
        roleIds: [],
        remark: '',
      }

  const formSchemas: ProFormSchema[] = [
    {
      prop: 'nickName',
      label: '用户昵称',
      valueType: 'input',
      required: true,
      colSpan: 12,
      fieldProps: { maxlength: 30, showWordLimit: true },
      rules: [{ max: 30, message: '昵称长度不能超过 30 个字符', trigger: 'blur' }],
    },
    {
      prop: 'deptId',
      label: '归属部门',
      valueType: 'tree-select',
      colSpan: 12,
      options: deptOptions,
      fieldProps: {
        checkStrictly: true,
        defaultExpandAll: true,
        filterable: true,
        placeholder: '请选择归属部门',
      },
    },
    {
      prop: 'userName',
      label: '用户名称',
      valueType: 'input',
      required: true,
      disabled: isEdit,
      colSpan: 12,
      fieldProps: { maxlength: 30 },
      rules: [
        { min: 2, max: 30, message: '用户名称长度须在 2 到 30 个字符之间', trigger: 'blur' },
      ],
    },
    {
      prop: 'password',
      label: '用户密码',
      valueType: 'custom',
      hidden: isEdit,
      required: !isEdit,
      colSpan: 24,
      rules: isEdit
        ? []
        : [
            { required: true, message: '请输入初始密码', trigger: 'blur' },
            { min: 6, max: 20, message: '密码长度须在 6 到 20 个字符之间', trigger: 'blur' },
          ],
      render: ({ model }) => renderPasswordWithStrength(model, 'password', '请输入 6-20 位初始密码'),
    },
    {
      prop: 'phonenumber',
      label: '手机号码',
      valueType: 'input',
      colSpan: 12,
      fieldProps: { maxlength: 11 },
      rules: [createPhoneRule({ required: false })],
    },
    {
      prop: 'email',
      label: '电子邮箱',
      valueType: 'input',
      colSpan: 12,
      fieldProps: { maxlength: 50 },
      rules: [createEmailRule({ required: false })],
    },
    {
      prop: 'sex',
      label: '用户性别',
      valueType: 'select',
      dictType: 'sys_user_sex',
      colSpan: 12,
    },
    {
      prop: 'status',
      label: '账号状态',
      valueType: 'radio',
      dictType: 'sys_normal_disable',
      colSpan: 12,
    },
    {
      prop: 'postIds',
      label: '所属岗位',
      valueType: 'select',
      colSpan: 12,
      options: postOptions,
      fieldProps: { multiple: true, collapseTags: true, collapseTagsTooltip: true },
    },
    {
      prop: 'roleIds',
      label: '关联角色',
      valueType: 'select',
      colSpan: 12,
      options: roleOptions,
      fieldProps: { multiple: true, collapseTags: true, collapseTagsTooltip: true },
    },
    {
      prop: 'remark',
      label: '备注说明',
      valueType: 'textarea',
      colSpan: 24,
      fieldProps: { rows: 3, maxlength: 500, showWordLimit: true },
    },
  ]

  await drawer.open({
    title: isEdit ? `编辑用户: ${row?.userName}` : '新增用户',
    subtitle: isEdit ? '修改基础档案与岗位/角色绑定 (密码请通过重置密码变更)' : '创建系统账号并分配初始部门与角色',
    size: '640px',
    formSchemas,
    initialValues,
    formProps: {
      columns: 2,
      labelWidth: '88px',
    },
    onConfirm: async (values) => {
      if (!values) return false
      try {
        if (isEdit && row) {
          const payload: SysUserForm = {
            userId: row.userId,
            userName: String(values.userName ?? row.userName).trim(),
            nickName: String(values.nickName ?? '').trim(),
            deptId: values.deptId ? Number(values.deptId) : undefined,
            phonenumber: String(values.phonenumber ?? '').trim(),
            email: String(values.email ?? '').trim(),
            sex: String(values.sex ?? '0'),
            status: (values.status as '0' | '1') ?? '0',
            postIds: Array.isArray(values.postIds) ? values.postIds.map(Number) : [],
            roleIds: Array.isArray(values.roleIds) ? values.roleIds.map(Number) : [],
            remark: String(values.remark ?? ''),
          }
          await updateUser(payload)
          ElMessage.success('用户信息更新成功')
        } else {
          const payload: SysUserForm = {
            userName: String(values.userName ?? '').trim(),
            nickName: String(values.nickName ?? '').trim(),
            password: String(values.password ?? ''),
            deptId: values.deptId ? Number(values.deptId) : undefined,
            phonenumber: String(values.phonenumber ?? '').trim(),
            email: String(values.email ?? '').trim(),
            sex: String(values.sex ?? '0'),
            status: (values.status as '0' | '1') ?? '0',
            postIds: Array.isArray(values.postIds) ? values.postIds.map(Number) : [],
            roleIds: Array.isArray(values.roleIds) ? values.roleIds.map(Number) : [],
            remark: String(values.remark ?? ''),
          }
          await createUser(payload)
          ElMessage.success('用户创建成功')
        }
        void tableRef.value?.reload()
        return true
      } catch {
        return false
      }
    },
  })
}

// Reset Password Dialog
async function openResetPwdDialog(row: SysUser) {
  let latestPassword = ''
  const schemas: ProFormSchema[] = [
    {
      prop: 'password',
      label: '新密码',
      valueType: 'custom',
      required: true,
      rules: [
        { required: true, message: '请输入新密码', trigger: 'blur' },
        { min: 6, max: 20, message: '密码长度须在 6 到 20 个字符之间', trigger: 'blur' },
      ],
      render: ({ model }) => {
        latestPassword = typeof model.password === 'string' ? model.password : ''
        return renderPasswordWithStrength(
          model,
          'password',
          `请输入 "${row.userName}" 的新密码 (6-20位)`,
          (val) => {
            latestPassword = val
          },
        )
      },
    },
    {
      prop: 'confirmPassword',
      label: '确认密码',
      valueType: 'input',
      required: true,
      fieldProps: {
        type: 'password',
        showPassword: true,
        maxlength: 20,
        placeholder: '请再次输入新密码',
      },
      rules: [
        { required: true, message: '请再次确认新密码', trigger: 'blur' },
        {
          validator: (_rule, value, callback) => {
            if (value !== latestPassword) {
              callback(new Error('两次输入的密码不一致'))
            } else {
              callback()
            }
          },
          trigger: 'blur',
        },
      ],
    },
  ]

  await dialog.open({
    title: '重置用户密码',
    subtitle: `目标账号: ${row.userName} (${row.nickName})`,
    width: '480px',
    formSchemas: schemas,
    initialValues: { password: '', confirmPassword: '' },
    formProps: { labelWidth: '88px' },
    onConfirm: async (values) => {
      if (!values) return false
      try {
        await resetUserPwd(row.userId, String(values.password ?? ''))
        ElMessage.success(`用户 ${row.userName} 密码已重置`)
        return true
      } catch {
        return false
      }
    },
  })
}

// Assign Roles Drawer
const authRoleDescItems: ProDescriptionItem[] = [
  { prop: 'userName', label: '登录账号' },
  { prop: 'nickName', label: '用户昵称' },
  { prop: 'deptName', label: '所属部门' },
]

const authRoleDescData = computed(() => ({
  userName: authRoleUser.value?.userName || '-',
  nickName: authRoleUser.value?.nickName || '-',
  deptName: authRoleUser.value?.dept?.deptName || '-',
}))

const filteredAuthRoles = computed(() => {
  const kw = authRoleKeyword.value.trim().toLowerCase()
  if (!kw) return authRoleList.value
  return authRoleList.value.filter(
    (r) =>
      r.roleName.toLowerCase().includes(kw) || r.roleKey.toLowerCase().includes(kw),
  )
})

async function openAuthRoleDrawer(row: SysUser) {
  authRoleVisible.value = true
  authRoleLoading.value = true
  authRoleKeyword.value = ''
  authRoleUser.value = row
  authRoleList.value = []
  authRoleSelectedIds.value = []

  try {
    const res = await getUserAuthRole(row.userId)
    authRoleUser.value = res.user ?? row
    authRoleList.value = res.roles ?? []
    const presetIds = authRoleList.value.filter((r) => r.flag).map((r) => r.roleId)
    authRoleSelectedIds.value = presetIds

    await nextTick()
    if (authRoleTableRef.value) {
      authRoleTableRef.value.clearSelection()
      for (const role of authRoleList.value) {
        if (role.flag) {
          authRoleTableRef.value.toggleRowSelection(role, true)
        }
      }
    }
  } finally {
    authRoleLoading.value = false
  }
}

function handleAuthRoleSelectionChange(rows: SysRole[]) {
  authRoleSelectedIds.value = rows.map((r) => r.roleId)
}

async function handleAuthRoleConfirm() {
  if (!authRoleUser.value) return false
  authRoleSubmitting.value = true
  try {
    await updateUserAuthRole(authRoleUser.value.userId, authRoleSelectedIds.value)
    ElMessage.success('角色授权已更新')
    void tableRef.value?.refresh()
    return true
  } catch {
    return false
  } finally {
    authRoleSubmitting.value = false
  }
}

// Delete Users
async function handleDeleteUsers(ids: number[]) {
  const deletable = ids.filter((id) => id !== 1)
  if (deletable.length === 0) {
    ElMessage.warning('超级管理员账号不可删除')
    return
  }
  await deleteUsers(deletable)
  ElMessage.success(`已删除 ${deletable.length} 条用户记录`)
  tableRef.value?.clearSelection()
  void tableRef.value?.reload()
}

async function handleBatchDelete(rows: SysUser[]) {
  const deletable = rows.filter((r) => !isAdminUser(r)).map((r) => r.userId)
  if (deletable.length === 0) {
    ElMessage.warning('选中的记录包含受保护的超级管理员账号，无可删除项')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确定批量删除选中的 ${deletable.length} 个用户吗？此操作不可撤销。`,
      '批量删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  await handleDeleteUsers(deletable)
}

// Export Users
async function handleExport() {
  if (exporting.value) return
  exporting.value = true
  try {
    const rawSearch = tableRef.value?.getSearchParams() ?? {}
    const mapped = mapUserQueryParams(rawSearch) as SysUserQuery
    await exportUsers(mapped)
    ElMessage.success('用户数据导出成功')
  } finally {
    exporting.value = false
  }
}

// Import Users
function openImportDialog() {
  importVisible.value = true
  importUpdateSupport.value = false
  importSelectedFile.value = null
  importResultStatus.value = 'idle'
  importResultLines.value = []
  importUploadRef.value?.clearFiles()
}

function handleImportFileChange(file: UploadFile) {
  importSelectedFile.value = file.raw ?? null
  importResultStatus.value = 'idle'
  importResultLines.value = []
}

function handleImportFileRemove() {
  importSelectedFile.value = null
}

async function handleDownloadTemplate() {
  if (importTemplateLoading.value) return
  importTemplateLoading.value = true
  try {
    await downloadUserImportTemplate()
  } finally {
    importTemplateLoading.value = false
  }
}

async function handleImportConfirm() {
  if (!importSelectedFile.value) {
    ElMessage.warning('请先选择需要导入的 Excel 文件 (.xls / .xlsx)')
    return false
  }

  importUploading.value = true
  try {
    const res = await importUsers(importSelectedFile.value, importUpdateSupport.value)
    importResultStatus.value = 'success'
    importResultLines.value = parseImportErrorLines(res.msg)
    if (importResultLines.value.length === 0) {
      importResultLines.value = ['用户数据已全部导入成功']
    }
    ElMessage.success('用户数据导入完成')
    void tableRef.value?.reload()
    // Keep dialog visible if detailed summary lines are returned so operator can inspect them
    return false
  } catch (err) {
    importResultStatus.value = 'error'
    const rawMsg = err instanceof ApiError ? err.message : err instanceof Error ? err.message : '导入失败'
    importResultLines.value = parseImportErrorLines(rawMsg)
    if (importResultLines.value.length === 0) {
      importResultLines.value = ['导入过程中发生错误，请核对模板格式后重试']
    }
    // Backend uses partial commit: refresh table even when code === 500
    void tableRef.value?.reload()
    return false
  } finally {
    importUploading.value = false
  }
}

onMounted(() => {
  void loadDeptTree()
})
</script>

<template>
  <ProPageLayout
    title="用户管理"
    subtitle="维护组织架构部门人员、角色与岗位分配、密码策略及批量导入导出"
    :card-header="false"
  >
    <ProSplitLayout
      left-title="部门架构"
      :left-width="256"
      :min-left-width="200"
      :max-left-width="380"
    >
      <template #left-extra>
        <div class="vo-tree-head-actions">
          <ElButton
            v-if="selectedDeptId !== undefined"
            link
            type="primary"
            size="small"
            @click="clearDeptFilter"
          >
            全部
          </ElButton>
          <ElButton
            link
            size="small"
            :icon="Refresh"
            :loading="deptLoading"
            @click="loadDeptTree"
          />
        </div>
      </template>

      <template #left>
        <div class="vo-dept-pane">
          <ElInput
            v-model="deptKeyword"
            placeholder="搜索部门名称"
            clearable
            :prefix-icon="Search"
            size="small"
          />

          <div class="vo-dept-tree-wrap">
            <ElTree
              ref="deptTreeRef"
              :data="deptTree"
              node-key="id"
              :props="{ label: 'label', children: 'children' }"
              default-expand-all
              highlight-current
              :expand-on-click-node="false"
              :filter-node-method="filterDeptNode"
              @node-click="handleDeptNodeClick"
            />
          </div>
        </div>
      </template>

      <ProTable
        ref="tableRef"
        :columns="columns"
        :request="tableRequest"
        row-key="userId"
        :search="true"
        :search-schemas="searchSchemas"
        :search-props="{ defaultCollapsed: false, columns: 3, labelWidth: '76px' }"
        selection
        border
        persistence-key="vending-ops:system-user"
      >
        <template #toolbar-left>
          <div class="vo-toolbar-group">
            <ElButton
              v-permission="'system:user:add'"
              type="primary"
              :icon="Plus"
              @click="openUserDrawer()"
            >
              新增用户
            </ElButton>
            <ElButton
              v-permission="'system:user:import'"
              :icon="Upload"
              @click="openImportDialog"
            >
              导入
            </ElButton>
            <ElButton
              v-permission="'system:user:export'"
              :icon="Download"
              :loading="exporting"
              @click="handleExport"
            >
              导出
            </ElButton>
            <ElTag
              v-if="selectedDeptLabel"
              closable
              type="primary"
              effect="light"
              @close="clearDeptFilter"
            >
              部门: {{ selectedDeptLabel }}
            </ElTag>
          </div>
        </template>

        <template #selection-actions="{ rows }">
          <ElButton
            v-permission="'system:user:remove'"
            type="danger"
            size="small"
            :icon="Delete"
            @click="handleBatchDelete(rows as SysUser[])"
          >
            批量删除
          </ElButton>
        </template>
      </ProTable>
    </ProSplitLayout>

    <!-- Assign Roles Drawer -->
    <ProDrawer
      v-model="authRoleVisible"
      title="分配角色"
      :subtitle="authRoleUser ? `当前账号: ${authRoleUser.userName}` : ''"
      size="660px"
      :confirm-loading="authRoleSubmitting"
      :on-confirm="handleAuthRoleConfirm"
    >
      <div class="vo-auth-role-body">
        <ProDescriptions
          :data="authRoleDescData"
          :items="authRoleDescItems"
          :column="3"
          border
          :card="false"
        />

        <div class="vo-auth-role-toolbar">
          <ElInput
            v-model="authRoleKeyword"
            placeholder="按角色名称或权限字符过滤"
            clearable
            :prefix-icon="Search"
            style="max-width: 280px"
          />
          <span class="vo-muted-count">已选择 {{ authRoleSelectedIds.length }} 项角色</span>
        </div>

        <ElTable
          ref="authRoleTableRef"
          v-loading="authRoleLoading"
          :data="filteredAuthRoles"
          row-key="roleId"
          border
          max-height="420"
          @selection-change="handleAuthRoleSelectionChange"
        >
          <ElTableColumn
            type="selection"
            width="48"
            align="center"
            reserve-selection
            :selectable="(row: SysRole) => row.status !== '1' || Boolean(row.flag)"
          />
          <ElTableColumn prop="roleId" label="角色编号" width="88" align="center" />
          <ElTableColumn prop="roleName" label="角色名称" min-width="140" />
          <ElTableColumn prop="roleKey" label="权限字符" min-width="130" />
          <ElTableColumn prop="status" label="状态" width="90" align="center">
            <template #default="{ row }">
              <ProDictTag :value="row.status" dict-type="sys_normal_disable" />
            </template>
          </ElTableColumn>
          <ElTableColumn prop="createTime" label="创建时间" width="166" />
        </ElTable>
      </div>
    </ProDrawer>

    <!-- Import Users Dialog -->
    <ProDialog
      v-model="importVisible"
      title="批量导入用户"
      subtitle="支持标准 Excel 模板 (.xls / .xlsx)，系统按行部分提交并返回逐行校验结果"
      width="560px"
      confirm-text="开始导入"
      :confirm-loading="importUploading"
      :on-confirm="handleImportConfirm"
    >
      <div class="vo-import-body">
        <div class="vo-import-top">
          <span class="vo-import-hint">请先下载最新标准导入模板，按表头填写后上传。</span>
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
          accept=".xls,.xlsx"
          :on-change="handleImportFileChange"
          :on-remove="handleImportFileRemove"
        >
          <ElIcon class="el-icon--upload" :size="36">
            <UploadFilled />
          </ElIcon>
          <div class="el-upload__text">将文件拖到此处，或 <em>点击选取文件</em></div>
          <template #tip>
            <div class="el-upload__tip">仅支持 .xls / .xlsx 格式，单次上传 1 个文件</div>
          </template>
        </ElUpload>

        <ElCheckbox v-model="importUpdateSupport">
          更新已经存在的用户数据 (按登录账号匹配覆盖)
        </ElCheckbox>

        <div v-if="importResultStatus !== 'idle' && importResultLines.length > 0" class="vo-import-result">
          <ElAlert
            :type="importResultStatus === 'success' ? 'success' : 'warning'"
            :title="
              importResultStatus === 'success'
                ? '导入执行完成'
                : '导入完成但存在部分异常 (有效数据已提交并刷新列表)'
            "
            :closable="false"
            show-icon
          >
            <ul class="vo-import-lines">
              <li v-for="(line, idx) in importResultLines" :key="idx">
                {{ line }}
              </li>
            </ul>
          </ElAlert>
        </div>
      </div>
    </ProDialog>
  </ProPageLayout>
</template>

<style scoped>
.vo-tree-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.vo-dept-pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.vo-dept-tree-wrap {
  max-height: calc(100vh - 280px);
  overflow-y: auto;
}

.vo-toolbar-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.vo-auth-role-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-auth-role-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.vo-muted-count {
  font-size: 12px;
  color: var(--vo-ink-muted);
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
  gap: 8px;
}

.vo-import-hint {
  font-size: 13px;
  color: var(--vo-ink-secondary);
}

.vo-import-result {
  max-height: 220px;
  overflow-y: auto;
}

.vo-import-lines {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.6;
  word-break: break-word;
}
</style>

<style>
.vo-status-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
