import type { ProUploadRequestOptions, ProUploadResponse } from '@vebk/hooks'
import type { MaybePromise } from '@vebk/utils'

export type ProUploadListType = 'text' | 'picture' | 'picture-card' | 'avatar' | 'drag'

export type ProUploadValueFormat = 'list' | 'urls' | 'string'

export interface ProUploadFileItem {
  uid?: string | number
  name: string
  url: string
  status?: 'ready' | 'uploading' | 'success' | 'fail'
  percentage?: number
  size?: number
  raw?: unknown
}

export type ProUploadModelValue = ProUploadFileItem[] | string[] | string | null | undefined

export interface ProUploadProps {
  modelValue?: ProUploadModelValue
  valueFormat?: ProUploadValueFormat
  separator?: string
  listType?: ProUploadListType
  action?: string
  headers?: Record<string, string>
  accept?: string
  maxSize?: number
  limit?: number
  multiple?: boolean
  disabled?: boolean
  readonly?: boolean
  tip?: string
  showTip?: boolean
  uploadText?: string
  beforeRemoveConfirm?: boolean
  request?: (options: ProUploadRequestOptions) => MaybePromise<ProUploadResponse | string>
  extractUrl?: (response: unknown) => string
}
