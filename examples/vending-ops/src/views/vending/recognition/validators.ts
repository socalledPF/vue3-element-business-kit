import type { FormItemRule } from 'element-plus'

export type RecognitionNumericField =
  | 'minConfidence'
  | 'overlapThreshold'
  | 'minBoxSize'
  | 'maxBoxCount'
  | 'brightnessMin'
  | 'brightnessMax'
  | 'blurThreshold'
  | 'tiltMax'
  | 'fillWarnRate'
  | 'fillAlertRate'
  | 'misplaceTolerance'
  | 'reviewBelow'
  | 'captureInterval'
  | 'retryTimes'
  | 'timeoutSeconds'

export type RecognitionNumericValues = Record<RecognitionNumericField, number>

export interface RecognitionFieldRuleSpec {
  field: RecognitionNumericField
  label: string
  min: number
  max?: number
  integer?: boolean
  unit?: string
}

export interface RecognitionValidationResult {
  valid: boolean
  errors: Partial<Record<RecognitionNumericField, string>>
}

export const RECOGNITION_NUMERIC_FIELDS: readonly RecognitionNumericField[] = [
  'minConfidence',
  'overlapThreshold',
  'minBoxSize',
  'maxBoxCount',
  'brightnessMin',
  'brightnessMax',
  'blurThreshold',
  'tiltMax',
  'fillWarnRate',
  'fillAlertRate',
  'misplaceTolerance',
  'reviewBelow',
  'captureInterval',
  'retryTimes',
  'timeoutSeconds',
] as const

export const RECOGNITION_FIELD_SPECS: Record<RecognitionNumericField, RecognitionFieldRuleSpec> = {
  minConfidence: {
    field: 'minConfidence',
    label: '最低置信度',
    min: 0,
    max: 100,
    unit: '%',
  },
  overlapThreshold: {
    field: 'overlapThreshold',
    label: 'NMS 重叠阈值',
    min: 0,
    max: 100,
    unit: '%',
  },
  minBoxSize: {
    field: 'minBoxSize',
    label: '最小检测框尺寸',
    min: 1,
    integer: true,
    unit: 'px',
  },
  maxBoxCount: {
    field: 'maxBoxCount',
    label: '单图最大框数',
    min: 1,
    integer: true,
    unit: '个',
  },
  brightnessMin: {
    field: 'brightnessMin',
    label: '最低亮度阈值',
    min: 0,
    max: 255,
  },
  brightnessMax: {
    field: 'brightnessMax',
    label: '最高亮度阈值',
    min: 0,
    max: 255,
  },
  blurThreshold: {
    field: 'blurThreshold',
    label: '模糊度阈值',
    min: 0,
  },
  tiltMax: {
    field: 'tiltMax',
    label: '最大倾斜角度',
    min: 0,
    max: 90,
    unit: '度',
  },
  fillWarnRate: {
    field: 'fillWarnRate',
    label: '缺货预警满载率',
    min: 0,
    max: 100,
    unit: '%',
  },
  fillAlertRate: {
    field: 'fillAlertRate',
    label: '严重告警满载率',
    min: 0,
    max: 100,
    unit: '%',
  },
  misplaceTolerance: {
    field: 'misplaceTolerance',
    label: '错放容忍阈值',
    min: 0,
    max: 100,
  },
  reviewBelow: {
    field: 'reviewBelow',
    label: '复核触发置信度',
    min: 0,
    max: 100,
    unit: '%',
  },
  captureInterval: {
    field: 'captureInterval',
    label: '抓拍时间间隔',
    min: 1,
    integer: true,
    unit: '秒',
  },
  retryTimes: {
    field: 'retryTimes',
    label: '失败重试次数',
    min: 0,
    integer: true,
    unit: '次',
  },
  timeoutSeconds: {
    field: 'timeoutSeconds',
    label: '单次识别超时',
    min: 1,
    integer: true,
    unit: '秒',
  },
}

function parseFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') {
    return null
  }
  if (typeof value === 'object') {
    return null
  }
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/**
 * Validates that `brightnessMin` and `brightnessMax` are within 0..255 and `brightnessMin < brightnessMax`.
 */
