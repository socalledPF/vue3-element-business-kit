<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElCard, ElMessage, ElRadioButton, ElRadioGroup, ElSwitch, ElTabPane, ElTabs, ElTag } from 'element-plus'
import { Delete, Edit, Plus, Upload, View } from '@element-plus/icons-vue'
import elEn from 'element-plus/es/locale/lang/en'
import elZhCn from 'element-plus/es/locale/lang/zh-cn'
import type {
  ProDescriptionItem,
  ProFilterView,
  ProFormSchema,
  ProImportColumn,
  ProStepFormStep,
  ProTabFormTab,
  ProTableColumn,
} from '@vebk/ui'
import {
  en,
  ProActionBar,
  ProConfigProvider,
  ProDescriptions,
  ProDictTag,
  ProDrawer,
  ProForm,
  ProImport,
  ProPageLayout,
  ProSelect,
  ProSplitLayout,
  ProStepForm,
  ProTabForm,
  ProTable,
  ProUpload,
  useProDialog,
  zhCn,
} from '@vebk/ui'
import type { UserRecord } from './mock/service'
import {
  mockDeleteUsers,
  mockFetchDict,
  mockFetchUsers,
  mockSaveUser,
  mockUploadFile,
} from './mock/service'

const activeTab = ref('crud')
const isDark = ref(false)
const lang = ref<'zh-cn' | 'en'>('zh-cn')
const currentRole = ref<'admin' | 'editor' | 'viewer'>('admin')

const ROLE_PERMISSIONS: Record<'admin' | 'editor' | 'viewer', string[]> = {
  admin: ['user:create', 'user:view', 'user:edit', 'user:delete', 'user:export', 'user:reset'],
  editor: ['user:create', 'user:view', 'user:edit', 'user:export'],
  viewer: ['user:view'],
}

function toggleDark(val: string | number | boolean) {
  const dark = Boolean(val)
  isDark.value = dark
  document.documentElement.classList.toggle('dark', dark)
}

const activeLocale = computed(() => (lang.value === 'zh-cn' ? zhCn : en))
const activeElLocale = computed(() => (lang.value === 'zh-cn' ? elZhCn : elEn))

const permissionConfig = computed(() => ({
  hasPermission: (code: string | string[], mode: 'some' | 'every' = 'some') => {
    const allowed = ROLE_PERMISSIONS[currentRole.value]
    const list = Array.isArray(code) ? code : [code]
    return mode === 'every' ? list.every((c) => allowed.includes(c)) : list.some((c) => allowed.includes(c))
  },
}))

// ======================== Tab 1: CRUD Table + Imperative Dialog + Detail Drawer ========================
const tableRef = ref<InstanceType<typeof ProTable>>()
const { open: openDialog } = useProDialog()

const detailDrawerVisible = ref(false)
const activeUser = ref<UserRecord | null>(null)
const importDialogVisible = ref(false)

const presetTableViews: ProFilterView[] = [
  { id: 'active-rd', name: '在职研发', params: { status: 'active', department: 'rd' } },
  { id: 'probation-all', name: '试用期成员', params: { status: 'probation' } },
]

const importColumns: ProImportColumn[] = [
  { prop: 'name', label: '员工姓名', required: true, example: '陆明远' },
  { prop: 'department', label: '部门编码', required: true, example: 'rd' },
  { prop: 'phone', label: '手机号', type: 'phone', required: true, example: '13811112222' },
  { prop: 'salary', label: '月薪', type: 'number', required: true, example: 22000 },
]

async function handleBatchImport(rows: Record<string, any>[]) {
  for (const row of rows) {
    await mockSaveUser(row)
  }
  ElMessage.success(`成功批量导入 ${rows.length} 名员工`)
  await tableRef.value?.refresh()
}

// ======================== Tab 4: v0.3 Layout + ProSelect + Step/TabForm ========================
const selectedDeptNode = ref('all')
const remoteUserId = ref<number | undefined>(1001)
const virtualItemId = ref<number | undefined>(undefined)

const deptTreeNodes = [
  { key: 'all', label: '全部组织 (20)' },
  { key: 'rd', label: '研发中心 (5)' },
  { key: 'product', label: '产品设计部 (5)' },
  { key: 'ops', label: '商业运营部 (5)' },
  { key: 'finance', label: '财务法务部 (5)' },
]

