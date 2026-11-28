import { describe, expect, it } from 'vitest'
import { createApp, defineComponent } from 'vue'
import VebkUI, * as UIExports from '@vebk/ui'
import VebkCharts, * as ChartsExports from '@vebk/charts'
import { VebkChartsResolver, VebkResolver } from '@vebk/ui/resolver'

const FROZEN_UI_COMPONENTS = [
  'ProConfigProvider',
  'ProDictTag',
  'ProActionBar',
  'ProUpload',
  'ProForm',
  'ProFormList',
  'ProSelect',
  'ProSearch',
  'ProFilterViews',
  'ProPageLayout',
  'ProSplitLayout',
  'ProStepForm',
  'ProTabForm',
  'ProImport',
  'ProDescriptions',
  'ProTable',
  'ProDialog',
  'ProDrawer',
  'SchemaForm',
] as const

const FROZEN_UI_HOOKS = [
  'useRequest',
  'useTable',
  'useDict',
  'usePermission',
  'useModal',
  'useFormDraft',
  'useTheme',
  'useLocale',
  'useNamespace',
  'useGlobalConfig',
  'useProDialog',
  'useProDrawer',
] as const

const FROZEN_UI_UTILS = [
  'applyTheme',
  'mixHexColor',
  'VEBK_THEME_PRESETS',
  'formatMoney',
  'formatPercent',
  'formatDate',
  'desensitizeValue',
  'parseCsvContent',
  'buildCsvContent',
  'downloadCsv',
  'copyToClipboard',
  'openProDialog',
  'openProDrawer',
  'vPermission',
  'zhCn',
  'en',
  'createLocale',
] as const

const FROZEN_CHARTS_EXPORTS = [
  'ProStatCard',
  'ProChart',
  'setEChartsProvider',
  'getEChartsProvider',
  'install',
  'version',
] as const

describe('v1.0.0 GA public API contract freeze', () => {
  it('exposes consistent v1.0.0 plugin contract for @vebk/ui and @vebk/charts', () => {
    expect(VebkUI.version).toBe('1.0.0')
    expect(UIExports.version).toBe('1.0.0')
    expect(typeof VebkUI.install).toBe('function')

    expect(VebkCharts.version).toBe('1.0.0')
    expect(ChartsExports.version).toBe('1.0.0')
    expect(typeof VebkCharts.install).toBe('function')

    const app = createApp(defineComponent({ template: '<div />' }))
    app.use(VebkUI)
    app.use(VebkCharts)

    for (const compName of FROZEN_UI_COMPONENTS) {
      expect(app.component(compName), `${compName} must be globally registered`).toBeTruthy()
    }
    expect(app.component('ProStatCard')).toBeTruthy()
    expect(app.component('ProChart')).toBeTruthy()
    expect(app.directive('permission')).toBeTruthy()
  })

  it('freezes all documented @vebk/ui components, hooks, utils, and resolvers', () => {
    const uiMap = UIExports as Record<string, any>
    for (const name of FROZEN_UI_COMPONENTS) {
      expect(uiMap[name], `Missing component export: ${name}`).toBeDefined()
      expect(typeof uiMap[name].install).toBe('function')
      if (name !== 'SchemaForm') {
        expect(uiMap[name].name).toBe(name)
      }
    }

    for (const hook of FROZEN_UI_HOOKS) {
      expect(typeof uiMap[hook], `Missing hook export: ${hook}`).toBe('function')
    }

    for (const util of FROZEN_UI_UTILS) {
      expect(uiMap[util], `Missing util/directive/locale export: ${util}`).toBeDefined()
    }

    const chartsMap = ChartsExports as Record<string, any>
    for (const key of FROZEN_CHARTS_EXPORTS) {
      expect(chartsMap[key], `Missing @vebk/charts export: ${key}`).toBeDefined()
    }
    expect(ChartsExports.ProStatCard.name).toBe('ProStatCard')
    expect(ChartsExports.ProChart.name).toBe('ProChart')

    // Every non-alias component resolves through VebkResolver or VebkChartsResolver
    const uiResolver = VebkResolver()
    const resolveUI = typeof uiResolver === 'function' ? uiResolver : uiResolver.resolve
    for (const compName of FROZEN_UI_COMPONENTS) {
      expect(resolveUI(compName), `VebkResolver must resolve ${compName}`).toBeTruthy()
    }

    const chartsResolver = VebkChartsResolver()
    const resolveCharts =
      typeof chartsResolver === 'function' ? chartsResolver : chartsResolver.resolve
    expect(resolveCharts('ProStatCard')).toBeTruthy()
    expect(resolveCharts('ProChart')).toBeTruthy()
  })
})
