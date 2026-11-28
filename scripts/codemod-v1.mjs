#!/usr/bin/env node
/**
 * @vebk/ui v0.x -> v1.0 GA Codemod CLI
 *
 * Usage:
 *   node scripts/codemod-v1.mjs <targetDir> [--write]
 *
 * Transforms:
 *   1. Replaces deprecated `SchemaForm` alias with canonical `ProForm` in imports & templates.
 *   2. Migrates `ProStatCard` / `ProChart` imports from `@vebk/ui` to `@vebk/charts`.
 *   3. Emits advisory warnings for legacy viewport-fixed ProSearch usage.
 */

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SUPPORTED_EXTENSIONS = new Set(['.vue', '.ts', '.tsx', '.js', '.jsx', '.mjs'])
const IGNORED_DIRS = new Set(['node_modules', 'dist', 'es', 'lib', '.git', 'coverage', '.vitepress'])
const CHART_SYMBOLS = new Set(['ProChart', 'ProStatCard', 'setEChartsProvider', 'getEChartsProvider'])

/**
 * Pure source transform function (exported for unit testing and programmatic use).
 * @param {string} code
 * @param {string} [filename]
 */
export function transformSource(code, filename = 'file.vue') {
  let next = code
  const changes = []
  const warnings = []

  // Rule 1: Migrate @vebk/ui imports for SchemaForm -> ProForm and chart symbols -> @vebk/charts
  next = next.replace(
    /import\s+(type\s+)?\{([^}]+)\}\s+from\s+(['"])@vebk\/ui\3/g,
    (fullMatch, typeKeyword = '', rawSpecifiers, quote) => {
      const specs = rawSpecifiers
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

      const uiSpecs = []
      const chartSpecs = []
      let hasProForm = specs.some((s) => /^ProForm(\s|$)/.test(s))
      let touched = false

      for (const spec of specs) {
        const cleanName = spec.replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()
        if (cleanName === 'SchemaForm') {
          touched = true
          if (!hasProForm) {
            uiSpecs.push(spec.replace(/\bSchemaForm\b/, 'ProForm'))
            hasProForm = true
          }
          changes.push('Replaced deprecated SchemaForm import with ProForm')
          continue
        }
        if (CHART_SYMBOLS.has(cleanName)) {
          touched = true
          chartSpecs.push(spec)
          changes.push(`Moved ${cleanName} import from @vebk/ui to @vebk/charts`)
          continue
        }
        uiSpecs.push(spec)
      }

      if (!touched) return fullMatch

      const lines = []
      if (uiSpecs.length > 0) {
        lines.push(`import ${typeKeyword}{ ${uiSpecs.join(', ')} } from ${quote}@vebk/ui${quote}`)
      }
      if (chartSpecs.length > 0) {
        lines.push(
          `import ${typeKeyword}{ ${chartSpecs.join(', ')} } from ${quote}@vebk/charts${quote}`,
        )
      }
      return lines.join('\n')
    },
  )

  // Rule 2: Replace <SchemaForm> / </SchemaForm> and <schema-form> / </schema-form> tags in Vue SFCs
  if (filename.endsWith('.vue')) {
    const beforeTag = next
    next = next
      .replace(/<SchemaForm(\b|(?=>|\/>))/g, '<ProForm$1')
      .replace(/<\/SchemaForm>/g, '</ProForm>')
      .replace(/<schema-form(\b|(?=>|\/>))/g, '<pro-form$1')
      .replace(/<\/schema-form>/g, '</pro-form>')
    if (next !== beforeTag) {
      changes.push('Renamed <SchemaForm> template tag to <ProForm>')
    }

    // Advisory Rule 3: Hint about container-responsive ProSearch props
    if (/<ProSearch\b[^>]*default-visible-count/.test(next) && !/collapsed-rows/.test(next)) {
      warnings.push(
        `${filename}: ProSearch uses fixed default-visible-count; consider switching to container-responsive collapsed-rows & min-column-width.`,
      )
    }
  }

  return {
    code: next,
    changed: next !== code,
    changes,
    warnings,
  }
}

function collectFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (IGNORED_DIRS.has(entry)) continue
    const fullPath = join(dir, entry)
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      collectFiles(fullPath, out)
    } else if (SUPPORTED_EXTENSIONS.has(extname(entry))) {
      out.push(fullPath)
    }
  }
  return out
}

/**
 * Runs the v1.0 codemod over a target directory or single file.
 * @param {string} targetPath
 * @param {{ write?: boolean }} [options]
 */
export function runCodemod(targetPath, options = {}) {
  const absTarget = resolve(targetPath)
  const stat = statSync(absTarget)
  const files = stat.isDirectory() ? collectFiles(absTarget) : [absTarget]

  const report = {
    scanned: files.length,
    modified: 0,
    files: [],
    warnings: [],
  }

  for (const file of files) {
    const src = readFileSync(file, 'utf8')
    const result = transformSource(src, file)
    if (result.warnings.length) {
      report.warnings.push(...result.warnings)
    }
    if (result.changed) {
      report.modified += 1
      report.files.push({ file, changes: result.changes })
      if (options.write) {
        writeFileSync(file, result.code, 'utf8')
      }
    }
  }

  return report
}

const isCli =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isCli) {
  const args = process.argv.slice(2)
  const write = args.includes('--write')
  const target = args.find((a) => !a.startsWith('-')) ?? '.'
  const report = runCodemod(target, { write })

  console.log(
    `[@vebk/ui codemod-v1] Scanned ${report.scanned} files | ${report.modified} ${write ? 'updated' : 'would update'}`,
  )
  for (const item of report.files) {
    console.log(`  - ${item.file}: ${item.changes.join('; ')}`)
  }
  for (const warn of report.warnings) {
    console.warn(`  [advisory] ${warn}`)
  }
}
