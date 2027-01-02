<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue'
import {
  ElAlert,
  ElCard,
  ElEmpty,
  ElImage,
  ElInputNumber,
  ElMessage,
  ElProgress,
  ElTag,
} from 'element-plus'
import { Check, Close, Download } from '@element-plus/icons-vue'
import { ProDictTag, useProDialog } from '@vebk/ui'
import type {
  ProActionItem,
  ProDescriptionItem,
  ProFormSchema,
  ProTableColumn,
  ProTableExpose,
  ProTimelineItem,
} from '@vebk/ui'
import { exportPhotos, getPhoto, listPhotos, reviewPhotos } from '@/api/vending'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import type { Photo, PhotoQuery } from '@/types/vending'
import { resolveAssetUrl } from '@/utils/asset'
import { buildVendingRangeParams } from '@/utils/query'
import { createRuoYiTableRequest } from '@/utils/table'

const authStore = useAuthStore()
const dictStore = useDictStore()
const { open: openDialog } = useProDialog()

const tableRef = ref<ProTableExpose<Photo>>()
const selectedRows = ref<Photo[]>([])
const activePhoto = ref<Photo | null>(null)
const detailLoading = ref(false)
const totalPhotos = ref(0)
const currentPageRows = ref<Photo[]>([])

const canReview = computed(() => authStore.can('vending:photo:review'))
const canExport = computed(() => authStore.can('vending:photo:export'))

const allSelectedPending = computed(
  () =>
    selectedRows.value.length > 0 &&
    selectedRows.value.every((row) => row.reviewStatus === '0'),
)

const selectedHasReviewed = computed(
  () =>
    selectedRows.value.length > 0 &&
    selectedRows.value.some((row) => row.reviewStatus !== '0'),
)

const pendingInPageCount = computed(
  () => currentPageRows.value.filter((row) => row.reviewStatus === '0').length,
)

function hasOnlyOneBound(range: unknown): boolean {
  if (!Array.isArray(range)) return false
  const hasMin = range[0] !== undefined && range[0] !== null && range[0] !== ''
  const hasMax = range[1] !== undefined && range[1] !== null && range[1] !== ''
  return hasMin !== hasMax
}

function mapPhotoQueryParams(raw: Record<string, unknown>): Record<string, unknown> {
  const { shotTimeRange, fillRateRange, confidenceRange, ...rest } = raw
  const nested: Record<string, string> = {
    ...buildVendingRangeParams(
      'ShotTime',
      Array.isArray(shotTimeRange) ? [shotTimeRange[0], shotTimeRange[1]] : null,
    ),
    ...buildVendingRangeParams(
      'FillRate',
      Array.isArray(fillRateRange) ? [fillRateRange[0], fillRateRange[1]] : null,
    ),
    ...buildVendingRangeParams(
      'Confidence',
      Array.isArray(confidenceRange) ? [confidenceRange[0], confidenceRange[1]] : null,
    ),
  }

  const query: Record<string, unknown> = { ...rest }
  if (Object.keys(nested).length > 0) {
    query.params = nested
  }
  return query
}

const photoTableRequest = createRuoYiTableRequest<Photo>(
  (query) => listPhotos(query as PhotoQuery),
  mapPhotoQueryParams,
)

function handleSearchNotice(params: Record<string, unknown>) {
  if (hasOnlyOneBound(params.fillRateRange) || hasOnlyOneBound(params.confidenceRange)) {
    ElMessage.info('区间筛选需同时填写下限与上限；仅填单侧时该区间条件不会生效')
  }
}

function handleLoadSuccess(list: Photo[], total: number) {
  currentPageRows.value = list
  totalPhotos.value = total
  if (list.length === 0) {
    activePhoto.value = null
    return
  }
  if (activePhoto.value) {
    const updated = list.find((item) => item.photoId === activePhoto.value!.photoId)
    if (updated) {
      activePhoto.value = updated
      return
    }
  }
  activePhoto.value = list[0]
}

async function handleSelectPhoto(row: Photo) {
  activePhoto.value = row
  detailLoading.value = true
  try {
    const res = await getPhoto(row.photoId)
    if (res.data && activePhoto.value?.photoId === row.photoId) {
      activePhoto.value = res.data
    }
  } catch {
    // Keep table row snapshot if detail lookup fails
  } finally {
    detailLoading.value = false
  }
}

