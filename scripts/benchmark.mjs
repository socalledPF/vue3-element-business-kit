#!/usr/bin/env node
/**
 * @vebk/ui v1.0.0 GA Performance Benchmark Suite
 *
 * Benchmarks real built ESM runtime utilities + theme engine + bundle gzip footprint.
 * Run `pnpm build` first, then `pnpm bench`.
 */

import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)))
const uiEntry = resolve(rootDir, 'packages/ui/es/index.mjs')

if (!existsSync(uiEntry)) {
  console.error('[vebk/bench] Missing packages/ui/es/index.mjs. Run `pnpm build` first.')
  process.exit(1)
}

const ui = await import(pathToFileURL(uiEntry).href)

function measure(name, iterations, fn, budgetMs) {
  // Warmup
  fn()
  const t0 = performance.now()
  for (let i = 0; i < iterations; i++) {
    fn()
  }
  const totalMs = performance.now() - t0
  const avgMs = totalMs / iterations
  const ok = avgMs <= budgetMs
  console.log(
    `  ${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(44)} avg: ${avgMs.toFixed(2).padStart(7)} ms (budget <= ${budgetMs} ms)`,
  )
  return { name, avgMs, budgetMs, ok }
}

console.log('\n[@vebk/ui v1.0 GA] Runtime Performance Benchmark')
console.log('------------------------------------------------------------------------')

const headers = ['工号', '姓名', '部门', '状态', '手机号', '月薪', '绩效', '入职日期']
const csvRows = Array.from({ length: 10000 }, (_, i) => [
  `EMP-${String(i + 1).padStart(6, '0')}`,
  `员工${i + 1}`,
  '研发中心',
  '在职',
  `138${String(10000000 + i).slice(-8)}`,
  String(15000 + (i % 25000)),
  '96.5%',
  '2026-05-01 09:30:00',
])

const csvFixture = ui.buildCsvContent(headers, csvRows)
const results = [
  measure(
    'buildCsvContent (10,000 rows x 8 cols)',
    3,
    () => {
      ui.buildCsvContent(headers, csvRows)
    },
    180,
  ),
  measure(
    'parseCsvContent (10,000 rows x 8 cols)',
    3,
    () => {
      const parsed = ui.parseCsvContent(csvFixture)
      if (parsed.length !== 10001) throw new Error(`Unexpected row count: ${parsed.length}`)
    },
    180,
  ),
  measure(
    'formatMoney + formatPercent + formatDate (50k ops)',
    1,
    () => {
      const dt = new Date(2026, 4, 1, 9, 30, 0)
      for (let i = 0; i < 50000; i++) {
        ui.formatMoney(12345.67 + i)
        ui.formatPercent(0.875)
        ui.formatDate(dt, 'YYYY-MM-DD HH:mm:ss')
      }
    },
    650,
  ),
  measure(
    'desensitizeValue phone/email/idCard (50k ops)',
    1,
    () => {
      for (let i = 0; i < 50000; i++) {
        ui.desensitizeValue('13812348000', 'phone')
        ui.desensitizeValue('alice@enterprise.io', 'email')
        ui.desensitizeValue('110101199001011234', 'idCard')
      }
    },
    300,
  ),
  measure(
    'mixHexColor theme scale ramp (10k palettes)',
    1,
    () => {
      for (let i = 0; i < 10000; i++) {
        ui.mixHexColor('#3b5bdb', '#ffffff', 0.3)
        ui.mixHexColor('#3b5bdb', '#ffffff', 0.7)
        ui.mixHexColor('#3b5bdb', '#ffffff', 0.9)
        ui.mixHexColor('#3b5bdb', '#000000', 0.2)
      }
    },
    200,
  ),
]

console.log('\n[@vebk/ui v1.0 GA] Production Artifact Footprint')
console.log('------------------------------------------------------------------------')
const artifacts = [
  'packages/ui/es/index.mjs',
  'packages/ui/dist/index.full.mjs',
  'packages/ui/dist/index.full.umd.js',
  'packages/ui/dist/index.css',
  'packages/charts/es/index.mjs',
  'packages/charts/dist/index.css',
  'packages/screen/es/index.mjs',
  'packages/screen/dist/index.css',
]
for (const rel of artifacts) {
  const full = resolve(rootDir, rel)
  if (!existsSync(full)) continue
  const buf = readFileSync(full)
  const gz = gzipSync(buf, { level: 9 }).byteLength
  console.log(
    `  SIZE  ${rel.padEnd(36)} raw: ${(buf.byteLength / 1024).toFixed(2).padStart(7)} kB | gzip: ${(gz / 1024).toFixed(2).padStart(6)} kB`,
  )
}

const failed = results.filter((r) => !r.ok)
if (failed.length > 0) {
  console.error(`\n[vebk/bench] ${failed.length} benchmark(s) exceeded latency budget.`)
  process.exit(1)
}
console.log('\n[vebk/bench] All performance budgets passed.\n')
