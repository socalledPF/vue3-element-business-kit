import { describe, expect, it } from 'vitest'
import {
  filterBackendRouters,
  isDisabledBackendRoute,
  listRegisteredViewPaths,
  resolveViewComponent,
} from '@/router/viewRegistry'
import type { RouterVo } from '@/types/api'

const SEEDED_BACKEND_COMPONENTS = [
  'vending/cabinet/index',
  'vending/photo/index',
  'vending/recognition/index',
  'vending/inspector/index',
  'system/user/index',
  'system/role/index',
  'system/menu/index',
  'system/dept/index',
  'system/post/index',
  'system/dict/index',
  'system/config/index',
  'system/notice/index',
  'monitor/online/index',
  'monitor/job/index',
  'monitor/server/index',
  'monitor/cache/index',
  'monitor/operlog/index',
  'monitor/logininfor/index',
  'monitor/cache/list',
] as const

describe('viewRegistry', () => {
  it('resolves all 19 seeded backend RouterVo.component strings to real lazy view loaders', () => {
    const registeredPaths = listRegisteredViewPaths()

    expect(SEEDED_BACKEND_COMPONENTS).toHaveLength(19)
    for (const componentPath of SEEDED_BACKEND_COMPONENTS) {
      const resolved = resolveViewComponent(componentPath)
      expect(typeof resolved, `expected lazy loader function for ${componentPath}`).toBe('function')
      expect(registeredPaths).toContain(componentPath)
    }
  })

  it('normalizes leading slashes, .vue suffix, and directory shorthand', () => {
    expect(typeof resolveViewComponent('/vending/cabinet/index')).toBe('function')
    expect(typeof resolveViewComponent('vending/cabinet/index.vue')).toBe('function')
    expect(typeof resolveViewComponent('vending/cabinet')).toBe('function')
  })

  it('returns the PendingModuleView fallback component for unregistered or empty paths', () => {
    const missing = resolveViewComponent('unknown/module/index')
    const empty = resolveViewComponent('')

    expect(typeof missing).toBe('object')
    expect((missing as { name?: string }).name).toBe('PendingModuleView')
    expect(typeof empty).toBe('object')
    expect((empty as { name?: string }).name).toBe('PendingModuleView')
  })

  it('identifies monitor/druid/index and /tool/* routes as disabled', () => {
    expect(
      isDisabledBackendRoute({
        path: 'druid',
        hidden: false,
        component: 'monitor/druid/index',
      }),
    ).toBe(true)

    expect(
      isDisabledBackendRoute({
        path: '/tool',
        hidden: false,
        component: 'Layout',
      }),
    ).toBe(true)

    expect(
      isDisabledBackendRoute({
        path: '/tool/gen',
        hidden: false,
        component: 'tool/gen/index',
      }),
    ).toBe(true)

    expect(
      isDisabledBackendRoute({
        path: 'server',
        hidden: false,
        component: 'monitor/server/index',
      }),
    ).toBe(false)
  })

  it('filters out monitor/druid/index and /tool/* trees while keeping active routes', () => {
    const backendRouters: RouterVo[] = [
      {
        name: 'Vending',
        path: '/vending',
        hidden: false,
        component: 'Layout',
        children: [
          {
            name: 'Cabinet',
            path: 'cabinet',
            hidden: false,
            component: 'vending/cabinet/index',
          },
        ],
      },
      {
        name: 'Monitor',
        path: '/monitor',
        hidden: false,
        component: 'Layout',
        children: [
          {
            name: 'Online',
            path: 'online',
            hidden: false,
            component: 'monitor/online/index',
          },
          {
            name: 'Druid',
            path: 'druid',
            hidden: false,
            component: 'monitor/druid/index',
          },
          {
            name: 'CacheList',
            path: 'cacheList',
            hidden: false,
            component: 'monitor/cache/list',
          },
        ],
      },
      {
        name: 'Tool',
        path: '/tool',
        hidden: false,
        component: 'Layout',
        children: [
          {
            name: 'Build',
            path: 'build',
            hidden: false,
            component: 'tool/build/index',
          },
          {
            name: 'Gen',
            path: 'gen',
            hidden: false,
            component: 'tool/gen/index',
          },
          {
            name: 'Swagger',
            path: 'swagger',
            hidden: false,
            component: 'tool/swagger/index',
          },
        ],
      },
      {
        name: 'EmptyToolsGroup',
        path: '/legacy-tools',
        hidden: false,
        component: 'ParentView',
        children: [
          {
            name: 'HiddenGen',
            path: 'gen',
            hidden: false,
            component: 'tool/gen/index',
          },
        ],
      },
    ]

    const filtered = filterBackendRouters(backendRouters)
    expect(filtered.map((item) => item.path)).toEqual(['/vending', '/monitor'])

    const monitorChildren = filtered.find((item) => item.path === '/monitor')?.children ?? []
    expect(monitorChildren.map((child) => child.component)).toEqual([
      'monitor/online/index',
      'monitor/cache/list',
    ])
  })
})