function updateRangeBound(
  current: unknown,
  index: 0 | 1,
  val: number | undefined,
  setValue: (next: unknown) => void,
) {
  const pair: [number | undefined, number | undefined] = Array.isArray(current)
    ? [
        typeof current[0] === 'number' ? current[0] : undefined,
        typeof current[1] === 'number' ? current[1] : undefined,
      ]
    : [undefined, undefined]
  pair[index] = typeof val === 'number' && Number.isFinite(val) ? val : undefined
  if (pair[0] === undefined && pair[1] === undefined) {
    setValue(undefined)
  } else {
    setValue(pair)
  }
}

function getMetricColor(rate: number): string {
  if (rate >= 75) return '#0f9d58'
  if (rate >= 40) return '#d97706'
  return '#dc2626'
}

async function executeApprove(photoIds: number[]) {
  if (!photoIds.length) return
  await reviewPhotos({
    photoIds,
    reviewStatus: '1',
  })
  ElMessage.success(`已审核通过 ${photoIds.length} 张陈列照片`)
  tableRef.value?.clearSelection()
  await tableRef.value?.refresh()
}

async function openRejectDialog(photoIds: number[], label: string) {
  if (!photoIds.length) return

  await openDialog({
    title: `驳回陈列照片 (${label})`,
    subtitle: '照片复核为原子事务且不可撤销，驳回原因必填且不超过 200 字',
    width: '500px',
    confirmText: '确认驳回',
    confirmType: 'danger',
    formSchemas: [
      {
        prop: 'rejectReason',
        label: '驳回原因',
        valueType: 'textarea',
        required: true,
        placeholder: '请说明驳回原因，例如：画面过暗、反光遮挡、货架拍摄不完整等',
        rules: [
          {
            trigger: ['blur', 'change'],
            validator: (_rule, value, callback) => {
              const trimmed = typeof value === 'string' ? value.trim() : ''
              if (!trimmed) {
                callback(new Error('驳回原因不能为空或纯空白字符'))
                return
              }
              if (trimmed.length > 200) {
                callback(new Error('驳回原因不能超过 200 个字符'))
                return
              }
              callback()
            },
          },
        ],
        fieldProps: {
          rows: 4,
          maxlength: 200,
          showWordLimit: true,
        },
      },
    ],
    formProps: {
      columns: 1,
      labelWidth: '86px',
    },
    onConfirm: async (values) => {
      const reason = typeof values?.rejectReason === 'string' ? values.rejectReason.trim() : ''
      if (!reason) return false
      try {
        await reviewPhotos({
          photoIds,
          reviewStatus: '2',
          rejectReason: reason,
        })
        ElMessage.success(`已驳回 ${photoIds.length} 张陈列照片`)
        tableRef.value?.clearSelection()
        await tableRef.value?.refresh()
        return true
      } catch {
        return false
      }
    },
  })
}

async function handleExportPhotos(params?: Record<string, unknown>) {
  const raw = params ?? tableRef.value?.getSearchParams() ?? {}
  const mapped = mapPhotoQueryParams(raw) as PhotoQuery
  await exportPhotos(mapped)
  ElMessage.success('陈列照片审核记录导出已开始')
}

const searchSchemas = computed<ProFormSchema[]>(() => [
  {
    prop: 'cabinetCode',
    label: '货柜编码',
    valueType: 'input',
    placeholder: '请输入货柜编码',
  },
  {
    prop: 'reviewStatus',
    label: '审核状态',
    valueType: 'select',
    dictType: 'vd_review_status',
    placeholder: '全部状态',
  },
  {
    prop: 'shotTimeRange',
    label: '抓拍时间',
    valueType: 'datetimerange',
    colSpan: 2,
    fieldProps: {
      startPlaceholder: '开始时间',
      endPlaceholder: '结束时间',
      valueFormat: 'YYYY-MM-DD HH:mm:ss',
      format: 'YYYY-MM-DD HH:mm:ss',
    },
  },
  {
    prop: 'fillRateRange',
    label: '满载率(%)',
    slot: 'search-fillRateRange',
  },
  {
    prop: 'confidenceRange',
    label: '置信度(%)',
    slot: 'search-confidenceRange',
  },
])

