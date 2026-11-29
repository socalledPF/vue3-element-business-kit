import { computed, reactive, ref } from 'vue'

export type RoleKey = 'admin' | 'ops' | 'auditor'

export interface RoleMeta {
  key: RoleKey
  name: string
  userName: string
  userTitle: string
  avatarText: string
  description: string
}

export interface PermissionDef {
  code: string
  label: string
  module: string
  description: string
}

export interface VisitedTab {
  path: string
  title: string
  affix?: boolean
}

export const PERMISSION_CATALOG: PermissionDef[] = [
  { code: 'dashboard:view', label: '工作台查看', module: '工作台', description: '查看经营总览与待办统计' },
  { code: 'member:view', label: '员工查看', module: '组织与人力', description: '查看组织架构与员工花名册' },
  { code: 'member:create', label: '员工新增', module: '组织与人力', description: '新增企业成员与入职建档' },
  { code: 'member:edit', label: '员工编辑', module: '组织与人力', description: '行内编辑与弹窗修改员工档案' },
  { code: 'member:delete', label: '员工删除', module: '组织与人力', description: '单个删除与批量移除成员' },
  { code: 'member:export', label: '数据导出', module: '组织与人力', description: '导出脱敏后的员工花名册 CSV' },
  { code: 'member:import', label: '批量导入', module: '组织与人力', description: '通过 CSV 向导批量导入员工' },
  { code: 'order:view', label: '订单与流水查看', module: '商业运营', description: '查看订阅订单与万级财务对账流水' },
  { code: 'order:edit', label: '订单管理', module: '商业运营', description: '创建/更新订阅订单与核销状态' },
  { code: 'workflow:view', label: '立项审批查看', module: '审批与配置', description: '查看项目立项向导与多页租户配置' },
  { code: 'workflow:submit', label: '立项提报', module: '审批与配置', description: '提交项目立项与租户安全策略' },
  { code: 'system:view', label: '系统中心查看', module: '系统管理', description: '查看角色权限矩阵与业务字典' },
  { code: 'system:manage', label: '权限与字典维护', module: '系统管理', description: '修改角色权限点与实时刷新全局字典' },
  { code: 'screen:view', label: '指挥大屏进入', module: '监控大屏', description: '进入全屏 BI / 7x24 运维监控大屏' },
]

export const ROLE_LIST: RoleMeta[] = [
  {
    key: 'admin',
    name: '超级管理员',
    userName: '林致远',
    userTitle: '平台架构负责人',
    avatarText: '林',
    description: '拥有全部菜单、增删改查、批量导入导出、系统权限配置与大屏权限',
  },
  {
    key: 'ops',
    name: '运营主管',
    userName: '苏婉清',
    userTitle: '商业运营主管',
    avatarText: '苏',
    description: '支持业务查询、新增编辑与导出，禁止删除员工与修改系统权限',
  },
  {
    key: 'auditor',
    name: '审计专员',
    userName: '周明澈',
    userTitle: '内控合规专员',
    avatarText: '周',
    description: '全站只读视角，可用于观察 v-permission 与操作栏自动隐藏效果',
  },
]

const DEFAULT_ROLE_PERMS: Record<RoleKey, string[]> = {
  admin: PERMISSION_CATALOG.map((p) => p.code),
  ops: [
    'dashboard:view',
    'member:view',
    'member:create',
    'member:edit',
    'member:export',
    'order:view',
    'order:edit',
    'workflow:view',
    'workflow:submit',
    'screen:view',
  ],
  auditor: [
    'dashboard:view',
    'member:view',
    'order:view',
    'workflow:view',
    'system:view',
    'screen:view',
  ],
}

const AUTH_STORAGE_KEY = 'cloudpulse:auth-role'
const PERM_STORAGE_KEY = 'cloudpulse:role-perms'
const LANG_STORAGE_KEY = 'cloudpulse:lang'

