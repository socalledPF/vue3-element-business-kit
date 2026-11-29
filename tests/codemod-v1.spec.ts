import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { runCodemod, transformSource } from '../scripts/codemod-v1.mjs'

describe('v1.0 GA codemod script', () => {
  it('migrates deprecated SchemaForm alias and @vebk/charts imports cleanly', () => {
    const input = `<script setup lang="ts">
import { SchemaForm, ProTable, ProChart, ProStatCard } from '@vebk/ui'
</script>
<template>
  <ProSearch :schemas="[]" :default-visible-count="3" />
  <SchemaForm :schemas="[]" />
  <schema-form :schemas="[]"></schema-form>
</template>`

    const res = transformSource(input, 'DemoPage.vue')
    expect(res.changed).toBe(true)
    expect(res.code).toContain("import { ProForm, ProTable } from '@vebk/ui'")
    expect(res.code).toContain("import { ProChart, ProStatCard } from '@vebk/charts'")
    expect(res.code).toContain('<ProForm :schemas="[]" />')
    expect(res.code).toContain('<pro-form :schemas="[]"></pro-form>')
    expect(res.code).not.toContain('SchemaForm')
    expect(res.warnings).toHaveLength(1)
  })

  it('deduplicates ProForm when both SchemaForm and ProForm were imported', () => {
    const input = `import { ProForm, SchemaForm } from '@vebk/ui'`
    const res = transformSource(input, 'sample.ts')
    expect(res.changed).toBe(true)
    expect(res.code).toBe(`import { ProForm } from '@vebk/ui'`)
  })

  it('handles hyphenated tags, script strings, aliases, default+named, comments, type imports, and CRLF safely', () => {
    const input = [
      '<script setup lang="ts">',
      "import VebkUI, { /* keep default */ SchemaForm as LegacyForm, ProForm as PF, ProChart } from '@vebk/ui'",
      "import type { ProChartProps, ProTableColumn } from '@vebk/ui'",
      "const sample = '<SchemaForm />'",
      '</script>',
      '<template>',
      '  <schema-form-item prop="x" />',
      '  <SchemaFormField prop="y" />',
      '  <SchemaForm :schemas="[]" />',
      '  <schema-form :schemas="[]"></schema-form>',
      '</template>',
    ].join('\r\n')

    const res = transformSource(input, 'Complex.vue')
    expect(res.changed).toBe(true)
    // Preserves CRLF line endings
    expect(res.code).toContain('\r\n')
    // Preserves default import + aliases cleanly
    expect(res.code).toContain("import VebkUI, { ProForm as LegacyForm, ProForm as PF } from '@vebk/ui'")
    expect(res.code).toContain("import { ProChart } from '@vebk/charts'")
    expect(res.code).toContain("import type { ProTableColumn } from '@vebk/ui'")
    expect(res.code).toContain("import type { ProChartProps } from '@vebk/charts'")
    // Never corrupts script literals or similarly-prefixed tags
    expect(res.code).toContain("const sample = '<SchemaForm />'")
    expect(res.code).toContain('<schema-form-item prop="x" />')
    expect(res.code).toContain('<SchemaFormField prop="y" />')
    // Rewrites exact SchemaForm / schema-form tags in template
    expect(res.code).toContain('<ProForm :schemas="[]" />')
    expect(res.code).toContain('<pro-form :schemas="[]"></pro-form>')
  })

  it('runs dry-run and --write modes against a temporary directory', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vebk-codemod-'))
    try {
      const sampleFile = join(dir, 'App.vue')
      writeFileSync(
        sampleFile,
        `<script setup>import { SchemaForm } from '@vebk/ui'</script><template><SchemaForm /></template>`,
        'utf8',
      )

      const dry = runCodemod(dir, { write: false })
      expect(dry.scanned).toBe(1)
      expect(dry.modified).toBe(1)
      expect(readFileSync(sampleFile, 'utf8')).toContain('SchemaForm')

      const applied = runCodemod(dir, { write: true })
      expect(applied.modified).toBe(1)
      expect(readFileSync(sampleFile, 'utf8')).toContain('ProForm')
      expect(readFileSync(sampleFile, 'utf8')).not.toContain('SchemaForm')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
