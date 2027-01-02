import { requestJson } from '@/api/http'
import type {
  AjaxResult,
  CaptchaImageResponse,
  LoginPayload,
  LoginResponse,
  RouterVo,
} from '@/types/api'
import type { GetInfoResponse } from '@/types/system'

export function getCaptchaImage(): Promise<CaptchaImageResponse> {
  return requestJson<CaptchaImageResponse>('/captchaImage', {
    method: 'GET',
    auth: false,
    silentError: true,
  })
}

export function login(
  payload: LoginPayload,
  options: { silentError?: boolean } = {},
): Promise<LoginResponse> {
  return requestJson<LoginResponse>('/login', {
    method: 'POST',
    auth: false,
    body: payload,
    silentError: options.silentError,
  })
}

export function logout(): Promise<AjaxResult> {
  return requestJson<AjaxResult>('/logout', {
    method: 'POST',
    silentError: true,
  })
}

export function getInfo(): Promise<GetInfoResponse> {
  return requestJson<GetInfoResponse>('/getInfo', {
    method: 'GET',
  })
}

export function getRouters(): Promise<AjaxResult<RouterVo[]>> {
  return requestJson<AjaxResult<RouterVo[]>>('/getRouters', {
    method: 'GET',
  })
}
