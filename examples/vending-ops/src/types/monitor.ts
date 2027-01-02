import type { BaseEntity, PageQuery } from './api'

export interface SysUserOnline {
  tokenId: string
  deptName: string
  userName: string
  ipaddr: string
  loginLocation: string
  browser: string
  os: string
  loginTime: number
}

export interface OnlineUserQuery {
  ipaddr?: string
  userName?: string
}

export interface SysJob extends BaseEntity {
  jobId: number
  jobName: string
  jobGroup: string
  invokeTarget: string
  cronExpression: string
  nextValidTime?: string
  misfirePolicy?: '0' | '1' | '2' | '3'
  concurrent?: '0' | '1'
  status?: '0' | '1'
}

export interface SysJobForm {
  jobId?: number
  jobName: string
  jobGroup: string
  invokeTarget: string
  cronExpression: string
  misfirePolicy?: '0' | '1' | '2' | '3'
  concurrent?: '0' | '1'
  status?: '0' | '1'
  remark?: string
}

export interface SysJobQuery extends PageQuery {
  jobName?: string
  jobGroup?: string
  status?: string
  invokeTarget?: string
}

export interface SysJobLog extends BaseEntity {
  jobLogId: number
  jobName: string
  jobGroup: string
  invokeTarget: string
  jobMessage?: string
  status?: '0' | '1'
  exceptionInfo?: string
  startTime?: string
  endTime?: string
}

export interface SysJobLogQuery extends PageQuery {
  jobName?: string
  jobGroup?: string
  status?: string
  invokeTarget?: string
  params?: {
    beginTime?: string
    endTime?: string
    [key: string]: unknown
  }
}

export interface ServerCpuInfo {
  cpuNum: number
  total: number
  sys: number
  used: number
  wait: number
  free: number
}

export interface ServerMemInfo {
  total: number
  used: number
  free: number
  usage: number
}

export interface ServerJvmInfo {
  total: number
  max: number
  free: number
  used: number
  usage: number
  name: string
  version: string
  home: string
  startTime: string
  runTime: string
  inputArgs: string
}

export interface ServerSysInfo {
  computerName: string
  computerIp: string
  userDir: string
  osName: string
  osArch: string
}

export interface ServerSysFile {
  dirName: string
  sysTypeName: string
  typeName: string
  total: string
  free: string
  used: string
  usage: number
}

export interface ServerInfo {
  cpu: ServerCpuInfo
  mem: ServerMemInfo
  jvm: ServerJvmInfo
  sys: ServerSysInfo
  sysFiles: ServerSysFile[]
}

export interface CacheCommandStat {
  name: string
  value: string
}

export interface CacheMonitorInfo {
  info: Record<string, string>
  dbSize: number
  commandStats: CacheCommandStat[]
}

export interface CacheNameItem {
  cacheName: string
  cacheKey: string
  cacheValue: string
  remark: string
}

export interface CacheValueItem {
  cacheName: string
  cacheKey: string
  cacheValue: string
  remark: string
}

export interface SysOperLog {
  operId: number
  title: string
  businessType: number
  method: string
  requestMethod: string
  operatorType: number
  operName: string
  deptName?: string
  operUrl: string
  operIp: string
  operLocation?: string
  operParam?: string
  jsonResult?: string
  status: number
  errorMsg?: string
  operTime: string
  costTime: number
}

export interface SysOperLogQuery extends PageQuery {
  operIp?: string
  title?: string
  businessType?: number | string
  businessTypes?: number[]
  status?: number | string
  operName?: string
  params?: {
    beginTime?: string
    endTime?: string
    [key: string]: unknown
  }
}

export interface SysLogininfor {
  infoId: number
  userName: string
  status: string
  ipaddr: string
  loginLocation?: string
  browser?: string
  os?: string
  msg?: string
  loginTime: string
}

export interface SysLogininforQuery extends PageQuery {
  ipaddr?: string
  status?: string
  userName?: string
  params?: {
    beginTime?: string
    endTime?: string
    [key: string]: unknown
  }
}
