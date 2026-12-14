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
import {
  applyAutoEnter,
  applyTabIndent,
  getCursorLineColumn,
  highlightVueSfc,
  toggleLineComment,
} from '../docs/.vitepress/theme/sfc-highlighter'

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
  '@vebk/screen-geo': stubProxy,
  '@vebk/screen-video': stubProxy,
  '@vebk/screen-designer': stubProxy,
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

  it('highlights Vue SFC syntax XSS-safely and supports IDE tab/enter/comment editing helpers', () => {
    const sample = `<script setup lang="ts">\nconst count = ref(1)\n</script>\n<template>\n  <ProTable :columns="cols" @click="onClick">{{ count }}</ProTable>\n</template>\n<style scoped>\n.box { color: #fff; }\n</style>\n`
    const html = highlightVueSfc(sample)
    expect(html).toContain('vebk-tok-keyword')
    expect(html).toContain('vebk-tok-fn')
    expect(html).toContain('vebk-tok-tag')
    expect(html).toContain('vebk-tok-directive')
    expect(html).toContain('vebk-tok-mustache')
    expect(html).toContain('vebk-tok-number')
    expect(html).not.toContain('<ProTable')
    expect(html.endsWith(' ')).toBe(true)

    // P2-04: Quoted `>` / arrow functions inside Vue template attributes must not truncate tag highlighting
    const exprTpl = `<template>\n  <ElButton :disabled="count > 0" @click="() => save()" type="primary">Save</ElButton>\n</template>`
    const exprHtml = highlightVueSfc(exprTpl)
    expect(exprHtml).toContain('<span class="vebk-tok-directive">:disabled</span>')
    expect(exprHtml).toContain('<span class="vebk-tok-directive">@click</span>')
    expect(exprHtml).toContain('<span class="vebk-tok-attr">type</span>')
    expect(exprHtml).toContain('<span class="vebk-tok-string">&quot;primary&quot;</span>')

    expect(getCursorLineColumn('abc\ndef\nghi', 6)).toEqual({ line: 2, col: 3 })

    // Multi-line Tab indent & Shift+Tab outdent
    const indented = applyTabIndent('line1\nline2', 0, 11, false)
    expect(indented.code).toBe('  line1\n  line2')
    const outdented = applyTabIndent(indented.code, indented.selectionStart, indented.selectionEnd, true)
    expect(outdented.code).toBe('line1\nline2')

    // Auto-enter preserves indentation and expands braces
    const entered = applyAutoEnter('  const obj = {}', 15, 15)
    expect(entered.code).toBe('  const obj = {\n    \n  }')

    // Toggle line comments in <script> and <template>
    const scriptCommented = toggleLineComment('<script setup>\nconst a = 1\n</script>', 15, 26)
    expect(scriptCommented.code).toContain('// const a = 1')
    const scriptUncommented = toggleLineComment(
      scriptCommented.code,
      scriptCommented.selectionStart,
      scriptCommented.selectionEnd,
    )
    expect(scriptUncommented.code).toBe('<script setup>\nconst a = 1\n</script>')

    const tplCommented = toggleLineComment('<template>\n  <div>hi</div>\n</template>', 13, 25)
    expect(tplCommented.code).toContain('<!-- <div>hi</div> -->')
    const tplUncommented = toggleLineComment(
      tplCommented.code,
      tplCommented.selectionStart,
      tplCommented.selectionEnd,
    )
    expect(tplUncommented.code).toBe('<template>\n  <div>hi</div>\n</template>')
  })
})
