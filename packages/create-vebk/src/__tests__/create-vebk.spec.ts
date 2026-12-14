import { readFileSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildProjectFiles,
  detectPackageManager,
  formatHelpText,
  isValidPackageName,
  parseCliArgs,
  runCli,
  scaffoldProject,
  toValidPackageName,
} from '../index'

const tempDirs: string[] = []

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), 'create-vebk-test-'))
  tempDirs.push(dir)
  return dir
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    await rm(dir, { recursive: true, force: true })
  }
})

describe('create-vebk argument parsing & helpers', () => {
  it('normalizes package names and detects package managers', () => {
    expect(toValidPackageName('My Cloud Admin!')).toBe('my-cloud-admin')
    expect(toValidPackageName('.._Demo App')).toBe('demo-app')
    expect(toValidPackageName('   ')).toBe('vebk-admin-app')
    expect(isValidPackageName('cloud-admin')).toBe(true)
    expect(isValidPackageName('@acme/cloud-admin')).toBe(true)
    expect(isValidPackageName('Invalid Name')).toBe(false)

    expect(detectPackageManager('pnpm/12.14.0 node/v22.14.0')).toBe('pnpm')
    expect(detectPackageManager('npm/10.9.0 node/v22.14.0')).toBe('npm')
    expect(detectPackageManager('yarn/4.5.0 node/v22.14.0')).toBe('yarn')
    expect(detectPackageManager(undefined)).toBe('pnpm')
  })

  it('parses feature flags, presets, and rejects invalid arguments', () => {
    const parsed = parseCliArgs([
      'acme-console',
      '--yes',
      '--force',
      '--no-screen',
      '--charts',
      '--no-i18n',
      '--theme=emerald',
      '--pm',
      'npm',
    ])

    expect(parsed).toMatchObject({
      targetDir: 'acme-console',
      yes: true,
      force: true,
      screen: false,
      charts: true,
      i18n: false,
      themePreset: 'emerald',
      packageManager: 'npm',
    })

    expect(() => parseCliArgs(['--theme', 'invalid-theme'])).toThrow(/Invalid --theme/)
    expect(() => parseCliArgs(['--pm', 'bun'])).toThrow(/Invalid --pm/)
    expect(() => parseCliArgs(['--unknown'])).toThrow(/Unknown option/)
    expect(formatHelpText()).toContain('pnpm create @vebk')
  })
})

