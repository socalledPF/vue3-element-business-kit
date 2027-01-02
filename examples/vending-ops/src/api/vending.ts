import { requestFormUpload, requestJson } from '@/api/http'
import type { AjaxResult, TableDataInfo } from '@/types/api'
import type {
  Cabinet,
  CabinetForm,
  CabinetQuery,
  Inspector,
  InspectorForm,
  InspectorQuery,
  Photo,
  PhotoQuery,
  PhotoReviewPayload,
  Recognition,
  RecognitionForm,
  RecognitionQuery,
} from '@/types/vending'
import { downloadFormExport } from '@/utils/export'

function joinIds(ids: number | number[]): string {
  return Array.isArray(ids) ? ids.join(',') : String(ids)
}

// ---------- 1. Cabinets (/vending/cabinet) ----------

export function listCabinets(
  query?: CabinetQuery,
  options?: { silentError?: boolean; signal?: AbortSignal },
): Promise<TableDataInfo<Cabinet>> {
  return requestJson<TableDataInfo<Cabinet>>('/vending/cabinet/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
    requireBothRangeBounds: true,
    silentError: options?.silentError,
    signal: options?.signal,
  })
}

export function getCabinet(cabinetId: number): Promise<AjaxResult<Cabinet>> {
  return requestJson<AjaxResult<Cabinet>>(`/vending/cabinet/${cabinetId}`, {
    method: 'GET',
  })
}

export function createCabinet(data: CabinetForm): Promise<AjaxResult> {
  const { cabinetId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/vending/cabinet', {
    method: 'POST',
    body: payload,
  })
}

export function updateCabinet(data: CabinetForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/vending/cabinet', {
    method: 'PUT',
    body: data,
  })
}

export function deleteCabinets(cabinetIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/vending/cabinet/${joinIds(cabinetIds)}`, {
    method: 'DELETE',
  })
}

export function exportCabinets(query?: CabinetQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/vending/cabinet/export',
    filters as Record<string, unknown>,
    'vending_cabinets.xlsx',
    { requireBothRangeBounds: true },
  )
}

export function importCabinets(file: File, updateSupport = false): Promise<AjaxResult> {
  const formData = new FormData()
  formData.append('file', file)
  return requestFormUpload<AjaxResult>('/vending/cabinet/importData', formData, {
    query: { updateSupport },
    silentError: true,
  })
}

export function downloadCabinetImportTemplate(): Promise<void> {
  return downloadFormExport(
    '/vending/cabinet/importTemplate',
    undefined,
    'cabinet_import_template.xlsx',
  )
}

// ---------- 2. Display Photos (/vending/photo) ----------

export function listPhotos(
  query?: PhotoQuery,
  options?: { silentError?: boolean; signal?: AbortSignal },
): Promise<TableDataInfo<Photo>> {
  return requestJson<TableDataInfo<Photo>>('/vending/photo/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
    requireBothRangeBounds: true,
    silentError: options?.silentError,
    signal: options?.signal,
  })
}

export function getPhoto(photoId: number): Promise<AjaxResult<Photo>> {
  return requestJson<AjaxResult<Photo>>(`/vending/photo/${photoId}`, {
    method: 'GET',
  })
}

export function reviewPhotos(payload: PhotoReviewPayload): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/vending/photo/review', {
    method: 'PUT',
    body: payload,
  })
}

export function exportPhotos(query?: PhotoQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/vending/photo/export',
    filters as Record<string, unknown>,
    'vending_photos.xlsx',
    { requireBothRangeBounds: true },
  )
}

// ---------- 3. Recognition Params (/vending/recognition) ----------

export function listRecognitions(
  query?: RecognitionQuery,
  options?: { silentError?: boolean; signal?: AbortSignal },
): Promise<TableDataInfo<Recognition>> {
  return requestJson<TableDataInfo<Recognition>>('/vending/recognition/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
    requireBothRangeBounds: true,
    silentError: options?.silentError,
    signal: options?.signal,
  })
}

export function getRecognition(recognitionId: number): Promise<AjaxResult<Recognition>> {
  return requestJson<AjaxResult<Recognition>>(`/vending/recognition/${recognitionId}`, {
    method: 'GET',
  })
}

export function updateRecognition(data: RecognitionForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/vending/recognition', {
    method: 'PUT',
    body: data,
  })
}

// ---------- 4. Inspectors (/vending/inspector) ----------

export function listInspectors(
  query?: InspectorQuery,
  options?: { silentError?: boolean; signal?: AbortSignal },
): Promise<TableDataInfo<Inspector>> {
  return requestJson<TableDataInfo<Inspector>>('/vending/inspector/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
    requireBothRangeBounds: true,
    silentError: options?.silentError,
    signal: options?.signal,
  })
}

export function getInspector(inspectorId: number): Promise<AjaxResult<Inspector>> {
  return requestJson<AjaxResult<Inspector>>(`/vending/inspector/${inspectorId}`, {
    method: 'GET',
  })
}

export function createInspector(data: InspectorForm): Promise<AjaxResult> {
  const { inspectorId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/vending/inspector', {
    method: 'POST',
    body: payload,
  })
}

export function updateInspector(data: InspectorForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/vending/inspector', {
    method: 'PUT',
    body: data,
  })
}

export function deleteInspectors(inspectorIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/vending/inspector/${joinIds(inspectorIds)}`, {
    method: 'DELETE',
  })
}

export function exportInspectors(query?: InspectorQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/vending/inspector/export',
    filters as Record<string, unknown>,
    'vending_inspectors.xlsx',
    { requireBothRangeBounds: true },
  )
}

export function importInspectors(file: File, updateSupport = false): Promise<AjaxResult> {
  const formData = new FormData()
  formData.append('file', file)
  return requestFormUpload<AjaxResult>('/vending/inspector/importData', formData, {
    query: { updateSupport },
    silentError: true,
  })
}

export function downloadInspectorImportTemplate(): Promise<void> {
  return downloadFormExport(
    '/vending/inspector/importTemplate',
    undefined,
    'inspector_import_template.xlsx',
  )
}