export function validateBrightnessRange(
  brightnessMin: unknown,
  brightnessMax: unknown,
): string | null {
  const minVal = parseFiniteNumber(brightnessMin)
  const maxVal = parseFiniteNumber(brightnessMax)
  if (minVal === null || maxVal === null) {
    return '请填写有效的最低亮度与最高亮度 (0 至 255)'
  }
  if (minVal < 0 || minVal > 255) {
    return '最低亮度阈值必须在 0 至 255 之间'
  }
  if (maxVal < 0 || maxVal > 255) {
    return '最高亮度阈值必须在 0 至 255 之间'
  }
  if (minVal >= maxVal) {
    return '最低亮度阈值必须严格小于最高亮度阈值'
  }
  return null
}

/**
 * Validates that `fillAlertRate` and `fillWarnRate` are within 0..100 and `fillAlertRate <= fillWarnRate`.
 */
export function validateFillRateRange(
  fillAlertRate: unknown,
  fillWarnRate: unknown,
): string | null {
  const alertVal = parseFiniteNumber(fillAlertRate)
  const warnVal = parseFiniteNumber(fillWarnRate)
  if (alertVal === null || warnVal === null) {
    return '请填写有效的缺货预警与严重告警满载率 (0 至 100)'
  }
  if (alertVal < 0 || alertVal > 100) {
    return '严重告警满载率必须在 0 至 100 之间'
  }
  if (warnVal < 0 || warnVal > 100) {
    return '缺货预警满载率必须在 0 至 100 之间'
  }
  if (alertVal > warnVal) {
    return '严重告警满载率不能高于缺货预警满载率'
  }
  return null
}

/**
 * Pure field-level & cross-field validator for any of the 15 numeric recognition parameters.
 * Returns `null` when valid, or a descriptive Chinese error string when invalid.
 */
export function validateRecognitionField(
  field: RecognitionNumericField,
  value: unknown,
  model?: Partial<Record<RecognitionNumericField, unknown>>,
): string | null {
  const spec = RECOGNITION_FIELD_SPECS[field]
  const num = parseFiniteNumber(value)
  if (num === null) {
    return `请输入有效的${spec.label}`
  }

  if (spec.integer && !Number.isInteger(num)) {
    return `${spec.label}必须为整数`
  }

  if (num < spec.min) {
    return spec.max !== undefined
      ? `${spec.label}必须在 ${spec.min} 至 ${spec.max} 之间`
      : `${spec.label}不能小于 ${spec.min}`
  }

  if (spec.max !== undefined && num > spec.max) {
    return `${spec.label}必须在 ${spec.min} 至 ${spec.max} 之间`
  }

  if (model) {
    if (field === 'brightnessMin') {
      const other = parseFiniteNumber(model.brightnessMax)
      if (other !== null && num >= other) {
        return '最低亮度阈值必须严格小于最高亮度阈值'
      }
    } else if (field === 'brightnessMax') {
      const other = parseFiniteNumber(model.brightnessMin)
      if (other !== null && num <= other) {
        return '最高亮度阈值必须严格大于最低亮度阈值'
      }
    } else if (field === 'fillAlertRate') {
      const other = parseFiniteNumber(model.fillWarnRate)
      if (other !== null && num > other) {
        return '严重告警满载率不能高于缺货预警满载率'
      }
    } else if (field === 'fillWarnRate') {
      const other = parseFiniteNumber(model.fillAlertRate)
      if (other !== null && num < other) {
        return '缺货预警满载率不能低于严重告警满载率'
      }
    }
  }

  return null
}

/**
 * Validates all 15 recognition parameters including cross-field invariants.
 */
export function validateRecognitionParams(
  values: Partial<Record<RecognitionNumericField, unknown>>,
): RecognitionValidationResult {
  const errors: Partial<Record<RecognitionNumericField, string>> = {}

  for (const field of RECOGNITION_NUMERIC_FIELDS) {
    const err = validateRecognitionField(field, values[field], values)
    if (err) {
      errors[field] = err
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

/**
 * Adapts `validateRecognitionField` into an Element Plus / ProForm compatible `FormItemRule`.
 */
export function createRecognitionFieldRule(
  field: RecognitionNumericField,
  getModel: () => Partial<Record<RecognitionNumericField, unknown>>,
): FormItemRule {
  return {
    trigger: ['blur', 'change'],
    validator: (_rule, value, callback) => {
      const err = validateRecognitionField(field, value, getModel())
      if (err) {
        callback(new Error(err))
      } else {
        callback()
      }
    },
  }
}