const columns = computed<ProTableColumn<Photo>[]>(() => [
  {
    prop: 'photoId',
    label: '编号',
    width: 78,
    align: 'center',
    render: ({ value }) => h('span', { class: 'tabular-nums' }, `#${value}`),
  },
  {
    prop: 'shelfImage',
    label: '货架图',
    width: 82,
    align: 'center',
    render: ({ value, row }) => {
      const url = resolveAssetUrl(String(value ?? ''))
      if (!url) return h('span', '-')
      return h('img', {
        src: url,
        alt: row.cabinetCode,
        class: 'vo-photo-thumb',
      })
    },
  },
  {
    prop: 'cabinetCode',
    label: '货柜编码',
    width: 128,
    sortable: 'custom',
    copyable: true,
  },
  {
    prop: 'fillRate',
    label: '满载率',
    width: 128,
    sortable: 'custom',
    render: ({ value }) => {
      const num = Number(value ?? 0)
      return h('div', { class: 'vo-metric-cell' }, [
        h(ElProgress, {
          percentage: Math.max(0, Math.min(100, num)),
          color: getMetricColor(num),
          strokeWidth: 6,
          showText: false,
          style: { flex: 1 },
        }),
        h('span', { class: 'vo-metric-text tabular-nums' }, `${num}%`),
      ])
    },
  },
  {
    prop: 'confidence',
    label: 'AI 置信度',
    width: 128,
    sortable: 'custom',
    render: ({ value }) => {
      const num = Number(value ?? 0)
      return h('div', { class: 'vo-metric-cell' }, [
        h(ElProgress, {
          percentage: Math.max(0, Math.min(100, num)),
          color: getMetricColor(num),
          strokeWidth: 6,
          showText: false,
          style: { flex: 1 },
        }),
        h('span', { class: 'vo-metric-text tabular-nums' }, `${num}%`),
      ])
    },
  },
  {
    prop: 'productCount',
    label: '商品数',
    width: 80,
    align: 'right',
    render: ({ value }) => h('span', { class: 'tabular-nums' }, `${value ?? 0}`),
  },
  {
    prop: 'reviewStatus',
    label: '审核状态',
    width: 102,
    valueType: 'dict',
    dictType: 'vd_review_status',
  },
  {
    prop: 'shotTime',
    label: '抓拍时间',
    minWidth: 158,
    sortable: 'custom',
    valueType: 'datetime',
  },
])

const toolbarActions = computed<ProActionItem[]>(() => [
  {
    key: 'batch-approve',
    label: `批量通过 (${selectedRows.value.length})`,
    type: 'success',
    icon: Check,
    permission: 'vending:photo:review',
    disabled: !allSelectedPending.value,
    tooltip: selectedHasReviewed.value
      ? '所选照片中包含已复核记录，仅可批量操作待审核照片'
      : selectedRows.value.length === 0
        ? '请先勾选待审核照片'
        : undefined,
    confirm: {
      mode: 'messagebox',
      title: '确认原子批量通过',
      message: `确认批量审核通过所选的 ${selectedRows.value.length} 张陈列照片吗？复核采用原子事务且不可撤销。`,
      type: 'warning',
    },
    onClick: () => executeApprove(selectedRows.value.map((r) => r.photoId)),
  },
  {
    key: 'batch-reject',
    label: '批量驳回',
    type: 'danger',
    icon: Close,
    permission: 'vending:photo:review',
    disabled: !allSelectedPending.value,
    tooltip: selectedHasReviewed.value
      ? '所选照片中包含已复核记录，仅可批量操作待审核照片'
      : selectedRows.value.length === 0
        ? '请先勾选待审核照片'
        : undefined,
    onClick: () =>
      openRejectDialog(
        selectedRows.value.map((r) => r.photoId),
        `共 ${selectedRows.value.length} 张`,
      ),
  },
  {
    key: 'export',
    label: '导出 Excel',
    icon: Download,
    permission: 'vending:photo:export',
    onClick: () => handleExportPhotos(),
  },
])

const singleReviewActions = computed<ProActionItem[]>(() => {
  const target = activePhoto.value
  const isPending = target?.reviewStatus === '0'
  return [
    {
      key: 'single-approve',
      label: '通过',
      type: 'success',
      icon: Check,
      permission: 'vending:photo:review',
      disabled: !target || !isPending,
      tooltip: !isPending ? '该照片已完成复核，不可重复修改' : undefined,
      confirm: {
        mode: 'popconfirm',
        message: `确认审核通过照片 #${target?.photoId ?? ''} 吗？通过后不可撤销。`,
      },
      onClick: async () => {
        if (target) await executeApprove([target.photoId])
      },
    },
    {
      key: 'single-reject',
      label: '驳回',
      type: 'danger',
      icon: Close,
      permission: 'vending:photo:review',
      disabled: !target || !isPending,
      tooltip: !isPending ? '该照片已完成复核，不可重复修改' : undefined,
      onClick: async () => {
        if (target) await openRejectDialog([target.photoId], `#${target.photoId}`)
      },
    },
  ]
})

