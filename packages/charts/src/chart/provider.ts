import type { EChartsLikeModule } from './types'

let globalEChartsProvider: EChartsLikeModule | null = null

export function setEChartsProvider(echartsModule: EChartsLikeModule | null): void {
  globalEChartsProvider = echartsModule
}

export function getEChartsProvider(): EChartsLikeModule | null {
  return globalEChartsProvider
}
