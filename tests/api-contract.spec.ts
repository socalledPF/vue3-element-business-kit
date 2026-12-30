import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createApp, defineComponent } from 'vue'
import type { FormItemRule } from 'element-plus'
import VebkUI, * as UIExports from '@vebk/ui'
import VebkCharts, * as ChartsExports from '@vebk/charts'
import VebkScreen, * as ScreenExports from '@vebk/screen'
import { VebkChartsResolver, VebkResolver, VebkScreenResolver } from '@vebk/ui/resolver'
import * as UtilsKit from '@vebk/ui/utils'
import { version as createVebkVersion } from '../packages/create-vebk/src/version'
import { version as mcpVersion } from '../packages/mcp/src/version'
import * as ScreenGeoExports from '@vebk/screen-geo'
import * as ScreenVideoExports from '@vebk/screen-video'
import * as Screen3dExports from '@vebk/screen-3d'
import VebkScreenDesigner, * as ScreenDesignerExports from '@vebk/screen-designer'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const readPkgVersion = (rel: string) =>
  JSON.parse(readFileSync(path.join(rootDir, rel, 'package.json'), 'utf8')).version as string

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
  'ProTimeline',
  'ProDiff',
  'ProQueryBuilder',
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
  'resolveMountTarget',
  'computeStructuredDiff',
  'createQueryGroup',
  'createQueryRule',
  'evaluateQueryGroup',
  'flattenQueryGroupToParams',
  'normalizeQueryGroup',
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

const FROZEN_SCREEN_COMPONENTS = [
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
] as const

const FROZEN_SCREEN_RUNTIME = [
  'useScreenScale',
  'useScreenData',
  'useScreenLinkage',
  'useScreenTheme',
  'useScreenAlert',
  'useScreenExport',
  'exportScreenReport',
  'createDomCanvasExportAdapter',
  'createPdfExportAdapter',
  'createNativeSvgExportAdapter',
  'sanitizeExportFilename',
  'VEBK_SCREEN_THEMES',
  'SCREEN_INDUSTRY_TEMPLATES',
  'getScreenIndustryTemplate',
  'createIndustryScreenSchema',
  'registerScreenWidget',
  'getScreenWidget',
  'listScreenWidgets',
] as const