describe('create-vebk template composition & filesystem scaffolding', () => {
  it('generates full enterprise feature set without Node globals in vite.config.ts', () => {
    const files = buildProjectFiles({
      projectName: 'CloudAdmin',
      targetDir: '/tmp/cloud-admin',
      packageName: 'cloud-admin',
      features: { rbac: true, charts: true, screen: true, i18n: true },
      themePreset: 'enterprise-indigo',
      packageManager: 'pnpm',
    })

    const fileMap = new Map(files.map((f) => [f.path, f.content]))
    expect(fileMap.has('src/views/DashboardView.vue')).toBe(true)
    expect(fileMap.has('src/views/BigScreenView.vue')).toBe(true)
    expect(fileMap.has('src/views/SystemAccessView.vue')).toBe(true)
    expect(fileMap.has('src/store/auth.ts')).toBe(true)
    expect(fileMap.has('src/store/locale.ts')).toBe(true)
    expect(fileMap.has('AGENTS.md')).toBe(true)

    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
    const readPkgVer = (rel: string) =>
      JSON.parse(readFileSync(path.join(repoRoot, rel, 'package.json'), 'utf8')).version as string

    const pkg = JSON.parse(fileMap.get('package.json')!)
    expect(pkg.dependencies['@vebk/ui']).toBe(`^${readPkgVer('packages/ui')}`)
    expect(pkg.dependencies['@vebk/charts']).toBe(`^${readPkgVer('packages/charts')}`)
    expect(pkg.dependencies['@vebk/screen']).toBe(`^${readPkgVer('packages/screen')}`)
    expect(pkg.dependencies.echarts).toBeTruthy()

    const viteConfig = fileMap.get('vite.config.ts')!
    expect(viteConfig).toContain("loadEnv(mode, '.', 'APP_')")
    expect(viteConfig).not.toContain('process.env')
    expect(viteConfig).toContain('VebkScreenResolver')

    // P1-06: Escapes HTML, mustache, and JS string interpolations for projectName
    const xssFiles = buildProjectFiles({
      projectName: "</title><script>alert('xss')</script> {{ evil }}",
      targetDir: '/tmp/xss-app',
      packageName: 'xss-app',
      features: { rbac: false, charts: false, screen: false, i18n: false },
      themePreset: 'default',
      packageManager: 'pnpm',
    })
    const xssMap = new Map(xssFiles.map((f) => [f.path, f.content]))
    const indexHtml = xssMap.get('index.html')!
    expect(indexHtml).not.toContain('<script>alert')
    expect(indexHtml).toContain('&lt;/title&gt;&lt;script&gt;')
    const adminLayout = xssMap.get('src/layout/AdminLayout.vue')!
    const templateSection = adminLayout.slice(adminLayout.indexOf('<template>'))
    expect(adminLayout).not.toContain('<script>alert')
    expect(templateSection).not.toContain('{{ evil }}')
    expect(templateSection).toContain('&#123;&#123; evil &#125;&#125;')
    expect(adminLayout).toContain(
      `route.meta.title ?? ${JSON.stringify("</title><script>alert('xss')</script> {{ evil }}").replace(/</g, '\\u003c')}`,
    )
  })

  it('generates minimal CRUD project with zero charts/screen/rbac/i18n bloat', () => {
    const files = buildProjectFiles({
      projectName: 'MiniCrud',
      targetDir: '/tmp/mini-crud',
      packageName: 'mini-crud',
      features: { rbac: false, charts: false, screen: false, i18n: false },
      themePreset: 'emerald',
      packageManager: 'npm',
    })

    const fileMap = new Map(files.map((f) => [f.path, f.content]))
    expect(fileMap.has('src/views/MembersView.vue')).toBe(true)
    expect(fileMap.has('src/views/DashboardView.vue')).toBe(false)
    expect(fileMap.has('src/views/BigScreenView.vue')).toBe(false)
    expect(fileMap.has('src/views/SystemAccessView.vue')).toBe(false)
    expect(fileMap.has('src/store/auth.ts')).toBe(false)
    expect(fileMap.has('src/store/locale.ts')).toBe(false)

    const pkg = JSON.parse(fileMap.get('package.json')!)
    expect(pkg.dependencies['@vebk/ui']).toBeTruthy()
    expect(pkg.dependencies['@vebk/charts']).toBeUndefined()
    expect(pkg.dependencies['@vebk/screen']).toBeUndefined()
    expect(pkg.dependencies.echarts).toBeUndefined()

    const tsconfig = JSON.parse(fileMap.get('tsconfig.json')!)
    expect(tsconfig.compilerOptions.types).toEqual(['vite/client', '@vebk/ui/global'])
  })

  it('includes @vebk/charts peer dependency automatically when screen is enabled without charts', () => {
    const files = buildProjectFiles({
      projectName: 'ScreenOnly',
      targetDir: '/tmp/screen-only',
      packageName: 'screen-only',
      features: { rbac: false, charts: false, screen: true, i18n: false },
      themePreset: 'default',
      packageManager: 'pnpm',
    })

    const fileMap = new Map(files.map((f) => [f.path, f.content]))
    const pkg = JSON.parse(fileMap.get('package.json')!)
    expect(pkg.dependencies['@vebk/screen']).toBeTruthy()
    expect(pkg.dependencies['@vebk/charts']).toBeTruthy()
    expect(pkg.dependencies.echarts).toBeTruthy()
    expect(fileMap.has('src/views/DashboardView.vue')).toBe(false)
    expect(fileMap.has('src/views/BigScreenView.vue')).toBe(true)
  })

  it('writes files to disk, protects non-empty dirs, and supports --force + CLI non-interactive mode', async () => {
    const root = await createTempDir()
    const targetDir = path.join(root, 'demo-app')

    const result = await scaffoldProject({
      projectName: 'demo-app',
      targetDir,
      packageName: 'demo-app',
      features: { rbac: true, charts: false, screen: false, i18n: true },
      themePreset: 'amber',
      packageManager: 'pnpm',
    })

    expect(result.filesWritten.length).toBeGreaterThanOrEqual(16)
    const pkgContent = JSON.parse(await readFile(path.join(targetDir, 'package.json'), 'utf8'))
    expect(pkgContent.name).toBe('demo-app')

    // Refuses overwriting non-empty directory without --force
    await expect(
      scaffoldProject({
        projectName: 'demo-app',
        targetDir,
        packageName: 'demo-app',
        features: { rbac: false, charts: false, screen: false, i18n: false },
        themePreset: 'default',
        packageManager: 'pnpm',
      }),
    ).rejects.toThrow(/not empty/)

    // Succeeds via CLI with --force --minimal --yes
    await writeFile(path.join(targetDir, 'existing.txt'), 'keep', 'utf8')
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      const code = await runCli(['demo-app', '--minimal', '--yes', '--force'], root)
      expect(code).toBe(0)
      expect(await runCli(['--help'], root)).toBe(0)
      expect(await runCli(['--version'], root)).toBe(0)
    } finally {
      logSpy.mockRestore()
    }
  })
})
