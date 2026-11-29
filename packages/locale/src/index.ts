import type { DeepPartial } from '@vebk/utils'
import { deepClone, deepMerge, getByPath } from '@vebk/utils'
import type { VebkLocale } from './types'
import { en } from './lang/en'
import { zhCn } from './lang/zh-cn'

export type { VebkLocale }
export { zhCn, en }

export function createLocale(
  base: VebkLocale,
  overrides?: DeepPartial<VebkLocale>,
): VebkLocale {
  if (!overrides) return deepClone(base)
  return deepMerge(base, overrides)
}

export function formatMessage(
  locale: VebkLocale,
  path: string,
  params?: Record<string, string | number>,
): string {
  const raw = getByPath<string>(locale, path)
  if (typeof raw !== 'string') return path
  if (!params) return raw
  return raw.replace(/\{(\w+)\}/g, (_, key: string) =>
    Object.prototype.hasOwnProperty.call(params, key) && params[key] !== undefined
      ? String(params[key])
      : `{${key}}`,
  )
}
