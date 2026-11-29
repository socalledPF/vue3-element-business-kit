import { reactive, ref } from 'vue'
import type { ProUploadRequestOptions, ProUploadResponse, VebkDictItem } from '@vebk/ui'

export interface DepartmentNode {
  key: string
  label: string
  code: string
  leader: string
}

export interface MemberRecord {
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
  joinedAt: string
  remark?: string
}

export interface OrderRecord {
  id: number
  orderNo: string
  customerId: number
  customerName: string
  skuCode: string
  skuName: string
  region: string
  status: string
  amount: number
  paidRate: number
  owner: string
  createdAt: string
  remark?: string
}

export interface ApprovalRecord {
  id: string
  title: string
  applicant: string
  department: string
  amount: number
  status: 'pending' | 'approved' | 'rejected'
  submittedAt: string
}

export interface LedgerRow {
  id: number
  txNo: string
  tenant: string
  region: string
  department: string
  status: string
  amount: number
  settlementRate: number
  bookedAt: string
}

export const DEPARTMENTS: DepartmentNode[] = [
  { key: 'all', label: 'CloudPulse 集团总览', code: 'ORG-00', leader: '林致远' },
  { key: 'rd', label: '研发平台中心', code: 'ORG-RD', leader: '陈墨白' },
  { key: 'infra', label: '云基础设施部', code: 'ORG-INF', leader: '沈知行' },
  { key: 'growth', label: '商业增长部', code: 'ORG-GRW', leader: '苏婉清' },
  { key: 'cs', label: '客户成功部', code: 'ORG-CS', leader: '顾清晏' },
  { key: 'finance', label: '财务与合规部', code: 'ORG-FIN', leader: '周明澈' },
]

export const dictStore = reactive<Record<string, VebkDictItem[]>>({
  user_status: [
    { label: '在职', value: 'active', tagType: 'success' },
    { label: '试用期', value: 'probation', tagType: 'warning' },
    { label: '已离职', value: 'inactive', tagType: 'info' },
    { label: '已冻结', value: 'frozen', tagType: 'danger' },
  ],
  department: [
    { label: '研发平台中心', value: 'rd', tagType: 'primary' },
    { label: '云基础设施部', value: 'infra', tagType: 'success' },
    { label: '商业增长部', value: 'growth', tagType: 'warning' },
    { label: '客户成功部', value: 'cs', tagType: 'info' },
    { label: '财务与合规部', value: 'finance', tagType: 'info' },
  ],
  role_type: [
    { label: '超级管理员', value: 'admin', tagType: 'danger' },
    { label: '技术专家', value: 'architect', tagType: 'primary' },
    { label: '业务主管', value: 'manager', tagType: 'warning' },
    { label: '核心成员', value: 'member', tagType: 'info' },
  ],
  order_status: [
    { label: '待履约', value: 'pending', tagType: 'warning' },
    { label: '交付中', value: 'delivering', tagType: 'primary' },
    { label: '已回款', value: 'paid', tagType: 'success' },
    { label: '已退款', value: 'refunded', tagType: 'danger' },
  ],
  cloud_region: [
    { label: '华东一区 (杭州)', value: 'cn-east-1', tagType: 'primary' },
    { label: '华南一区 (深圳)', value: 'cn-south-1', tagType: 'success' },
    { label: '华北二区 (北京)', value: 'cn-north-2', tagType: 'warning' },
    { label: '新加坡亚太区', value: 'ap-sg-1', tagType: 'info' },
  ],
  approval_status: [
    { label: '待审批', value: 'pending', tagType: 'warning' },
    { label: '已通过', value: 'approved', tagType: 'success' },
    { label: '已驳回', value: 'rejected', tagType: 'danger' },
  ],
})

const NAMES = [
  '林致远',
  '苏婉清',
  '周明澈',
  '陈墨白',
  '沈知行',
  '顾清晏',
  '许嘉宁',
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
  '裴景行',
  '夏清欢',
  '梁景辰',
  '傅青云',
]

const DEPT_KEYS = ['rd', 'infra', 'growth', 'cs', 'finance'] as const
const ROLE_KEYS = ['admin', 'architect', 'manager', 'member'] as const
const STATUS_KEYS = ['active', 'active', 'active', 'probation', 'inactive', 'frozen'] as const