const virtualOptions = Array.from({ length: 2000 }, (_, i) => ({
  label: `企业SKU-${String(i + 1).padStart(4, '0')}`,
  value: i + 1,
}))

async function mockRemoteUserOptions({
  keyword,
  page,
  pageSize,
}: {
  keyword: string
  page: number
  pageSize: number
}) {
  const res = await mockFetchUsers({ name: keyword, page, pageSize })
  return {
    list: res.list.map((u) => ({ label: `${u.name} (${u.code})`, value: u.id })),
    total: res.total,
  }
}

const wizardSteps: ProStepFormStep[] = [
  {
    key: 'step1',
    title: '基本信息',
    description: '填写应用标识与负责人',
    schemas: [
      { prop: 'appName', label: '应用名称', required: true },
      { prop: 'owner', label: '负责人', required: true },
    ],
  },
  {
    key: 'step2',
    title: '资源配额',
    description: '选择集群与预算上限',
    schemas: [
      {
        prop: 'env',
        label: '目标环境',
        valueType: 'radio',
        defaultValue: 'prod',
        options: [
          { label: '生产环境', value: 'prod' },
          { label: '预发环境', value: 'staging' },
        ],
      },
      { prop: 'quota', label: '月度预算', valueType: 'number', defaultValue: 50000 },
    ],
  },
]

const multiTabs: ProTabFormTab[] = [
  {
    name: 'general',
    label: '通用配置',
    schemas: [
      { prop: 'tenantName', label: '租户名称', required: true },
      { prop: 'domain', label: '绑定域名' },
    ],
  },
  {
    name: 'security',
    label: '安全策略',
    schemas: [
      { prop: 'adminEmail', label: '安全告警邮箱', required: true },
      { prop: 'mfaEnabled', label: '强制 MFA', valueType: 'switch', defaultValue: true },
    ],
  },
]

const userFormSchemas: ProFormSchema[] = [
  { prop: 'group_basic', label: '基础档案', valueType: 'group' },
  { prop: 'name', label: '员工姓名', required: true, colSpan: 12 },
  { prop: 'department', label: '所属部门', valueType: 'select', dictType: 'department', required: true, colSpan: 12 },
  { prop: 'role', label: '岗位角色', valueType: 'select', dictType: 'role_type', required: true, colSpan: 12 },
  { prop: 'status', label: '在职状态', valueType: 'select', dictType: 'user_status', required: true, colSpan: 12 },
  { prop: 'group_contact', label: '联系与薪酬', valueType: 'group' },
  { prop: 'phone', label: '手机号码', required: true, colSpan: 12 },
  { prop: 'email', label: '企业邮箱', required: true, colSpan: 12 },
  { prop: 'salary', label: '月薪(元)', valueType: 'number', defaultValue: 18000, colSpan: 12, fieldProps: { min: 3000, step: 1000 } },
  { prop: 'remark', label: '备注说明', valueType: 'textarea', colSpan: 24 },
]

async function handleCreateOrEdit(record?: UserRecord) {
  const result = await openDialog({
    title: record ? `编辑员工 — ${record.name}` : '新增企业员工',
    subtitle: '提交时自动执行 Schema 校验并接管按钮 loading 状态',
    width: '680px',
    formSchemas: userFormSchemas,
    formProps: { columns: 2, labelWidth: '92px' },
    initialValues: record ? { ...record } : { status: 'active', department: 'rd', role: 'member' },
    onConfirm: async (values) => {
      const saved = await mockSaveUser(values ?? {}, record?.id)
      ElMessage.success(record ? `已更新 ${saved.name}` : `已新增 ${saved.name}`)
      await tableRef.value?.refresh()
      return saved
    },
  })
  return result
}

function openUserDetail(row: UserRecord) {
  activeUser.value = row
  detailDrawerVisible.value = true
}

async function handleBatchDelete(rows: Record<string, any>[], clear: () => void) {
  await mockDeleteUsers(rows.map((r) => Number(r.id)))
  ElMessage.success(`已批量移除 ${rows.length} 名员工`)
  clear()
  await tableRef.value?.refresh()
}

