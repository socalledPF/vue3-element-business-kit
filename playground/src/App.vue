<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ElButton,
  ElCard,
  ElMessage,
  ElOption,
  ElRadioButton,
  ElRadioGroup,
  ElSelect,
  ElSwitch,
  ElTabPane,
  ElTabs,
  ElTag,
} from 'element-plus'
import {
  DataAnalysis,
  Delete,
  Edit,
  Money,
  Plus,
  TrendCharts,
  Upload,
  UserFilled,
  View,
} from '@element-plus/icons-vue'
import elEn from 'element-plus/es/locale/lang/en'
import elZhCn from 'element-plus/es/locale/lang/zh-cn'
import type {
  ProDescriptionItem,
  ProDiffField,
  ProFilterView,
  ProFormSchema,
  ProImportColumn,
  ProStepFormStep,
  ProTabFormTab,
  ProTableColumn,
  ProTimelineItem,
  VebkThemePresetKey,
} from '@vebk/ui'
import {
  en,
  ProActionBar,
  ProConfigProvider,
  ProDescriptions,
  ProDictTag,
  ProDiff,
  ProDrawer,
  ProForm,
  ProImport,
  ProPageLayout,
  ProSelect,
  ProSplitLayout,
  ProStepForm,
  ProTabForm,
  ProTable,
  ProTimeline,
  ProUpload,
  useProDialog,
  useTheme,
  zhCn,
} from '@vebk/ui'
import { ProChart, ProStatCard } from '@vebk/charts'
import BigScreenShowcase from './views/BigScreenShowcase.vue'
import type { UserRecord } from './mock/service'
import {
  mockBatchSaveUsers,
  mockDeleteUsers,
  mockFetchDict,
  mockFetchUsers,
  mockResolveUsersByIds,
  mockSaveUser,
  mockUploadFile,
} from './mock/service'

const activeTab = ref('crud')
const lang = ref<'zh-cn' | 'en'>('zh-cn')
const currentRole = ref<'admin' | 'editor' | 'viewer'>('admin')

const {
  preset: themePreset,
  primaryColor: themePrimaryColor,
  dark: isDark,
  presets: themePresets,
  setPreset,
  setDark,
} = useTheme({ persistenceKey: 'playground-theme' })

const ROLE_PERMISSIONS: Record<'admin' | 'editor' | 'viewer', string[]> = {
  admin: ['user:create', 'user:view', 'user:edit', 'user:delete', 'user:export', 'user:reset'],
  editor: ['user:create', 'user:view', 'user:edit', 'user:export'],
  viewer: ['user:view'],
}

function toggleDark(val: string | number | boolean) {
  setDark(Boolean(val))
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
  await mockBatchSaveUsers(rows)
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
const labLabelOverflow = ref<'wrap' | 'ellipsis'>('wrap')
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

// ======================== Tab 5: v0.4 Dashboard (@vebk/charts) + 10,000-row Virtual ProTable ========================
const revenueChartOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  legend: { top: 0, right: 0 },
  grid: { left: 48, right: 20, top: 38, bottom: 28 },
  xAxis: {
    type: 'category',
    data: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月'],
  },
  yAxis: { type: 'value' },
  series: [
    {
      name: '月度营收 (万元)',
      type: 'bar',
      barWidth: 22,
      itemStyle: { color: themePrimaryColor.value, borderRadius: [4, 4, 0, 0] },
      data: [182, 210, 245, 232, 278, 315, 342, 389],
    },
    {
      name: '净增 ARR (万元)',
      type: 'line',
      smooth: true,
      itemStyle: { color: '#0f9d58' },
      data: [64, 78, 92, 85, 110, 128, 146, 168],
    },
  ],
}))

const deptPieOption = computed(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0 },
  series: [
    {
      name: '业务线营收占比',
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '45%'],
      itemStyle: { borderRadius: 6 },
      data: [
        { value: 42, name: '企业云套件', itemStyle: { color: themePrimaryColor.value } },
        { value: 26, name: '数据中台', itemStyle: { color: '#0f9d58' } },
        { value: 19, name: '供应链协同', itemStyle: { color: '#d97706' } },
        { value: 13, name: 'AI 业务助手', itemStyle: { color: '#8b5cf6' } },
      ],
    },
  ],
}))

const VIRTUAL_DEPTS = ['rd', 'product', 'ops', 'finance'] as const
const VIRTUAL_STATUSES = ['active', 'probation', 'frozen'] as const

