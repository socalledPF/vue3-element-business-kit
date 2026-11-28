import { describe, expect, it } from 'vitest'
import { VebkResolver } from '../index'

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
})
