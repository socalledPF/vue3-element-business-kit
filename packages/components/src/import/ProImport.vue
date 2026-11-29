<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ElAlert,
  ElButton,
  ElIcon,
  ElMessage,
  ElResult,
  ElStep,
  ElSteps,
  ElSwitch,
  ElTable,
  ElTableColumn,
  ElTag,
  ElTooltip,
} from 'element-plus'
import { Download, UploadFilled } from '@element-plus/icons-vue'
import { useLocale, useNamespace } from '@vebk/hooks'
import type { Recordable } from '@vebk/utils'
import { downloadCsv, isEmptyValue, parseCsvContent } from '@vebk/utils'
import { ProDialog } from '../dialog'
import type { ProImportParsedRow, ProImportProps } from './types'

defineOptions({
  name: 'ProImport',
})

const props = withDefaults(defineProps<ProImportProps>(), {
  columns: () => [],
  modelValue: false,
  mode: 'inline',
  width: '860px',
  templateFilename: 'import-template.csv',
  maxRows: 5000,
  allowPartialImport: true,
})

const resolvedAccept = computed(() => props.accept ?? (props.parseFile ? undefined : '.csv,text/csv'))

const emit = defineEmits<{
  (e: 'update:modelValue', visible: boolean): void
  (e: 'parsed', rows: ProImportParsedRow[]): void
  (e: 'success', validRows: Recordable[], result: any): void
}>()

const ns = useNamespace('pro-import')
const { t } = useLocale()

const step = ref(0)
const fileInputRef = ref<HTMLInputElement>()
const parsing = ref(false)
const importing = ref(false)
const onlyErrors = ref(false)
const parsedRows = ref<ProImportParsedRow[]>([])
const importedCount = ref(0)

const dialogVisible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val),
})

const validRows = computed(() => parsedRows.value.filter((r) => r.valid))
const invalidRows = computed(() => parsedRows.value.filter((r) => !r.valid))

const displayedRows = computed(() =>
  onlyErrors.value ? invalidRows.value : parsedRows.value,
)

const canConfirmImport = computed(() => {
  if (!validRows.value.length) return false
  if (!props.allowPartialImport && invalidRows.value.length > 0) return false
  return true
})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^1[3-9]\d{9}$/
const DEFAULT_MAX_FILE_SIZE_MB = 10
let parseReqId = 0

function matchesAcceptRule(file: File, accept?: string): boolean {
  if (!accept) return true
  const rules = accept
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean)
  if (!rules.length) return true
  const name = file.name.toLowerCase()
  const mime = (file.type || '').toLowerCase()
  return rules.some((rule) => {
    if (rule === '*' || rule === '*/*') return true
    if (rule.startsWith('.')) return name.endsWith(rule)
    if (rule.endsWith('/*')) return mime.startsWith(rule.slice(0, -1))
    return mime === rule
  })
}

async function downloadTemplate() {
  try {
    if (props.onDownloadTemplate) {
      await props.onDownloadTemplate()
      return
    }
    const headers = props.columns.map((c) => c.label)
    const exampleRow = props.columns.map((c) => (c.example !== undefined ? String(c.example) : ''))
    downloadCsv(props.templateFilename, headers, [exampleRow])
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : t('proImport.parseError'))
  }
}

function mapCsvToRecords(csvText: string): Recordable[] {
  const matrix = parseCsvContent(csvText)
  if (matrix.length < 2) return []

  const headerRow = matrix[0].map((h) => h.trim())
  const headerToProp = new Map<number, string>()

  headerRow.forEach((headerText, colIdx) => {
    const matched = props.columns.find(
      (col) => col.label.trim() === headerText || col.prop === headerText,
    )
    if (matched) {
      headerToProp.set(colIdx, matched.prop)
    }
  })

  // Positional fallback if headers don't match labels/props explicitly
  if (headerToProp.size === 0) {
    props.columns.forEach((col, idx) => {
      headerToProp.set(idx, col.prop)
    })
  }

  return matrix.slice(1, 1 + props.maxRows).map((cells) => {
    const record: Recordable = {}
    for (const [colIdx, prop] of headerToProp.entries()) {
      const col = props.columns.find((c) => c.prop === prop)
      const raw = (cells[colIdx] ?? '').trim()
      record[prop] = col?.transform ? col.transform(raw) : raw
    }
    return record
  })
}

