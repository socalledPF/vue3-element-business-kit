import type { VNodeChild } from 'vue'
import type { DictTagType, VebkDictItem } from '@vebk/hooks'
import type {
  ComponentSize,
  DesensitizeRule,
  FormatMoneyOptions,
  FormatPercentOptions,
} from '@vebk/utils'
import type { ProDictTagMode } from '../dict-tag/types'
import type { ProDisplayValueType } from '../shared/ProValueDisplay.vue'

export interface ProDescriptionItem<TData = any> {
  prop: string
  label: string
  span?: number
  width?: string | number
  minWidth?: string | number
  align?: 'left' | 'center' | 'right'
  labelAlign?: 'left' | 'center' | 'right'
  valueType?: ProDisplayValueType | 'custom'
  dictType?: string
  dictOptions?: VebkDictItem[]
  dictMode?: ProDictTagMode
  dateFormat?: string
  moneyOptions?: FormatMoneyOptions
  percentOptions?: FormatPercentOptions
  tagType?: DictTagType
  copyable?: boolean
  desensitize?: DesensitizeRule
  desensitizeToggleable?: boolean
  emptyText?: string
  hidden?: boolean | ((data: TData) => boolean)
  formatter?: (value: any, data: TData) => string
  render?: (ctx: { value: any; data: TData; item: ProDescriptionItem<TData> }) => VNodeChild
  slot?: string
  onLinkClick?: (value: any, data: TData) => void
}

export interface ProDescriptionsProps<TData = any> {
  data?: TData
  items: ProDescriptionItem<TData>[]
  title?: string
  column?: number
  border?: boolean
  size?: ComponentSize
  direction?: 'horizontal' | 'vertical'
  card?: boolean
  emptyText?: string
  labelWidth?: string | number
}
