import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CatalogSearchHit, SearchItemKind, VebkComponentEntry, VebkSchemaCatalog } from './types'

const currentDir = path.dirname(fileURLToPath(import.meta.url))

function resolveDataFile(fileName: string, overridePath?: string): string {
  const candidates: string[] = []
  if (overridePath) {
    candidates.push(path.resolve(overridePath))
  }
  candidates.push(
    path.resolve(currentDir, '../data', fileName),
    path.resolve(currentDir, '../../data', fileName),
    path.resolve(currentDir, '../../ui', fileName),
    path.resolve(currentDir, '../../../ui', fileName),
  )

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate
    }
  }

  throw new Error(
    `Unable to locate "${fileName}". Checked: ${candidates.join(', ')}. Run "pnpm build" or provide --schema.`,
  )
}

export function loadVebkCatalog(overrideSchemaPath?: string): VebkSchemaCatalog {
  const envOverride = overrideSchemaPath || process.env.VEBK_SCHEMA_PATH
  const schemaPath = resolveDataFile('component-schema.json', envOverride)
  const raw = readFileSync(schemaPath, 'utf8')
  return JSON.parse(raw) as VebkSchemaCatalog
}

export function loadLlmsTxt(overridePath?: string): string {
  const llmsPath = resolveDataFile('llms.txt', overridePath)
  return readFileSync(llmsPath, 'utf8')
}

function normalizeName(input: string): string {
  return input.trim().toLowerCase().replace(/[-_\s]/g, '')
}

const COMPONENT_ALIASES: Record<string, string> = {
  schemaform: 'ProForm',
  table: 'ProTable',
  form: 'ProForm',
  search: 'ProSearch',
  dialog: 'ProDialog',
  drawer: 'ProDrawer',
  select: 'ProSelect',
  upload: 'ProUpload',
  import: 'ProImport',
  timeline: 'ProTimeline',
  diff: 'ProDiff',
  chart: 'ProChart',
  statcard: 'ProStatCard',
  screen: 'ScreenContainer',
  designer: 'ScreenDesigner',
  studio: 'ScreenDesigner',
}

export function findComponent(
  catalog: VebkSchemaCatalog,
  queryName: string,
): VebkComponentEntry | null {
  const normalized = normalizeName(queryName)
  const exact = catalog.components.find((item) => normalizeName(item.name) === normalized)
  if (exact) return exact

  const aliasTarget = COMPONENT_ALIASES[normalized]
  if (aliasTarget) {
    return catalog.components.find((item) => item.name === aliasTarget) ?? null
  }

  return null
}

function levenshtein(a: string, b: string): number {
  const rows = a.length + 1
  const cols = b.length + 1
  const dp: number[][] = Array.from({ length: rows }, () => Array<number>(cols).fill(0))

  for (let i = 0; i < rows; i += 1) dp[i][0] = i
  for (let j = 0; j < cols; j += 1) dp[0][j] = j

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    }
  }
  return dp[rows - 1][cols - 1]
}

export function suggestSimilarComponents(
  catalog: VebkSchemaCatalog,
  queryName: string,
  limit = 5,
): string[] {
  const normalized = normalizeName(queryName)
  return catalog.components
    .map((item) => {
      const target = normalizeName(item.name)
      const containsBonus = target.includes(normalized) || normalized.includes(target) ? -5 : 0
      return {
        name: item.name,
        distance: levenshtein(normalized, target) + containsBonus,
      }
    })
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
    .map((item) => item.name)
}

export function searchCatalog(
  catalog: VebkSchemaCatalog,
  query: string,
  kind: SearchItemKind | 'all' = 'all',
): CatalogSearchHit[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/[\s,;/]+/)
    .filter(Boolean)

  if (tokens.length === 0) return []

  const hits: CatalogSearchHit[] = []

  const scoreText = (primary: string, secondary: string): number => {
    const pLower = primary.toLowerCase()
    const sLower = secondary.toLowerCase()
    let score = 0
    for (const token of tokens) {
      if (pLower === token) score += 20
      else if (pLower.includes(token)) score += 10
      if (sLower.includes(token)) score += 4
    }
    return score
  }

  if (kind === 'all' || kind === 'component') {
    for (const comp of catalog.components) {
      const haystack = [
        comp.category,
        comp.package,
        comp.summary,
        ...comp.keyProps,
        ...(comp.keySlots ?? []),
        ...(comp.keyExpose ?? []),
      ].join(' ')
      const score = scoreText(comp.name, haystack)
      if (score > 0) {
        hits.push({
          kind: 'component',
          name: comp.name,
          package: comp.package,
          category: comp.category,
          summary: comp.summary,
          score,
        })
      }
    }
  }

  if (kind === 'all' || kind === 'hook') {
    for (const hook of catalog.hooks) {
      const score = scoreText(hook.name, `${hook.package} ${hook.summary}`)
      if (score > 0) {
        hits.push({
          kind: 'hook',
          name: hook.name,
          package: hook.package,
          summary: hook.summary,
          score,
        })
      }
    }
  }

  if (kind === 'all' || kind === 'util') {
    for (const util of catalog.utils) {
      const score = scoreText(util.name, `${util.package} ${util.summary}`)
      if (score > 0) {
        hits.push({
          kind: 'util',
          name: util.name,
          package: util.package,
          summary: util.summary,
          score,
        })
      }
    }
  }

  if (kind === 'all' || kind === 'anti-pattern') {
    catalog.antiPatterns.forEach((rule, index) => {
      const score = scoreText(`anti-pattern-${index + 1}`, rule)
      if (score > 0) {
        hits.push({
          kind: 'anti-pattern',
          name: `Guardrail #${index + 1}`,
          package: '@vebk/ui',
          summary: rule,
          score,
        })
      }
    })
  }

  return hits.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
}

export function getResolverHint(pkg: VebkComponentEntry['package']): string {
  if (pkg === '@vebk/charts') {
    return "import { VebkChartsResolver } from '@vebk/ui/resolver' // plus setEChartsProvider(echarts)"
  }
  if (pkg === '@vebk/screen') {
    return "import { VebkScreenResolver } from '@vebk/ui/resolver'"
  }
  if (pkg === '@vebk/screen-designer') {
    return "import '@vebk/screen-designer/dist/index.css' // registerScreenWidget() reflects reactively in palette"
  }
  if (pkg === '@vebk/screen-geo' || pkg === '@vebk/screen-video') {
    return `// Adapter factory package: pass adapter instance into ScreenMapStage / ScreenVideoWall from '@vebk/screen'`
  }
  return "import { VebkResolver } from '@vebk/ui/resolver'"
}