describe('v1.x GA public API contract freeze', () => {
  it('exposes consistent plugin version contract matching package.json across all packages', () => {
    const uiVersion = readPkgVersion('packages/ui')
    const chartsVersion = readPkgVersion('packages/charts')
    const screenVersion = readPkgVersion('packages/screen')

    expect(VebkUI.version).toBe(uiVersion)
    expect(UIExports.version).toBe(uiVersion)
    expect(typeof VebkUI.install).toBe('function')

    expect(VebkCharts.version).toBe(chartsVersion)
    expect(ChartsExports.version).toBe(chartsVersion)
    expect(typeof VebkCharts.install).toBe('function')

    expect(VebkScreen.version).toBe(screenVersion)
    expect(ScreenExports.version).toBe(screenVersion)
    expect(typeof VebkScreen.install).toBe('function')

    expect(createVebkVersion).toBe(readPkgVersion('packages/create-vebk'))
    expect(mcpVersion).toBe(readPkgVersion('packages/mcp'))
    expect(ScreenGeoExports.version).toBe(readPkgVersion('packages/screen-geo'))
    expect(ScreenVideoExports.version).toBe(readPkgVersion('packages/screen-video'))
    expect(typeof ScreenGeoExports.createEChartsGeoAdapter).toBe('function')
    expect(typeof ScreenGeoExports.createMapLibreAdapter).toBe('function')
    expect(typeof ScreenGeoExports.createAMapAdapter).toBe('function')
    expect(typeof ScreenGeoExports.createOfflineGeoAdapter).toBe('function')
    expect(typeof ScreenGeoExports.createAntiScaleCoordinatePicker).toBe('function')
    expect(typeof ScreenVideoExports.createHlsVideoAdapter).toBe('function')
    expect(typeof ScreenVideoExports.createFlvVideoAdapter).toBe('function')
    expect(typeof ScreenVideoExports.createWebRtcVideoAdapter).toBe('function')
    expect(typeof ScreenVideoExports.createAutoVideoAdapter).toBe('function')
    expect(Screen3dExports.version).toBe(readPkgVersion('packages/screen-3d'))
    expect(typeof Screen3dExports.createThreeStageAdapter).toBe('function')
    expect(typeof Screen3dExports.createOffline3dStageAdapter).toBe('function')
    expect(typeof Screen3dExports.project3dHotspots).toBe('function')
    expect(typeof Screen3dExports.disposeThreeResources).toBe('function')
    expect(typeof Screen3dExports.detectWebGLSupport).toBe('function')
    expect(typeof Screen3dExports.createStreamDebugger).toBe('function')
    expect(typeof Screen3dExports.mountStreamDebuggerOverlay).toBe('function')
    expect(VebkScreenDesigner.version).toBe(readPkgVersion('packages/screen-designer'))
    expect(ScreenDesignerExports.version).toBe(readPkgVersion('packages/screen-designer'))
    expect(typeof VebkScreenDesigner.install).toBe('function')
    expect(typeof ScreenDesignerExports.useScreenDesigner).toBe('function')
    expect(typeof ScreenDesignerExports.validateScreenSchema).toBe('function')
    expect(typeof ScreenDesignerExports.serializeScreenSchema).toBe('function')
    expect(typeof ScreenDesignerExports.parseScreenSchema).toBe('function')
    expect(typeof ScreenDesignerExports.createDefaultScreenSchema).toBe('function')
    expect(typeof ScreenDesignerExports.computeSnapAlignment).toBe('function')
    expect(typeof ScreenDesignerExports.computeResizedRect).toBe('function')
    expect(typeof ScreenDesignerExports.computeBatchAlignedRects).toBe('function')
    expect(typeof ScreenDesignerExports.rectsIntersect).toBe('function')
    expect(typeof ScreenDesignerExports.generateScreenSfc).toBe('function')
    expect(typeof ScreenDesignerExports.exportScreenThemeCss).toBe('function')
    expect(typeof ScreenDesignerExports.exportScreenThemeJson).toBe('function')
    expect(typeof ScreenDesignerExports.computeContrastRatio).toBe('function')
    expect(Array.isArray(ScreenDesignerExports.DESIGNER_PRESET_TEMPLATES)).toBe(true)

    const app = createApp(defineComponent({ template: '<div />' }))
    app.use(VebkUI)
    app.use(VebkCharts)
    app.use(VebkScreen)
    app.use(VebkScreenDesigner)

    for (const compName of FROZEN_UI_COMPONENTS) {
      expect(app.component(compName), `${compName} must be globally registered`).toBeTruthy()
    }
    expect(app.component('ProStatCard')).toBeTruthy()
    expect(app.component('ProChart')).toBeTruthy()
    for (const screenComp of FROZEN_SCREEN_COMPONENTS) {
      expect(app.component(screenComp), `${screenComp} must be globally registered`).toBeTruthy()
    }
    expect(app.component('ScreenDesigner')).toBeTruthy()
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

    const screenMap = ScreenExports as Record<string, any>
    const screenResolver = VebkScreenResolver()
    const resolveScreen =
      typeof screenResolver === 'function' ? screenResolver : screenResolver.resolve
    for (const compName of FROZEN_SCREEN_COMPONENTS) {
      expect(screenMap[compName], `Missing @vebk/screen component: ${compName}`).toBeDefined()
      expect(screenMap[compName].name).toBe(compName)
      expect(resolveScreen(compName), `VebkScreenResolver must resolve ${compName}`).toBeTruthy()
    }
    for (const sym of FROZEN_SCREEN_RUNTIME) {
      expect(screenMap[sym], `Missing @vebk/screen runtime symbol: ${sym}`).toBeDefined()
    }

    const FROZEN_UTILS_SUBPATH = [
      'listToTree',
      'treeToList',
      'filterTree',
      'findTreePath',
      'mapTree',
      'isChinesePhone',
      'isChineseIdCard',
      'isUnifiedSocialCreditCode',
      'isBankCardLuhn',
      'isEmail',
      'checkPasswordStrength',
      'createPhoneRule',
      'createIdCardRule',
      'createCreditCodeRule',
      'createBankCardRule',
      'createEmailRule',
      'createMoneyRangeRule',
      'createPasswordStrengthRule',
      'createBusinessValidators',
      'formatFileSize',
      'parseContentDisposition',
      'downloadBlob',
      'downloadByUrl',
      'safeAdd',
      'safeSub',
      'safeMul',
      'safeDiv',
      'safeSum',
      'moneyToChinese',
      'formatDuration',
      'formatRelativeTime',
      'createStorage',
      'parseQuery',
      'stringifyQuery',
    ] as const
    const utilsMap = UtilsKit as Record<string, any>
    for (const fn of FROZEN_UTILS_SUBPATH) {
      expect(typeof utilsMap[fn], `Missing @vebk/ui/utils export: ${fn}`).toBe('function')
    }

    // Compile-time check: BusinessFormRule must be directly assignable to Element Plus FormItemRule
    const businessRules: FormItemRule[] = [
      UtilsKit.createBusinessValidators().phone({ required: true }),
      UtilsKit.createBusinessValidators().moneyRange({ min: 0 }),
    ]
    expect(businessRules).toHaveLength(2)
  })
})
