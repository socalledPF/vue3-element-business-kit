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
const CHART_SYMBOLS = new Set([
  'ProChart',
  'ProStatCard',
  'setEChartsProvider',
  'getEChartsProvider',
  'VebkCharts',
  'ProChartProps',
  'ProStatCardProps',
  'ProStatCardValueType',
  'ProStatSparklineType',
  'EChartsLikeInstance',
  'EChartsLikeModule',
  'VebkChartsPluginOptions',
])

function stripComments(str) {
  return str.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\r\n]*/g, '')
}

function parseSpecifier(raw) {
  const trimmed = raw.trim()
  const isType = /^type\s+/.test(trimmed)
  const withoutType = isType ? trimmed.replace(/^type\s+/, '').trim() : trimmed
  const parts = withoutType.split(/\s+as\s+/)
  const imported = parts[0].trim()
  const local = (parts[1] ?? parts[0]).trim()
  return { raw: trimmed, isType, imported, local }
}

function formatSpecifier(spec) {
  const prefix = spec.isType ? 'type ' : ''
  return spec.imported === spec.local
    ? `${prefix}${spec.imported}`
    : `${prefix}${spec.imported} as ${spec.local}`
}

function rewriteVueTemplateBlock(sfcCode, replacer) {
  const openMatch = /<template(?:\s[^>]*)?>/i.exec(sfcCode)
  if (!openMatch) return sfcCode
  const contentStart = openMatch.index + openMatch[0].length
  const closeIdx = sfcCode.lastIndexOf('</template>')
  if (closeIdx < contentStart) return sfcCode
  const templateInner = sfcCode.slice(contentStart, closeIdx)
  const nextInner = replacer(templateInner)
  if (nextInner === templateInner) return sfcCode
  return sfcCode.slice(0, contentStart) + nextInner + sfcCode.slice(closeIdx)
}

/**
 * Pure source transform function (exported for unit testing and programmatic use).
 * @param {string} code
 * @param {string} [filename]
 */
export function transformSource(code, filename = 'file.vue') {
  const eol = code.includes('\r\n') ? '\r\n' : '\n'
  let next = code
  const changes = []
  const warnings = []

  // Rule 1: Migrate @vebk/ui imports for SchemaForm -> ProForm and chart symbols -> @vebk/charts
  next = next.replace(
    /import\s+(type\s+)?(?:([A-Za-z_$][\w$]*)\s*,\s*)?\{([\s\S]*?)\}\s+from\s+(['"])@vebk\/ui\4/g,
    (fullMatch, typeKeyword = '', defaultImport = '', rawSpecifiers, quote) => {
      const specs = stripComments(rawSpecifiers)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map(parseSpecifier)

      const uiSpecs = []
      const chartSpecs = []
      const hasUnaliasedProForm = specs.some(
        (s) => s.imported === 'ProForm' && s.local === 'ProForm',
      )
      let insertedUnaliasedProForm = hasUnaliasedProForm
      let touched = false

      for (const spec of specs) {
        if (spec.imported === 'SchemaForm') {
          touched = true
          if (spec.local === 'SchemaForm') {
            if (!insertedUnaliasedProForm) {
              uiSpecs.push(formatSpecifier({ ...spec, imported: 'ProForm', local: 'ProForm' }))
              insertedUnaliasedProForm = true
            }
          } else {
            uiSpecs.push(formatSpecifier({ ...spec, imported: 'ProForm' }))
          }
          changes.push('Replaced deprecated SchemaForm import with ProForm')
          continue
        }
        if (CHART_SYMBOLS.has(spec.imported)) {
          touched = true
          chartSpecs.push(formatSpecifier(spec))
          changes.push(`Moved ${spec.imported} import from @vebk/ui to @vebk/charts`)
          continue
        }
        uiSpecs.push(formatSpecifier(spec))
      }

      if (!touched) return fullMatch

      const lines = []
      if (defaultImport && uiSpecs.length > 0) {
        lines.push(
          `import ${typeKeyword}${defaultImport}, { ${uiSpecs.join(', ')} } from ${quote}@vebk/ui${quote}`,
        )
      } else if (defaultImport) {
        lines.push(`import ${typeKeyword}${defaultImport} from ${quote}@vebk/ui${quote}`)
      } else if (uiSpecs.length > 0) {
        lines.push(`import ${typeKeyword}{ ${uiSpecs.join(', ')} } from ${quote}@vebk/ui${quote}`)
      }

      if (chartSpecs.length > 0) {
        lines.push(
          `import ${typeKeyword}{ ${chartSpecs.join(', ')} } from ${quote}@vebk/charts${quote}`,
        )
      }
      return lines.join(eol)
    },
  )

  // Rule 2: Replace <SchemaForm> / </SchemaForm> and <schema-form> / </schema-form> inside Vue <template>
  if (filename.endsWith('.vue')) {
    const beforeTag = next
    next = rewriteVueTemplateBlock(next, (tpl) => {
      // Advisory Rule 3: Hint about container-responsive ProSearch props
      if (/<(?:ProSearch|pro-search)(?![\w-])[^>]*default-visible-count/.test(tpl) && !/collapsed-rows/.test(tpl)) {
        warnings.push(
          `${filename}: ProSearch uses fixed default-visible-count; consider switching to container-responsive collapsed-rows & min-column-width.`,
        )
      }
      return tpl
        .replace(/<SchemaForm(?![\w-])/g, '<ProForm')
        .replace(/<\/SchemaForm(?![\w-])/g, '</ProForm')
        .replace(/<schema-form(?![\w-])/g, '<pro-form')
        .replace(/<\/schema-form(?![\w-])/g, '</pro-form')
    })
    if (next !== beforeTag) {
      changes.push('Renamed <SchemaForm> template tag to <ProForm>')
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
