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

for (const rel of packages) {
  const pkgJsonPath = path.join(rootDir, rel, 'package.json')
  const versionFilePath = path.join(rootDir, rel, 'src', 'version.ts')
  const pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'))
  const nextContent = `export const version = '${pkg.version}'\n`
  writeFileSync(versionFilePath, nextContent, 'utf8')
  console.log(`[sync-versions] ${pkg.name} -> ${pkg.version}`)
}
