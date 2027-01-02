import { requestJson } from '@/api/http'
import type { AjaxResult, TableDataInfo } from '@/types/api'
import type {
  CacheMonitorInfo,
  CacheNameItem,
  CacheValueItem,
  OnlineUserQuery,
  ServerInfo,
  SysJob,
  SysJobForm,
  SysJobLog,
  SysJobLogQuery,
  SysJobQuery,
  SysLogininfor,
  SysLogininforQuery,
  SysOperLog,
  SysOperLogQuery,
  SysUserOnline,
} from '@/types/monitor'
import { downloadFormExport } from '@/utils/export'

function joinIds(ids: number | number[]): string {
  return Array.isArray(ids) ? ids.join(',') : String(ids)
}

// ---------- 1. Online Users (/monitor/online) ----------

export function listOnlineUsers(query?: OnlineUserQuery): Promise<TableDataInfo<SysUserOnline>> {
  return requestJson<TableDataInfo<SysUserOnline>>('/monitor/online/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function forceLogout(tokenId: string): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/monitor/online/${encodeURIComponent(tokenId)}`, {
    method: 'DELETE',
  })
}

// ---------- 2. Scheduled Jobs & Logs (/monitor/job, /monitor/jobLog) ----------

export function listJobs(query?: SysJobQuery): Promise<TableDataInfo<SysJob>> {
  return requestJson<TableDataInfo<SysJob>>('/monitor/job/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getJob(jobId: number): Promise<AjaxResult<SysJob>> {
  return requestJson<AjaxResult<SysJob>>(`/monitor/job/${jobId}`, {
    method: 'GET',
  })
}

export function createJob(data: SysJobForm): Promise<AjaxResult> {
  const { jobId: _omit, ...payload } = data
  return requestJson<AjaxResult>('/monitor/job', {
    method: 'POST',
    body: payload,
  })
}

export function updateJob(data: SysJobForm): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/monitor/job', {
    method: 'PUT',
    body: data,
  })
}

export function changeJobStatus(jobId: number, status: '0' | '1'): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/monitor/job/changeStatus', {
    method: 'PUT',
    body: { jobId, status },
  })
}

export function runJobOnce(jobId: number, jobGroup: string): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/monitor/job/run', {
    method: 'PUT',
    body: { jobId, jobGroup },
  })
}

export function deleteJobs(jobIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/monitor/job/${joinIds(jobIds)}`, {
    method: 'DELETE',
  })
}

export function exportJobs(query?: SysJobQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport('/monitor/job/export', filters as Record<string, unknown>, 'jobs.xlsx')
}

export function listJobLogs(query?: SysJobLogQuery): Promise<TableDataInfo<SysJobLog>> {
  return requestJson<TableDataInfo<SysJobLog>>('/monitor/jobLog/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function getJobLog(jobLogId: number): Promise<AjaxResult<SysJobLog>> {
  return requestJson<AjaxResult<SysJobLog>>(`/monitor/jobLog/${jobLogId}`, {
    method: 'GET',
  })
}

export function deleteJobLogs(jobLogIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/monitor/jobLog/${joinIds(jobLogIds)}`, {
    method: 'DELETE',
  })
}

export function cleanJobLogs(): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/monitor/jobLog/clean', {
    method: 'DELETE',
  })
}

export function exportJobLogs(query?: SysJobLogQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/monitor/jobLog/export',
    filters as Record<string, unknown>,
    'job_logs.xlsx',
  )
}

// ---------- 3. Server Monitor (/monitor/server) ----------

export function getServerInfo(options?: {
  silentError?: boolean
  signal?: AbortSignal
}): Promise<AjaxResult<ServerInfo>> {
  return requestJson<AjaxResult<ServerInfo>>('/monitor/server', {
    method: 'GET',
    silentError: options?.silentError,
    signal: options?.signal,
  })
}

// ---------- 4. Redis Cache Monitor (/monitor/cache) ----------

export function getCacheInfo(options?: {
  silentError?: boolean
}): Promise<AjaxResult<CacheMonitorInfo>> {
  return requestJson<AjaxResult<CacheMonitorInfo>>('/monitor/cache', {
    method: 'GET',
    silentError: options?.silentError,
  })
}

export function listCacheNames(): Promise<AjaxResult<CacheNameItem[]>> {
  return requestJson<AjaxResult<CacheNameItem[]>>('/monitor/cache/getNames', {
    method: 'GET',
  })
}

export function listCacheKeys(cacheName: string): Promise<AjaxResult<string[]>> {
  return requestJson<AjaxResult<string[]>>(
    `/monitor/cache/getKeys/${encodeURIComponent(cacheName)}`,
    { method: 'GET' },
  )
}

export function getCacheValue(
  cacheName: string,
  cacheKey: string,
): Promise<AjaxResult<CacheValueItem>> {
  return requestJson<AjaxResult<CacheValueItem>>(
    `/monitor/cache/getValue/${encodeURIComponent(cacheName)}/${encodeURIComponent(cacheKey)}`,
    { method: 'GET' },
  )
}

export function clearCacheName(cacheName: string): Promise<AjaxResult> {
  return requestJson<AjaxResult>(
    `/monitor/cache/clearCacheName/${encodeURIComponent(cacheName)}`,
    { method: 'DELETE' },
  )
}

export function clearCacheKey(cacheKey: string): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/monitor/cache/clearCacheKey/${encodeURIComponent(cacheKey)}`, {
    method: 'DELETE',
  })
}

export function clearCacheAll(): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/monitor/cache/clearCacheAll', {
    method: 'DELETE',
  })
}

// ---------- 5. Operation Logs (/monitor/operlog) ----------

export function listOperLogs(
  query?: SysOperLogQuery,
  options?: { silentError?: boolean },
): Promise<TableDataInfo<SysOperLog>> {
  return requestJson<TableDataInfo<SysOperLog>>('/monitor/operlog/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
    silentError: options?.silentError,
  })
}

export function deleteOperLogs(operIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/monitor/operlog/${joinIds(operIds)}`, {
    method: 'DELETE',
  })
}

export function cleanOperLogs(): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/monitor/operlog/clean', {
    method: 'DELETE',
  })
}

export function exportOperLogs(query?: SysOperLogQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/monitor/operlog/export',
    filters as Record<string, unknown>,
    'oper_logs.xlsx',
  )
}

// ---------- 6. Login Logs (/monitor/logininfor) ----------

export function listLogininfors(query?: SysLogininforQuery): Promise<TableDataInfo<SysLogininfor>> {
  return requestJson<TableDataInfo<SysLogininfor>>('/monitor/logininfor/list', {
    method: 'GET',
    query: query as Record<string, unknown> | undefined,
  })
}

export function deleteLogininfors(infoIds: number | number[]): Promise<AjaxResult> {
  return requestJson<AjaxResult>(`/monitor/logininfor/${joinIds(infoIds)}`, {
    method: 'DELETE',
  })
}

export function cleanLogininfors(): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/monitor/logininfor/clean', {
    method: 'DELETE',
  })
}

export function unlockLoginUser(userName: string): Promise<AjaxResult> {
  return requestJson<AjaxResult>(
    `/monitor/logininfor/unlock/${encodeURIComponent(userName)}`,
    { method: 'GET' },
  )
}

export function exportLogininfors(query?: SysLogininforQuery): Promise<void> {
  const { pageNum: _p, pageSize: _s, ...filters } = query ?? {}
  return downloadFormExport(
    '/monitor/logininfor/export',
    filters as Record<string, unknown>,
    'login_logs.xlsx',
  )
}
