import * as Vue from 'vue'
import { describe, expect, it } from 'vitest'
import {
  buildShareHash,
  decodePlaygroundCode,
  encodePlaygroundCode,
  extractCodeFromHash,
  PLAYGROUND_PRESETS,
} from '../docs/.vitepress/theme/playground-presets'
import { compileSfcWithModules } from '../docs/.vitepress/theme/sfc-compiler-core'

const stubProxy = new Proxy(
  {},
  {
    get: (_target, prop) => {
      if (prop === '__esModule') return true
      return () => ({})
    },
  },
)

const TEST_MODULES: Record<string, unknown> = {
  vue: Vue,
  'element-plus': stubProxy,
  '@element-plus/icons-vue': stubProxy,
  '@vebk/ui': stubProxy,
  '@vebk/ui/utils': stubProxy,
  '@vebk/charts': stubProxy,
  '@vebk/screen': stubProxy,
  echarts: stubProxy,
}

describe('Online SFC Playground compiler & share codec', () => {
  it('encodes and decodes Unicode Vue SFC code safely via URL hash', () => {
    const sample = PLAYGROUND_PRESETS[0].code
    const encoded = encodePlaygroundCode(sample)
    expect(encoded).not.toMatch(/[+/=]/)
    expect(decodePlaygroundCode(encoded)).toBe(sample)

    const hash = buildShareHash(sample)
    expect(hash.startsWith('#code=')).toBe(true)
    expect(extractCodeFromHash(hash)).toBe(sample)

    expect(extractCodeFromHash('')).toBeNull()
    expect(decodePlaygroundCode('x'.repeat(70000))).toBeNull()
  })

  it('compiles all built-in SFC presets without errors', () => {
    for (const preset of PLAYGROUND_PRESETS) {
      const result = compileSfcWithModules(preset.code, TEST_MODULES)
      expect(result.error, `Preset "${preset.id}" failed: ${result.error}`).toBeNull()
      expect(result.component).toBeTruthy()
    }
  })

  it('scopes <style scoped> CSS and catches syntax / unknown import errors cleanly', () => {
    const scopedResult = compileSfcWithModules(
      `
      <script setup lang="ts">
      import { ref } from 'vue'
      const msg = ref('ok')
      </script>
      <template><div class="box">{{ msg }}</div></template>
      <style scoped>.box { color: red; }</style>
    `,
      TEST_MODULES,
    )
    expect(scopedResult.error).toBeNull()
    expect((scopedResult.component as any).__scopeId).toMatch(/^data-v-vebkpg/)
    expect(scopedResult.css).toContain('[data-v-vebkpg')

    const badImport = compileSfcWithModules(
      `
      <script setup lang="ts">
      import fs from 'node:fs'
      console.log(fs)
      </script>
      <template><div /></template>
    `,
      TEST_MODULES,
    )
    expect(badImport.error).toContain('not available in the online Playground sandbox')

    const badSyntax = compileSfcWithModules('<template><div></template>', TEST_MODULES)
    expect(badSyntax.error).toBeTruthy()
  })
})
