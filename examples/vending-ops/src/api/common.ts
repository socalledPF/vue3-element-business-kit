import { requestFormUpload } from '@/api/http'
import type { UploadFileResponse, UploadFilesResponse } from '@/types/api'

/**
 * Uploads a single file to `/common/upload`.
 * Always persist `res.fileName` (e.g. `/profile/upload/...`) and NEVER `res.url`.
 */
export function uploadCommonFile(
  file: File,
  options: { signal?: AbortSignal } = {},
): Promise<UploadFileResponse> {
  const formData = new FormData()
  formData.append('file', file)
  return requestFormUpload<UploadFileResponse>('/common/upload', formData, {
    signal: options.signal,
  })
}

/**
 * Uploads multiple files to `/common/uploads`.
 * Always persist `res.fileNames` (comma-separated `/profile/...` paths) and NEVER `res.urls`.
 */
export function uploadCommonFiles(
  files: File[],
  options: { signal?: AbortSignal } = {},
): Promise<UploadFilesResponse> {
  const formData = new FormData()
  for (const file of files) {
    formData.append('files', file)
  }
  return requestFormUpload<UploadFilesResponse>('/common/uploads', formData, {
    signal: options.signal,
  })
}
