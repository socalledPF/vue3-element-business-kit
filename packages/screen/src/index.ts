import type { App, Plugin } from 'vue'
import type { EChartsLikeModule } from '@vebk/charts'
import { setEChartsProvider } from '@vebk/charts'
import {
  ScreenChartCard,
  ScreenContainer,
  ScreenDecoration,
  ScreenGrid,
  ScreenHeader,
  ScreenMapStage,
  ScreenMetricCard,
  ScreenNumberFlip,
  ScreenPanel,
  ScreenRankBar,
  ScreenScrollBoard,
  ScreenVideoWall,
} from './components'
import { ScreenRenderer } from './schema'
import { version } from './version'

export * from './runtime'
export * from './components'
export * from './schema'
export { version }

export interface VebkScreenInstallOptions {
  echarts?: EChartsLikeModule
}

const components: Plugin[] = [
  ScreenContainer,
  ScreenHeader,
  ScreenGrid,
  ScreenPanel,
  ScreenNumberFlip,
  ScreenMetricCard,
  ScreenScrollBoard,
  ScreenRankBar,
  ScreenChartCard,
  ScreenMapStage,
  ScreenVideoWall,
  ScreenDecoration,
  ScreenRenderer,
]

const installedApps = new WeakSet<App>()

export function install(app: App, options?: VebkScreenInstallOptions): void {
  if (options?.echarts) {
    setEChartsProvider(options.echarts)
  }
  if (installedApps.has(app)) return
  installedApps.add(app)

  components.forEach((comp) => app.use(comp))
}

const VebkScreen = {
  version,
  install,
}

export default VebkScreen