const tableColumns: ProTableColumn<UserRecord>[] = [
  { prop: 'code', label: '工号', width: 120, copyable: true, fixed: 'left' },
  {
    prop: 'name',
    label: '姓名',
    minWidth: 110,
    search: { placeholder: '输入姓名或工号' },
    valueType: 'link',
    onLinkClick: (row) => openUserDetail(row),
  },
  { prop: 'department', label: '部门', minWidth: 120, valueType: 'dict', dictType: 'department', search: true, editable: true },
  { prop: 'role', label: '角色', minWidth: 120, valueType: 'dict', dictType: 'role_type', search: true },
  { prop: 'status', label: '状态', width: 110, valueType: 'dict', dictType: 'user_status', dictMode: 'dot', search: true, editable: true },
  { prop: 'phone', label: '手机号', width: 155, desensitize: 'phone', copyable: true },
  { prop: 'salary', label: '月薪', width: 140, valueType: 'money', sortable: 'custom', align: 'right', editable: true, summary: 'sum' },
  { prop: 'kpiRate', label: '绩效达标', width: 110, valueType: 'percent', align: 'right', summary: 'avg' },
  { prop: 'createdAt', label: '入职时间', width: 165, valueType: 'datetime' },
  {
    prop: 'actions',
    label: '操作',
    width: 230,
    fixed: 'right',
    valueType: 'action',
    actionMaxVisible: 2,
    actions: (row, index) => [
      {
        key: 'inline-edit',
        label: '行内编辑',
        icon: Edit,
        permission: 'user:edit',
        onClick: () => {
          tableRef.value?.startEdit(row, index)
        },
      },
      {
        key: 'view',
        label: '详情',
        icon: View,
        permission: 'user:view',
        onClick: () => openUserDetail(row),
      },
      {
        key: 'edit',
        label: '弹窗编辑',
        icon: Edit,
        permission: 'user:edit',
        onClick: () => {
          void handleCreateOrEdit(row)
        },
      },
      {
        key: 'reset',
        label: '重置密码',
        permission: 'user:reset',
        confirm: `确认重置 ${row.name} 的登录密码吗？`,
        onClick: async () => {
          await new Promise((r) => setTimeout(r, 350))
          ElMessage.success(`已向 ${row.email} 发送重置链接`)
        },
      },
      {
        key: 'delete',
        label: '删除',
        type: 'danger',
        icon: Delete,
        permission: 'user:delete',
        confirm: {
          mode: 'messagebox',
          message: `删除后不可恢复，确认删除员工「${row.name}」吗？`,
          type: 'error',
        },
        onClick: async () => {
          await mockDeleteUsers([row.id])
          ElMessage.success(`已删除 ${row.name}`)
          await tableRef.value?.refresh()
        },
      },
    ],
  },
]

const detailItems: ProDescriptionItem<UserRecord>[] = [
  { prop: 'code', label: '员工编号', copyable: true },
  { prop: 'name', label: '姓名' },
  { prop: 'status', label: '在职状态', valueType: 'dict', dictType: 'user_status', dictMode: 'dot' },
  { prop: 'department', label: '所属部门', valueType: 'dict', dictType: 'department' },
  { prop: 'role', label: '岗位角色', valueType: 'dict', dictType: 'role_type' },
  { prop: 'salary', label: '月薪标准', valueType: 'money' },
  { prop: 'phone', label: '手机号', desensitize: 'phone', copyable: true },
  { prop: 'email', label: '企业邮箱', desensitize: 'email', copyable: true },
  { prop: 'idCard', label: '身份证号', desensitize: 'idCard', span: 2 },
  { prop: 'kpiRate', label: '绩效达标率', valueType: 'percent' },
  { prop: 'createdAt', label: '入职时间', valueType: 'datetime' },
  { prop: 'remark', label: '备注说明', span: 2 },
]

// ======================== Tab 2: Schema Form + Linkage + Upload Lab ========================
const labFormReadonly = ref(false)
const labFormRef = ref<InstanceType<typeof ProForm>>()
const submittedJson = ref<Record<string, any> | null>(null)
const dragFiles = ref<string[]>([])
const avatarUrl = ref<string>('')

