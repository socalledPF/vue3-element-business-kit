<script setup lang="ts">
import { ref } from 'vue'
import { ElCard, ElMessage, ElRadioButton, ElRadioGroup, ElSwitch } from 'element-plus'
import type { ProFormSchema, ProPageTabItem, ProStepFormStep, ProTabFormTab } from '@vebk/ui'
import { approvalsRef } from '../mock/db'
import { currentRoleMeta } from '../store/auth'

const activeTab = ref('step')
const labReadonly = ref(false)
const labLabelOverflow = ref<'wrap' | 'ellipsis'>('wrap')
const submittedPayload = ref<Record<string, any> | null>(null)
const avatarUrl = ref('')
const dragFiles = ref<string[]>([])

const pageTabs: ProPageTabItem[] = [
  { name: 'step', label: '分步立项向导 (ProStepForm + ProFormList)' },
  { name: 'draft', label: '草稿暂存与联动表单 (ProForm + ProUpload)' },
  { name: 'tab', label: '多页签租户配置 (ProTabForm 跨页校验)' },
]

const CITY_BY_REGION: Record<string, Array<{ label: string; value: string }>> = {
  'cn-east-1': [
    { label: '杭州可用区 A', value: 'hz-a' },
    { label: '上海金融可用区 B', value: 'sh-b' },
  ],
  'cn-south-1': [
    { label: '深圳前海可用区 A', value: 'sz-a' },
    { label: '广州南沙可用区 C', value: 'gz-c' },
  ],
  'cn-north-2': [{ label: '北京亦庄可用区 A', value: 'bj-a' }],
  'ap-sg-1': [{ label: '新加坡主可用区 A', value: 'sg-a' }],
}

