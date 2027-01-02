<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElCard,
  ElEmpty,
  ElMessage,
  ElSwitch,
  ElTag,
} from 'element-plus'
import { Check, Refresh, RefreshLeft } from '@element-plus/icons-vue'
import { computeStructuredDiff, useFormDraft } from '@vebk/ui'
import type { ProDiffField, ProTabForm, ProTabFormTab } from '@vebk/ui'
import { getRecognition, listRecognitions, updateRecognition } from '@/api/vending'
import { useAuthStore } from '@/stores/auth'
import { useDictStore } from '@/stores/dict'
import type { Recognition, RecognitionForm } from '@/types/vending'
import {
  createRecognitionFieldRule,
  RECOGNITION_FIELD_SPECS,
  RECOGNITION_NUMERIC_FIELDS,
  validateRecognitionParams,
} from './validators'
import type { RecognitionNumericField } from './validators'

const authStore = useAuthStore()
const dictStore = useDictStore()

const loading = ref(false)
const saving = ref(false)
const recognitions = ref<Recognition[]>([])
const activeCabinetType = ref<string>('')
const activeFormTab = ref<string>('detection')
const showOnlyChanged = ref(true)
const tabFormRef = ref<InstanceType<typeof ProTabForm>>()

const canEdit = computed(() => authStore.can('vending:recognition:edit'))

const formModel = reactive<Record<string, any>>({
  recognitionId: 0,
  cabinetType: '1',
  minConfidence: 75,
  overlapThreshold: 45,
  minBoxSize: 24,
  maxBoxCount: 80,
  brightnessMin: 40,
  brightnessMax: 220,
  blurThreshold: 80,
  tiltMax: 15,
  fillWarnRate: 35,
  fillAlertRate: 15,
  misplaceTolerance: 10,
  reviewBelow: 70,
  captureInterval: 300,
  retryTimes: 3,
  timeoutSeconds: 30,
  remark: '',
})

const baselineModel = ref<Record<string, any>>({})

const activeRecognition = computed(
  () => recognitions.value.find((item) => item.cabinetType === activeCabinetType.value) ?? null,
)

const draftStorageKey = computed(() =>
  activeCabinetType.value ? `vo-recognition-draft-type-${activeCabinetType.value}` : undefined,
)

const { hasDraft, draftUpdatedAt, saveDraft, restoreDraft, clearDraft } = useFormDraft(
  draftStorageKey,
  formModel,
  {
    storage: 'local',
    autoSave: false,
    onRestore: () => {
      ElMessage.info('已恢复当前货柜类型的本地未保存草稿')
    },
  },
)

let draftSaveTimer: ReturnType<typeof setTimeout> | null = null

function cancelScheduledDraftSave() {
  if (draftSaveTimer !== null) {
    clearTimeout(draftSaveTimer)
    draftSaveTimer = null
  }
}

onBeforeUnmount(() => {
  cancelScheduledDraftSave()
})

function toEditableSnapshot(record: Recognition): Record<string, any> {
  return {
    recognitionId: record.recognitionId,
    cabinetType: record.cabinetType,
    minConfidence: Number(record.minConfidence),
    overlapThreshold: Number(record.overlapThreshold),
    minBoxSize: Number(record.minBoxSize),
    maxBoxCount: Number(record.maxBoxCount),
    brightnessMin: Number(record.brightnessMin),
    brightnessMax: Number(record.brightnessMax),
    blurThreshold: Number(record.blurThreshold),
    tiltMax: Number(record.tiltMax),
    fillWarnRate: Number(record.fillWarnRate),
    fillAlertRate: Number(record.fillAlertRate),
    misplaceTolerance: Number(record.misplaceTolerance),
    reviewBelow: Number(record.reviewBelow),
    captureInterval: Number(record.captureInterval),
    retryTimes: Number(record.retryTimes),
    timeoutSeconds: Number(record.timeoutSeconds),
    remark: record.remark ?? '',
  }
}

function applyRecordToForm(record: Recognition) {
  const snapshot = toEditableSnapshot(record)
  baselineModel.value = { ...snapshot }
  Object.assign(formModel, snapshot)
}

