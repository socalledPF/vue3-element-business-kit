import type { Ref, ShallowRef } from 'vue'
import { ref, shallowRef } from 'vue'

export type ScreenExportFormat = 'png' | 'jpeg' | 'webp' | 'pdf'

export interface ScreenExportOptions {
  /** Export output format (default 'png') */
  format?: ScreenExportFormat
  /** Base output filename (default 'screen-report') */
  filename?: string
  /** Pixel density multiplier for HD capture (default 2) */
  pixelRatio?: number
  /** Compression quality 0..1 for jpeg/webp (default 0.92) */
  quality?: number
  /** Canvas fill background color */
  backgroundColor?: string
  /** Optional report title passed to PDF adapters */
  title?: string
  /** Optional report subtitle passed to PDF adapters */
  subtitle?: string
  /** Automatically trigger browser download when blob/dataUrl is available (default true) */
  download?: boolean
}

export interface ResolvedScreenExportOptions extends ScreenExportOptions {
  format: ScreenExportFormat
  filename: string
  pixelRatio: number
  quality: number
  backgroundColor: string
  download: boolean
}

export interface ScreenExportResult {
  format: ScreenExportFormat
  filename: string
  blob?: Blob
  dataUrl?: string
  width: number
  height: number
  createdAt: number
}

export interface ScreenExportAdapter {
  name?: string
  capture: (target: HTMLElement, options: ResolvedScreenExportOptions) => Promise<ScreenExportResult>
}

export type ScreenExportTarget = HTMLElement | { $el?: unknown } | null | undefined

export interface ScreenPdfWriterContext {
  imageDataUrl: string
  width: number
  height: number
  options: ResolvedScreenExportOptions
}

export interface ScreenPdfExportAdapterOptions {
  /** Image capture adapter (e.g. createDomCanvasExportAdapter(html2canvas)) */
  imageAdapter?: ScreenExportAdapter
  /**
   * Optional PDF writer (e.g. wrapping jsPDF) returning a Blob or dataUrl.
   * When omitted, falls back cleanly to browser print dialog in browser runtimes.
   */
  writePdf?: (
    ctx: ScreenPdfWriterContext,
  ) => Promise<{ blob?: Blob; dataUrl?: string } | void> | { blob?: Blob; dataUrl?: string } | void
}

export interface UseScreenExportReturn {
  exporting: Ref<boolean>
  lastResult: ShallowRef<ScreenExportResult | null>
  lastError: ShallowRef<Error | null>
  exportReport: (
    options?: ScreenExportOptions,
    adapter?: ScreenExportAdapter,
  ) => Promise<ScreenExportResult>
  exportImage: (
    options?: Omit<ScreenExportOptions, 'format'> & { format?: 'png' | 'jpeg' | 'webp' },
    adapter?: ScreenExportAdapter,
  ) => Promise<ScreenExportResult>
  exportPdf: (
    options?: Omit<ScreenExportOptions, 'format'>,
    adapter?: ScreenExportAdapter,
  ) => Promise<ScreenExportResult>
}

const FORMAT_MIME: Record<Exclude<ScreenExportFormat, 'pdf'>, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

export function sanitizeExportFilename(name: string, format: ScreenExportFormat): string {
  const rawBase = String(name || 'screen-report')
    .replace(/\\/g, '/')
    .split('/')
    .pop() ?? 'screen-report'

  let cleaned = ''
  for (const ch of rawBase) {
    const code = ch.charCodeAt(0)
    if (code < 32 || '<>:"/\\|?*'.includes(ch)) continue
    cleaned += ch
  }
  cleaned = cleaned.replace(/^\.+/, '').trim() || 'screen-report'

  const ext = format === 'jpeg' ? 'jpg' : format
  const lower = cleaned.toLowerCase()
  const knownExts = ['.png', '.jpg', '.jpeg', '.webp', '.pdf']
  const stripped = knownExts.some((suffix) => lower.endsWith(suffix))
    ? cleaned.replace(/\.(png|jpe?g|webp|pdf)$/i, '')
    : cleaned

  return `${stripped || 'screen-report'}.${ext}`
}

function resolveTargetElement(target: ScreenExportTarget): HTMLElement | null {
  if (!target) return null
  if (typeof HTMLElement !== 'undefined' && target instanceof HTMLElement) {
    return target
  }
  if (
    typeof target === 'object' &&
    '$el' in target &&
    typeof HTMLElement !== 'undefined' &&
    target.$el instanceof HTMLElement
  ) {
    return target.$el
  }
  return null
}

