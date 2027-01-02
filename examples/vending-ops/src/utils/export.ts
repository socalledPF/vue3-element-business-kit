import { downloadBlob, parseContentDisposition } from '@vebk/ui/utils'
import { requestBlobPost } from '@/api/http'

export interface FormExportOptions {
  requireBothRangeBounds?: boolean
  silentError?: boolean
  signal?: AbortSignal
}

/**
 * Downloads a backend Excel export or import template via `POST` with
 * `application/x-www-form-urlencoded`. Automatically rejects HTTP 200 JSON error payloads
 * before invoking `downloadBlob`.
 */
export async function downloadFormExport(
  path: string,
  params?: Record<string, unknown>,
  fallbackFilename = 'export.xlsx',
  options: FormExportOptions = {},
): Promise<void> {
  const { blob, contentDisposition } = await requestBlobPost(path, params, options)
  const parsedName = contentDisposition ? parseContentDisposition(contentDisposition) : null
  const filename = parsedName && parsedName.trim() ? parsedName.trim() : fallbackFilename
  downloadBlob(blob, filename)
}
