import type { ComponentResolver } from 'unplugin-vue-components'

export interface VebkResolverOptions {
  /**
   * Import component styles automatically
   * @default 'css'
   */
  importStyle?: boolean | 'css' | 'sass'
  /**
   * Package name to resolve imports from
   * @default '@vebk/ui'
   */
  packageName?: string
  /**
   * Use ESM or CJS module path for side effects
   * @default false
   */
  ssr?: boolean
}

export const VEBK_COMPONENT_STYLE_MAP: Record<string, string> = {
  ProConfigProvider: 'pro-config-provider',
  ProDictTag: 'pro-dict-tag',
  ProActionBar: 'pro-action-bar',
  ProUpload: 'pro-upload',
  ProForm: 'pro-form',
  ProFormList: 'pro-form-list',
  SchemaForm: 'pro-form',
  ProSelect: 'pro-select',
  ProSearch: 'pro-search',
  ProFilterViews: 'pro-filter-views',
  ProPageLayout: 'pro-page-layout',
  ProSplitLayout: 'pro-split-layout',
  ProStepForm: 'pro-step-form',
  ProTabForm: 'pro-step-form',
  ProImport: 'pro-import',
  ProDescriptions: 'pro-descriptions',
  ProTable: 'pro-table',
  ProDialog: 'pro-dialog',
  ProDrawer: 'pro-drawer',
  ProTimeline: 'pro-timeline',
  ProDiff: 'pro-diff',
  ProQueryBuilder: 'pro-query-builder',
}

export const VEBK_COMPONENT_STYLE_DEPS: Record<string, string[]> = {
  'pro-form': ['pro-form-list', 'pro-select', 'pro-upload', 'pro-dict-tag'],
  'pro-form-list': ['pro-select', 'pro-upload', 'pro-dict-tag'],
  'pro-search': ['pro-select', 'pro-upload', 'pro-dict-tag'],
  'pro-step-form': ['pro-form'],
  'pro-dialog': ['pro-form'],
  'pro-drawer': ['pro-form'],
  'pro-import': ['pro-dialog'],
  'pro-descriptions': ['pro-dict-tag'],
  'pro-table': [
    'pro-search',
    'pro-filter-views',
    'pro-action-bar',
    'pro-dict-tag',
    'pro-select',
    'pro-upload',
  ],
}

function collectStyleNames(rootStyle: string): string[] {
  const visited = new Set<string>()
  const queue = [rootStyle]
  while (queue.length > 0) {
    const current = queue.shift()!
    if (visited.has(current)) continue
    visited.add(current)
    const deps = VEBK_COMPONENT_STYLE_DEPS[current]
    if (deps) {
      for (const dep of deps) {
        if (!visited.has(dep)) queue.push(dep)
      }
    }
  }
  return Array.from(visited)
}

function getSideEffects(
  styleName: string,
  options: Required<Pick<VebkResolverOptions, 'importStyle' | 'packageName' | 'ssr'>>,
): string[] | undefined {
  const { importStyle, packageName } = options
  if (!importStyle) return undefined

  const styleNames = collectStyleNames(styleName)
  if (importStyle === 'sass') {
    return [
      `${packageName}/theme/src/base.scss`,
      ...styleNames.map((name) => `${packageName}/theme/src/components/${name}.scss`),
    ]
  }

  return [
    `${packageName}/theme/base.css`,
    ...styleNames.map((name) => `${packageName}/theme/components/${name}.css`),
  ]
}

export function VebkResolver(options: VebkResolverOptions = {}): ComponentResolver {
  const resolvedOptions = {
    importStyle: options.importStyle ?? 'css',
    packageName: options.packageName ?? '@vebk/ui',
    ssr: options.ssr ?? false,
  }

  return {
    type: 'component',
    resolve(componentName: string) {
      const styleName = VEBK_COMPONENT_STYLE_MAP[componentName]
      if (!styleName) return undefined

      return {
        name: componentName,
        from: resolvedOptions.packageName,
        sideEffects: getSideEffects(styleName, resolvedOptions),
      }
    },
  }
}

export const VEBK_CHARTS_COMPONENTS = new Set(['ProStatCard', 'ProChart'])

export function VebkChartsResolver(
  options: Pick<VebkResolverOptions, 'importStyle' | 'packageName'> = {},
): ComponentResolver {
  const packageName = options.packageName ?? '@vebk/charts'
  const importStyle = options.importStyle ?? 'css'

  return {
    type: 'component',
    resolve(componentName: string) {
      if (!VEBK_CHARTS_COMPONENTS.has(componentName)) return undefined
      return {
        name: componentName,
        from: packageName,
        sideEffects: importStyle ? [`${packageName}/dist/index.css`] : undefined,
      }
    },
  }
}

export const VEBK_SCREEN_COMPONENTS = new Set([
  'ScreenContainer',
  'ScreenHeader',
  'ScreenGrid',
  'ScreenPanel',
  'ScreenNumberFlip',
  'ScreenMetricCard',
  'ScreenScrollBoard',
  'ScreenRankBar',
  'ScreenChartCard',
  'ScreenMapStage',
  'ScreenVideoWall',
  'ScreenDecoration',
  'ScreenRenderer',
  'ScreenCarousel',
  'ScreenTabStage',
])

const VEBK_SCREEN_CHART_DEPENDENT = new Set([
  'ScreenChartCard',
  'ScreenRenderer',
  'ScreenCarousel',
  'ScreenTabStage',
])

export function VebkScreenResolver(
  options: Pick<VebkResolverOptions, 'importStyle' | 'packageName'> & { chartsPackageName?: string } = {},
): ComponentResolver {
  const packageName = options.packageName ?? '@vebk/screen'
  const chartsPackageName = options.chartsPackageName ?? '@vebk/charts'
  const importStyle = options.importStyle ?? 'css'

  return {
    type: 'component',
    resolve(componentName: string) {
      if (!VEBK_SCREEN_COMPONENTS.has(componentName)) return undefined
      const sideEffects = importStyle
        ? VEBK_SCREEN_CHART_DEPENDENT.has(componentName)
          ? [`${chartsPackageName}/dist/index.css`, `${packageName}/dist/index.css`]
          : [`${packageName}/dist/index.css`]
        : undefined
      return {
        name: componentName,
        from: packageName,
        sideEffects,
      }
    },
  }
}

export default VebkResolver
