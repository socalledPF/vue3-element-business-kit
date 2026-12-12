import type { ProUploadResponse } from '@vebk/hooks'
import type {
  ProUploadChunkConfig,
  ProUploadChunkProgress,
  ProUploadImageCompressOptions,
} from './types'

const DEFAULT_CHUNK_SIZE = 2 * 1024 * 1024

function isCompressibleImage(file: File): boolean {
  const mime = (file.type || '').toLowerCase()
  if (mime.includes('svg') || mime.includes('gif')) return false
  if (mime.startsWith('image/')) return true
  return /\.(png|jpe?g|webp|bmp)$/i.test(file.name)
}

export async function compressUploadImage(
  file: File,
  rawOptions: boolean | ProUploadImageCompressOptions,
): Promise<File> {
  if (!rawOptions || !isCompressibleImage(file)) return file
  const opts: ProUploadImageCompressOptions = rawOptions === true ? {} : rawOptions
  const minSize = opts.minSize ?? 100 * 1024
  if (file.size < minSize) return file

  if (opts.compress) {
    const out = await opts.compress(file, opts)
    if (out instanceof File) return out
    return new File([out], file.name, { type: out.type || file.type, lastModified: file.lastModified })
  }

  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL === 'undefined') {
    return file
  }

  const maxWidth = opts.maxWidth ?? 1920
  const maxHeight = opts.maxHeight ?? 1920
  const quality = Math.min(1, Math.max(0.1, opts.quality ?? 0.82))
  const mimeType = opts.mimeType ?? (file.type === 'image/webp' ? 'image/webp' : 'image/jpeg')

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Image decode failed'))
      el.src = objectUrl
    })

    const ratio = Math.min(1, maxWidth / (img.naturalWidth || maxWidth), maxHeight / (img.naturalHeight || maxHeight))
    const width = Math.max(1, Math.round((img.naturalWidth || maxWidth) * ratio))
    const height = Math.max(1, Math.round((img.naturalHeight || maxHeight) * ratio))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(img, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mimeType, quality))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name, { type: blob.type || mimeType, lastModified: file.lastModified })
  } catch {
    return file
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export async function runChunkedUpload(
  file: File,
  config: ProUploadChunkConfig,
  callbacks: {
    onProgress?: (percent: number) => void
    onChunkProgress?: (info: ProUploadChunkProgress) => void
    signal?: AbortSignal
  } = {},
): Promise<ProUploadResponse | string> {
  const chunkSize = Math.max(1, config.chunkSize ?? DEFAULT_CHUNK_SIZE)
  const totalChunks = Math.max(1, Math.ceil(file.size / chunkSize))
  const concurrency = Math.max(1, config.concurrency ?? 3)
  const maxRetries = Math.max(0, config.retries ?? 2)

  const fileId = config.getFileId
    ? await config.getFileId(file)
    : `${file.name}-${file.size}-${file.lastModified}`

  const checkResult = config.checkUploaded
    ? await config.checkUploaded({ file, fileId, totalChunks, chunkSize })
    : undefined

  if (checkResult?.uploaded) {
    callbacks.onProgress?.(100)
    callbacks.onChunkProgress?.({ file, fileId, uploadedChunks: totalChunks, totalChunks, percent: 100 })
    if (checkResult.response !== undefined) return checkResult.response
    return { url: checkResult.url ?? '', name: file.name }
  }

  const uploadedSet = new Set<number>(
    (checkResult?.uploadedChunks ?? []).filter((idx) => idx >= 0 && idx < totalChunks),
  )
  const pendingIndices: number[] = []
  for (let i = 0; i < totalChunks; i++) {
    if (!uploadedSet.has(i)) pendingIndices.push(i)
  }

  const chunkResults: unknown[] = new Array(totalChunks)
  let completed = uploadedSet.size

  const emitProgress = () => {
    const percent = Math.min(99, Math.round((completed / totalChunks) * 100))
    callbacks.onProgress?.(percent)
    callbacks.onChunkProgress?.({ file, fileId, uploadedChunks: completed, totalChunks, percent })
  }
  if (completed > 0) emitProgress()

  let cursor = 0
  const worker = async () => {
    while (cursor < pendingIndices.length) {
      if (callbacks.signal?.aborted) {
        throw new Error('Upload aborted')
      }
      const index = pendingIndices[cursor++]
      const start = index * chunkSize
      const end = Math.min(file.size, start + chunkSize)
      const chunk = file.slice(start, end)

      let attempt = 0
      while (true) {
        try {
          chunkResults[index] = await config.uploadChunk({
            file,
            fileId,
            chunk,
            index,
            totalChunks,
            start,
            end,
            signal: callbacks.signal,
          })
          break
        } catch (err) {
          if (callbacks.signal?.aborted || attempt >= maxRetries) {
            throw err
          }
          attempt += 1
        }
      }

      completed += 1
      emitProgress()
    }
  }

  const workerCount = Math.min(concurrency, Math.max(1, pendingIndices.length))
  await Promise.all(Array.from({ length: workerCount }, () => worker()))

  const merged = await config.mergeChunks({ file, fileId, totalChunks, chunkResults })
  callbacks.onProgress?.(100)
  callbacks.onChunkProgress?.({ file, fileId, uploadedChunks: totalChunks, totalChunks, percent: 100 })
  return merged
}