const CITY_MAP: Record<string, Array<{ label: string; value: string }>> = {
  zhejiang: [
    { label: '杭州市', value: 'hangzhou' },
    { label: '宁波市', value: 'ningbo' },
  ],
  guangdong: [
    { label: '深圳市', value: 'shenzhen' },
    { label: '广州市', value: 'guangzhou' },
  ],
  beijing: [{ label: '北京市朝阳区', value: 'chaoyang' }],
}

const labFormSchemas: ProFormSchema[] = [
  { prop: 'g1', label: '项目立项信息', valueType: 'group' },
  { prop: 'projectName', label: '项目名称', required: true, tooltip: '将作为内部核算与工单主键' },
  {
    prop: 'projectType',
    label: '项目类型',
    valueType: 'radio',
    defaultValue: 'saas',
    options: [
      { label: 'SaaS 标准版', value: 'saas' },
      { label: '私有化部署', value: 'private' },
    ],
  },
  {
    prop: 'clusterSpec',
    label: '集群规格',
    valueType: 'select',
    required: (m) => m.projectType === 'private',
    hidden: (m) => m.projectType !== 'private',
    options: [
      { label: '标准 3 节点 (8C16G)', value: 'std-3' },
      { label: '高可用 6 节点 (16C32G)', value: 'ha-6' },
    ],
  },
  {
    prop: 'province',
    label: '交付省份',
    valueType: 'select',
    defaultValue: 'zhejiang',
    options: [
      { label: '浙江省', value: 'zhejiang' },
      { label: '广东省', value: 'guangdong' },
      { label: '北京市', value: 'beijing' },
    ],
  },
  {
    prop: 'city',
    label: '交付城市',
    valueType: 'select',
    dependencies: ['province'],
    onDependencyChange: (model) => {
      model.city = ''
    },
    options: async (model) => {
      await new Promise((r) => setTimeout(r, 120))
      return CITY_MAP[model.province] ?? []
    },
  },
  {
    prop: 'schedule',
    label: '交付周期',
    valueType: 'daterange',
    transform: (val: string[]) =>
      Array.isArray(val) && val.length === 2
        ? { startDate: val[0], endDate: val[1] }
        : { startDate: null, endDate: null },
  },
  {
    prop: 'ownerPhone',
    label: '负责人手机',
    defaultValue: '13810204100',
    desensitize: 'phone',
    tooltip: '切换到只读预览时自动脱敏，支持小眼睛明文切换',
  },
  {
    prop: 'internalBudget',
    label: '内部审批预算',
    valueType: 'number',
    defaultValue: 100000,
    permission: 'user:delete',
    tooltip: '字段级权限演示：仅管理员角色可见',
  },
  { prop: 'g_list', label: '里程碑拆解 (ProFormList)', valueType: 'group' },
  {
    prop: 'milestones',
    label: '里程碑',
    valueType: 'list',
    colSpan: 24,
    defaultValue: [{ name: '需求评审', owner: '林致远', days: 5 }],
    itemSchemas: [
      { prop: 'name', label: '阶段', required: true },
      { prop: 'owner', label: '负责人', required: true },
      { prop: 'days', label: '人天', valueType: 'number', defaultValue: 3 },
    ],
    fieldProps: {
      min: 1,
      max: 5,
      itemTitle: '阶段',
      creatorButtonText: '新增里程碑阶段',
    },
  },
  { prop: 'g2', label: '附件资料', valueType: 'group' },
  {
    prop: 'attachments',
    label: '方案文档',
    valueType: 'upload',
    colSpan: 24,
    fieldProps: {
      listType: 'text',
      valueFormat: 'urls',
      accept: '.pdf,.doc,.docx,.png,.jpg',
      maxSize: 5,
      limit: 3,
    },
  },
]

function handleLabSubmit(values: Record<string, any>) {
  submittedJson.value = values
  ElMessage.success('表单校验通过，已生成转换后的提交数据')
}
</script>

