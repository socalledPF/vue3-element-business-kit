import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { registerUnauthorizedHandler } from '@/api/http'
import AdminLayout from '@/layouts/AdminLayout.vue'
import ParentView from '@/layouts/ParentView.vue'
import { resolveViewComponent } from '@/router/viewRegistry'
import { useAuthStore } from '@/stores/auth'
import type { RouterVo } from '@/types/api'

const STATIC_ROUTES: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/LoginView.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/screen',
    name: 'CommandCenter',
    component: () => import('@/views/screen/CommandCenterView.vue'),
    meta: { title: '智能运维指挥大屏', fullscreen: true },
  },
  {
    path: '/screen-studio',
    name: 'ScreenStudio',
    component: () => import('@/views/screen/ScreenStudioView.vue'),
    meta: { title: '大屏可视化设计器', fullscreen: true },
  },
  {
    path: '/',
    name: 'RootLayout',
    component: AdminLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/DashboardView.vue'),
        meta: { title: '运维总览', icon: 'dashboard' },
      },
      {
        path: 'profile',
        name: 'UserProfile',
        component: () => import('@/views/profile/ProfileView.vue'),
        meta: { title: '个人中心', icon: 'user', hidden: true },
      },
    ],
  },
]

const registeredDynamicRouteNames = new Set<string>()
let dynamicRoutesMounted = false

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: STATIC_ROUTES,
})

function joinRoutePath(parentPath: string, childPath: string): string {
  if (childPath.startsWith('/')) return childPath
  const base = parentPath.endsWith('/') ? parentPath.slice(0, -1) : parentPath
  return `${base}/${childPath}`.replace(/\/+/g, '/')
}

function buildRouteName(prefix: string, fullPath: string, rawName?: string): string {
  const sanitized = (rawName || fullPath).replace(/[^a-zA-Z0-9_-]/g, '_')
  return `${prefix}_${sanitized}`
}

function transformBackendRoute(item: RouterVo, parentPath = ''): RouteRecordRaw {
  const fullPath = parentPath ? joinRoutePath(parentPath, item.path) : item.path
  const isTopLevel = parentPath === ''
  const routePath = isTopLevel
    ? item.path.startsWith('/')
      ? item.path
      : `/${item.path}`
    : item.path.replace(/^\/+/, '')

  const meta = {
    title: item.meta?.title || item.name || item.path,
    icon: item.meta?.icon || '',
    noCache: Boolean(item.meta?.noCache),
    link: item.meta?.link ?? null,
    hidden: Boolean(item.hidden),
  }

  if (item.component === 'Layout') {
    const children = (item.children ?? []).map((child) => transformBackendRoute(child, fullPath))
    const firstChildPath = children.length > 0 ? joinRoutePath(fullPath, children[0].path) : '/dashboard'
    return {
      path: routePath,
      name: buildRouteName('layout', fullPath, item.name),
      component: AdminLayout,
      redirect: item.redirect && item.redirect !== 'noRedirect' ? item.redirect : firstChildPath,
      meta,
      children,
    }
  }

  if (item.component === 'ParentView') {
    const children = (item.children ?? []).map((child) => transformBackendRoute(child, fullPath))
    const firstChildPath = children.length > 0 ? joinRoutePath(fullPath, children[0].path) : '/dashboard'
    return {
      path: routePath,
      name: buildRouteName('group', fullPath, item.name),
      component: ParentView,
      redirect: item.redirect && item.redirect !== 'noRedirect' ? item.redirect : firstChildPath,
      meta,
      children,
    }
  }

  return {
    path: routePath,
    name: buildRouteName('view', fullPath, item.name),
    component: resolveViewComponent(item.component),
    meta,
  }
}

export function clearDynamicRoutes(): void {
  for (const name of registeredDynamicRouteNames) {
    if (router.hasRoute(name)) {
      router.removeRoute(name)
    }
  }
  registeredDynamicRouteNames.clear()
  dynamicRoutesMounted = false
}

export function mountDynamicRoutes(backendRouters: RouterVo[]): void {
  clearDynamicRoutes()

  for (const item of backendRouters) {
    const record = transformBackendRoute(item)
    const routeName = String(record.name)
    router.addRoute(record)
    registeredDynamicRouteNames.add(routeName)
  }

  const fallbackName = 'DynamicNotFoundFallback'
  router.addRoute({
    path: '/:pathMatch(.*)*',
    name: fallbackName,
    redirect: '/dashboard',
  })
  registeredDynamicRouteNames.add(fallbackName)
  dynamicRoutesMounted = true
}

registerUnauthorizedHandler(() => {
  const authStore = useAuthStore()
  authStore.clearSession()
  clearDynamicRoutes()
  const current = router.currentRoute.value
  if (current.path !== '/login') {
    const redirect = current.fullPath && current.fullPath !== '/login' ? current.fullPath : '/dashboard'
    void router.replace({ path: '/login', query: { redirect } })
  }
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  const isPublic = Boolean(to.meta?.public)

  if (!authStore.isAuthenticated) {
    if (isPublic) return true
    const redirect = to.fullPath && to.fullPath !== '/login' ? to.fullPath : '/dashboard'
    return { path: '/login', query: { redirect } }
  }

  if (to.path === '/login') {
    const redirect = typeof to.query.redirect === 'string' && to.query.redirect ? to.query.redirect : '/dashboard'
    return redirect
  }

  if (!authStore.sessionLoaded || !dynamicRoutesMounted) {
    try {
      const backendRouters = await authStore.loadSession()
      mountDynamicRoutes(backendRouters)
      return { path: to.fullPath, replace: true }
    } catch {
      authStore.clearSession()
      clearDynamicRoutes()
      return { path: '/login', query: { redirect: to.fullPath } }
    }
  }

  return true
})

router.afterEach((to) => {
  const appTitle = import.meta.env.VITE_APP_TITLE || 'VendingOps 智能货柜运维平台'
  const pageTitle = typeof to.meta?.title === 'string' ? to.meta.title : ''
  document.title = pageTitle ? `${pageTitle} - ${appTitle}` : appTitle
})