async function validateRecords(rawRecords: Recordable[]): Promise<ProImportParsedRow[]> {
  const rows: ProImportParsedRow[] = rawRecords.map((raw, idx) => {
    const data: Recordable = { ...raw }
    const errors: Record<string, string> = {}

    for (const col of props.columns) {
      let val = data[col.prop]
      if (col.type === 'number' && val !== '' && val !== null && val !== undefined) {
        const isInvalidCoercion =
          typeof val === 'boolean' ||
          typeof val === 'object' ||
          (typeof val === 'string' && val.trim() === '')
        const num = isInvalidCoercion ? Number.NaN : Number(val)
        if (!Number.isFinite(num)) {
          errors[col.prop] = t('proImport.invalidNumber', { label: col.label })
          continue
        }
        val = num
        data[col.prop] = num
      }

      if (col.required && isEmptyValue(val)) {
        errors[col.prop] = t('proImport.requiredField', { label: col.label })
        continue
      }

      if (!isEmptyValue(val)) {
        if (col.type === 'email' && !EMAIL_RE.test(String(val))) {
          errors[col.prop] = col.patternMessage ?? `${col.label}格式不正确`
          continue
        }
        if (col.type === 'phone' && !PHONE_RE.test(String(val))) {
          errors[col.prop] = col.patternMessage ?? `${col.label}格式不正确`
          continue
        }
        if (col.pattern) {
          col.pattern.lastIndex = 0
          if (!col.pattern.test(String(val))) {
            errors[col.prop] = col.patternMessage ?? `${col.label}格式不正确`
            continue
          }
        }
      }

      if (col.validator) {
        const result = col.validator(val, data, idx)
        if (typeof result === 'string' && result) {
          errors[col.prop] = result
        } else if (result === false) {
          errors[col.prop] = `${col.label}校验未通过`
        }
      }
    }

    return {
      rowIndex: idx + 1,
      data,
      errors,
      valid: Object.keys(errors).length === 0,
    }
  })

  if (props.validateRows) {
    const asyncErrors = await props.validateRows(rows.map((r) => r.data))
    if (asyncErrors) {
      for (const [rowIdxKey, fieldErrors] of Object.entries(asyncErrors)) {
        const target = rows[Number(rowIdxKey)]
        if (target && fieldErrors) {
          const validEntries = Object.entries(fieldErrors).filter(([, msg]) => Boolean(msg))
          if (validEntries.length) {
            target.errors = { ...target.errors, ...Object.fromEntries(validEntries) }
            target.valid = false
          }
        }
      }
    }
  }

  return rows
}

async function parseText(csvText: string): Promise<ProImportParsedRow[]> {
  const reqId = ++parseReqId
  parsing.value = true
  try {
    const records = mapCsvToRecords(csvText)
    if (reqId !== parseReqId) return []
    if (!records.length) {
      ElMessage.warning(t('proImport.emptyFile'))
      return []
    }
    const validated = await validateRecords(records)
    if (reqId !== parseReqId) return []
    parsedRows.value = validated
    onlyErrors.value = false
    step.value = 1
    emit('parsed', validated)
    return validated
  } finally {
    if (reqId === parseReqId) {
      parsing.value = false
    }
  }
}

async function processFile(file: File) {
  if (resolvedAccept.value && !matchesAcceptRule(file, resolvedAccept.value)) {
    ElMessage.warning(t('proUpload.invalidType', { accept: resolvedAccept.value }))
    if (fileInputRef.value) fileInputRef.value.value = ''
    return
  }
  if (file.size > DEFAULT_MAX_FILE_SIZE_MB * 1024 * 1024) {
    ElMessage.warning(t('proUpload.exceedSize', { maxSize: DEFAULT_MAX_FILE_SIZE_MB }))
    if (fileInputRef.value) fileInputRef.value.value = ''
    return
  }

  const reqId = ++parseReqId
  parsing.value = true
  try {
    let records: Recordable[]
    if (props.parseFile) {
      const parsed = await props.parseFile(file)
      records = (Array.isArray(parsed) ? parsed : []).map((row) => {
        const next: Recordable = { ...row }
        for (const col of props.columns) {
          if (col.transform && Object.prototype.hasOwnProperty.call(next, col.prop)) {
            next[col.prop] = col.transform(next[col.prop])
          }
        }
        return next
      })
    } else {
      const text = await file.text()
      records = mapCsvToRecords(text)
    }
    if (reqId !== parseReqId) return
    if (!records.length) {
      ElMessage.warning(t('proImport.emptyFile'))
      return
    }
    const validated = await validateRecords(records.slice(0, props.maxRows))
    if (reqId !== parseReqId) return
    parsedRows.value = validated
    onlyErrors.value = false
    step.value = 1
    emit('parsed', validated)
  } catch {
    if (reqId === parseReqId) {
      ElMessage.error(t('proImport.parseError'))
    }
  } finally {
    if (reqId === parseReqId) {
      parsing.value = false
    }
    if (fileInputRef.value) {
      fileInputRef.value.value = ''
    }
  }
}

function handleFileInputChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) {
    void processFile(file)
  }
}

