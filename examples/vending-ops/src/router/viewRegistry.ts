import { defineComponent, h } from 'vue'
import type { Component } from 'vue'
import type { RouterVo } from '@/types/api'

type ViewLoader = () => Promise<{ default: Component }>

const viewModules = import.meta.glob('../views/**/*.vue') as Record<string, ViewLoader>

const DISABLED_COMPONENTS = new Set<string>(['monitor/druid/index'])

function normalizeComponentPath(component?: string): string {
  if (!component) return ''
  return component.trim().replace(/^\/+/, '').replace(/\.vue$/i, '')
}

/**
 * Filters out prod-disabled backend menu entries (Druid SQL monitor & `/tool/*` codegen).
 */
export function isDisabledBackendRoute(item: RouterVo): boolean {
  const path = (item.path || '').trim()
  const comp = normalizeComponentPath(item.component)

  if (path === '/tool' || path.startsWith('/tool/') || path === 'tool' || path === 'druid') {
    return true
  }
  if (DISABLED_COMPONENTS.has(comp) || comp.startsWith('tool/')) {
    return true
  }
  return false
}

export function filterBackendRouters(items: RouterVo[]): RouterVo[] {
  const filtered: RouterVo[] = []

  for (const item of items) {
    if (isDisabledBackendRoute(item)) continue

    if (Array.isArray(item.children)) {
      const nextChildren = filterBackendRouters(item.children)
      const isContainer = item.component === 'Layout' || item.component === 'ParentView'
      if (isContainer && nextChildren.length === 0) {
        continue
      }
      filtered.push({
        ...item,
        children: nextChildren,
      })
      continue
    }

    filtered.push({ ...item })
  }

  return filtered
}

function createMissingViewFallback(componentPath: string): Component {
  return defineComponent({
    name: 'PendingModuleView',
    setup() {
      return () =>
        h(
          'div',
          {
            style: {
              padding: '32px',
              borderRadius: '10px',
              border: '1px dashed var(--vo-border)',
              backgroundColor: 'var(--vo-surface-bg)',
              color: 'var(--vo-ink-secondary)',
            },
          },
          [
            h(
              'h3',
              { style: { margin: '0 0 8px', color: 'var(--vo-ink)', fontSize: '16px' } },
              '页面模块尚未注册',
            ),
            h(
              'p',
              { style: { margin: 0, fontSize: '13px' } },
              `未在视图注册表中找到组件: ${componentPath || '(unknown)'}`,
            ),
          ],
        )
    },
  })
}

export function resolveViewComponent(componentPath?: string): ViewLoader | Component {
  const normalized = normalizeComponentPath(componentPath)
  if (!normalized) {
    return createMissingViewFallback('(empty)')
  }

  const exactKey = `../views/${normalized}.vue`
  if (viewModules[exactKey]) {
    return viewModules[exactKey]
  }

  const indexKey = `../views/${normalized}/index.vue`
  if (viewModules[indexKey]) {
    return viewModules[indexKey]
  }

  return createMissingViewFallback(normalized)
}

export function listRegisteredViewPaths(): string[] {
  return Object.keys(viewModules).map((key) =>
    key.replace(/^\.\.\/views\//, '').replace(/\.vue$/, ''),
  )
}
