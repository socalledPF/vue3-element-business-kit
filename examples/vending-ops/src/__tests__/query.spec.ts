import { describe, expect, it } from 'vitest'
import {
  buildQueryParams,
  buildSystemTimeRange,
  buildVendingRangeParams,
  toFormUrlEncoded,
  toQueryString,
} from '@/utils/query'

describe('query utilities', () => {
  describe('buildVendingRangeParams', () => {
    it('requires BOTH bounds and drops single-sided or empty ranges', () => {
      expect(buildVendingRangeParams('ValidUntil', undefined)).toEqual({})
      expect(buildVendingRangeParams('ValidUntil', null)).toEqual({})
      expect(buildVendingRangeParams('ValidUntil', ['2026-01-01', ''])).toEqual({})
      expect(buildVendingRangeParams('ValidUntil', ['', '2026-12-31'])).toEqual({})
      expect(buildVendingRangeParams('ValidUntil', ['2026-01-01', null])).toEqual({})
      expect(buildVendingRangeParams('ValidUntil', ['   ', '2026-12-31'])).toEqual({})
      expect(buildVendingRangeParams('FillRate', { begin: 30 })).toEqual({})
      expect(buildVendingRangeParams('FillRate', { end: 80 })).toEqual({})
    })

    it('builds begin<Suffix> and end<Suffix> when both bounds are present', () => {
      expect(buildVendingRangeParams('ValidUntil', ['2026-01-01', '2026-12-31'])).toEqual({
        beginValidUntil: '2026-01-01',
        endValidUntil: '2026-12-31',
      })

      expect(buildVendingRangeParams('FillRate', { begin: 0, end: 85.5 })).toEqual({
        beginFillRate: '0',
        endFillRate: '85.5',
      })
    })

    it('appends day start/end times only to date-only strings when appendDayTime is true', () => {
      expect(
        buildVendingRangeParams('ShotTime', ['2026-05-01', '2026-05-07'], { appendDayTime: true }),
      ).toEqual({
        beginShotTime: '2026-05-01 00:00:00',
        endShotTime: '2026-05-07 23:59:59',
      })

      expect(
        buildVendingRangeParams(
          'ShotTime',
          ['2026-05-01 08:30:00', '2026-05-07 18:45:00'],
          { appendDayTime: true },
        ),
      ).toEqual({
        beginShotTime: '2026-05-01 08:30:00',
        endShotTime: '2026-05-07 18:45:00',
      })
    })
  })

  describe('buildSystemTimeRange', () => {
    it('allows single-sided begin or end bounds', () => {
      expect(buildSystemTimeRange(['2026-04-01', ''])).toEqual({
        beginTime: '2026-04-01',
      })
      expect(buildSystemTimeRange(['', '2026-04-30'])).toEqual({
        endTime: '2026-04-30',
      })
      expect(buildSystemTimeRange({ begin: '2026-04-01' }, { appendDayTime: true })).toEqual({
        beginTime: '2026-04-01 00:00:00',
      })
      expect(buildSystemTimeRange({ end: '2026-04-30' }, { appendDayTime: true })).toEqual({
        endTime: '2026-04-30 23:59:59',
      })
    })

    it('returns both bounds when provided and empty object for nullish input', () => {
      expect(buildSystemTimeRange(null)).toEqual({})
      expect(buildSystemTimeRange(undefined)).toEqual({})
      expect(buildSystemTimeRange(['', ''])).toEqual({})
      expect(
        buildSystemTimeRange(['2026-04-01', '2026-04-30'], { appendDayTime: true }),
      ).toEqual({
        beginTime: '2026-04-01 00:00:00',
        endTime: '2026-04-30 23:59:59',
      })
    })
  })

  describe('buildQueryParams, toQueryString & toFormUrlEncoded', () => {
    it('encodes nested params[beginX] and params[endX] keys properly', () => {
      const search = buildQueryParams(
        {
          pageNum: 1,
          pageSize: 20,
          cabinetCode: 'CAB-001',
          ignoredNull: null,
          ignoredEmpty: '',
          ignoredUndefined: undefined,
          params: {
            beginValidUntil: '2026-01-01',
            endValidUntil: '2026-12-31',
          },
        },
        { requireBothRangeBounds: true },
      )

      expect(search.get('pageNum')).toBe('1')
      expect(search.get('pageSize')).toBe('20')
      expect(search.get('cabinetCode')).toBe('CAB-001')
      expect(search.get('params[beginValidUntil]')).toBe('2026-01-01')
      expect(search.get('params[endValidUntil]')).toBe('2026-12-31')
      expect(search.has('ignoredNull')).toBe(false)

      const encoded = search.toString()
      expect(encoded).toContain('params%5BbeginValidUntil%5D=2026-01-01')
      expect(encoded).toContain('params%5BendValidUntil%5D=2026-12-31')
    })

    it('drops unpaired nested begin/end params when requireBothRangeBounds is true', () => {
      const search = buildQueryParams(
        {
          params: {
            beginShotTime: '2026-05-01 00:00:00',
            endFillRate: '90',
            beginConfidence: '70',
            endConfidence: '95',
            customFlag: 'yes',
          },
        },
        { requireBothRangeBounds: true },
      )

      expect(search.has('params[beginShotTime]')).toBe(false)
      expect(search.has('params[endFillRate]')).toBe(false)
      expect(search.get('params[beginConfidence]')).toBe('70')
      expect(search.get('params[endConfidence]')).toBe('95')
      expect(search.get('params[customFlag]')).toBe('yes')
    })

    it('preserves single-sided system range bounds by default', () => {
      const qs = toQueryString({
        userName: 'admin',
        params: {
          beginTime: '2026-04-01',
        },
      })

      expect(qs).toBe('userName=admin&params%5BbeginTime%5D=2026-04-01')
    })

    it('serializes arrays and form-urlencoded payloads cleanly', () => {
      const formBody = toFormUrlEncoded({
        status: '0',
        businessTypes: [1, 2],
        nestedIgnoredObject: { foo: 'bar' },
        params: {
          beginTime: '2026-04-01 00:00:00',
          endTime: '2026-04-30 23:59:59',
        },
      })

      const parsed = new URLSearchParams(formBody)
      expect(parsed.get('status')).toBe('0')
      expect(parsed.getAll('businessTypes')).toEqual(['1', '2'])
      expect(parsed.has('nestedIgnoredObject')).toBe(false)
      expect(parsed.get('params[beginTime]')).toBe('2026-04-01 00:00:00')
      expect(parsed.get('params[endTime]')).toBe('2026-04-30 23:59:59')
      expect(formBody).toContain('params%5BbeginTime%5D=')
    })
  })
})