const detailDescriptionItems = computed<ProDescriptionItem<Photo>[]>(() => [
  { prop: 'photoId', label: '照片编号', formatter: (val) => `#${val}` },
  { prop: 'cabinetCode', label: '所属货柜', copyable: true },
  { prop: 'shotTime', label: '拍摄时间', valueType: 'datetime' },
  {
    prop: 'reviewStatus',
    label: '复核状态',
    render: ({ value }) => h(ProDictTag, { value, dictType: 'vd_review_status' }),
  },
  { prop: 'reviewer', label: '复核人', emptyText: '待分配' },
  { prop: 'reviewTime', label: '复核时间', valueType: 'datetime', emptyText: '-' },
  {
    prop: 'rejectReason',
    label: '驳回原因',
    span: 2,
    hidden: (data) => data.reviewStatus !== '2' && !data.rejectReason,
  },
  {
    prop: 'remark',
    label: '备注',
    span: 2,
    hidden: (data) => !data.remark,
  },
])

const activePhotoUrl = computed(() =>
  activePhoto.value ? resolveAssetUrl(activePhoto.value.shelfImage) : '',
)

const activeTimelineItems = computed<ProTimelineItem[]>(() => {
  const photo = activePhoto.value
  if (!photo) return []

  const items: ProTimelineItem[] = [
    {
      id: 'stage-capture',
      title: '拍摄采集',
      description: `售货柜 ${photo.cabinetCode} 定时抓拍货架陈列画面并上传至云端对象存储`,
      timestamp: photo.shotTime,
      operator: `货柜终端 ${photo.cabinetCode}`,
      role: '边缘采集',
      status: 'approved',
      tag: '采集完成',
      tagType: 'success',
    },
    {
      id: 'stage-ai',
      title: 'AI 货架识别',
      description: `视觉模型完成商品检测与陈列满载度评估，共检出 ${photo.productCount} 件商品`,
      timestamp: photo.shotTime,
      operator: '视觉识别引擎',
      role: 'AI 推理',
      status: photo.confidence >= 80 ? 'approved' : 'warning',
      tag: photo.confidence >= 80 ? '高置信度' : '建议复核',
      tagType: photo.confidence >= 80 ? 'primary' : 'warning',
      meta: [
        { label: '商品数', value: `${photo.productCount} 件` },
        { label: '满载率', value: `${photo.fillRate}%` },
        { label: '置信度', value: `${photo.confidence}%` },
      ],
    },
  ]

  if (photo.reviewStatus === '0') {
    items.push({
      id: 'stage-review',
      title: '人工复核',
      description: '等待运营审核员核验货架图像与 AI 推理指标，复核后状态不可逆',
      operator: '待审核队列',
      role: '人工复核',
      status: 'pending',
      tag: '待审核',
      tagType: 'warning',
    })
  } else if (photo.reviewStatus === '1') {
    items.push({
      id: 'stage-review',
      title: '人工复核通过',
      description: '审核员已确认陈列识别结果有效，数据归档生效',
      timestamp: photo.reviewTime || photo.updateTime,
      operator: photo.reviewer || '审核员',
      role: '人工复核',
      status: 'approved',
      tag: '已通过',
      tagType: 'success',
    })
  } else {
    items.push({
      id: 'stage-review',
      title: '人工复核驳回',
      description: photo.rejectReason ? `驳回原因: ${photo.rejectReason}` : '照片已被审核员驳回',
      timestamp: photo.reviewTime || photo.updateTime,
      operator: photo.reviewer || '审核员',
      role: '人工复核',
      status: 'rejected',
      tag: '已驳回',
      tagType: 'danger',
    })
  }

  return items
})

onMounted(() => {
  void dictStore.fetchDict('vd_review_status')
})
</script>