const virtualLedgerRows = Array.from({ length: 10000 }, (_, idx) => ({
  id: idx + 1,
  orderNo: `TX-${String(idx + 1).padStart(6, '0')}`,
  tenant: `集团业务单元 #${(idx % 48) + 1}`,
  department: VIRTUAL_DEPTS[idx % VIRTUAL_DEPTS.length],
  status: VIRTUAL_STATUSES[idx % VIRTUAL_STATUSES.length],
  amount: 12000 + ((idx * 1739) % 88000),
  completion: Number((0.68 + ((idx * 17) % 32) / 100).toFixed(2)),
  createdAt: `2026-0${(idx % 9) + 1}-${String((idx % 28) + 1).padStart(2, '0')} 10:${String(idx % 60).padStart(2, '0')}:00`,
}))

const virtualLedgerColumns: ProTableColumn[] = [
  { prop: 'orderNo', label: '流水单号', width: 150, fixed: 'left' },
  { prop: 'tenant', label: '结算主体', width: 200 },
  { prop: 'department', label: '归属部门', width: 140, valueType: 'dict', dictType: 'department' },
  { prop: 'status', label: '核销状态', width: 130, valueType: 'dict', dictType: 'user_status', dictMode: 'dot' },
  { prop: 'amount', label: '结算金额', width: 160, valueType: 'money', align: 'right' },
  { prop: 'completion', label: '履约进度', width: 130, valueType: 'percent', align: 'right' },
  { prop: 'createdAt', label: '记账时间', width: 190, valueType: 'datetime' },
]

// ======================== v1.5.0 ProTimeline & ProDiff showcase ========================
const auditTimelineItems: ProTimelineItem[] = [
  {
    id: 't1',
    title: '发起合同金额变更审批',
    operator: '林致远',
    role: '研发负责人',
    timestamp: '2026-12-10 09:30:00',
    status: 'approved',
    tag: '已通过',
    description: '年度云主机扩容预算调整',
    meta: [{ label: '单号', value: 'AP-2026-1501' }],
    detail: { beforeAmount: 100000, afterAmount: 128000 },
  },
  {
    id: 't2',
    title: '风控合规复核退回',
    operator: '陈知行',
    role: '风控审计',
    timestamp: '2026-12-10 11:20:00',
    status: 'rejected',
    tag: '已驳回',
    description: '请补充供应商资质与三方比价附件',
  },
  {
    id: 't3',
    title: 'CFO 终审处理中',
    operator: '苏清澜',
    role: 'CFO',
    timestamp: '2026-12-10 15:00:00',
    status: 'processing',
    tag: '审批中',
  },
]

const contractDiffBefore = {
  customer: '星辰云科技',
  amount: 100000,
  status: 'draft',
  phone: '13812345678',
  remark: '首期试用协议',
}

const contractDiffAfter = {
  customer: '星辰云科技',
  amount: 128000,
  status: 'approved',
  phone: '13812349999',
  owner: '林致远',
}

