import * as Vue from 'vue'
import * as ElementPlus from 'element-plus'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import * as ECharts from 'echarts'
import * as VebkUI from '@vebk/ui'
import * as VebkUtils from '@vebk/ui/utils'
import * as VebkCharts from '@vebk/charts'
import * as VebkScreen from '@vebk/screen'
import * as VebkScreenGeo from '@vebk/screen-geo'
import * as VebkScreenVideo from '@vebk/screen-video'
import * as VebkScreenDesigner from '@vebk/screen-designer'
import { compileSfcWithModules } from './sfc-compiler-core'
import type { CompiledSfcResult } from './sfc-compiler-core'

VebkCharts.setEChartsProvider(ECharts)

const SANDBOX_MODULES: Record<string, unknown> = {
  vue: Vue,
  'element-plus': ElementPlus,
  '@element-plus/icons-vue': ElementPlusIconsVue,
  '@vebk/ui': VebkUI,
  '@vebk/ui/utils': VebkUtils,
  '@vebk/charts': VebkCharts,
  '@vebk/screen': VebkScreen,
  '@vebk/screen-geo': VebkScreenGeo,
  '@vebk/screen-video': VebkScreenVideo,
  '@vebk/screen-designer': VebkScreenDesigner,
  echarts: ECharts,
}

export const SUPPORTED_SANDBOX_MODULES = Object.keys(SANDBOX_MODULES)
export type { CompiledSfcResult }

export function compilePlaygroundSfc(source: string): CompiledSfcResult {
  return compileSfcWithModules(source, SANDBOX_MODULES)
}
