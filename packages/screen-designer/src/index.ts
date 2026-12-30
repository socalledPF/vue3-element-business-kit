import type { App, Plugin } from 'vue'
import ScreenDesignerSfc from './components/ScreenDesigner.vue'
import { version } from './version'

export type SFCWithInstall<T> = T & Plugin

const ScreenDesigner = ScreenDesignerSfc as SFCWithInstall<typeof ScreenDesignerSfc>
ScreenDesigner.install = (app: App) => {
  app.component(ScreenDesigner.name || 'ScreenDesigner', ScreenDesigner)
}

export { ScreenDesigner, version }
export * from './types'
export * from './geometry'
export * from './schema-protocol'
export * from './sfc-codegen'
export * from './theme-studio'
export * from './use-screen-designer'

const installedApps = new WeakSet<App>()

export function install(app: App): void {
  if (installedApps.has(app)) return
  installedApps.add(app)
  app.use(ScreenDesigner)
}

const VebkScreenDesigner = {
  version,
  install,
}

export default VebkScreenDesigner
