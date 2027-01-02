import { describe, expect, it } from 'vitest'
import {
  RECOGNITION_FIELD_SPECS,
  RECOGNITION_NUMERIC_FIELDS,
  createRecognitionFieldRule,
  validateBrightnessRange,
  validateFillRateRange,
  validateRecognitionField,
  validateRecognitionParams,
  type RecognitionNumericField,
  type RecognitionNumericValues,
} from '@/views/vending/recognition/validators'

function createValidRecognitionValues(): RecognitionNumericValues {
  return {
    minConfidence: 82.5,
    overlapThreshold: 45,
    minBoxSize: 24,
    maxBoxCount: 120,
    brightnessMin: 35,
    brightnessMax: 225,
    blurThreshold: 110.5,
    tiltMax: 15,
    fillWarnRate: 50,
    fillAlertRate: 30,
    misplaceTolerance: 12,
    reviewBelow: 75,
    captureInterval: 300,
    retryTimes: 3,
    timeoutSeconds: 15,
  }
}

describe('recognition validators', () => {
  it('defines specs for all 15 numeric recognition parameters and accepts valid values', () => {
    expect(RECOGNITION_NUMERIC_FIELDS).toHaveLength(15)
    for (const field of RECOGNITION_NUMERIC_FIELDS) {
      expect(RECOGNITION_FIELD_SPECS[field].field).toBe(field)
    }

    const result = validateRecognitionParams(createValidRecognitionValues())
    expect(result.valid).toBe(true)
    expect(result.errors).toEqual({})
  })

  it('validates bounds and integer constraints across all 15 fields', () => {
    const outOfRangeCases: Array<{ field: RecognitionNumericField; badValues: unknown[] }> = [
      { field: 'minConfidence', badValues: [-0.1, 100.1, '', null, 'abc'] },
      { field: 'overlapThreshold', badValues: [-1, 101, undefined] },
      { field: 'minBoxSize', badValues: [0, -5, 12.5] },
      { field: 'maxBoxCount', badValues: [0, -1, 10.2] },
      { field: 'brightnessMin', badValues: [-1, 256, Number.NaN] },
      { field: 'brightnessMax', badValues: [-1, 256, false] },
      { field: 'blurThreshold', badValues: [-0.5, {}] },
      { field: 'tiltMax', badValues: [-1, 90.5] },
      { field: 'fillWarnRate', badValues: [-1, 101] },
      { field: 'fillAlertRate', badValues: [-1, 101] },
      { field: 'misplaceTolerance', badValues: [-1, 101] },
      { field: 'reviewBelow', badValues: [-1, 101] },
      { field: 'captureInterval', badValues: [0, -10, 5.5] },
      { field: 'retryTimes', badValues: [-1, 1.5] },
      { field: 'timeoutSeconds', badValues: [0, -1, 2.25] },
    ]

    for (const { field, badValues } of outOfRangeCases) {
      for (const bad of badValues) {
        const err = validateRecognitionField(field, bad)
        expect(err, `expected error for ${field}=${String(bad)}`).toBeTruthy()
      }
    }

    // Boundary values that must succeed
    expect(validateRecognitionField('minConfidence', 0)).toBeNull()
    expect(validateRecognitionField('minConfidence', 100)).toBeNull()
    expect(validateRecognitionField('tiltMax', 0)).toBeNull()
    expect(validateRecognitionField('tiltMax', 90)).toBeNull()
    expect(validateRecognitionField('retryTimes', 0)).toBeNull()
    expect(validateRecognitionField('minBoxSize', 1)).toBeNull()
    expect(validateRecognitionField('maxBoxCount', 1)).toBeNull()
    expect(validateRecognitionField('captureInterval', 1)).toBeNull()
    expect(validateRecognitionField('timeoutSeconds', 1)).toBeNull()
    expect(validateRecognitionField('blurThreshold', 0)).toBeNull()
    expect(validateRecognitionField('blurThreshold', 999.9)).toBeNull()
  })

  it('enforces brightnessMin < brightnessMax within 0..255', () => {
    expect(validateBrightnessRange(0, 255)).toBeNull()
    expect(validateBrightnessRange(40, 200)).toBeNull()

    expect(validateBrightnessRange(120, 120)).toBeTruthy()
    expect(validateBrightnessRange(210, 180)).toBeTruthy()
    expect(validateBrightnessRange(-1, 200)).toBeTruthy()
    expect(validateBrightnessRange(20, 256)).toBeTruthy()
    expect(validateBrightnessRange('', 200)).toBeTruthy()

    const bad = {
      ...createValidRecognitionValues(),
      brightnessMin: 180,
      brightnessMax: 180,
    }
    const result = validateRecognitionParams(bad)
    expect(result.valid).toBe(false)
    expect(result.errors.brightnessMin).toBeTruthy()
    expect(result.errors.brightnessMax).toBeTruthy()
  })

  it('enforces fillAlertRate <= fillWarnRate within 0..100', () => {
    expect(validateFillRateRange(25, 50)).toBeNull()
    expect(validateFillRateRange(40, 40)).toBeNull()
    expect(validateFillRateRange(0, 100)).toBeNull()

    expect(validateFillRateRange(65, 50)).toBeTruthy()
    expect(validateFillRateRange(-1, 50)).toBeTruthy()
    expect(validateFillRateRange(20, 105)).toBeTruthy()
    expect(validateFillRateRange(null, 50)).toBeTruthy()

    const equalValid = validateRecognitionParams({
      ...createValidRecognitionValues(),
      fillAlertRate: 45,
      fillWarnRate: 45,
    })
    expect(equalValid.valid).toBe(true)

    const inverted = validateRecognitionParams({
      ...createValidRecognitionValues(),
      fillAlertRate: 70,
      fillWarnRate: 50,
    })
    expect(inverted.valid).toBe(false)
    expect(inverted.errors.fillAlertRate).toBeTruthy()
    expect(inverted.errors.fillWarnRate).toBeTruthy()
  })

  it('adapts field and cross-field validation into Element Plus FormItemRule', () => {
    const model = createValidRecognitionValues()
    const brightnessRule = createRecognitionFieldRule('brightnessMin', () => model)
    const validator = brightnessRule.validator!

    let okError: Error | string | undefined
    validator({} as never, 40, (err?: string | Error) => {
      okError = err
    }, {} as never, {} as never)
    expect(okError).toBeUndefined()

    let crossError: Error | string | undefined
    validator({} as never, 225, (err?: string | Error) => {
      crossError = err
    }, {} as never, {} as never)
    expect(crossError).toBeInstanceOf(Error)
  })
})
