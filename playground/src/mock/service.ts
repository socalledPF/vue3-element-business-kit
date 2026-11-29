import type { ProUploadRequestOptions, ProUploadResponse, VebkDictItem } from '@vebk/ui'

export interface UserRecord {
  id: number
  code: string
  name: string
  department: string
  role: string
  status: string
  phone: string
  email: string
  idCard: string
  salary: number
  kpiRate: number
  createdAt: string
  remark?: string
}

const DICT_DB: Record<string, VebkDictItem[]> = {
  user_status: [
    { label: '在职', value: 'active', tagType: 'success' },
    { label: '试用期', value: 'probation', tagType: 'warning' },
    { label: '已离职', value: 'inactive', tagType: 'info' },
    { label: '已冻结', value: 'frozen', tagType: 'danger' },
  ],
  department: [
    { label: '研发中心', value: 'rd', tagType: 'primary' },
    { label: '产品设计部', value: 'product', tagType: 'success' },
    { label: '商业运营部', value: 'ops', tagType: 'warning' },
    { label: '财务法务部', value: 'finance', tagType: 'info' },
  ],
  role_type: [
    { label: '超级管理员', value: 'admin', tagType: 'danger' },
    { label: '业务主管', value: 'manager', tagType: 'warning' },
    { label: '高级工程师', value: 'senior', tagType: 'primary' },
    { label: '普通成员', value: 'member', tagType: 'info' },
  ],
}

const NAMES = [
  '林致远',
  '周明澈',
  '苏婉清',
  '陈墨白',
  '许嘉宁',
  '沈知行',
  '顾清晏',
  '宋云深',
  '陆景明',
  '程安然',
  '叶星河',
  '温舒雅',
  '江听澜',
  '白砚秋',
  '唐语嫣',
  '韩子昂',
  '方若曦',
  '谢允之',
  '姜晚晴',
  '秦思远',
]

const DEPTS = ['rd', 'product', 'ops', 'finance']
const ROLES = ['admin', 'manager', 'senior', 'member']
const STATUSES = ['active', 'active', 'probation', 'inactive', 'frozen']

let userList: UserRecord[] = NAMES.map((name, idx) => ({
  id: 1001 + idx,
  code: `EMP-${String(1001 + idx).padStart(4, '0')}`,
  name,
  department: DEPTS[idx % DEPTS.length],
  role: ROLES[idx % ROLES.length],
  status: STATUSES[idx % STATUSES.length],
  phone: `138${String(1020 + idx * 37).padStart(4, '0')}${String(4100 + idx * 19).padStart(4, '0')}`,
  email: `user${idx + 1}@vebk-enterprise.io`,
  idCard: `330106199${idx % 10}0${(idx % 9) + 1}15${String(1234 + idx).padStart(4, '0')}`,
  salary: 16000 + (idx % 7) * 3500,
  kpiRate: Number((0.76 + (idx % 6) * 0.04).toFixed(2)),
  createdAt: `2026-0${(idx % 8) + 1}-${String((idx % 25) + 1).padStart(2, '0')} 09:30:00`,
  remark: idx % 2 === 0 ? '核心业务骨干，具备跨团队协作权限。' : '常规业务岗位成员。',
}))

const delay = (ms = 260) => new Promise((r) => setTimeout(r, ms))

export async function mockFetchDict(dictType: string): Promise<VebkDictItem[]> {
  await delay(140)
  return DICT_DB[dictType] ?? []
}

export async function mockFetchUsers(params: Record<string, any>) {
  await delay(280)
  let filtered = [...userList]

  if (params.name) {
    const q = String(params.name).toLowerCase()
    filtered = filtered.filter(
      (u) => u.name.toLowerCase().includes(q) || u.code.toLowerCase().includes(q),
    )
  }
  if (params.department) {
    filtered = filtered.filter((u) => u.department === params.department)
  }
  if (params.status) {
    filtered = filtered.filter((u) => u.status === params.status)
  }
  if (params.role) {
    filtered = filtered.filter((u) => u.role === params.role)
  }
  if (params.sortField && params.sortOrder) {
    const field = params.sortField as keyof UserRecord
    const factor = params.sortOrder === 'asc' ? 1 : -1
    filtered.sort((a, b) => {
      const av = a[field]
      const bv = b[field]
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * factor
      }
      return String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN') * factor
    })
  }

  const page = Number(params.page ?? 1)
  const pageSize = Number(params.pageSize ?? 10)
  const start = (page - 1) * pageSize
  return {
    list: filtered.slice(start, start + pageSize),
    total: filtered.length,
  }
}

export async function mockSaveUser(values: Partial<UserRecord>, editId?: number): Promise<UserRecord> {
  await delay(420)
  if (editId) {
    const idx = userList.findIndex((u) => u.id === editId)
    if (idx !== -1) {
      userList[idx] = { ...userList[idx], ...values }
      return userList[idx]
    }
  }
  const nextId = Math.max(1000, ...userList.map((u) => u.id)) + 1
  const created: UserRecord = {
    id: nextId,
    code: `EMP-${nextId}`,
    name: values.name || '新员工',
    department: values.department || 'rd',
    role: values.role || 'member',
    status: values.status || 'active',
    phone: values.phone || '13800001234',
    email: values.email || `emp${nextId}@vebk-enterprise.io`,
    idCard: values.idCard || '330106199501011234',
    salary: Number(values.salary ?? 18000),
    kpiRate: Number(values.kpiRate ?? 0.9),
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    remark: values.remark || '',
  }
  userList = [created, ...userList]
  return created
}

export async function mockBatchSaveUsers(rows: Partial<UserRecord>[]): Promise<UserRecord[]> {
  await delay(280)
  const createdList: UserRecord[] = []
  let maxId = Math.max(1000, ...userList.map((u) => u.id))
  for (const values of rows) {
    maxId += 1
    createdList.push({
      id: maxId,
      code: `EMP-${maxId}`,
      name: values.name || '新员工',
      department: values.department || 'rd',
      role: values.role || 'member',
      status: values.status || 'active',
      phone: values.phone || '13800001234',
      email: values.email || `emp${maxId}@vebk-enterprise.io`,
      idCard: values.idCard || '330106199501011234',
      salary: Number(values.salary ?? 18000),
      kpiRate: Number(values.kpiRate ?? 0.9),
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      remark: values.remark || '',
    })
  }
  userList = [...createdList.reverse(), ...userList]
  return createdList
}

export async function mockResolveUsersByIds(
  values: Array<string | number>,
): Promise<Array<{ label: string; value: number }>> {
  const idSet = new Set(values.map((v) => Number(v)))
  return userList
    .filter((u) => idSet.has(u.id))
    .map((u) => ({ label: `${u.name} (${u.code})`, value: u.id }))
}

export async function mockDeleteUsers(ids: number[]): Promise<void> {
  await delay(300)
  const set = new Set(ids)
  userList = userList.filter((u) => !set.has(u.id))
}

const mockObjectUrls: string[] = []

export async function mockUploadFile(options: ProUploadRequestOptions): Promise<ProUploadResponse> {
  options.onProgress?.(35)
  await delay(260)
  options.onProgress?.(100)
  let url = `https://cdn.vebk.dev/uploads/${encodeURIComponent(options.file.name)}`
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    url = URL.createObjectURL(options.file)
    mockObjectUrls.push(url)
    if (mockObjectUrls.length > 20) {
      const oldest = mockObjectUrls.shift()
      if (oldest) URL.revokeObjectURL(oldest)
    }
  }
  return {
    url,
    name: options.file.name,
  }
}