function getNumericModelSnapshot(): Partial<Record<RecognitionNumericField, unknown>> {
  const out: Partial<Record<RecognitionNumericField, unknown>> = {}
  for (const field of RECOGNITION_NUMERIC_FIELDS) {
    out[field] = formModel[field]
  }
  return out
}

const liveValidation = computed(() => validateRecognitionParams(getNumericModelSnapshot()))
const liveErrorList = computed(() =>
  Object.entries(liveValidation.value.errors).map(([key, message]) => ({
    field: key as RecognitionNumericField,
    label: RECOGNITION_FIELD_SPECS[key as RecognitionNumericField].label,
    message: message ?? '',
  })),
)

const diffFields = computed<ProDiffField[]>(() => [
  ...RECOGNITION_NUMERIC_FIELDS.map((field) => {
    const spec = RECOGNITION_FIELD_SPECS[field]
    return {
      prop: field,
      label: spec.unit ? `${spec.label} (${spec.unit})` : spec.label,
      valueType: 'text' as const,
      formatter: (val: unknown) => {
        if (val === undefined || val === null || val === '') return '-'
        return spec.unit ? `${val} ${spec.unit}` : String(val)
      },
    }
  }),
  {
    prop: 'remark',
    label: '配置备注',
    valueType: 'text',
  },
])

const diffPreviewResult = computed(() =>
  computeStructuredDiff(baselineModel.value, formModel, {
    fields: diffFields.value,
  }),
)

const changedCount = computed(
  () =>
    diffPreviewResult.value.stats.changed +
    diffPreviewResult.value.stats.added +
    diffPreviewResult.value.stats.removed,
)

function buildNumberSchema(
  field: RecognitionNumericField,
  tooltip: string,
  extraFieldProps: Record<string, unknown> = {},
) {
  const spec = RECOGNITION_FIELD_SPECS[field]
  return {
    prop: field,
    label: spec.unit ? `${spec.label} (${spec.unit})` : spec.label,
    valueType: 'number' as const,
    required: true,
    tooltip,
    rules: [createRecognitionFieldRule(field, getNumericModelSnapshot)],
    fieldProps: {
      min: spec.min,
      ...(spec.max !== undefined ? { max: spec.max } : {}),
      step: spec.integer ? 1 : 0.5,
      precision: spec.integer ? 0 : undefined,
      style: { width: '100%' },
      ...extraFieldProps,
    },
  }
}

const formTabs = computed<ProTabFormTab[]>(() => [
  {
    name: 'detection',
    label: '模型检测',
    schemas: [
      buildNumberSchema('minConfidence', '目标检测保留的最低置信度百分比，范围 0 至 100'),
      buildNumberSchema('overlapThreshold', '非极大值抑制 (NMS) IoU 重叠阈值，范围 0 至 100'),
      buildNumberSchema('minBoxSize', '过滤过小噪声框的最小像素边长，必须为 >= 1 的整数'),
      buildNumberSchema('maxBoxCount', '单张陈列照片最多输出的目标框数量，必须为 >= 1 的整数'),
    ],
  },
  {
    name: 'quality',
    label: '图像质量',
    schemas: [
      buildNumberSchema('brightnessMin', '可接受的图像最低平均亮度 (0 至 255)，必须小于最高亮度', {
        step: 1,
      }),
      buildNumberSchema('brightnessMax', '可接受的图像最高平均亮度 (0 至 255)，必须大于最低亮度', {
        step: 1,
      }),
      buildNumberSchema('blurThreshold', '图像清晰度下限阈值 (须 >= 0)，低于此值视为失焦模糊', {
        step: 1,
      }),
      buildNumberSchema('tiltMax', '货架画面允许的最大水平倾斜角度，范围 0 至 90 度', {
        step: 1,
      }),
    ],
  },
  {
    name: 'alert',
    label: '缺货告警与复核',
    schemas: [
      buildNumberSchema('fillWarnRate', '触发补货预警的满载率阈值 (0 至 100)，须 >= 严重告警满载率'),
      buildNumberSchema('fillAlertRate', '触发紧急缺货告警的满载率阈值 (0 至 100)，须 <= 缺货预警满载率'),
      buildNumberSchema('misplaceTolerance', '允许的错放商品容忍阈值 (0 至 100)'),
      buildNumberSchema('reviewBelow', 'AI 平均置信度低于该百分比时自动标记为待人工复核 (0 至 100)'),
    ],
  },
  {
    name: 'capture',
    label: '采集与重试',
    schemas: [
      buildNumberSchema('captureInterval', '终端设备定时抓拍上传的周期间隔，必须为 >= 1 的整数秒'),
      buildNumberSchema('retryTimes', '视觉推理超时或网络波动时的自动重试次数，须为 >= 0 的整数'),
      buildNumberSchema('timeoutSeconds', '单次视觉推理请求的超时上限，必须为 >= 1 的整数秒'),
      {
        prop: 'remark',
        label: '调优备注',
        valueType: 'textarea',
        colSpan: 24,
        placeholder: '记录本次视觉模型阈值调优原因或生效批次说明',
        fieldProps: {
          rows: 3,
          maxlength: 200,
          showWordLimit: true,
        },
      },
    ],
  },
])