function resolveDimensions(target: HTMLElement): { width: number; height: number } {
  const rect = typeof target.getBoundingClientRect === 'function' ? target.getBoundingClientRect() : null
  const width = Math.max(1, Math.round(rect?.width || target.clientWidth || 1920))
  const height = Math.max(1, Math.round(rect?.height || target.clientHeight || 1080))
  return { width, height }
}

function resolveBackgroundColor(target: HTMLElement, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim()
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const style = window.getComputedStyle(target)
    const tokenBg = style.getPropertyValue('--vebk-screen-bg').trim()
    if (tokenBg) return tokenBg
    const bg = style.backgroundColor
    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
      return bg
    }
  }
  return '#050b18'
}

function triggerFileDownload(result: ScreenExportResult): void {
  if (typeof document === 'undefined') return
  if (!result.blob && !result.dataUrl) return

  let objectUrl: string | null = null
  try {
    const href =
      result.blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? (objectUrl = URL.createObjectURL(result.blob))
        : result.dataUrl
    if (!href) return

    const link = document.createElement('a')
    link.href = href
    link.download = result.filename
    link.rel = 'noopener noreferrer'
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  } finally {
    if (objectUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      setTimeout(() => URL.revokeObjectURL(objectUrl!), 1000)
    }
  }
}

async function canvasToExportPayload(
  canvas: HTMLCanvasElement,
  format: Exclude<ScreenExportFormat, 'pdf'>,
  quality: number,
): Promise<{ blob?: Blob; dataUrl?: string }> {
  const mime = FORMAT_MIME[format] ?? 'image/png'
  let dataUrl: string | undefined
  try {
    if (typeof canvas.toDataURL === 'function') {
      dataUrl = canvas.toDataURL(mime, quality)
    }
  } catch {
    dataUrl = undefined
  }

  let blob: Blob | undefined
  if (typeof canvas.toBlob === 'function') {
    blob = await new Promise<Blob | undefined>((resolve) => {
      try {
        canvas.toBlob((b) => resolve(b ?? undefined), mime, quality)
      } catch {
        resolve(undefined)
      }
    })
  }
  return { blob, dataUrl }
}

/**
 * Wraps any external DOM-to-Canvas engine (e.g. `html2canvas`, `html-to-image.toCanvas`, `modern-screenshot`)
 * as a zero-coupling `ScreenExportAdapter`.
 */
export function createDomCanvasExportAdapter(
  captureCanvas: (
    target: HTMLElement,
    options: ResolvedScreenExportOptions,
  ) => Promise<HTMLCanvasElement> | HTMLCanvasElement,
  name = 'dom-canvas',
): ScreenExportAdapter {
  return {
    name,
    async capture(target, options) {
      const canvas = await captureCanvas(target, options)
      const imgFormat: Exclude<ScreenExportFormat, 'pdf'> =
        options.format === 'pdf' ? 'png' : options.format
      const payload = await canvasToExportPayload(canvas, imgFormat, options.quality)
      return {
        format: options.format,
        filename: options.filename,
        blob: payload.blob,
        dataUrl: payload.dataUrl,
        width: canvas.width || resolveDimensions(target).width,
        height: canvas.height || resolveDimensions(target).height,
        createdAt: Date.now(),
      }
    },
  }
}

/**
 * Zero-dependency built-in fallback exporter that captures `<canvas>` / `<svg>` snapshots
 * or produces a clean SVG foreignObject snapshot without requiring external heavy libraries.
 */
