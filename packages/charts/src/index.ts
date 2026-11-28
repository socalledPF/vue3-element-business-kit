import type { App } from 'vue'
import { ProChart, setEChartsProvider } from './chart'
import type { EChartsLikeModule } from './chart'
import { ProStatCard } from './stat-card'
import { version } from './version'

export * from './stat-card'
export * from './chart'
export { version }

export interface VebkChartsInstallOptions {
  echarts?: EChartsLikeModule
}

const installedApps = new WeakSet<App>()

export function install(app: App, options?: VebkChartsInstallOptions): void {
  if (options?.echarts) {
    setEChartsProvider(options.echarts)
  }
  if (installedApps.has(app)) return
  installedApps.add(app)

  app.use(ProStatCard)
  app.use(ProChart)
}

const VebkCharts = {
  version,
  install,
}

export default VebkCharts