function formatDraftTime(ts: number | null): string {
  if (!ts) return ''
  return new Date(ts).toLocaleString('zh-CN', { hour12: false })
}

async function loadRecognitions(keepCurrentSelection = true) {
  loading.value = true
  try {
    await dictStore.fetchDict('vd_cabinet_type')
    const res = await listRecognitions({ pageNum: 1, pageSize: 20 })
    const rows = res.rows ?? []
    recognitions.value = rows

    if (rows.length === 0) {
      activeCabinetType.value = ''
      return
    }

    const target =
      keepCurrentSelection && rows.some((r) => r.cabinetType === activeCabinetType.value)
        ? rows.find((r) => r.cabinetType === activeCabinetType.value)!
        : rows[0]

    activeCabinetType.value = target.cabinetType
    applyRecordToForm(target)
  } finally {
    loading.value = false
  }
}

async function handleSelectCabinetType(cabinetType: string) {
  if (cabinetType === activeCabinetType.value) return
  const matched = recognitions.value.find((item) => item.cabinetType === cabinetType)
  if (!matched) return
  cancelScheduledDraftSave()
  activeCabinetType.value = cabinetType
  loading.value = true
  try {
    const detail = await getRecognition(matched.recognitionId)
    const fresh = detail.data ?? matched
    const idx = recognitions.value.findIndex((item) => item.recognitionId === fresh.recognitionId)
    if (idx >= 0) {
      recognitions.value[idx] = fresh
    }
    applyRecordToForm(fresh)
  } finally {
    loading.value = false
  }
}

function handleModelUpdate(next: Record<string, any>) {
  Object.assign(formModel, next)
  if (!canEdit.value) return
  cancelScheduledDraftSave()
  if (changedCount.value === 0) {
    clearDraft()
    return
  }
  draftSaveTimer = setTimeout(() => {
    draftSaveTimer = null
    if (changedCount.value > 0) {
      saveDraft()
    }
  }, 400)
}

function handleResetToServer() {
  if (!activeRecognition.value) return
  cancelScheduledDraftSave()
  applyRecordToForm(activeRecognition.value)
  clearDraft()
  ElMessage.info('已还原为云端当前生效配置')
}