export const membersRef = ref<MemberRecord[]>(
  NAMES.map((name, idx) => ({
    id: 1001 + idx,
    code: `CP-${String(1001 + idx).padStart(4, '0')}`,
    name,
    department: DEPT_KEYS[idx % DEPT_KEYS.length],
    role: ROLE_KEYS[idx % ROLE_KEYS.length],
    status: STATUS_KEYS[idx % STATUS_KEYS.length],
    phone: `138${String(1042 + idx * 31).padStart(4, '0')}${String(4210 + idx * 17).padStart(4, '0')}`,
    email: `member${idx + 1}@cloudpulse.io`,
    idCard: `330106199${idx % 10}0${(idx % 9) + 1}15${String(2340 + idx).padStart(4, '0')}`,
    salary: 18500 + (idx % 7) * 3800,
    kpiRate: Number((0.78 + (idx % 6) * 0.036).toFixed(2)),
    joinedAt: `2025-0${(idx % 9) + 1}-${String((idx % 24) + 1).padStart(2, '0')} 09:30:00`,
    remark:
      idx % 2 === 0
        ? '负责核心企业云集群稳定性与跨区域架构评审。'
        : '负责重点客户交付实施与季度指标复盘。',
  })),
)

const CUSTOMERS = [
  '华东智造集团',
  '星辰跨境物流',
  '鹏城金融控股',
  '天府新能源集团',
  '金陵生物医药联盟',
  '北辰商业不动产',
  '海河智慧港务',
  '凌云航空科技',
  '中科光电股份',
  '远景数字农业',
  '启航汽车电子',
  '博雅在线教育',
  '恒信供应链金融',
  '华瑞智能装备',
  '明德医疗数据',
  '鼎盛零售云',
]

const REGIONS = ['cn-east-1', 'cn-south-1', 'cn-north-2', 'ap-sg-1'] as const
const ORDER_STATUSES = ['paid', 'delivering', 'pending', 'paid', 'refunded'] as const
const SKU_PREFIXES = ['企业云底座旗舰版', '容器编排专属集群', '全球多活数据中台', 'AI 运维 Copilot 席位']

export const ordersRef = ref<OrderRecord[]>(
  Array.from({ length: 28 }, (_, idx) => ({
    id: 5001 + idx,
    orderNo: `ORD-2026${String(1001 + idx).padStart(4, '0')}`,
    customerId: 2001 + (idx % CUSTOMERS.length),
    customerName: CUSTOMERS[idx % CUSTOMERS.length],
    skuCode: `SKU-${String(idx * 17 + 1).padStart(4, '0')}`,
    skuName: `${SKU_PREFIXES[idx % SKU_PREFIXES.length]} (${((idx % 4) + 1) * 16}C)`,
    region: REGIONS[idx % REGIONS.length],
    status: ORDER_STATUSES[idx % ORDER_STATUSES.length],
    amount: 48000 + ((idx * 19500) % 240000),
    paidRate: ORDER_STATUSES[idx % ORDER_STATUSES.length] === 'paid' ? 1 : ORDER_STATUSES[idx % ORDER_STATUSES.length] === 'delivering' ? 0.65 : 0.3,
    owner: NAMES[idx % 8],
    createdAt: `2026-11-${String((idx % 26) + 1).padStart(2, '0')} ${String(9 + (idx % 10)).padStart(2, '0')}:20:00`,
    remark: '年度框架协议自动续约订单，含 7x24 专属 SLA 保障。',
  })),
)

export const approvalsRef = ref<ApprovalRecord[]>([
  {
    id: 'APR-901',
    title: '鹏城金融控股 私有云 6 节点高可用扩容立项',
    applicant: '陈墨白',
    department: 'rd',
    amount: 285000,
    status: 'pending',
    submittedAt: '2026-11-29 14:20',
  },
  {
    id: 'APR-902',
    title: '新加坡亚太区 CDN 节点带宽 Q4 增购预算',
    applicant: '沈知行',
    department: 'infra',
    amount: 142000,
    status: 'pending',
    submittedAt: '2026-11-29 11:05',
  },
  {
    id: 'APR-903',
    title: '星辰跨境物流 年度框架折扣特批 (92折)',
    applicant: '苏婉清',
    department: 'growth',
    amount: 96000,
    status: 'pending',
    submittedAt: '2026-11-28 17:45',
  },
  {
    id: 'APR-904',
    title: '华东智造集团 现场驻场交付差旅报备',
    applicant: '顾清晏',
    department: 'cs',
    amount: 24800,
    status: 'approved',
    submittedAt: '2026-11-28 09:15',
  },
])

