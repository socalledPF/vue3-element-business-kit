import type { DictTagType, VebkDictItem } from '@vebk/hooks'
import type { ComponentSize } from '@vebk/utils'

export type ProDictTagMode = 'tag' | 'dot' | 'text'

export type ProDictTagValue =
  | string
  | number
  | boolean
  | Array<string | number | boolean>
  | null
  | undefined

export interface ProDictTagProps {
  value?: ProDictTagValue
  dictType?: string
  options?: VebkDictItem[]
  mode?: ProDictTagMode
  effect?: 'light' | 'dark' | 'plain'
  size?: ComponentSize
  round?: boolean
  separator?: string
  emptyText?: string
  defaultTagType?: DictTagType
}