function handleDrop(event: DragEvent) {
  event.preventDefault()
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    void processFile(file)
  }
}

async function confirmImport(): Promise<boolean> {
  if (!canConfirmImport.value || importing.value) return false
  const payload = validRows.value.map((r) => r.data)
  importing.value = true
  try {
    const result = await props.onImport?.(payload)
    importedCount.value = payload.length
    step.value = 2
    emit('success', payload, result)
    return true
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : t('proImport.parseError'))
    return false
  } finally {
    importing.value = false
  }
}

function reset() {
  parseReqId += 1
  parsing.value = false
  step.value = 0
  onlyErrors.value = false
  parsedRows.value = []
  importedCount.value = 0
}

defineExpose({
  downloadTemplate,
  parseText,
  processFile,
  confirmImport,
  reset,
  step,
  parsedRows,
  validRows,
  invalidRows,
})
</script>

<template>
  <ProDialog
    v-if="props.mode === 'dialog'"
    v-model="dialogVisible"
    :title="props.title ?? t('proImport.stepUpload')"
    :width="props.width"
    :show-footer="false"
    @closed="reset"
  >
    <div :class="ns.b()">
      <ElSteps :active="step" align-center finish-status="success" :class="ns.e('steps')">
        <ElStep :title="t('proImport.stepUpload')" />
        <ElStep :title="t('proImport.stepPreview')" />
        <ElStep :title="t('proImport.stepResult')" />
      </ElSteps>

      <div v-if="step === 0" :class="ns.e('upload-pane')">
        <div :class="ns.e('template-bar')">
          <span :class="ns.e('tip')">{{ t('proImport.uploadTip') }}</span>
          <ElButton type="primary" link :icon="Download" @click="downloadTemplate">
            {{ t('proImport.downloadTemplate') }}
          </ElButton>
        </div>

        <div
          :class="ns.e('dropzone')"
          role="button"
          tabindex="0"
          :aria-label="t('proImport.selectFile')"
          @dragover.prevent
          @drop="handleDrop"
          @click="fileInputRef?.click()"
          @keydown.enter.prevent="fileInputRef?.click()"
          @keydown.space.prevent="fileInputRef?.click()"
        >
          <input
            ref="fileInputRef"
            type="file"
            :accept="props.accept"
            style="display: none"
            @change="handleFileInputChange"
          />
          <ElIcon :size="36" :class="ns.e('drop-icon')"><UploadFilled /></ElIcon>
          <div :class="ns.e('drop-title')">{{ t('proImport.selectFile') }}</div>
          <div :class="ns.e('drop-sub')">{{ props.accept }}</div>
        </div>
      </div>

      <div v-else-if="step === 1" :class="ns.e('preview-pane')">
        <div :class="ns.e('summary-bar')">
          <ElAlert
            :title="
              t('proImport.summaryText', {
                total: parsedRows.length,
                valid: validRows.length,
                invalid: invalidRows.length,
              })
            "
            :type="invalidRows.length ? 'warning' : 'success'"
            :closable="false"
            show-icon
          />
          <div :class="ns.e('filter-toggle')">
            <span>{{ t('proImport.onlyErrors') }}</span>
            <ElSwitch v-model="onlyErrors" size="small" />
          </div>
        </div>

        <ElTable :data="displayedRows" border size="small" max-height="340">
          <ElTableColumn :label="t('proImport.rowIndex')" width="68" align="center">
            <template #default="{ row }">{{ row.rowIndex }}</template>
          </ElTableColumn>
          <ElTableColumn :label="t('proImport.status')" width="84" align="center">
            <template #default="{ row }">
              <ElTag :type="row.valid ? 'success' : 'danger'" size="small" disable-transitions>
                {{ row.valid ? t('proImport.valid') : t('proImport.invalid') }}
              </ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn
            v-for="col in props.columns"
            :key="col.prop"
            :label="col.label"
            :width="col.width"
            min-width="120"
          >
            <template #default="{ row }">
              <ElTooltip
                v-if="row.errors[col.prop]"
                :content="row.errors[col.prop]"
                placement="top"
              >
                <span :class="ns.e('cell-error')">
                  {{ isEmptyValue(row.data[col.prop]) ? '-' : row.data[col.prop] }} ({{ row.errors[col.prop] }})
                </span>
              </ElTooltip>
              <span v-else>{{ row.data[col.prop] }}</span>
            </template>
          </ElTableColumn>
        </ElTable>

        <div :class="ns.e('actions')">
          <ElButton :disabled="importing" @click="reset">{{ t('proImport.reupload') }}</ElButton>
          <ElButton
            type="primary"
            :loading="importing"
            :disabled="!canConfirmImport"
            @click="confirmImport"
          >
            {{ t('proImport.confirmImport', { count: validRows.length }) }}
          </ElButton>
        </div>
      </div>

      <div v-else :class="ns.e('result-pane')">
        <ElResult
          icon="success"
          :title="t('proImport.importSuccessTitle')"
          :sub-title="t('proImport.importSuccessSub', { count: importedCount })"
        >
          <template #extra>
            <ElButton @click="reset">{{ t('proImport.importAnother') }}</ElButton>
            <ElButton type="primary" @click="dialogVisible = false">{{ t('common.close') }}</ElButton>
          </template>
        </ElResult>
      </div>
    </div>
  </ProDialog>

  <div v-else :class="ns.b()">
    <ElSteps :active="step" align-center finish-status="success" :class="ns.e('steps')">
      <ElStep :title="t('proImport.stepUpload')" />
      <ElStep :title="t('proImport.stepPreview')" />
      <ElStep :title="t('proImport.stepResult')" />
    </ElSteps>

    <div v-if="step === 0" :class="ns.e('upload-pane')">
      <div :class="ns.e('template-bar')">
        <span :class="ns.e('tip')">{{ t('proImport.uploadTip') }}</span>
        <ElButton type="primary" link :icon="Download" @click="downloadTemplate">
          {{ t('proImport.downloadTemplate') }}
        </ElButton>
      </div>

      <div
        :class="ns.e('dropzone')"
        role="button"
        tabindex="0"
        :aria-label="t('proImport.selectFile')"
        @dragover.prevent
        @drop="handleDrop"
        @click="fileInputRef?.click()"
        @keydown.enter.prevent="fileInputRef?.click()"
        @keydown.space.prevent="fileInputRef?.click()"
      >
        <input
          ref="fileInputRef"
          type="file"
          :accept="props.accept"
          style="display: none"
          @change="handleFileInputChange"
        />
        <ElIcon :size="36" :class="ns.e('drop-icon')"><UploadFilled /></ElIcon>
        <div :class="ns.e('drop-title')">{{ t('proImport.selectFile') }}</div>
        <div :class="ns.e('drop-sub')">{{ props.accept }}</div>
      </div>
    </div>

    <div v-else-if="step === 1" :class="ns.e('preview-pane')">
      <div :class="ns.e('summary-bar')">
        <ElAlert
          :title="
            t('proImport.summaryText', {
              total: parsedRows.length,
              valid: validRows.length,
              invalid: invalidRows.length,
            })
          "
          :type="invalidRows.length ? 'warning' : 'success'"
          :closable="false"
          show-icon
        />
        <div :class="ns.e('filter-toggle')">
          <span>{{ t('proImport.onlyErrors') }}</span>
          <ElSwitch v-model="onlyErrors" size="small" />
        </div>
      </div>

      <ElTable :data="displayedRows" border size="small" max-height="340">
        <ElTableColumn :label="t('proImport.rowIndex')" width="68" align="center">
          <template #default="{ row }">{{ row.rowIndex }}</template>
        </ElTableColumn>
        <ElTableColumn :label="t('proImport.status')" width="84" align="center">
          <template #default="{ row }">
            <ElTag :type="row.valid ? 'success' : 'danger'" size="small" disable-transitions>
              {{ row.valid ? t('proImport.valid') : t('proImport.invalid') }}
            </ElTag>
          </template>
        </ElTableColumn>
        <ElTableColumn
          v-for="col in props.columns"
          :key="col.prop"
          :label="col.label"
          :width="col.width"
          min-width="120"
        >
          <template #default="{ row }">
            <ElTooltip
              v-if="row.errors[col.prop]"
              :content="row.errors[col.prop]"
              placement="top"
            >
              <span :class="ns.e('cell-error')">
                {{ isEmptyValue(row.data[col.prop]) ? '-' : row.data[col.prop] }} ({{ row.errors[col.prop] }})
              </span>
            </ElTooltip>
            <span v-else>{{ row.data[col.prop] }}</span>
          </template>
        </ElTableColumn>
      </ElTable>

      <div :class="ns.e('actions')">
        <ElButton :disabled="importing" @click="reset">{{ t('proImport.reupload') }}</ElButton>
        <ElButton
          type="primary"
          :loading="importing"
          :disabled="!canConfirmImport"
          @click="confirmImport"
        >
          {{ t('proImport.confirmImport', { count: validRows.length }) }}
        </ElButton>
      </div>
    </div>

    <div v-else :class="ns.e('result-pane')">
      <ElResult
        icon="success"
        :title="t('proImport.importSuccessTitle')"
        :sub-title="t('proImport.importSuccessSub', { count: importedCount })"
      >
        <template #extra>
          <ElButton type="primary" @click="reset">{{ t('proImport.importAnother') }}</ElButton>
        </template>
      </ElResult>
    </div>
  </div>
</template>