export const virtualSkuOptions = Array.from({ length: 2000 }, (_, i) => ({
  label: `SKU-${String(i + 1).padStart(4, '0')} | ${SKU_PREFIXES[i % SKU_PREFIXES.length]} v${(i % 5) + 1}`,
  value: `SKU-${String(i + 1).padStart(4, '0')}`,
}))

export const virtualLedgerRows: LedgerRow[] = Array.from({ length: 10000 }, (_, i) => ({
  id: i + 1,
  txNo: `TX-2026-${String(i + 1).padStart(6, '0')}`,
  tenant: CUSTOMERS[i % CUSTOMERS.length],
  region: REGIONS[i % REGIONS.length],
  department: DEPT_KEYS[i % DEPT_KEYS.length],
  status: ORDER_STATUSES[i % ORDER_STATUSES.length],
  amount: 6800 + ((i * 2713) % 128000),
  settlementRate: Number((0.72 + ((i * 11) % 29) / 100).toFixed(2)),
  bookedAt: `2026-11-${String((i % 28) + 1).padStart(2, '0')} ${String(i % 24).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}:00`,
}))

const delay = (ms = 180) => new Promise((r) => setTimeout(r, ms))

export async function mockFetchDict(dictType: string): Promise<VebkDictItem[]> {
  await delay(80)
  return (dictStore[dictType] ?? []).map((item) => ({ ...item }))
}

export async function mockFetchMembers(params: Record<string, any>) {
  await delay(180)
  let list = [...membersRef.value]
  if (params.department && params.department !== 'all') {
    list = list.filter((m) => m.department === params.department)
  }
  if (params.name) {
    const q = String(params.name).toLowerCase()
    list = list.filter(
      (m) => m.name.toLowerCase().includes(q) || m.code.toLowerCase().includes(q),
    )
  }
  if (params.status) {
    list = list.filter((m) => m.status === params.status)
  }
  if (params.role) {
    list = list.filter((m) => m.role === params.role)
  }
  if (params.sortField && params.sortOrder) {
    const field = params.sortField as keyof MemberRecord
    const factor = params.sortOrder === 'asc' ? 1 : -1
    list.sort((a, b) => {
      const av = a[field]
      const bv = b[field]
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * factor
      return String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN') * factor
    })
  }
  const page = Number(params.page ?? 1)
  const pageSize = Number(params.pageSize ?? 8)
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + pageSize),
    total: list.length,
  }
}

export async function mockSaveMember(
  values: Partial<MemberRecord>,
  editId?: number,
): Promise<MemberRecord> {
  await delay(220)
  if (editId) {
    const idx = membersRef.value.findIndex((m) => m.id === editId)
    if (idx !== -1) {
      const updated = { ...membersRef.value[idx], ...values }
      membersRef.value[idx] = updated
      return updated
    }
  }
  const nextId = Math.max(1000, ...membersRef.value.map((m) => m.id)) + 1
  const created: MemberRecord = {
    id: nextId,
    code: `CP-${nextId}`,
    name: values.name || '新入职成员',
    department: values.department || 'rd',
    role: values.role || 'member',
    status: values.status || 'active',
    phone: values.phone || '13800001234',
    email: values.email || `member${nextId}@cloudpulse.io`,
    idCard: values.idCard || '330106199605121234',
    salary: Number(values.salary ?? 20000),
    kpiRate: Number(values.kpiRate ?? 0.9),
    joinedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    remark: values.remark || '',
  }
  membersRef.value = [created, ...membersRef.value]
  return created
}

export async function mockBatchSaveMembers(rows: Partial<MemberRecord>[]): Promise<MemberRecord[]> {
  await delay(240)
  let maxId = Math.max(1000, ...membersRef.value.map((m) => m.id))
  const created: MemberRecord[] = rows.map((row) => {
    maxId += 1
    return {
      id: maxId,
      code: `CP-${maxId}`,
      name: row.name || '导入成员',
      department: row.department || 'rd',
      role: row.role || 'member',
      status: row.status || 'active',
      phone: row.phone || '13811112222',
      email: row.email || `import${maxId}@cloudpulse.io`,
      idCard: row.idCard || '330106199601011234',
      salary: Number(row.salary ?? 20000),
      kpiRate: 0.88,
      joinedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      remark: '通过 ProImport 批量导入创建',
    }
  })
  membersRef.value = [...created.reverse(), ...membersRef.value]
  return created
}