const contractDiffFields: ProDiffField[] = [
  { prop: 'customer', label: '签约客户' },
  { prop: 'amount', label: '合同金额', valueType: 'money' },
  {
    prop: 'status',
    label: '审批状态',
    valueType: 'dict',
    dictOptions: [
      { label: '草稿', value: 'draft' },
      { label: '已生效', value: 'approved' },
    ],
  },
  { prop: 'phone', label: '联系电话', desensitize: 'phone' },
  { prop: 'remark', label: '旧备注' },
  { prop: 'owner', label: '合同负责人' },
]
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
            <span class="pg-control-label">品牌主题</span>
            <ElSelect
              :model-value="themePreset"
              size="small"
              style="width: 134px"
              aria-label="品牌主题"
              @update:model-value="(val) => setPreset(val as VebkThemePresetKey)"
            >
              <ElOption
                v-for="item in themePresets"
                :key="item.key"
                :label="item.name"
                :value="item.key"
              >
                <span class="pg-theme-opt">
                  <span class="pg-theme-dot" :style="{ backgroundColor: item.primaryColor }" />
                  <span>{{ item.name }}</span>
                </span>
              </ElOption>
            </ElSelect>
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

      <main class="pg-main" :class="{ 'is-screen-full': activeTab === 'screen' }">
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
                      <span class="pg-control-label">长标签</span>
                      <ElRadioGroup v-model="labLabelOverflow" size="small">
                        <ElRadioButton value="wrap">紧凑双行</ElRadioButton>
                        <ElRadioButton value="ellipsis">单行省略</ElRadioButton>
                      </ElRadioGroup>
                      <span class="pg-control-label">只读预览</span>
                      <ElSwitch v-model="labFormReadonly" size="small" />
                    </div>
                  </div>
                </template>

                <ProForm
                  ref="labFormRef"
                  :schemas="labFormSchemas"
                  :columns="2"
                  :label-overflow="labLabelOverflow"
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
                          :resolve-selected="mockResolveUsersByIds"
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

                  <div class="pg-grid-2">
                    <ElCard shadow="never">
                      <template #header>ProTimeline 审批流与操作审计时间轴 (v1.5)</template>
                      <ProTimeline
                        :items="auditTimelineItems"
                        :max-visible="2"
                        show-filter
                        card
                        clickable
                        :status-labels="{ approved: '已通过', rejected: '已驳回', processing: '审批中' }"
                        @item-click="(item) => ElMessage.info(`查看审批节点：${item.title}`)"
                      />
                    </ElCard>

                    <ElCard shadow="never">
                      <template #header>ProDiff 结构化字段差异对比 (v1.5)</template>
                      <ProDiff
                        title="合同审批变更对比"
                        :before="contractDiffBefore"
                        :after="contractDiffAfter"
                        :fields="contractDiffFields"
                      />
                    </ElCard>
                  </div>
                </div>
              </ProSplitLayout>
            </ProPageLayout>
          </ElTabPane>

          <ElTabPane label="经营看板与万级虚拟表 (v0.4)" name="v04" lazy>
            <div class="pg-side-stack">
              <div class="pg-kpi-grid">
                <ProStatCard
                  title="本月总营收 (GMV)"
                  :value="3894200"
                  value-type="money"
                  :precision="2"
                  :trend="14.8"
                  trend-label="环比上月"
                  :icon="Money"
                  :sparkline="[182, 210, 245, 232, 278, 315, 342, 389]"
                  sparkline-type="area"
                  clickable
                  @click="ElMessage.info('点击了本月总营收指标卡')"
                />
                <ProStatCard
                  title="活跃企业租户"
                  :value="1286"
                  value-type="number"
                  suffix="家"
                  :trend="9.2"
                  trend-label="周同比"
                  :icon="UserFilled"
                  :sparkline="[960, 1020, 1085, 1110, 1165, 1210, 1254, 1286]"
                  sparkline-type="bar"
                  sparkline-color="#0f9d58"
                />
                <ProStatCard
                  title="核心接口 SLA 达标率"
                  :value="0.9994"
                  value-type="percent"
                  :precision="2"
                  :trend="0.2"
                  trend-label="较上季度"
                  :icon="DataAnalysis"
                  :sparkline="[99.7, 99.8, 99.85, 99.9, 99.91, 99.93, 99.94]"
                  sparkline-type="line"
                  sparkline-color="#d97706"
                />
                <ProStatCard
                  title="高危工单逾期率"
                  :value="0.012"
                  value-type="percent"
                  :precision="1"
                  :trend="-3.4"
                  trend-label="环比改善"
                  reverse-trend-color
                  :icon="TrendCharts"
                  :sparkline="[4.8, 4.1, 3.6, 2.9, 2.2, 1.8, 1.2]"
                  sparkline-type="area"
                  sparkline-color="#0f9d58"
                />
              </div>

              <div class="pg-grid-2">
                <ElCard shadow="never">
                  <template #header>
                    <span>月度营收与净增 ARR（ProChart 暗黑/主题自动联动）</span>
                  </template>
                  <ProChart :option="revenueChartOption" :height="280" />
                </ElCard>

                <ElCard shadow="never">
                  <template #header>
                    <span>多业务线营收占比（ProChart 容器自适应）</span>
                  </template>
                  <ProChart :option="deptPieOption" :height="280" />
                </ElCard>
              </div>

              <ProTable
                title="集团万级财务流水（virtual=true 虚拟滚动）"
                subtitle="一次性装载 10,000 行数据，基于 ElTableV2 与 ProValueDisplay 流畅滚动"
                :columns="virtualLedgerColumns"
                :data="virtualLedgerRows"
                :search="false"
                :pagination="false"
                virtual
                :virtual-height="360"
                :row-height="44"
              />
            </div>
          </ElTabPane>

          <ElTabPane label="企业大屏可视化 (@vebk/screen)" name="screen" lazy>
            <BigScreenShowcase v-if="activeTab === 'screen'" />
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
  background: linear-gradient(135deg, var(--el-color-primary), var(--el-color-primary-dark-2));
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

  &.is-screen-full {
    max-width: 100%;
    padding: 12px 16px 24px;
  }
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

.pg-theme-opt {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.pg-theme-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.pg-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

@media (width <= 1120px) {
  .pg-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (width <= 960px) {
  .pg-grid-2 {
    grid-template-columns: 1fr;
  }
}

@media (width <= 600px) {
  .pg-kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
