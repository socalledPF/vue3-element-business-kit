import type { App, Plugin } from 'vue'
import { computed } from 'vue'
import {
  ProActionBar,
  ProConfigProvider,
  ProDescriptions,
  ProDialog,
  ProDictTag,
  ProDiff,
  ProDrawer,
  ProFilterViews,
  ProForm,
  ProFormList,
  ProImport,
  ProPageLayout,
  ProQueryBuilder,
  ProSearch,
  ProSelect,
  ProSplitLayout,
  ProStepForm,
  ProTabForm,
  ProTable,
  ProTimeline,
  ProUpload,
  SchemaForm,
  vPermission,
} from '@vebk/components'
import type { VebkGlobalConfigInput } from '@vebk/hooks'
import {
  DEFAULT_GLOBAL_CONFIG,
  mergeGlobalConfig,
  VEBK_CONFIG_CONTEXT_KEY,
} from '@vebk/hooks'
import { setInstalledAppContext } from '@vebk/utils'
import { version } from './version'

export * from '@vebk/components'
export * from '@vebk/hooks'
export * from '@vebk/locale'
export * from '@vebk/utils'
export { version }

export interface VebkInstallOptions {
  globalConfig?: VebkGlobalConfigInput
}

const components: Plugin[] = [
  ProConfigProvider,
  ProDictTag,
  ProActionBar,
  ProUpload,
  ProForm,
  ProFormList,
  ProSelect,
  ProSearch,
  ProFilterViews,
  ProPageLayout,
  ProSplitLayout,
  ProStepForm,
  ProTabForm,
  ProImport,
  ProDescriptions,
  ProTable,
  ProDialog,
  ProDrawer,
  ProTimeline,
  ProDiff,
  ProQueryBuilder,
]

const installedApps = new WeakSet<App>()

export function install(app: App, options?: VebkInstallOptions): void {
  if (typeof window !== 'undefined') {
    setInstalledAppContext(app._context)
  }
  if (options?.globalConfig) {
    const appConfig = computed(() =>
      mergeGlobalConfig(DEFAULT_GLOBAL_CONFIG, options.globalConfig),
    )
    app.provide(VEBK_CONFIG_CONTEXT_KEY, appConfig)
  }
  if (installedApps.has(app)) return
  installedApps.add(app)

  components.forEach((comp) => app.use(comp))
  app.component('SchemaForm', SchemaForm)
  app.directive('permission', vPermission)
}

const VebkUI = {
  version,
  install,
}

export default VebkUI
