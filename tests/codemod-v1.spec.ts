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
