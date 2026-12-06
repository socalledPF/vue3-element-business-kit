<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElButton, ElCard, ElMessage, ElTable, ElTableColumn } from 'element-plus'
import {
  DataAnalysis,
  Download,
  Monitor,
  Money,
  Promotion,
  TrendCharts,
  UserFilled,
} from '@element-plus/icons-vue'
import type { ProChart } from '@vebk/charts'
import { formatMoney } from '@vebk/ui'
import { safeSum } from '@vebk/ui/utils'
import { approvalsRef, membersRef, ordersRef } from '../mock/db'
import type { ApprovalRecord } from '../mock/db'
import { currentRoleMeta } from '../store/auth'
import { useAppTheme } from '../store/theme'

const router = useRouter()
const { primaryColor } = useAppTheme()

const trendChartRef = ref<InstanceType<typeof ProChart>>()
const mixChartRef = ref<InstanceType<typeof ProChart>>()

const totalGmv = computed(() => safeSum(ordersRef.value.map((o) => o.amount)))
const activeMembers = computed(
  () => membersRef.value.filter((m) => m.status === 'active' || m.status === 'probation').length,
)
const pendingApprovals = computed(
  () => approvalsRef.value.filter((a) => a.status === 'pending').length,
)

const revenueOption = computed(() => ({
  title: { text: '近 8 个月云订阅营收与净增 ARR', show: false },
  tooltip: { trigger: 'axis' },
  legend: { top: 0, right: 0 },
  grid: { left: 52, right: 20, top: 36, bottom: 26 },
  xAxis: {
    type: 'category',
    data: ['4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月'],
  },
  yAxis: { type: 'value', name: '万元' },
  series: [
    {
      name: '订阅营收',
      type: 'bar',
      barWidth: 20,
      itemStyle: { color: primaryColor.value, borderRadius: [4, 4, 0, 0] },
      data: [215, 248, 272, 265, 312, 348, 386, 428],
    },
    {
      name: '净增 ARR',
      type: 'line',
      smooth: true,
      itemStyle: { color: '#0f9d58' },
      data: [72, 86, 98, 94, 118, 134, 152, 176],
    },
  ],
}))

const regionMixOption = computed(() => ({
  title: { text: '云区域收入结构分布', show: false },
  tooltip: { trigger: 'item', formatter: '{b}: {c}万 ({d}%)' },
  legend: { bottom: 0 },
  series: [
    {
      name: '区域营收占比',
      type: 'pie',
      radius: ['42%', '64%'],
      center: ['50%', '43%'],
      itemStyle: { borderRadius: 5 },
      label: { fontSize: 12 },
      data: [
        { value: 44, name: '华东一区', itemStyle: { color: primaryColor.value } },
        { value: 26, name: '华南一区', itemStyle: { color: '#0f9d58' } },
        { value: 18, name: '华北二区', itemStyle: { color: '#d97706' } },
        { value: 12, name: '新加坡亚太', itemStyle: { color: '#6366f1' } },
      ],
    },
  ],
}))

function exportTrendPng() {
  trendChartRef.value?.exportImage('cloudpulse-revenue-trend.png')
  ElMessage.success('已导出高清趋势图 PNG')
}

function handleApproval(row: ApprovalRecord, decision: 'approved' | 'rejected') {
  row.status = decision
  ElMessage.success(
    decision === 'approved' ? `已批准：${row.title}` : `已驳回：${row.title}`,
  )
}

const quickLinks = [
  {
    title: '组织与员工花名册',
    desc: '左树右表、行内编辑、筛选视图、脱敏导出与 CSV 批量导入',
    path: '/org/members',
  },
  {
    title: '订单与 10,000 行虚拟流水',
    desc: 'ProSelect 远程回显 + ElTableV2 万级财务对账虚拟滚动',
    path: '/commerce/orders',
  },
  {
    title: '项目立项与多页签配置',
    desc: 'ProStepForm 分步向导、ProFormList、草稿自动恢复与跨页校验',
    path: '/workflow/projects',
  },
  {
    title: '权限矩阵与业务字典',
    desc: '实时调整角色权限码并联动全站菜单、按钮与字典缓存',
    path: '/system/access',
  },
]
</script>