const wizardSteps: ProStepFormStep[] = [
  {
    key: 'basic',
    title: '项目基础信息',
    description: '填写立项名称、所属部门与部署云区域',
    schemas: [
      { prop: 'projectName', label: '项目名称', required: true, colSpan: 12 },
      {
        prop: 'department',
        label: '发起部门',
        valueType: 'select',
        dictType: 'department',
        required: true,
        defaultValue: 'rd',
        colSpan: 12,
      },
      {
        prop: 'region',
        label: '目标云区域',
        valueType: 'select',
        dictType: 'cloud_region',
        defaultValue: 'cn-east-1',
        required: true,
        colSpan: 12,
      },
      {
        prop: 'zone',
        label: '可用区选择',
        valueType: 'select',
        dependencies: ['region'],
        onDependencyChange: (m) => {
          m.zone = ''
        },
        options: async (m) => {
          await new Promise((r) => setTimeout(r, 90))
          return CITY_BY_REGION[m.region] ?? []
        },
        colSpan: 12,
      },
    ],
  },
  {
    key: 'plan',
    title: '里程碑与资料',
    description: '使用 ProFormList 拆解交付阶段并上传方案附件',
    schemas: [
      {
        prop: 'milestones',
        label: '交付里程碑',
        valueType: 'list',
        colSpan: 24,
        defaultValue: [{ stage: '架构评审', owner: '陈墨白', manDays: 4 }],
        itemSchemas: [
          { prop: 'stage', label: '阶段名称', required: true },
          { prop: 'owner', label: '负责人', required: true },
          { prop: 'manDays', label: '预估人天', valueType: 'number', defaultValue: 3 },
        ],
        fieldProps: {
          min: 1,
          max: 5,
          itemTitle: '阶段',
          creatorButtonText: '新增交付阶段',
        },
      },
      {
        prop: 'attachments',
        label: '立项方案书',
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
    ],
  },
  {
    key: 'budget',
    title: '预算与审批确认',
    description: '确认预算上限并写入工作台审批队列',
    schemas: [
      {
        prop: 'budget',
        label: '申请预算 (元)',
        valueType: 'number',
        required: true,
        defaultValue: 180000,
        colSpan: 12,
        fieldProps: { min: 10000, step: 10000 },
      },
      {
        prop: 'deployMode',
        label: '交付形态',
        valueType: 'radio',
        defaultValue: 'dedicated',
        colSpan: 12,
        options: [
          { label: '专属云集群', value: 'dedicated' },
          { label: '本地私有化部署', value: 'on-premise' },
        ],
      },
      { prop: 'note', label: '补充说明', valueType: 'textarea', colSpan: 24 },
    ],
  },
]

async function handleWizardFinish(values: Record<string, any>) {
  approvalsRef.value.unshift({
    id: `APR-${Math.floor(910 + Math.random() * 89)}`,
    title: `${values.projectName || '新云立项'} 交付立项审批`,
    applicant: currentRoleMeta.value.userName,
    department: values.department || 'rd',
    amount: Number(values.budget ?? 100000),
    status: 'pending',
    submittedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  })
  submittedPayload.value = values
  ElMessage.success('立项申请已提交并同步至「经营工作台」待审批队列')
}

const draftFormSchemas: ProFormSchema[] = [
  { prop: 'g1', label: '动态联动与字段权限', valueType: 'group' },
  { prop: 'serviceName', label: '企业内部核心微服务集群标识名称', required: true, tooltip: '长标签可测试双行换行与单行省略' },
  {
    prop: 'deployType',
    label: '部署模式',
    valueType: 'radio',
    defaultValue: 'saas',
    options: [
      { label: 'SaaS 多租户', value: 'saas' },
      { label: '金融级私有化', value: 'private' },
    ],
  },
  {
    prop: 'clusterSpec',
    label: '私有化集群规格',
    valueType: 'select',
    hidden: (m) => m.deployType !== 'private',
    required: (m) => m.deployType === 'private',
    options: [
      { label: '3 节点标准版 (24C64G)', value: 'std-3' },
      { label: '6 节点金融高可用 (48C128G)', value: 'ha-6' },
    ],
  },
  {
    prop: 'schedule',
    label: '交付起止周期',
    valueType: 'daterange',
    transform: (val: string[]) =>
      Array.isArray(val) && val.length === 2
        ? { startDate: val[0], endDate: val[1] }
        : { startDate: null, endDate: null },
  },
  {
    prop: 'ownerPhone',
    label: '负责人联系电话',
    defaultValue: '13810424210',
    desensitize: 'phone',
    tooltip: '切换右上角「只读预览」即可查看脱敏显示与小眼睛明文切换',
  },
  {
    prop: 'secretCost',
    label: '内部成本底价 (仅管理员可见)',
    valueType: 'number',
    defaultValue: 85000,
    permission: 'member:delete',
  },
]

const tenantTabs: ProTabFormTab[] = [
  {
    name: 'profile',
    label: '租户档案',
    schemas: [
      { prop: 'tenantName', label: '租户全称', required: true },
      { prop: 'industry', label: '所属行业', defaultValue: '高端制造' },
      { prop: 'region', label: '默认云区域', valueType: 'select', dictType: 'cloud_region', defaultValue: 'cn-east-1' },
    ],
  },
  {
    name: 'security',
    label: '安全合规',
    schemas: [
      { prop: 'securityEmail', label: '安全告警邮箱', required: true, placeholder: '留空提交可体验自动标红角标并跳转' },
      { prop: 'mfaRequired', label: '强制多因素认证 (MFA)', valueType: 'switch', defaultValue: true },
      { prop: 'ipWhitelist', label: '访问白名单 CIDR', valueType: 'textarea' },
    ],
  },
  {
    name: 'billing',
    label: '计费策略',
    schemas: [
      {
        prop: 'billingCycle',
        label: '账单周期',
        valueType: 'radio',
        defaultValue: 'annual',
        options: [
          { label: '按月后付', value: 'monthly' },
          { label: '按年预付', value: 'annual' },
        ],
      },
      { prop: 'alertThreshold', label: '费用预警阈值 (%)', valueType: 'slider', defaultValue: 80 },
    ],
  },
]
</script>

<template>
  <ProPageLayout
    title="项目立项与多页配置中心"
    subtitle="完整覆盖 ProStepForm、ProFormList、ProForm 草稿持久化、ProUpload 多形态上传与 ProTabForm 跨页签校验"
    :tabs="pageTabs"
    :active-tab="activeTab"
    @tab-change="(next) => (activeTab = next)"
  >
    <div v-if="activeTab === 'step'" class="wf-grid-2">
      <ElCard shadow="never" class="wf-card">
        <template #header>
          <span class="wf-card-title">三步项目立项向导（提交后自动进入工作台审批队列）</span>
        </template>
        <ProStepForm :steps="wizardSteps" :on-finish="handleWizardFinish" />
      </ElCard>

      <ElCard shadow="never" class="wf-card">
        <template #header>
          <span class="wf-card-title">最近一次提交输出（含 transform 转换结果）</span>
        </template>
        <pre class="wf-json">{{
          submittedPayload
            ? JSON.stringify(submittedPayload, null, 2)
            : '// 完成左侧分步向导或草稿表单提交后，在此查看结构化输出 JSON'
        }}</pre>
      </ElCard>
    </div>

    <div v-else-if="activeTab === 'draft'" class="wf-grid-2">
      <ElCard shadow="never" class="wf-card">
        <template #header>
          <div class="wf-card-head">
            <span class="wf-card-title">ProForm 草稿暂存 (draftKey) + 联动 + 脱敏</span>
            <div class="wf-head-ops">
              <ElRadioGroup v-model="labLabelOverflow" size="small">
                <ElRadioButton value="wrap">紧凑双行</ElRadioButton>
                <ElRadioButton value="ellipsis">单行省略</ElRadioButton>
              </ElRadioGroup>
              <span class="wf-op-label">只读预览</span>
              <ElSwitch v-model="labReadonly" size="small" />
            </div>
          </div>
        </template>

        <ProForm
          :schemas="draftFormSchemas"
          :columns="2"
          :readonly="labReadonly"
          :label-overflow="labLabelOverflow"
          draft-key="cloudpulse-lab-draft"
          show-footer
          @submit="
            (vals) => {
              submittedPayload = vals
              ElMessage.success('表单校验通过，已生成提交 JSON')
            }
          "
        />
      </ElCard>

      <div class="wf-side-stack">
        <ElCard shadow="never" class="wf-card">
          <template #header>
            <span class="wf-card-title">ProUpload 多形态示例（头像模式 / 拖拽模式）</span>
          </template>
          <div class="wf-upload-grid">
            <div>
              <div class="wf-mini-label">项目图标 (listType="avatar", valueFormat="string")</div>
              <ProUpload
                v-model="avatarUrl"
                list-type="avatar"
                value-format="string"
                accept="image/*"
                :max-size="2"
              />
            </div>
            <div>
              <div class="wf-mini-label">架构图附件 (listType="drag", valueFormat="urls")</div>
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

        <ElCard shadow="never" class="wf-card">
          <template #header>
            <span class="wf-card-title">表单提交 JSON 预览</span>
          </template>
          <pre class="wf-json">{{
            submittedPayload
              ? JSON.stringify(submittedPayload, null, 2)
              : '// 点击表单「提交」按钮查看 transform 转换结果'
          }}</pre>
        </ElCard>
      </div>
    </div>

    <ElCard v-else shadow="never" class="wf-card" style="max-width: 820px">
      <template #header>
        <span class="wf-card-title">
          ProTabForm 跨页签校验（直接点击「提交」即可观察「安全合规」页签错误角标与自动跳转）
        </span>
      </template>
      <ProTabForm
        :tabs="tenantTabs"
        :initial-values="{ tenantName: '华东智造集团', securityEmail: '' }"
        :on-submit="
          async (vals) => {
            submittedPayload = vals
            ElMessage.success('多页签租户配置校验通过并保存成功')
          }
        "
      />
    </ElCard>
  </ProPageLayout>
</template>

<style scoped>
.wf-grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.wf-side-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.wf-card {
  border-color: var(--cp-border);
}

.wf-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.wf-card-title {
  font-size: 14px;
  font-weight: 600;
}

.wf-head-ops {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.wf-op-label {
  font-size: 12px;
  color: var(--cp-ink-muted);
}

.wf-upload-grid {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.wf-mini-label {
  font-size: 12px;
  color: var(--cp-ink-secondary);
  margin-bottom: 8px;
}

.wf-json {
  margin: 0;
  padding: 14px;
  border-radius: 6px;
  background-color: var(--el-fill-color-light);
  color: var(--cp-ink);
  font-size: 12px;
  line-height: 1.55;
  overflow: auto;
  max-height: 360px;
}

@media (max-width: 1024px) {
  .wf-grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