function loadStoredPerms(): Record<RoleKey, string[]> {
  try {
    const raw = window.localStorage.getItem(PERM_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<RoleKey, string[]>>
      return {
        admin: Array.isArray(parsed.admin) ? parsed.admin : [...DEFAULT_ROLE_PERMS.admin],
        ops: Array.isArray(parsed.ops) ? parsed.ops : [...DEFAULT_ROLE_PERMS.ops],
        auditor: Array.isArray(parsed.auditor) ? parsed.auditor : [...DEFAULT_ROLE_PERMS.auditor],
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    admin: [...DEFAULT_ROLE_PERMS.admin],
    ops: [...DEFAULT_ROLE_PERMS.ops],
    auditor: [...DEFAULT_ROLE_PERMS.auditor],
  }
}

const storedRole = (() => {
  try {
    const val = window.sessionStorage.getItem(AUTH_STORAGE_KEY)
    if (val === 'admin' || val === 'ops' || val === 'auditor') return val
  } catch {
    // ignore
  }
  return null
})()

const storedLang = (() => {
  try {
    const val = window.localStorage.getItem(LANG_STORAGE_KEY)
    if (val === 'zh-cn' || val === 'en') return val
  } catch {
    // ignore
  }
  return 'zh-cn' as const
})()

export const isAuthenticated = ref<boolean>(storedRole !== null)
export const currentRole = ref<RoleKey>(storedRole ?? 'admin')
export const currentLang = ref<'zh-cn' | 'en'>(storedLang)
export const rolePermissions = reactive<Record<RoleKey, string[]>>(loadStoredPerms())
export const visitedTabs = ref<VisitedTab[]>([
  { path: '/dashboard', title: '经营工作台', affix: true },
])

export const currentRoleMeta = computed<RoleMeta>(
  () => ROLE_LIST.find((r) => r.key === currentRole.value) ?? ROLE_LIST[0],
)

export const activePermissionList = computed<string[]>(
  () => rolePermissions[currentRole.value] ?? [],
)

export function checkPermission(code: string | string[], mode: 'some' | 'every' = 'some'): boolean {
  const allowed = activePermissionList.value
  const list = Array.isArray(code) ? code : [code]
  if (!list.length) return true
  return mode === 'every'
    ? list.every((c) => allowed.includes(c))
    : list.some((c) => allowed.includes(c))
}

export function loginAs(role: RoleKey): void {
  currentRole.value = role
  isAuthenticated.value = true
  try {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, role)
  } catch {
    // ignore
  }
}

export function switchRole(role: RoleKey): void {
  currentRole.value = role
  try {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, role)
  } catch {
    // ignore
  }
}

export function logout(): void {
  isAuthenticated.value = false
  visitedTabs.value = [{ path: '/dashboard', title: '经营工作台', affix: true }]
  try {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function setLang(lang: 'zh-cn' | 'en'): void {
  currentLang.value = lang
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang)
  } catch {
    // ignore
  }
}

export function setRolePermissions(role: RoleKey, perms: string[]): void {
  rolePermissions[role] = Array.from(new Set(perms))
  try {
    window.localStorage.setItem(PERM_STORAGE_KEY, JSON.stringify(rolePermissions))
  } catch {
    // ignore
  }
}

export function resetRolePermissions(): void {
  rolePermissions.admin = [...DEFAULT_ROLE_PERMS.admin]
  rolePermissions.ops = [...DEFAULT_ROLE_PERMS.ops]
  rolePermissions.auditor = [...DEFAULT_ROLE_PERMS.auditor]
  try {
    window.localStorage.removeItem(PERM_STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function recordVisitedTab(path: string, title: string): void {
  if (!path || path === '/login' || path === '/screen') return
  if (visitedTabs.value.some((t) => t.path === path)) return
  visitedTabs.value.push({ path, title, affix: path === '/dashboard' })
}

export function closeVisitedTab(path: string): string | null {
  const idx = visitedTabs.value.findIndex((t) => t.path === path)
  if (idx === -1 || visitedTabs.value[idx].affix) return null
  visitedTabs.value.splice(idx, 1)
  const fallback = visitedTabs.value[Math.max(0, idx - 1)]
  return fallback?.path ?? '/dashboard'
}

export function closeOtherVisitedTabs(keepPath: string): void {
  visitedTabs.value = visitedTabs.value.filter((t) => t.affix || t.path === keepPath)
}
