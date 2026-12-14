import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const packages = [
  'packages/ui',
  'packages/charts',
  'packages/screen',
  'packages/screen-geo',
  'packages/screen-video',
  'packages/screen-designer',
  'packages/create-vebk',
  'packages/mcp',
]

function writeIfChanged(filePath, nextContent) {
  const prev = readFileSync(filePath, 'utf8')
  const normalizedPrev = prev.replace(/\r\n/g, '\n')
  if (normalizedPrev === nextContent) return
  const eol = prev.includes('\r\n') ? '\r\n' : '\n'
  writeFileSync(filePath, nextContent.replace(/\n/g, eol), 'utf8')
}

const versionMap = {}

for (const rel of packages) {
  const pkgJsonPath = path.join(rootDir, rel, 'package.json')
  const versionFilePath = path.join(rootDir, rel, 'src', 'version.ts')
  const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'))
  versionMap[pkg.name] = pkg.version
  const nextContent = `export const version = '${pkg.version}'\n`
  writeIfChanged(versionFilePath, nextContent)
  console.log(`[sync-versions] ${pkg.name} -> ${pkg.version}`)
}

// Keep @vebk/create PUBLISHED_VERSIONS aligned with published core packages
const createTemplatesPath = path.join(rootDir, 'packages/create-vebk/src/templates.ts')
let templatesContent = readFileSync(createTemplatesPath, 'utf8').replace(/\r\n/g, '\n')
if (versionMap['@vebk/ui']) {
  templatesContent = templatesContent.replace(
    /vebkUi:\s*'[^']+'/,
    `vebkUi: '^${versionMap['@vebk/ui']}'`,
  )
}
if (versionMap['@vebk/charts']) {
  templatesContent = templatesContent.replace(
    /vebkCharts:\s*'[^']+'/,
    `vebkCharts: '^${versionMap['@vebk/charts']}'`,
  )
}
if (versionMap['@vebk/screen']) {
  templatesContent = templatesContent.replace(
    /vebkScreen:\s*'[^']+'/,
    `vebkScreen: '^${versionMap['@vebk/screen']}'`,
  )
}
writeIfChanged(createTemplatesPath, templatesContent)

// Keep examples/admin-demo consumer versions aligned
const adminDemoPkgPath = path.join(rootDir, 'examples/admin-demo/package.json')
const adminDemoPkg = JSON.parse(readFileSync(adminDemoPkgPath, 'utf8'))
for (const depName of ['@vebk/ui', '@vebk/charts', '@vebk/screen']) {
  if (adminDemoPkg.dependencies?.[depName] && versionMap[depName]) {
    adminDemoPkg.dependencies[depName] = `^${versionMap[depName]}`
  }
}
writeIfChanged(adminDemoPkgPath, `${JSON.stringify(adminDemoPkg, null, 2)}\n`)
console.log('[sync-versions] synced create-vebk templates.ts & examples/admin-demo/package.json')