<template>
  <ProPageLayout
    :title="`欢迎回来，${currentRoleMeta.userName}`"
    :subtitle="`${currentRoleMeta.userTitle} | 当前角色：${currentRoleMeta.name} | 所有图表与指标卡均由 @vebk/charts 驱动`"
    :card-header="false"
  >
    <template #extra>
      <ElButton :icon="Promotion" @click="router.push('/workflow/projects')">发起立项申请</ElButton>
      <ElButton type="primary" :icon="Monitor" @click="router.push('/screen')">进入实时指挥大屏</ElButton>
    </template>

    <div class="dash-stack">
      <div class="dash-kpi-grid">
        <ProStatCard
          title="累计云订阅订单总额"
          :value="totalGmv"
          value-type="money"
          :precision="0"
          :trend="15.4"
          trend-label="环比上月"
          :icon="Money"
          :sparkline="[215, 248, 272, 265, 312, 348, 386, 428]"
          sparkline-type="area"
          clickable
          @click="router.push('/commerce/orders')"
        />
        <ProStatCard
          title="在职研发与运营人数"
          :value="activeMembers"
          value-type="number"
          suffix="人"
          :trend="6.8"
          trend-label="较上季度"
          :icon="UserFilled"
          :sparkline="[16, 17, 18, 19, 20, 21, activeMembers]"
          sparkline-type="bar"
          sparkline-color="#0f9d58"
          clickable
          @click="router.push('/org/members')"
        />
        <ProStatCard
          title="核心集群月度 SLA"
          :value="0.9996"
          value-type="percent"
          :precision="2"
          :trend="0.1"
          trend-label="全区 4 AZ 多活"
          :icon="DataAnalysis"
          :sparkline="[99.9, 99.91, 99.93, 99.94, 99.95, 99.96]"
          sparkline-type="line"
          sparkline-color="#d97706"
        />
        <ProStatCard
          title="待处置审批事项"
          :value="pendingApprovals"
          value-type="number"
          suffix="项"
          :trend="-12.5"
          trend-label="平均审批耗时 1.4h"
          reverse-trend-color
          :icon="TrendCharts"
          :sparkline="[8, 7, 6, 5, 4, pendingApprovals]"
          sparkline-type="area"
          sparkline-color="#0f9d58"
        />
      </div>

      <div class="dash-chart-grid">
        <ElCard shadow="never" class="dash-card">
          <template #header>
            <div class="dash-card-head">
              <span>月度订阅营收与净增 ARR（主题与暗黑模式自动同步）</span>
              <ElButton link type="primary" size="small" :icon="Download" @click="exportTrendPng">
                导出 PNG
              </ElButton>
            </div>
          </template>
          <ProChart ref="trendChartRef" :option="revenueOption" :height="280" />
        </ElCard>

        <ElCard shadow="never" class="dash-card">
          <template #header>
            <div class="dash-card-head">
              <span>云区域营收分布占比</span>
            </div>
          </template>
          <ProChart ref="mixChartRef" :option="regionMixOption" :height="280" />
        </ElCard>
      </div>

      <div class="dash-bottom-grid">
        <ElCard shadow="never" class="dash-card">
          <template #header>
            <div class="dash-card-head">
              <span>待我审批队列（ProDictTag + ProActionBar 实战）</span>
              <span class="dash-head-meta">共 {{ approvalsRef.length }} 条</span>
            </div>
          </template>

          <ElTable :data="approvalsRef" size="small">
            <ElTableColumn prop="title" label="审批事项" min-width="220" show-overflow-tooltip />
            <ElTableColumn prop="department" label="申请部门" width="128">
              <template #default="{ row }">
                <ProDictTag :value="row.department" dict-type="department" mode="text" />
              </template>
            </ElTableColumn>
            <ElTableColumn prop="amount" label="涉及金额" width="122" align="right">
              <template #default="{ row }">
                <span class="tabular-nums">{{ formatMoney(row.amount) }}</span>
              </template>
            </ElTableColumn>
            <ElTableColumn prop="status" label="状态" width="96">
              <template #default="{ row }">
                <ProDictTag :value="row.status" dict-type="approval_status" mode="dot" />
              </template>
            </ElTableColumn>
            <ElTableColumn label="操作" width="132" fixed="right">
              <template #default="{ row }">
                <ProActionBar
                  :row="row"
                  :max-visible="2"
                  :actions="[
                    {
                      key: 'approve',
                      label: '批准',
                      type: 'primary',
                      disabled: row.status !== 'pending',
                      permission: 'workflow:submit',
                      onClick: () => handleApproval(row as ApprovalRecord, 'approved'),
                    },
                    {
                      key: 'reject',
                      label: '驳回',
                      type: 'danger',
                      disabled: row.status !== 'pending',
                      permission: 'workflow:submit',
                      confirm: '确认驳回该审批申请吗？',
                      onClick: () => handleApproval(row as ApprovalRecord, 'rejected'),
                    },
                  ]"
                />
              </template>
            </ElTableColumn>
          </ElTable>
        </ElCard>

        <ElCard shadow="never" class="dash-card">
          <template #header>
            <div class="dash-card-head">
              <span>核心模块快捷入口</span>
            </div>
          </template>

          <div class="dash-quick-list">
            <button
              v-for="item in quickLinks"
              :key="item.path"
              type="button"
              class="dash-quick-item"
              @click="router.push(item.path)"
            >
              <div class="dash-quick-title">{{ item.title }}</div>
              <div class="dash-quick-desc">{{ item.desc }}</div>
            </button>
          </div>
        </ElCard>
      </div>
    </div>
  </ProPageLayout>
</template>

<style scoped>
.dash-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dash-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.dash-chart-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 14px;
}

.dash-bottom-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 14px;
}

.dash-card {
  border-color: var(--cp-border);
}

.dash-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
}

.dash-head-meta {
  font-size: 12px;
  font-weight: 400;
  color: var(--cp-ink-muted);
}

.dash-quick-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dash-quick-item {
  width: 100%;
  padding: 12px 14px;
  border-radius: 6px;
  border: 1px solid var(--cp-border);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.dash-quick-item:hover {
  border-color: var(--el-color-primary-light-5);
  background-color: var(--el-color-primary-light-9);
}

.dash-quick-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--cp-ink);
  margin-bottom: 3px;
}

.dash-quick-desc {
  font-size: 12px;
  color: var(--cp-ink-muted);
  line-height: 1.45;
}

@media (max-width: 1200px) {
  .dash-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .dash-chart-grid,
  .dash-bottom-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .dash-kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>