export async function mockDeleteMembers(ids: number[]): Promise<void> {
  await delay(180)
  const set = new Set(ids)
  membersRef.value = membersRef.value.filter((m) => !set.has(m.id))
}

export async function mockFetchOrders(params: Record<string, any>) {
  await delay(160)
  let list = [...ordersRef.value]
  if (params.status && params.status !== 'all') {
    list = list.filter((o) => o.status === params.status)
  }
  if (params.orderNo) {
    const q = String(params.orderNo).toLowerCase()
    list = list.filter(
      (o) => o.orderNo.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q),
    )
  }
  if (params.customerId) {
    list = list.filter((o) => o.customerId === Number(params.customerId))
  }
  if (params.region) {
    list = list.filter((o) => o.region === params.region)
  }
  const page = Number(params.page ?? 1)
  const pageSize = Number(params.pageSize ?? 8)
  const start = (page - 1) * pageSize
  return {
    list: list.slice(start, start + pageSize),
    total: list.length,
  }
}

export async function mockSaveOrder(
  values: Partial<OrderRecord>,
  editId?: number,
): Promise<OrderRecord> {
  await delay(200)
  if (editId) {
    const idx = ordersRef.value.findIndex((o) => o.id === editId)
    if (idx !== -1) {
      const updated = { ...ordersRef.value[idx], ...values }
      ordersRef.value[idx] = updated
      return updated
    }
  }
  const nextId = Math.max(5000, ...ordersRef.value.map((o) => o.id)) + 1
  const custIdx = Math.max(0, (Number(values.customerId ?? 2001) - 2001) % CUSTOMERS.length)
  const created: OrderRecord = {
    id: nextId,
    orderNo: `ORD-2026${String(nextId - 4000).padStart(4, '0')}`,
    customerId: Number(values.customerId ?? 2001),
    customerName: values.customerName || CUSTOMERS[custIdx],
    skuCode: values.skuCode || 'SKU-0001',
    skuName: values.skuName || '企业云底座旗舰版 (32C)',
    region: values.region || 'cn-east-1',
    status: values.status || 'pending',
    amount: Number(values.amount ?? 88000),
    paidRate: values.status === 'paid' ? 1 : 0.3,
    owner: values.owner || '苏婉清',
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    remark: values.remark || '',
  }
  ordersRef.value = [created, ...ordersRef.value]
  return created
}

const CUSTOMER_OPTIONS = CUSTOMERS.map((name, idx) => ({
  label: `${name} (CID-${2001 + idx})`,
  value: 2001 + idx,
}))

export async function mockFetchRemoteCustomers({
  keyword,
  page,
  pageSize,
}: {
  keyword: string
  page: number
  pageSize: number
}) {
  await delay(140)
  const q = keyword.trim().toLowerCase()
  const filtered = q
    ? CUSTOMER_OPTIONS.filter((c) => c.label.toLowerCase().includes(q))
    : CUSTOMER_OPTIONS
  const start = (page - 1) * pageSize
  return {
    list: filtered.slice(start, start + pageSize),
    total: filtered.length,
  }
}

export async function mockResolveCustomersByIds(values: Array<string | number>) {
  const set = new Set(values.map((v) => Number(v)))
  return CUSTOMER_OPTIONS.filter((c) => set.has(c.value))
}

const uploadedBlobUrls: string[] = []

export async function mockUploadFile(options: ProUploadRequestOptions): Promise<ProUploadResponse> {
  options.onProgress?.(40)
  await delay(180)
  options.onProgress?.(100)
  let url = `https://cdn.cloudpulse.io/files/${encodeURIComponent(options.file.name)}`
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    url = URL.createObjectURL(options.file)
    uploadedBlobUrls.push(url)
    if (uploadedBlobUrls.length > 20) {
      const old = uploadedBlobUrls.shift()
      if (old) URL.revokeObjectURL(old)
    }
  }
  return { url, name: options.file.name }
}
