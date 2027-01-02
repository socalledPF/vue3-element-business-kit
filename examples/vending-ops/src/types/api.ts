export interface BaseEntity {
  createBy?: string
  createTime?: string
  updateBy?: string
  updateTime?: string
  remark?: string
  params?: Record<string, unknown>
}

export interface PageQuery {
  pageNum?: number
  pageSize?: number
  orderByColumn?: string
  isAsc?: 'asc' | 'desc' | 'ascending' | 'descending'
}

export interface AjaxResult<T = unknown> {
  code: number
  msg: string
  data?: T
}

export interface TableDataInfo<T> {
  code: number
  msg: string
  total: number
  rows: T[]
}

export interface TreeSelect {
  id: number
  label: string
  disabled?: boolean
  children?: TreeSelect[]
}

export interface CaptchaImageResponse {
  code: number
  msg: string
  captchaEnabled: boolean
  uuid: string
  img: string
}

export interface LoginPayload {
  username: string
  password: string
  code: string
  uuid: string
}

export interface LoginResponse {
  code: number
  msg: string
  token: string
}

export interface RouterMeta {
  title: string
  icon: string
  noCache?: boolean
  link?: string | null
}

export interface RouterVo {
  name?: string
  path: string
  hidden: boolean
  redirect?: string
  component: string
  query?: string
  alwaysShow?: boolean
  meta?: RouterMeta
  children?: RouterVo[]
}

export interface UploadFileResponse {
  code: number
  msg: string
  url: string
  fileName: string
  newFileName: string
  originalFilename: string
}

export interface UploadFilesResponse {
  code: number
  msg: string
  urls: string
  fileNames: string
  newFileNames: string
  originalFilenames: string
}

export class ApiError extends Error {
  code: number
  httpStatus?: number
  payload?: unknown

  constructor(message: string, code: number, httpStatus?: number, payload?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.httpStatus = httpStatus
    this.payload = payload
  }
}
