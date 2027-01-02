import { ElMessage } from 'element-plus'
import { ApiError } from '@/types/api'
import { getApiBase } from '@/utils/asset'
import { toFormUrlEncoded, toQueryString } from '@/utils/query'

const TOKEN_STORAGE_KEY = 'vending_ops_jwt_token'

type UnauthorizedHandler = () => void

let unauthorizedHandler: UnauthorizedHandler | null = null
let unauthorizedInFlight = false

export function getToken(): string {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setToken(token: string): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY)
    }
  } catch {
    // Ignore storage access failures
  }
}

export function clearToken(): void {
  setToken('')
}

export function registerUnauthorizedHandler(handler: UnauthorizedHandler): void {
  unauthorizedHandler = handler
}

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  query?: Record<string, unknown>
  requireBothRangeBounds?: boolean
  body?: unknown
  headers?: Record<string, string>
  auth?: boolean
  silentError?: boolean
  signal?: AbortSignal
}

function buildRequestUrl(
  path: string,
  query?: Record<string, unknown>,
  requireBothRangeBounds = false,
): string {
  const base = getApiBase()
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const qs = toQueryString(query, { requireBothRangeBounds })
  return qs ? `${base}${normalizedPath}?${qs}` : `${base}${normalizedPath}`
}

function buildAuthHeaders(auth = true, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra ?? {}) }
  if (auth) {
    const token = getToken()
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
  }
  return headers
}

function handleBusinessError(
  code: number,
  msg: string,
  httpStatus: number,
  payload: unknown,
  silentError = false,
): never {
  if (code === 401) {
    if (!unauthorizedInFlight) {
      unauthorizedInFlight = true
      if (!silentError) {
        ElMessage.warning(msg || '登录状态已过期，请重新登录')
      }
      unauthorizedHandler?.()
      window.setTimeout(() => {
        unauthorizedInFlight = false
      }, 1500)
    }
    throw new ApiError(msg || '未授权或登录已过期', 401, httpStatus, payload)
  }

  if (code === 403) {
    if (!silentError) {
      ElMessage.error(msg || '没有访问或操作权限')
    }
    throw new ApiError(msg || '没有访问权限', 403, httpStatus, payload)
  }

  if (code === 601) {
    if (!silentError) {
      ElMessage.warning(msg || '操作警告')
    }
    throw new ApiError(msg || '操作警告', 601, httpStatus, payload)
  }

  if (!silentError) {
    ElMessage.error(msg || '请求处理失败')
  }
  throw new ApiError(msg || '请求处理失败', code || 500, httpStatus, payload)
}

async function parseJsonEnvelope<T>(
  response: Response,
  silentError = false,
): Promise<T> {
  let payload: unknown = null
  const text = await response.text()
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      if (!response.ok) {
        const errMsg = `HTTP ${response.status}: ${response.statusText || '请求失败'}`
        if (!silentError) ElMessage.error(errMsg)
        throw new ApiError(errMsg, response.status, response.status, text)
      }
      throw new ApiError('服务器返回了无法解析的响应格式', 500, response.status, text)
    }
  }

  if (!response.ok && (!payload || typeof payload !== 'object')) {
    const errMsg = `HTTP ${response.status}: ${response.statusText || '请求失败'}`
    if (!silentError) ElMessage.error(errMsg)
    throw new ApiError(errMsg, response.status, response.status, payload)
  }

  const envelope = payload as Record<string, unknown> | null
  if (envelope && typeof envelope.code === 'number' && envelope.code !== 200) {
    const msg = typeof envelope.msg === 'string' && envelope.msg.trim() ? envelope.msg : '请求失败'
    handleBusinessError(envelope.code, msg, response.status, payload, silentError)
  }

  return payload as T
}

export async function requestJson<T>(
  path: string,
  options: HttpRequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    query,
    requireBothRangeBounds = false,
    body,
    headers,
    auth = true,
    silentError = false,
    signal,
  } = options

  const url = buildRequestUrl(path, query, requireBothRangeBounds)
  const reqHeaders = buildAuthHeaders(auth, headers)
  let serializedBody: BodyInit | undefined

  if (body !== undefined) {
    if (!reqHeaders['Content-Type'] && !reqHeaders['content-type']) {
      reqHeaders['Content-Type'] = 'application/json;charset=UTF-8'
    }
    serializedBody = typeof body === 'string' ? body : JSON.stringify(body)
  }

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: reqHeaders,
      body: serializedBody,
      signal,
    })
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : '网络连接失败，请稍后重试'
    if (!silentError) ElMessage.error(`网络异常: ${errMsg}`)
    throw new ApiError(errMsg, 0)
  }

  return parseJsonEnvelope<T>(response, silentError)
}

export async function requestFormUpload<T>(
  path: string,
  formData: FormData,
  options: Omit<HttpRequestOptions, 'body' | 'method'> = {},
): Promise<T> {
  const {
    query,
    requireBothRangeBounds = false,
    headers,
    auth = true,
    silentError = false,
    signal,
  } = options

  const url = buildRequestUrl(path, query, requireBothRangeBounds)
  const reqHeaders = buildAuthHeaders(auth, headers)

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: reqHeaders,
      body: formData,
      signal,
    })
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : '文件上传失败'
    if (!silentError) ElMessage.error(`上传异常: ${errMsg}`)
    throw new ApiError(errMsg, 0)
  }

  return parseJsonEnvelope<T>(response, silentError)
}

export interface BlobPostResult {
  blob: Blob
  contentDisposition: string | null
  contentType: string
}

export async function requestBlobPost(
  path: string,
  params?: Record<string, unknown>,
  options: {
    requireBothRangeBounds?: boolean
    silentError?: boolean
    signal?: AbortSignal
  } = {},
): Promise<BlobPostResult> {
  const { requireBothRangeBounds = false, silentError = false, signal } = options
  const url = buildRequestUrl(path)
  const reqHeaders = buildAuthHeaders(true, {
    'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
  })

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: reqHeaders,
      body: toFormUrlEncoded(params, { requireBothRangeBounds }),
      signal,
    })
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : '导出请求失败'
    if (!silentError) ElMessage.error(`导出异常: ${errMsg}`)
    throw new ApiError(errMsg, 0)
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (
    !response.ok ||
    contentType.toLowerCase().includes('application/json') ||
    contentType.toLowerCase().includes('text/json')
  ) {
    await parseJsonEnvelope<unknown>(response, silentError)
    const fallbackMsg = '导出失败: 服务器返回了非文件响应'
    if (!silentError) ElMessage.error(fallbackMsg)
    throw new ApiError(fallbackMsg, 500, response.status)
  }

  const blob = await response.blob()
  return {
    blob,
    contentDisposition: response.headers.get('content-disposition'),
    contentType,
  }
}