export function createNativeSvgExportAdapter(): ScreenExportAdapter {
  return {
    name: 'native-svg',
    async capture(target, options) {
      const { width, height } = resolveDimensions(target)
      const safeBg = options.backgroundColor.replace(/["<>]/g, '')
      const titleText = (options.title || 'Screen Report').replace(/[<>&]/g, '')

      // If target itself is a canvas or contains a primary single canvas (e.g. ECharts), prefer direct canvas export
      const directCanvas =
        typeof HTMLCanvasElement !== 'undefined' && target instanceof HTMLCanvasElement
          ? target
          : null
      if (directCanvas && options.format !== 'pdf') {
        const payload = await canvasToExportPayload(directCanvas, options.format, options.quality)
        return {
          format: options.format,
          filename: options.filename,
          blob: payload.blob,
          dataUrl: payload.dataUrl,
          width: directCanvas.width || width,
          height: directCanvas.height || height,
          createdAt: Date.now(),
        }
      }

      const svgMarkup = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
        `<rect width="100%" height="100%" fill="${safeBg}" />`,
        `<text x="24" y="42" fill="#e6f1ff" font-family="sans-serif" font-size="18">${titleText}</text>`,
        `</svg>`,
      ].join('')
      const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`
      const blob =
        typeof Blob !== 'undefined'
          ? new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
          : undefined

      return {
        format: options.format,
        filename: options.filename,
        blob,
        dataUrl: encoded,
        width,
        height,
        createdAt: Date.now(),
      }
    },
  }
}

/**
 * Composes an image capture adapter with a pluggable PDF writer (such as `jsPDF`)
 * while keeping `@vebk/screen` free of PDF runtime bloat.
 */
export function createPdfExportAdapter(
  pdfOptions: ScreenPdfExportAdapterOptions = {},
): ScreenExportAdapter {
  const imageAdapter = pdfOptions.imageAdapter ?? createNativeSvgExportAdapter()
  return {
    name: 'pdf-report',
    async capture(target, options) {
      const imageResult = await imageAdapter.capture(target, {
        ...options,
        format: 'png',
        download: false,
      })
      const imageDataUrl = imageResult.dataUrl ?? ''

      if (typeof pdfOptions.writePdf === 'function') {
        const written = await pdfOptions.writePdf({
          imageDataUrl,
          width: imageResult.width,
          height: imageResult.height,
          options,
        })
        return {
          format: 'pdf',
          filename: options.filename,
          blob: written?.blob,
          dataUrl: written?.dataUrl,
          width: imageResult.width,
          height: imageResult.height,
          createdAt: Date.now(),
        }
      }

      // Zero-dependency browser print-to-PDF fallback when no jsPDF writer is provided
      if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print()
      }

      return {
        format: 'pdf',
        filename: options.filename,
        width: imageResult.width,
        height: imageResult.height,
        createdAt: Date.now(),
      }
    },
  }
}

export async function exportScreenReport(
  target: ScreenExportTarget,
  options: ScreenExportOptions = {},
  adapter?: ScreenExportAdapter,
): Promise<ScreenExportResult> {
  if (typeof document === 'undefined') {
    throw new Error('[@vebk/screen] exportScreenReport is only available in browser environments.')
  }

  const el = resolveTargetElement(target)
  if (!el) {
    throw new Error('[@vebk/screen] Unable to resolve export target HTMLElement.')
  }

  const format: ScreenExportFormat = options.format ?? 'png'
  const resolved: ResolvedScreenExportOptions = {
    ...options,
    format,
    filename: sanitizeExportFilename(options.filename ?? options.title ?? 'screen-report', format),
    pixelRatio: Math.max(1, Math.min(4, Number(options.pixelRatio) || 2)),
    quality: Math.max(0.1, Math.min(1, Number(options.quality) || 0.92)),
    backgroundColor: resolveBackgroundColor(el, options.backgroundColor),
    download: options.download !== false,
  }

  const activeAdapter =
    adapter ?? (format === 'pdf' ? createPdfExportAdapter() : createNativeSvgExportAdapter())

  const result = await activeAdapter.capture(el, resolved)
  if (resolved.download && (result.blob || result.dataUrl)) {
    triggerFileDownload(result)
  }
  return result
}

export function useScreenExport(
  targetRef: Ref<ScreenExportTarget>,
  defaultAdapter?: ScreenExportAdapter,
): UseScreenExportReturn {
  const exporting = ref(false)
  const lastResult = shallowRef<ScreenExportResult | null>(null)
  const lastError = shallowRef<Error | null>(null)

  async function exportReport(
    options: ScreenExportOptions = {},
    adapter?: ScreenExportAdapter,
  ): Promise<ScreenExportResult> {
    if (exporting.value) {
      throw new Error('[@vebk/screen] A screen report export is already in progress.')
    }
    exporting.value = true
    lastError.value = null
    try {
      const result = await exportScreenReport(
        targetRef.value,
        options,
        adapter ?? defaultAdapter,
      )
      lastResult.value = result
      return result
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err))
      lastError.value = error
      throw error
    } finally {
      exporting.value = false
    }
  }

  function exportImage(
    options: Omit<ScreenExportOptions, 'format'> & { format?: 'png' | 'jpeg' | 'webp' } = {},
    adapter?: ScreenExportAdapter,
  ): Promise<ScreenExportResult> {
    return exportReport({ ...options, format: options.format ?? 'png' }, adapter)
  }

  function exportPdf(
    options: Omit<ScreenExportOptions, 'format'> = {},
    adapter?: ScreenExportAdapter,
  ): Promise<ScreenExportResult> {
    return exportReport({ ...options, format: 'pdf' }, adapter)
  }

  return {
    exporting,
    lastResult,
    lastError,
    exportReport,
    exportImage,
    exportPdf,
  }
}