async function handleSave() {
  if (!canEdit.value || !activeRecognition.value) return
  const validForm = await tabFormRef.value?.validate()
  const crossCheck = validateRecognitionParams(getNumericModelSnapshot())
  if (!validForm || !crossCheck.valid) {
    const firstMsg = Object.values(crossCheck.errors)[0] || '请检查参数范围与跨字段约束'
    ElMessage.warning(firstMsg)
    return
  }

  saving.value = true
  try {
    const payload: RecognitionForm = {
      recognitionId: activeRecognition.value.recognitionId,
      cabinetType: activeRecognition.value.cabinetType,
      minConfidence: Number(formModel.minConfidence),
      overlapThreshold: Number(formModel.overlapThreshold),
      minBoxSize: Number(formModel.minBoxSize),
      maxBoxCount: Number(formModel.maxBoxCount),
      brightnessMin: Number(formModel.brightnessMin),
      brightnessMax: Number(formModel.brightnessMax),
      blurThreshold: Number(formModel.blurThreshold),
      tiltMax: Number(formModel.tiltMax),
      fillWarnRate: Number(formModel.fillWarnRate),
      fillAlertRate: Number(formModel.fillAlertRate),
      misplaceTolerance: Number(formModel.misplaceTolerance),
      reviewBelow: Number(formModel.reviewBelow),
      captureInterval: Number(formModel.captureInterval),
      retryTimes: Number(formModel.retryTimes),
      timeoutSeconds: Number(formModel.timeoutSeconds),
      remark: typeof formModel.remark === 'string' ? formModel.remark : '',
    }

    await updateRecognition(payload)
    cancelScheduledDraftSave()
    clearDraft()
    ElMessage.success(
      `已保存「${dictStore.getDictLabel('vd_cabinet_type', activeRecognition.value.cabinetType)}」识别参数配置`,
    )
    await loadRecognitions(true)
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  void loadRecognitions(false)
})
</script>

<template>
  <ProPageLayout
    title="视觉识别参数配置"
    subtitle="按货柜类型独立调优 15 项 AI 视觉检测、图像质量、缺货告警与抓拍策略参数，内置跨字段校验与实时变更对比"
    :card-header="false"
  >
    <template #extra>
      <ElButton :icon="Refresh" :loading="loading" @click="loadRecognitions(true)">
        刷新云端配置
      </ElButton>
    </template>

    <div class="vo-rec-stack">
      <div class="vo-rec-type-grid">
        <button
          v-for="item in recognitions"
          :key="item.recognitionId"
          type="button"
          class="vo-rec-type-card"
          :class="{ 'is-active': item.cabinetType === activeCabinetType }"
          @click="handleSelectCabinetType(item.cabinetType)"
        >
          <div class="vo-rec-type-head">
            <ProDictTag :value="item.cabinetType" dict-type="vd_cabinet_type" />
            <span class="vo-rec-type-id tabular-nums">配置 #{{ item.recognitionId }}</span>
          </div>
          <div class="vo-rec-type-metrics tabular-nums">
            <span>置信度 >= {{ item.minConfidence }}%</span>
            <span>亮度 {{ item.brightnessMin }} - {{ item.brightnessMax }}</span>
            <span>满载预警 {{ item.fillWarnRate }}% / 告警 {{ item.fillAlertRate }}%</span>
          </div>
          <div class="vo-rec-type-foot">
            <span>最近更新: {{ item.updateTime || item.createTime || '-' }}</span>
          </div>
        </button>
      </div>

      <ElAlert
        v-if="!canEdit"
        type="info"
        show-icon
        :closable="false"
        title="当前账号仅具备查看权限 (缺少 vending:recognition:edit)，参数处于只读状态"
      />

      <ElAlert
        v-if="hasDraft && canEdit"
        type="warning"
        show-icon
        :closable="false"
        class="vo-draft-alert"
      >
        <template #title>
          <div class="vo-draft-row">
            <span>
              检测到当前货柜类型存在本地未保存草稿
              <template v-if="draftUpdatedAt">({{ formatDraftTime(draftUpdatedAt) }})</template>
            </span>
            <div class="vo-draft-actions">
              <ElButton link type="primary" size="small" @click="restoreDraft()">恢复草稿</ElButton>
              <ElButton link type="info" size="small" @click="clearDraft()">丢弃草稿</ElButton>
            </div>
          </div>
        </template>
      </ElAlert>

      <ElAlert
        v-if="liveErrorList.length > 0"
        type="error"
        show-icon
        :closable="false"
        title="跨字段或取值范围校验未通过，保存前请修正以下配置项"
      >
        <ul class="vo-err-list">
          <li v-for="err in liveErrorList" :key="err.field">
            {{ err.label }}: {{ err.message }}
          </li>
        </ul>
      </ElAlert>

      <div v-if="activeRecognition" class="vo-rec-main-grid">
        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <div class="vo-card-title-group">
                <span>参数分组编辑器</span>
                <ProDictTag :value="activeRecognition.cabinetType" dict-type="vd_cabinet_type" />
                <ElTag v-if="changedCount > 0" type="warning" size="small">
                  未保存变更 {{ changedCount }} 项
                </ElTag>
                <ElTag v-else type="success" size="small">与云端一致</ElTag>
              </div>
              <div class="vo-card-actions">
                <ElButton
                  :icon="RefreshLeft"
                  size="small"
                  :disabled="!canEdit || saving || changedCount === 0"
                  @click="handleResetToServer"
                >
                  还原配置
                </ElButton>
                <ElButton
                  v-if="canEdit"
                  type="primary"
                  size="small"
                  :icon="Check"
                  :loading="saving"
                  :disabled="changedCount === 0 || liveErrorList.length > 0"
                  @click="handleSave"
                >
                  保存配置
                </ElButton>
              </div>
            </div>
          </template>

          <ProTabForm
            ref="tabFormRef"
            v-model:active-tab="activeFormTab"
            :model-value="formModel"
            :initial-values="baselineModel"
            :tabs="formTabs"
            type="border-card"
            :show-footer="canEdit"
            :submit-loading="saving"
            submit-text="保存当前货柜类型参数"
            reset-text="还原至云端值"
            :form-props="{
              columns: 2,
              labelWidth: '148px',
              disabled: !canEdit,
            }"
            @update:model-value="handleModelUpdate"
            @submit="handleSave"
            @reset="handleResetToServer"
          />
        </ElCard>

        <ElCard shadow="never" class="vo-card">
          <template #header>
            <div class="vo-card-head">
              <span>实时参数变更预览 (ProDiff)</span>
              <div class="vo-diff-toggle">
                <span class="vo-diff-toggle-label">仅看变更项</span>
                <ElSwitch v-model="showOnlyChanged" size="small" />
              </div>
            </div>
          </template>

          <ProDiff
            :before="baselineModel"
            :after="formModel"
            :fields="diffFields"
            :only-changed="showOnlyChanged"
            mode="inline"
            before-title="云端当前值"
            after-title="本次修改值"
            empty-text="尚未修改任何参数"
          />
        </ElCard>
      </div>

      <ElEmpty v-else-if="!loading" description="未获取到视觉识别参数记录" />
    </div>
  </ProPageLayout>
