import type { VebkDictItem } from '@vebk/hooks'
import type { DesensitizeRule, FormatMoneyOptions, FormatPercentOptions, Recordable } from '@vebk/utils'

export type ProDiffStatus = 'added' | 'removed' | 'changed' | 'unchanged'

export type ProDiffMode = 'split' | 'inline'

export type ProDiffValueType = 'text' | 'money' | 'percent' | 'date' | 'datetime' | 'dict' | 'json'

export interface ProDiffField {
  prop: string
  label?: string
  valueType?: ProDiffValueType
  dictOptions?: VebkDictItem[]
  dateFormat?: string
  moneyOptions?: FormatMoneyOptions
  percentOptions?: FormatPercentOptions
  desensitize?: DesensitizeRule
  formatter?: (value: unknown, side: 'before' | 'after', source: unknown) => string
  hideIfUnchanged?: boolean
}

export interface ProDiffEntry {
  path: string
  label: string
  status: ProDiffStatus
  before: unknown
  after: unknown
  beforeText: string
  afterText: string
  /** True when the field applies PII desensitization so clipboard exports preserve masking */
  desensitized?: boolean
}

export interface ProDiffStats {
  total: number
  added: number
  removed: number
  changed: number
  unchanged: number
}

export interface ComputeStructuredDiffOptions {
  fields?: ProDiffField[]
  ignoreKeys?: string[]
  maxDepth?: number
  emptyText?: string
}

export interface ProDiffProps {
  before?: Recordable | unknown
  after?: Recordable | unknown
  fields?: ProDiffField[]
  mode?: ProDiffMode
  onlyChanged?: boolean
  showToolbar?: boolean
  showCopy?: boolean
  title?: string
  beforeTitle?: string
  afterTitle?: string
  ignoreKeys?: string[]
  maxDepth?: number
  emptyText?: string
}
