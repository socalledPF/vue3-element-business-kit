import { describe, expect, it } from 'vitest'
import { VebkChartsResolver, VebkResolver, VebkScreenResolver } from '../index'

describe('@vebk/resolver', () => {
  it('resolves Pro* components and SchemaForm alias with css side effects', () => {
    const resolver = VebkResolver()
    const resolveFn = typeof resolver === 'function' ? resolver : resolver.resolve

    expect(resolveFn('ProTable')).toEqual({
      name: 'ProTable',
      from: '@vebk/ui',
      sideEffects: ['@vebk/ui/theme/base.css', '@vebk/ui/theme/components/pro-table.css'],
    })

    expect(resolveFn('SchemaForm')).toEqual({
      name: 'SchemaForm',
      from: '@vebk/ui',
      sideEffects: ['@vebk/ui/theme/base.css', '@vebk/ui/theme/components/pro-form.css'],
    })

    expect(resolveFn('ProFormList')).toEqual({
      name: 'ProFormList',
      from: '@vebk/ui',
      sideEffects: ['@vebk/ui/theme/base.css', '@vebk/ui/theme/components/pro-form-list.css'],
    })

    expect(resolveFn('ProSelect')).toEqual({
      name: 'ProSelect',
      from: '@vebk/ui',
      sideEffects: ['@vebk/ui/theme/base.css', '@vebk/ui/theme/components/pro-select.css'],
    })

    expect(resolveFn('ProTabForm')).toEqual({
      name: 'ProTabForm',
      from: '@vebk/ui',
      sideEffects: ['@vebk/ui/theme/base.css', '@vebk/ui/theme/components/pro-step-form.css'],
    })

    expect(resolveFn('ProImport')).toEqual({
      name: 'ProImport',
      from: '@vebk/ui',
      sideEffects: ['@vebk/ui/theme/base.css', '@vebk/ui/theme/components/pro-import.css'],
    })

    expect(resolveFn('ElButton')).toBeUndefined()
  })

  it('supports sass and importStyle=false options', () => {
    const sassResolver = VebkResolver({ importStyle: 'sass', packageName: '@custom/ui' })
    const resolveSass = typeof sassResolver === 'function' ? sassResolver : sassResolver.resolve
    expect(resolveSass('ProDialog')).toEqual({
      name: 'ProDialog',
      from: '@custom/ui',
      sideEffects: [
        '@custom/ui/theme/src/base.scss',
        '@custom/ui/theme/src/components/pro-dialog.scss',
      ],
    })

    const noStyleResolver = VebkResolver({ importStyle: false })
    const resolveNoStyle =
      typeof noStyleResolver === 'function' ? noStyleResolver : noStyleResolver.resolve
    expect(resolveNoStyle('ProDrawer')).toEqual({
      name: 'ProDrawer',
      from: '@vebk/ui',
      sideEffects: undefined,
    })
  })

  it('VebkChartsResolver resolves ProStatCard and ProChart with optional styles', () => {
    const chartsResolver = VebkChartsResolver()
    const resolveCharts =
      typeof chartsResolver === 'function' ? chartsResolver : chartsResolver.resolve

    expect(resolveCharts('ProStatCard')).toEqual({
      name: 'ProStatCard',
      from: '@vebk/charts',
      sideEffects: ['@vebk/charts/dist/index.css'],
    })
    expect(resolveCharts('ProChart')).toEqual({
      name: 'ProChart',
      from: '@vebk/charts',
      sideEffects: ['@vebk/charts/dist/index.css'],
    })
    expect(resolveCharts('ProTable')).toBeUndefined()

    const noCssResolver = VebkChartsResolver({ importStyle: false, packageName: '@corp/charts' })
    const resolveNoCss =
      typeof noCssResolver === 'function' ? noCssResolver : noCssResolver.resolve
    expect(resolveNoCss('ProChart')).toEqual({
      name: 'ProChart',
      from: '@corp/charts',
      sideEffects: undefined,
    })
  })

  it('VebkScreenResolver resolves Screen* components with optional styles', () => {
    const screenResolver = VebkScreenResolver()
    const resolveScreen =
      typeof screenResolver === 'function' ? screenResolver : screenResolver.resolve

    expect(resolveScreen('ScreenContainer')).toEqual({
      name: 'ScreenContainer',
      from: '@vebk/screen',
      sideEffects: ['@vebk/screen/dist/index.css'],
    })
    expect(resolveScreen('ScreenRenderer')).toEqual({
      name: 'ScreenRenderer',
      from: '@vebk/screen',
      sideEffects: ['@vebk/screen/dist/index.css'],
    })
    expect(resolveScreen('ProTable')).toBeUndefined()

    const noCss = VebkScreenResolver({ importStyle: false, packageName: '@corp/screen' })
    const resolveNoCss = typeof noCss === 'function' ? noCss : noCss.resolve
    expect(resolveNoCss('ScreenMapStage')).toEqual({
      name: 'ScreenMapStage',
      from: '@corp/screen',
      sideEffects: undefined,
    })
  })
})
