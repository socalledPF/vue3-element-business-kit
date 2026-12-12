import type { VebkLocale } from '@vebk/locale'
import type {
  VebkDictConfig,
  VebkOverlayConfig,
  VebkPermissionConfig,
  VebkTableConfig,
  VebkUploadConfig,
} from '@vebk/hooks'
import type { ComponentSize, Recordable } from '@vebk/utils'

export interface ProConfigProviderProps {
  locale?: VebkLocale
  size?: ComponentSize
  emptyText?: string
  table?: VebkTableConfig
  dict?: VebkDictConfig
  permission?: VebkPermissionConfig
  upload?: VebkUploadConfig
  overlay?: VebkOverlayConfig
  useElConfigProvider?: boolean
  elLocale?: any
  elConfig?: Recordable
}
