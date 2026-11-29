import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { ElMessage } from 'element-plus'
import AdminLayout from '../layout/AdminLayout.vue'
import { checkPermission, isAuthenticated, recordVisitedTab } from '../store/auth'

export interface AppRouteMeta {
  title: string
  group?: string
  icon?: string
  permission?: string
  public?: boolean
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: '登录控制台', public: true },
  },
  {
    path: '/screen',
    name: 'BigScreen',
    component: () => import('../views/BigScreenView.vue'),
    meta: { title: '实时指挥大屏', permission: 'screen:view' },
  },
  {
    path: '/',
    component: AdminLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('../views/DashboardView.vue'),
        meta: { title: '经营工作台', group: '概览', icon: 'DataBoard', permission: 'dashboard:view' },
      },
      {
        path: 'org/members',
        name: 'OrgMembers',
        component: () => import('../views/OrgMembersView.vue'),
        meta: { title: '组织与员工', group: '组织与人力', icon: 'User', permission: 'member:view' },
      },
      {
        path: 'commerce/orders',
        name: 'OrdersLedger',
        component: () => import('../views/OrdersLedgerView.vue'),
        meta: { title: '订单与万级流水', group: '商业运营', icon: 'Tickets', permission: 'order:view' },
      },
      {
        path: 'workflow/projects',
        name: 'ProjectWorkflow',
        component: () => import('../views/ProjectWorkflowView.vue'),
        meta: { title: '项目立项与配置', group: '审批与配置', icon: 'EditPen', permission: 'workflow:view' },
      },
      {
        path: 'system/access',
        name: 'SystemAccess',
        component: () => import('../views/SystemAccessView.vue'),
        meta: { title: '权限与数据字典', group: '系统管理', icon: 'Setting', permission: 'system:view' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard',
  },
]

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

router.beforeEach((to) => {
  const isPublic = Boolean(to.meta?.public)
  if (!isAuthenticated.value && !isPublic) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (isAuthenticated.value && to.path === '/login') {
    return { path: '/dashboard' }
  }
  const requiredPerm = to.meta?.permission as string | undefined
  if (requiredPerm && !checkPermission(requiredPerm)) {
    ElMessage.warning('当前角色暂无该页面访问权限，已返回工作台')
    if (to.path !== '/dashboard') {
      return { path: '/dashboard' }
    }
  }
  return true
})

router.afterEach((to) => {
  const title = to.meta?.title as string | undefined
  if (title) {
    document.title = `${title} — CloudPulse Console`
    recordVisitedTab(to.path, title)
  }
})