<template>
  <ProConfigProvider
    :locale="activeLocale"
    :el-locale="activeElLocale"
    :dict="{ request: mockFetchDict }"
    :permission="permissionConfig"
    :upload="{ request: mockUploadFile }"
  >
    <div class="pg-shell">
      <header class="pg-header">
        <div class="pg-brand">
          <span class="pg-logo">V</span>
          <div>
            <div class="pg-title">@vebk/ui Enterprise Playground</div>
            <div class="pg-subtitle">Vue 3 + Element Plus 企业级业务组件库综合演示</div>
          </div>
        </div>

        <div class="pg-controls">
          <div class="pg-control-item">
            <span class="pg-control-label">权限角色</span>
            <ElRadioGroup v-model="currentRole" size="small">
              <ElRadioButton value="admin">管理员</ElRadioButton>
              <ElRadioButton value="editor">编辑</ElRadioButton>
              <ElRadioButton value="viewer">访客</ElRadioButton>
            </ElRadioGroup>
          </div>

          <div class="pg-control-item">
            <span class="pg-control-label">语言</span>
            <ElRadioGroup v-model="lang" size="small">
              <ElRadioButton value="zh-cn">中文</ElRadioButton>
              <ElRadioButton value="en">EN</ElRadioButton>
            </ElRadioGroup>
          </div>

          <div class="pg-control-item">
            <span class="pg-control-label">暗黑</span>
            <ElSwitch :model-value="isDark" @update:model-value="toggleDark" />
          </div>
        </div>
      </header>

      <main class="pg-main">
        <ElTabs v-model="activeTab">
          <ElTabPane label="用户管理 CRUD (ProTable + Dialog + Drawer)" name="crud">
            <ProTable
              ref="tableRef"
              title="企业员工花名册"
              subtitle="支持行内编辑、展开子表、自动汇总、CSV 导出、列持久化与权限操作栏"
              row-key="id"
              :columns="tableColumns"
              :request="mockFetchUsers"
              :pagination="{ pageSize: 8, pageSizes: [8, 15, 30] }"
              :editable="{
                mode: 'single',
                onSave: async (row) => {
                  await mockSaveUser(row, row.id)
                  ElMessage.success(`行内保存成功：${row.name}`)
                },
              }"
              selection
              reserve-selection
              show-index
              show-expand
              exportable
              :export-config="{ filename: 'enterprise-staff' }"
              :filter-views="{
                presetViews: presetTableViews,
                persistenceKey: 'playground-user-views',
              }"
              persistence-key="playground-user-table"
            >
              <template #expand="{ row }">
                <div style="padding: 8px 20px; font-size: 13px; color: var(--el-text-color-regular)">
                  <strong>邮箱：</strong>{{ row.email }} &nbsp;|&nbsp;
                  <strong>备注：</strong>{{ row.remark || '暂无备注' }}
                </div>
              </template>

              <template #toolbar-right>
                <ElButton
                  v-permission="'user:create'"
                  :icon="Upload"
                  @click="importDialogVisible = true"
                >
                  批量导入
                </ElButton>
                <ElButton
                  v-permission="'user:create'"
                  type="primary"
                  :icon="Plus"
                  @click="handleCreateOrEdit()"
                >
                  新增员工
                </ElButton>
              </template>

              <template #selection-actions="{ rows, clear }">
                <ElButton
                  v-permission="'user:delete'"
                  type="danger"
                  size="small"
                  @click="handleBatchDelete(rows, clear)"
                >
                  批量删除
                </ElButton>
              </template>
            </ProTable>

            <ProDrawer
              v-model="detailDrawerVisible"
              :title="activeUser ? `员工详情 — ${activeUser.name}` : '员工详情'"
              subtitle="敏感字段支持点击明文切换与一键复制"
              size="640px"
              :show-footer="false"
            >
              <ProDescriptions
                v-if="activeUser"
                :data="activeUser"
                :items="detailItems"
                :column="2"
                border
              />
            </ProDrawer>

            <ProImport
              v-model="importDialogVisible"
              mode="dialog"
              title="批量导入企业员工"
              :columns="importColumns"
              template-filename="staff-import-template.csv"
              :on-import="handleBatchImport"
            />
          </ElTabPane>

          <ElTabPane label="动态表单与上传实验室 (ProForm + ProUpload)" name="form">
            <div class="pg-grid-2">
              <ElCard shadow="never">
                <template #header>
                  <div class="pg-card-head">
                    <span>Schema 联动表单</span>
                    <div class="pg-card-head-ops">
                      <span class="pg-control-label">只读预览</span>
                      <ElSwitch v-model="labFormReadonly" size="small" />
                    </div>
                  </div>
                </template>

                <ProForm
                  ref="labFormRef"
                  :schemas="labFormSchemas"
                  :columns="2"
                  :readonly="labFormReadonly"
                  draft-key="playground-lab-form"
                  show-footer
                  @submit="handleLabSubmit"
                />
              </ElCard>

              <div class="pg-side-stack">
                <ElCard shadow="never">
                  <template #header>
                    <span>提交数据预览（含 transform 转换）</span>
                  </template>
                  <pre class="pg-json">{{
                    submittedJson ? JSON.stringify(submittedJson, null, 2) : '// 点击提交查看表单输出数据'
                  }}</pre>
                </ElCard>

                <ElCard shadow="never">
                  <template #header>
                    <span>ProUpload 多形态示例（Avatar / Drag）</span>
                  </template>
                  <div class="pg-upload-showcase">
                    <div>
                      <div class="pg-mini-title">头像模式 (valueFormat="string")</div>
                      <ProUpload
                        v-model="avatarUrl"
                        list-type="avatar"
                        value-format="string"
                        accept="image/*"
                        :max-size="2"
                      />
                    </div>
                    <div>
                      <div class="pg-mini-title">拖拽上传 (valueFormat="urls")</div>
                      <ProUpload
                        v-model="dragFiles"
                        list-type="drag"
                        value-format="urls"
                        accept=".png,.jpg,.pdf"
                        :max-size="5"
                        multiple
                        :limit="3"
                      />
                    </div>
                  </div>
                </ElCard>
              </div>
            </div>
          </ElTabPane>

          <ElTabPane label="状态标签与权限指令 (ProDictTag + ProActionBar + v-permission)" name="widgets">
            <div class="pg-grid-2">
              <ElCard shadow="never">
                <template #header>ProDictTag 多形态展示</template>
                <div class="pg-widget-rows">
                  <div>
                    <span class="pg-mini-title">Tag 模式：</span>
                    <ProDictTag value="active,probation,frozen" dict-type="user_status" mode="tag" />
                  </div>
                  <div>
                    <span class="pg-mini-title">Dot 状态点模式：</span>
                    <ProDictTag value="active,probation,inactive" dict-type="user_status" mode="dot" />
                  </div>
                  <div>
                    <span class="pg-mini-title">纯文本模式：</span>
                    <ProDictTag value="rd,product" dict-type="department" mode="text" />
                  </div>
                </div>
              </ElCard>

              <ElCard shadow="never">
                <template #header>ProActionBar &amp; v-permission 实时联动</template>
                <div class="pg-widget-rows">
                  <div>
                    <span class="pg-mini-title">当前权限集：</span>
                    <ElTag
                      v-for="perm in ROLE_PERMISSIONS[currentRole]"
                      :key="perm"
                      size="small"
                      style="margin-right: 6px"
                    >
                      {{ perm }}
                    </ElTag>
                  </div>
                  <div>
                    <span class="pg-mini-title">自动折叠与权限过滤：</span>
                    <ProActionBar
                      :max-visible="2"
                      :actions="[
                        { key: 'v', label: '查看', permission: 'user:view', onClick: () => ElMessage.info('查看') },
                        { key: 'e', label: '编辑', permission: 'user:edit', onClick: () => ElMessage.info('编辑') },
                        { key: 'x', label: '导出', permission: 'user:export', onClick: () => ElMessage.info('导出') },
                        { key: 'd', label: '删除', type: 'danger', permission: 'user:delete', confirm: '确认删除？', onClick: () => ElMessage.warning('已删除') },
                      ]"
                    />
                  </div>
                  <div>
                    <span class="pg-mini-title">v-permission 指令块：</span>
                    <ElButton v-permission="'user:delete'" type="danger" size="small">
                      仅管理员可见按钮
                    </ElButton>
                    <ElButton v-permission="['user:edit', 'user:create']" type="primary" size="small">
                      编辑/管理员可见
                    </ElButton>
                  </div>
                </div>
              </ElCard>
            </div>
          </ElTabPane>

          <ElTabPane label="页面框架与流程向导 (ProPageLayout / Split / Select / StepForm)" name="v03">
            <ProPageLayout
              title="多业务线配置中心"
              subtitle="演示 v0.3.0 ProPageLayout、ProSplitLayout、ProSelect、ProStepForm 与 ProTabForm"
              :breadcrumbs="[{ label: '企业控制台' }, { label: '系统配置' }, { label: '多业务线配置中心' }]"
            >
              <template #extra>
                <ElButton type="primary" @click="importDialogVisible = true">打开批量导入向导</ElButton>
              </template>

              <ProSplitLayout left-title="组织目录" :left-width="230">
                <template #left>
                  <div class="pg-dept-list">
                    <button
                      v-for="node in deptTreeNodes"
                      :key="node.key"
                      type="button"
                      class="pg-dept-item"
                      :class="{ 'is-active': selectedDeptNode === node.key }"
                      @click="selectedDeptNode = node.key"
                    >
                      {{ node.label }}
                    </button>
                  </div>
                </template>

                <div class="pg-side-stack">
                  <ElCard shadow="never">
                    <template #header>
                      ProSelect 远程分页搜索 &amp; 2000 项虚拟滚动（当前部门：{{ selectedDeptNode }}）
                    </template>
                    <div class="pg-grid-2">
                      <div>
                        <div class="pg-mini-title">远程分页搜索 + 自动回显</div>
                        <ProSelect
                          v-model="remoteUserId"
                          :request="mockRemoteUserOptions"
                          :page-size="5"
                          placeholder="输入姓名远程检索"
                        />
                      </div>
                      <div>
                        <div class="pg-mini-title">2000 条大数据虚拟列表 (virtual=true)</div>
                        <ProSelect
                          v-model="virtualItemId"
                          :options="virtualOptions"
                          virtual
                          placeholder="快速检索 2000 个 SKU"
                        />
                      </div>
                    </div>
                  </ElCard>

                  <div class="pg-grid-2">
                    <ElCard shadow="never">
                      <template #header>ProStepForm 分步向导表单</template>
                      <ProStepForm
                        :steps="wizardSteps"
                        :on-finish="async (v) => ElMessage.success(`分步提交：${JSON.stringify(v)}`)"
                      />
                    </ElCard>

                    <ElCard shadow="never">
                      <template #header>ProTabForm 跨页汇总校验表单</template>
                      <ProTabForm
                        :tabs="multiTabs"
                        :initial-values="{ tenantName: '华东大区', adminEmail: '' }"
                        :on-submit="async (v) => ElMessage.success(`跨页提交：${JSON.stringify(v)}`)"
                      />
                    </ElCard>
                  </div>
                </div>
              </ProSplitLayout>
            </ProPageLayout>
          </ElTabPane>
        </ElTabs>
      </main>
    </div>
  </ProConfigProvider>