</template>

<style scoped>
.vo-rec-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.vo-rec-type-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.vo-rec-type-card {
  width: 100%;
  padding: 14px 16px;
  border-radius: 8px;
  border: 1px solid var(--vo-border);
  background-color: var(--vo-surface-bg);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.vo-rec-type-card:hover {
  border-color: var(--el-color-primary-light-3);
}

.vo-rec-type-card.is-active {
  border-color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
  box-shadow: 0 0 0 1px var(--el-color-primary);
}

.vo-rec-type-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.vo-rec-type-id {
  font-size: 12px;
  color: var(--vo-ink-muted);
}

.vo-rec-type-metrics {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--vo-ink-secondary);
}

.vo-rec-type-foot {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--vo-border);
  font-size: 11px;
  color: var(--vo-ink-muted);
}

.vo-draft-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}

.vo-draft-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.vo-err-list {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.6;
}

.vo-rec-main-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.vo-card {
  border-color: var(--vo-border);
}

.vo-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 14px;
  font-weight: 600;
}

.vo-card-title-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.vo-card-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.vo-diff-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.vo-diff-toggle-label {
  font-size: 12px;
  font-weight: 400;
  color: var(--vo-ink-muted);
}

@media (max-width: 1200px) {
  .vo-rec-type-grid {
    grid-template-columns: 1fr;
  }

  .vo-rec-main-grid {
    grid-template-columns: 1fr;
  }
}
</style>