<template>
  <ProPageLayout
    title="陈列照片审核工作台"
    :subtitle="`云端样本 ${totalPhotos} 张 | 当前页待审 ${pendingInPageCount} 张 | 点击列表行实时预览货架原图与识别轨迹`"
    :card-header="false"
  >
    <div class="vo-photo-stack">
      <ElAlert
        type="warning"
        show-icon
        :closable="false"
        title="原子复核与不可逆声明: 照片审核一旦通过或驳回即永久锁定，无法撤销；批量审核中若包含已复核记录将整批拒绝。"
      />

      <ProSplitLayout
        :left-width="640"
        :min-left-width="440"
        :max-left-width="980"
        :card="false"
        resizable
        collapsible
      >
        <template #left>
          <div class="vo-photo-left">
            <ProTable
              ref="tableRef"
              title="陈列抓拍队列"
              row-key="photoId"
              :columns="columns"
              :request="photoTableRequest"
              :search="true"
              :search-schemas="searchSchemas"
              :search-props="{
                defaultCollapsed: true,
                collapsedRows: 1,
                minColumnWidth: 210,
                labelWidth: '80px',
              }"
              :selection="true"
              :exportable="canExport"
              :export-config="{
                request: (params) => handleExportPhotos(params),
              }"
              :table-props="{
                highlightCurrentRow: true,
                onRowClick: handleSelectPhoto,
              }"
              border
              stripe
              @search="handleSearchNotice"
              @load-success="handleLoadSuccess"
              @selection-change="(rows) => (selectedRows = rows as Photo[])"
            >
              <template #search-fillRateRange="{ value, setValue }">
                <div class="vo-range-pair">
                  <ElInputNumber
                    :model-value="Array.isArray(value) ? value[0] : undefined"
                    :min="0"
                    :max="100"
                    :controls="false"
                    placeholder="下限"
                    @update:model-value="(v) => updateRangeBound(value, 0, v, setValue)"
                  />
                  <span class="vo-range-sep">-</span>
                  <ElInputNumber
                    :model-value="Array.isArray(value) ? value[1] : undefined"
                    :min="0"
                    :max="100"
                    :controls="false"
                    placeholder="上限"
                    @update:model-value="(v) => updateRangeBound(value, 1, v, setValue)"
                  />
                </div>
              </template>

              <template #search-confidenceRange="{ value, setValue }">
                <div class="vo-range-pair">
                  <ElInputNumber
                    :model-value="Array.isArray(value) ? value[0] : undefined"
                    :min="0"
                    :max="100"
                    :controls="false"
                    placeholder="下限"
                    @update:model-value="(v) => updateRangeBound(value, 0, v, setValue)"
                  />
                  <span class="vo-range-sep">-</span>
                  <ElInputNumber
                    :model-value="Array.isArray(value) ? value[1] : undefined"
                    :min="0"
                    :max="100"
                    :controls="false"
                    placeholder="上限"
                    @update:model-value="(v) => updateRangeBound(value, 1, v, setValue)"
                  />
                </div>
              </template>

              <template #toolbar-right>
                <ProActionBar :actions="toolbarActions" mode="button" :max-visible="3" />
              </template>

              <template #selection-actions>
                <ElTag v-if="selectedHasReviewed" type="warning" size="small">
                  含已审核记录，请仅勾选待审核照片以执行批量复核
                </ElTag>
                <ElTag v-else-if="canReview" type="success" size="small">
                  所选 {{ selectedRows.length }} 张均为待审核，可执行原子批量复核
                </ElTag>
              </template>
            </ProTable>
          </div>
        </template>

        <ElCard shadow="never" class="vo-inspector-card" :body-style="{ padding: '16px' }">
          <template #header>
            <div class="vo-inspector-head">
              <div class="vo-inspector-title">
                <span>照片复核检视台</span>
                <template v-if="activePhoto">
                  <ElTag size="small" effect="plain" class="tabular-nums">
                    #{{ activePhoto.photoId }}
                  </ElTag>
                  <ProDictTag :value="activePhoto.reviewStatus" dict-type="vd_review_status" />
                </template>
              </div>
              <ProActionBar
                v-if="activePhoto"
                :actions="singleReviewActions"
                mode="button"
                size="small"
              />
            </div>
          </template>

          <div v-if="activePhoto" class="vo-inspector-body">
            <div class="vo-preview-stage">
              <ElImage
                :src="activePhotoUrl"
                :preview-src-list="activePhotoUrl ? [activePhotoUrl] : []"
                fit="contain"
                preview-teleported
                class="vo-preview-img"
              >
                <template #error>
                  <div class="vo-preview-error">货架原图加载失败 ({{ activePhoto.shelfImage }})</div>
                </template>
              </ElImage>
              <div class="vo-preview-caption">
                <span>货柜 {{ activePhoto.cabinetCode }}</span>
                <span>点击图片可全屏高清放大检视</span>
              </div>
            </div>

            <div class="vo-ai-kpi-grid">
              <div class="vo-ai-kpi-card">
                <div class="vo-ai-kpi-label">AI 识别商品数</div>
                <div class="vo-ai-kpi-val tabular-nums">
                  {{ activePhoto.productCount }}
                  <span class="vo-ai-kpi-unit">件</span>
                </div>
              </div>

              <div class="vo-ai-kpi-card">
                <div class="vo-ai-kpi-label">货架满载率</div>
                <div class="vo-ai-kpi-val tabular-nums">
                  {{ activePhoto.fillRate }}
                  <span class="vo-ai-kpi-unit">%</span>
                </div>
                <ElProgress
                  :percentage="Math.max(0, Math.min(100, Number(activePhoto.fillRate || 0)))"
                  :color="getMetricColor(Number(activePhoto.fillRate || 0))"
                  :stroke-width="5"
                  :show-text="false"
                />
              </div>

              <div class="vo-ai-kpi-card">
                <div class="vo-ai-kpi-label">AI 推理置信度</div>
                <div class="vo-ai-kpi-val tabular-nums">
                  {{ activePhoto.confidence }}
                  <span class="vo-ai-kpi-unit">%</span>
                </div>
                <ElProgress
                  :percentage="Math.max(0, Math.min(100, Number(activePhoto.confidence || 0)))"
                  :color="getMetricColor(Number(activePhoto.confidence || 0))"
                  :stroke-width="5"
                  :show-text="false"
                />
              </div>
            </div>

            <ProDescriptions
              :data="activePhoto"
              :items="detailDescriptionItems"
              :column="2"
              border
              size="small"
              :card="false"
            />

            <div class="vo-timeline-section">
              <div class="vo-section-title">
                <span>采集与审核全链路轨迹</span>
                <span v-if="detailLoading" class="vo-sync-hint">正在同步最新状态...</span>
              </div>
              <ProTimeline
                :items="activeTimelineItems"
                :card="false"
                compact
                empty-text="暂无轨迹记录"
              />
            </div>
          </div>

          <ElEmpty v-else description="请从左侧队列点击任意一条陈列照片记录开始复核" />
        </ElCard>
      </ProSplitLayout>
    </div>
  </ProPageLayout>