</template>

<style scoped>
.pg-shell {
  min-height: 100vh;
  background-color: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
}

.pg-header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding: 12px 24px;
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.pg-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pg-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: linear-gradient(135deg, #409eff, #2563eb);
  color: #fff;
  font-weight: 700;
  font-size: 16px;
}

.pg-title {
  font-size: 15px;
  font-weight: 700;
}

.pg-subtitle {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.pg-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.pg-control-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.pg-control-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.pg-main {
  max-width: 1440px;
  margin: 0 auto;
  padding: 20px 24px 40px;
}

.pg-grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 16px;
}

.pg-side-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pg-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pg-card-head-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.pg-json {
  margin: 0;
  padding: 12px;
  border-radius: 6px;
  background-color: var(--el-fill-color-light);
  font-size: 12px;
  line-height: 1.6;
  overflow-x: auto;
}

.pg-upload-showcase {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pg-mini-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-secondary);
  margin-bottom: 8px;
}

.pg-widget-rows {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pg-dept-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.pg-dept-item {
  width: 100%;
  padding: 8px 12px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--el-text-color-regular);
  font-size: 13px;
  text-align: left;
  cursor: pointer;

  &:hover {
    background-color: var(--el-fill-color-light);
  }

  &.is-active {
    color: var(--el-color-primary);
    background-color: var(--el-color-primary-light-9);
    font-weight: 500;
  }
}

@media (width <= 960px) {
  .pg-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
