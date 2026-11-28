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
}

function getSideEffects(
  styleName: string,
  options: Required<Pick<VebkResolverOptions, 'importStyle' | 'packageName' | 'ssr'>>,
): string[] | undefined {
  const { importStyle, packageName } = options
  if (!importStyle) return undefined

  if (importStyle === 'sass') {
    return [
      `${packageName}/theme/src/base.scss`,
      `${packageName}/theme/src/components/${styleName}.scss`,
    ]
  }

  return [
    `${packageName}/theme/base.css`,
    `${packageName}/theme/components/${styleName}.css`,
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

export default VebkResolver