</template>

<style scoped>
.vo-photo-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.vo-photo-left {
  width: 100%;
  min-width: 0;
}

.vo-range-pair {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.vo-range-pair :deep(.el-input-number) {
  flex: 1;
  min-width: 0;
}

.vo-range-sep {
  color: var(--vo-ink-muted);
  flex-shrink: 0;
}

.vo-inspector-card {
  border-color: var(--vo-border);
}

.vo-inspector-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.vo-inspector-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
}

.vo-inspector-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-preview-stage {
  border: 1px solid var(--vo-border);
  border-radius: 8px;
  background-color: var(--el-fill-color-lighter);
  overflow: hidden;
}

.vo-preview-img {
  width: 100%;
  height: 240px;
  display: block;
  cursor: zoom-in;
}

.vo-preview-error {
  height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--vo-ink-muted);
}

.vo-preview-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  font-size: 11px;
  color: var(--vo-ink-muted);
  background-color: var(--vo-surface-bg);
  border-top: 1px solid var(--vo-border);
}

.vo-ai-kpi-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.vo-ai-kpi-card {
  padding: 10px 12px;
  border-radius: 7px;
  border: 1px solid var(--vo-border);
  background-color: var(--vo-surface-bg);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.vo-ai-kpi-label {
  font-size: 11px;
  color: var(--vo-ink-muted);
}

.vo-ai-kpi-val {
  font-size: 20px;
  font-weight: 700;
  color: var(--vo-ink);
  line-height: 1.1;
}

.vo-ai-kpi-unit {
  font-size: 12px;
  font-weight: 500;
  color: var(--vo-ink-muted);
  margin-left: 2px;
}

.vo-timeline-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 4px;
}

.vo-section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: var(--vo-ink);
}

.vo-sync-hint {
  font-size: 11px;
  font-weight: 400;
  color: var(--vo-ink-muted);
}

@media (max-width: 960px) {
  .vo-ai-kpi-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<style>
.vo-photo-thumb {
  width: 52px;
  height: 36px;
  object-fit: contain;
  border-radius: 4px;
  border: 1px solid var(--vo-border);
  background-color: var(--el-fill-color-lighter);
  display: block;
  margin: 0 auto;
}

.vo-metric-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.vo-metric-text {
  width: 38px;
  text-align: right;
  font-size: 12px;
  color: var(--vo-ink-secondary);
}
</style>
