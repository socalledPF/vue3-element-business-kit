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

export interface ProUploadChunkCheckContext {
  file: File
  fileId: string
  totalChunks: number
  chunkSize: number
}

export interface ProUploadChunkCheckResult {
  /** If true, skip chunk uploading and finish immediately (instant upload / 秒传) */
  uploaded?: boolean
  /** Final URL returned when instant upload hits */
  url?: string
  /** Optional raw response returned when instant upload hits */
  response?: ProUploadResponse | string
  /** 0-based chunk indices already persisted on server for resumable upload */
  uploadedChunks?: number[]
}

export interface ProUploadChunkContext {
  file: File
  fileId: string
  chunk: Blob
  index: number
  totalChunks: number
  start: number
  end: number
  signal?: AbortSignal
}

export interface ProUploadChunkMergeContext {
  file: File
  fileId: string
  totalChunks: number
  chunkResults: unknown[]
}

export interface ProUploadChunkProgress {
  file: File
  fileId: string
  uploadedChunks: number
  totalChunks: number
  percent: number
}

export interface ProUploadChunkConfig {
  /** Chunk size in bytes (default: 2MB) */
  chunkSize?: number
  /** File size threshold in bytes to activate chunked upload (default: chunkSize) */
  threshold?: number
  /** Max concurrent chunk uploads (default: 3) */
  concurrency?: number
  /** Retry attempts per failed chunk (default: 2) */
  retries?: number
  /** Custom file fingerprint generator (e.g. MD5 / SHA-256) */
  getFileId?: (file: File) => MaybePromise<string>
  /** Optional server probe for instant upload & resumable chunk skipping */
  checkUploaded?: (ctx: ProUploadChunkCheckContext) => MaybePromise<ProUploadChunkCheckResult | void>
  /** Required chunk uploader */
  uploadChunk: (ctx: ProUploadChunkContext) => MaybePromise<unknown>
  /** Required merge callback returning final URL or response */
  mergeChunks: (ctx: ProUploadChunkMergeContext) => MaybePromise<ProUploadResponse | string>
}

export interface ProUploadImageCompressOptions {
  /** Max width in pixels (default: 1920) */
  maxWidth?: number
  /** Max height in pixels (default: 1920) */
  maxHeight?: number
  /** Output quality between 0.1 and 1 (default: 0.82) */
  quality?: number
  /** Output MIME type (default: preserves image/webp or falls back to image/jpeg) */
  mimeType?: 'image/jpeg' | 'image/webp' | 'image/png'
  /** Minimum byte size before compressing (default: 100KB) */
  minSize?: number
  /** Optional custom compressor hook replacing built-in Canvas compression */
  compress?: (file: File, options: ProUploadImageCompressOptions) => MaybePromise<File | Blob>
}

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
  /** Standard chunked & resumable upload adapter protocol (zero heavy dependencies) */
  chunked?: ProUploadChunkConfig
  /** Client-side image compression hook / built-in Canvas compressor */
  compressImage?: boolean | ProUploadImageCompressOptions
}
