import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { VEBK_CONFIG_CONTEXT_KEY } from '@vebk/hooks'

const rootDir = resolve(__dirname, '..')
const uiEsPath = resolve(rootDir, 'packages/ui/es/index.mjs')
const chartsEsPath = resolve(rootDir, 'packages/charts/es/index.mjs')
const screenEsPath = resolve(rootDir, 'packages/screen/es/index.mjs')

describe('Cross-bundle Symbol.for context & built ESM interop', () => {
  it('uses global Symbol.for registry for VEBK_CONFIG_CONTEXT_KEY', () => {
    expect(VEBK_CONFIG_CONTEXT_KEY).toBe(Symbol.for('vebk.config.context'))
  })

  it(
    'propagates ProConfigProvider config across built @vebk/ui and @vebk/charts ESM bundles',
    async () => {
      if (!existsSync(uiEsPath) || !existsSync(chartsEsPath) || !existsSync(screenEsPath)) {
        return
      }

      const uiMod = await import(pathToFileURL(uiEsPath).href)
      const chartsMod = await import(pathToFileURL(chartsEsPath).href)

      const wrapper = mount({
        render() {
          return h(
            uiMod.ProConfigProvider,
            { locale: uiMod.en, emptyText: 'NO_DATA', useElConfigProvider: false },
            {
              default: () => [
                h(chartsMod.ProStatCard, { title: 'Revenue', value: null }),
                h(chartsMod.ProChart, { empty: true }),
              ],
            },
          )
        },
      })

      // Built @vebk/charts ProStatCard inherits emptyText from built @vebk/ui ProConfigProvider
      expect(wrapper.text()).toContain('NO_DATA')
      // Built @vebk/charts ProChart inherits English empty text from built @vebk/ui ProConfigProvider
      expect(wrapper.text()).toContain('No Data')
    },
    30_000,
  )
})
