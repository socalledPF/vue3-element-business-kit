import { execFile } from 'node:child_process'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import vue from '@vitejs/plugin-vue'
import fg from 'fast-glob'
import * as sass from 'sass'
import { build as viteBuild } from 'vite'
import { generateAiArtifacts } from './ai-gen'

const execFileAsync = promisify(execFile)

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '../../..')
const packagesDir = resolve(rootDir, 'packages')
const uiDir = resolve(packagesDir, 'ui')
const chartsDir = resolve(packagesDir, 'charts')
const screenDir = resolve(packagesDir, 'screen')
const themeSrcDir = resolve(packagesDir, 'theme/src')

const workspaceAliases = [
  { find: /^@vebk\/ui\/resolver$/, replacement: resolve(packagesDir, 'resolver/src/index.ts') },
  { find: /^@vebk\/ui$/, replacement: resolve(packagesDir, 'ui/src/index.ts') },
  { find: /^@vebk\/charts$/, replacement: resolve(packagesDir, 'charts/src/index.ts') },
  { find: /^@vebk\/charts\/(.+)$/, replacement: resolve(packagesDir, 'charts/src/$1') },
  { find: /^@vebk\/screen$/, replacement: resolve(packagesDir, 'screen/src/index.ts') },
  { find: /^@vebk\/screen\/(.+)$/, replacement: resolve(packagesDir, 'screen/src/$1') },
  { find: /^@vebk\/components$/, replacement: resolve(packagesDir, 'components/src/index.ts') },
  { find: /^@vebk\/components\/(.+)$/, replacement: resolve(packagesDir, 'components/src/$1') },
  { find: /^@vebk\/hooks$/, replacement: resolve(packagesDir, 'hooks/src/index.ts') },
  { find: /^@vebk\/hooks\/(.+)$/, replacement: resolve(packagesDir, 'hooks/src/$1') },
  { find: /^@vebk\/utils$/, replacement: resolve(packagesDir, 'utils/src/index.ts') },
  { find: /^@vebk\/utils\/(.+)$/, replacement: resolve(packagesDir, 'utils/src/$1') },
  { find: /^@vebk\/locale$/, replacement: resolve(packagesDir, 'locale/src/index.ts') },
  { find: /^@vebk\/locale\/(.+)$/, replacement: resolve(packagesDir, 'locale/src/$1') },
  { find: /^@vebk\/resolver$/, replacement: resolve(packagesDir, 'resolver/src/index.ts') },
]

const externalDeps = [
  'vue',
  'element-plus',
  /^element-plus\/.*/,
  '@element-plus/icons-vue',
  'unplugin-vue-components',
  'echarts',
  /^echarts\/.*/,
]

const multiEntries = {
  index: resolve(packagesDir, 'ui/src/index.ts'),
  'resolver/index': resolve(packagesDir, 'resolver/src/index.ts'),
  'locale/lang/zh-cn': resolve(packagesDir, 'locale/src/lang/zh-cn.ts'),
  'locale/lang/en': resolve(packagesDir, 'locale/src/lang/en.ts'),
}

const COMPONENT_NAMES = [
  'ProConfigProvider',
  'ProDictTag',
  'ProActionBar',
  'ProUpload',
  'ProForm',
  'ProFormList',
  'SchemaForm',
  'ProSelect',
  'ProSearch',
  'ProFilterViews',
  'ProPageLayout',
  'ProSplitLayout',
  'ProStepForm',
  'ProTabForm',
  'ProImport',
  'ProDescriptions',
  'ProTable',
  'ProDialog',
  'ProDrawer',
]

async function cleanOutputs() {
  const uiTargets = ['es', 'lib', 'dist', 'theme', 'global.d.ts', 'llms.txt', 'component-schema.json']
  const chartTargets = ['es', 'lib', 'dist', 'global.d.ts']
  const screenTargets = ['es', 'lib', 'dist', 'global.d.ts']
  await Promise.all([
    ...uiTargets.map((target) => rm(resolve(uiDir, target), { recursive: true, force: true })),
    ...chartTargets.map((target) => rm(resolve(chartsDir, target), { recursive: true, force: true })),
    ...screenTargets.map((target) => rm(resolve(screenDir, target), { recursive: true, force: true })),
  ])
}

async function buildModules() {
  // Pre-create nested output directories to avoid concurrent Windows mkdir races in Rollup
  await Promise.all([
    mkdir(resolve(uiDir, 'es/locale/lang'), { recursive: true }),
    mkdir(resolve(uiDir, 'es/resolver'), { recursive: true }),
    mkdir(resolve(uiDir, 'es/chunks'), { recursive: true }),
    mkdir(resolve(uiDir, 'lib/locale/lang'), { recursive: true }),
    mkdir(resolve(uiDir, 'lib/resolver'), { recursive: true }),
    mkdir(resolve(uiDir, 'lib/chunks'), { recursive: true }),
  ])

  // Build ESM
  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    plugins: [vue()],
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(uiDir, 'es'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: multiEntries,
        formats: ['es'],
      },
      rollupOptions: {
        external: externalDeps,
        output: {
          entryFileNames: '[name].mjs',
          chunkFileNames: 'chunks/[name]-[hash].mjs',
          exports: 'named',
        },
      },
    },
  })

  // Build CJS
  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    plugins: [vue()],
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(uiDir, 'lib'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: multiEntries,
        formats: ['cjs'],
      },
      rollupOptions: {
        external: externalDeps,
        output: {
          entryFileNames: '[name].cjs',
          chunkFileNames: 'chunks/[name]-[hash].cjs',
          exports: 'named',
        },
      },
    },
  })
}

async function buildFullBundle() {
  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    plugins: [vue()],
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(uiDir, 'dist'),
      emptyOutDir: true,
      minify: 'esbuild',
      sourcemap: false,
      lib: {
        entry: resolve(packagesDir, 'ui/src/index.ts'),
        name: 'VebkUI',
        formats: ['es', 'umd'],
        fileName: (format) => (format === 'es' ? 'index.full.mjs' : 'index.full.umd.js'),
      },
      rollupOptions: {
        external: ['vue', 'element-plus', '@element-plus/icons-vue'],
        output: {
          exports: 'named',
          globals: {
            vue: 'Vue',
            'element-plus': 'ElementPlus',
            '@element-plus/icons-vue': 'ElementPlusIconsVue',
          },
        },
      },
    },
  })
}

async function buildTheme() {
  const themeOutDir = resolve(uiDir, 'theme')
  const compCssOutDir = resolve(themeOutDir, 'components')
  await mkdir(compCssOutDir, { recursive: true })
  await mkdir(resolve(uiDir, 'dist'), { recursive: true })

  // Full index.css
  const fullCompiled = sass.compile(resolve(themeSrcDir, 'index.scss'), {
    style: 'compressed',
  })
  await writeFile(resolve(uiDir, 'dist/index.css'), fullCompiled.css, 'utf8')
  await writeFile(resolve(themeOutDir, 'index.css'), fullCompiled.css, 'utf8')

  // Base CSS
  const baseCompiled = sass.compile(resolve(themeSrcDir, 'base.scss'), {
    style: 'compressed',
  })
  await writeFile(resolve(themeOutDir, 'base.css'), baseCompiled.css, 'utf8')

  // Per-component CSS & style entry modules
  const componentScssFiles = await fg('components/*.scss', { cwd: themeSrcDir })
  for (const relPath of componentScssFiles) {
    const compiled = sass.compile(resolve(themeSrcDir, relPath), {
      style: 'compressed',
    })
    const cssName = relPath.replace(/\.scss$/, '.css')
    await writeFile(resolve(themeOutDir, cssName), compiled.css, 'utf8')

    const compSlug = relPath.replace(/^components\//, '').replace(/\.scss$/, '')
    const esStyleDir = resolve(uiDir, `es/components/${compSlug}/style`)
    const libStyleDir = resolve(uiDir, `lib/components/${compSlug}/style`)
    await mkdir(esStyleDir, { recursive: true })
    await mkdir(libStyleDir, { recursive: true })

    await writeFile(
      resolve(esStyleDir, 'css.mjs'),
      `import '../../../../theme/base.css'\nimport '../../../../theme/components/${compSlug}.css'\n`,
      'utf8',
    )
    await writeFile(
      resolve(esStyleDir, 'sass.mjs'),
      `import '../../../../theme/src/base.scss'\nimport '../../../../theme/src/components/${compSlug}.scss'\n`,
      'utf8',
    )
    await writeFile(
      resolve(libStyleDir, 'css.cjs'),
      `require('../../../../theme/base.css')\nrequire('../../../../theme/components/${compSlug}.css')\n`,
      'utf8',
    )
  }

  // Copy raw SCSS sources for Sass customization
  await cp(themeSrcDir, resolve(themeOutDir, 'src'), { recursive: true })
}

async function buildTypes() {
  const tsconfigPath = resolve(__dirname, '../tsconfig.build.json')
  const vueTscBin = resolve(
    rootDir,
    process.platform === 'win32' ? 'node_modules/.bin/vue-tsc.cmd' : 'node_modules/.bin/vue-tsc',
  )

  await execFileAsync(vueTscBin, ['-p', tsconfigPath], {
    cwd: rootDir,
    shell: process.platform === 'win32',
  })

  const typesRoot = resolve(uiDir, 'es/_types')
  const dtsFiles = await fg('**/*.d.ts', { cwd: typesRoot, absolute: true })

  const pkgTargets: Record<string, string> = {
    '@vebk/utils': resolve(typesRoot, 'utils/src/index'),
    '@vebk/locale': resolve(typesRoot, 'locale/src/index'),
    '@vebk/hooks': resolve(typesRoot, 'hooks/src/index'),
    '@vebk/components': resolve(typesRoot, 'components/src/index'),
    '@vebk/resolver': resolve(typesRoot, 'resolver/src/index'),
    '@vebk/ui': resolve(typesRoot, 'ui/src/index'),
  }

  const rewriteSpecifier = (filePath: string, specifier: string): string => {
    const fileDir = dirname(filePath)
    if (pkgTargets[specifier]) {
      let rel = relative(fileDir, pkgTargets[specifier]).replace(/\\/g, '/')
      if (!rel.startsWith('.')) rel = `./${rel}`
      return rel
    }
    const subMatch = specifier.match(/^@vebk\/(utils|locale|hooks|components|resolver|ui)\/(.+)$/)
    if (subMatch) {
      const [, pkg, subPath] = subMatch
      const absTarget = resolve(typesRoot, `${pkg}/src/${subPath}`)
      let rel = relative(fileDir, absTarget).replace(/\\/g, '/')
      if (!rel.startsWith('.')) rel = `./${rel}`
      return rel
    }
    return specifier
  }

  for (const filePath of dtsFiles) {
    const content = await readFile(filePath, 'utf8')
    const rewritten = content
      .replace(/(from\s+['"])(@vebk\/[^'"]+)(['"])/g, (_, pre: string, spec: string, post: string) => {
        return `${pre}${rewriteSpecifier(filePath, spec)}${post}`
      })
      .replace(
        /(import\(['"])(@vebk\/[^'"]+)(['"]\))/g,
        (_, pre: string, spec: string, post: string) => {
          return `${pre}${rewriteSpecifier(filePath, spec)}${post}`
        },
      )
    if (rewritten !== content) {
      await writeFile(filePath, rewritten, 'utf8')
    }
  }

  // Write top-level entry .d.ts shims
  await writeFile(
    resolve(uiDir, 'es/index.d.ts'),
    `export * from './_types/ui/src/index'\nexport { default } from './_types/ui/src/index'\n`,
    'utf8',
  )
  await mkdir(resolve(uiDir, 'es/resolver'), { recursive: true })
  await writeFile(
    resolve(uiDir, 'es/resolver/index.d.ts'),
    `export * from '../_types/resolver/src/index'\nexport { default } from '../_types/resolver/src/index'\n`,
    'utf8',
  )
  await mkdir(resolve(uiDir, 'es/locale/lang'), { recursive: true })
  await writeFile(
    resolve(uiDir, 'es/locale/lang/zh-cn.d.ts'),
    `export * from '../../_types/locale/src/lang/zh-cn'\nexport { default } from '../../_types/locale/src/lang/zh-cn'\n`,
    'utf8',
  )
  await writeFile(
    resolve(uiDir, 'es/locale/lang/en.d.ts'),
    `export * from '../../_types/locale/src/lang/en'\nexport { default } from '../../_types/locale/src/lang/en'\n`,
    'utf8',
  )

  // Generate Volar global.d.ts
  const globalEntries = COMPONENT_NAMES.map(
    (name) => `    ${name}: typeof import('@vebk/ui')['${name}']`,
  ).join('\n')
  const globalDts = `// Auto-generated Volar global component declarations for @vebk/ui
declare module 'vue' {
  export interface GlobalComponents {
${globalEntries}
  }
}

export {}
`
  await writeFile(resolve(uiDir, 'global.d.ts'), globalDts, 'utf8')
}

interface BundleBudgetRule {
  baseDir: string
  label: string
  relPath: string
  maxGzipKb: number
}

const BUNDLE_BUDGETS: BundleBudgetRule[] = [
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'es/index.mjs', maxGzipKb: 75 },
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'dist/index.full.mjs', maxGzipKb: 60 },
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'dist/index.full.umd.js', maxGzipKb: 55 },
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'dist/index.css', maxGzipKb: 10 },
  { baseDir: chartsDir, label: '@vebk/charts', relPath: 'es/index.mjs', maxGzipKb: 15 },
  { baseDir: chartsDir, label: '@vebk/charts', relPath: 'dist/index.css', maxGzipKb: 4 },
  { baseDir: screenDir, label: '@vebk/screen', relPath: 'es/index.mjs', maxGzipKb: 25 },
  { baseDir: screenDir, label: '@vebk/screen', relPath: 'dist/index.css', maxGzipKb: 6 },
]

async function buildChartsPackage() {
  await Promise.all([
    mkdir(resolve(chartsDir, 'es'), { recursive: true }),
    mkdir(resolve(chartsDir, 'lib'), { recursive: true }),
    mkdir(resolve(chartsDir, 'dist'), { recursive: true }),
  ])

  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    plugins: [vue()],
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(chartsDir, 'es'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: resolve(chartsDir, 'src/index.ts'),
        formats: ['es'],
      },
      rollupOptions: {
        external: externalDeps,
        output: {
          entryFileNames: 'index.mjs',
          exports: 'named',
        },
      },
    },
  })

  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    plugins: [vue()],
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(chartsDir, 'lib'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: resolve(chartsDir, 'src/index.ts'),
        formats: ['cjs'],
      },
      rollupOptions: {
        external: externalDeps,
        output: {
          entryFileNames: 'index.cjs',
          exports: 'named',
        },
      },
    },
  })

  const compiledCss = sass.compile(resolve(chartsDir, 'src/styles/index.scss'), {
    style: 'compressed',
  })
  await writeFile(resolve(chartsDir, 'dist/index.css'), compiledCss.css, 'utf8')

  const tsconfigPath = resolve(__dirname, '../tsconfig.charts.json')
  const vueTscBin = resolve(
    rootDir,
    process.platform === 'win32' ? 'node_modules/.bin/vue-tsc.cmd' : 'node_modules/.bin/vue-tsc',
  )
  await execFileAsync(vueTscBin, ['-p', tsconfigPath], {
    cwd: rootDir,
    shell: process.platform === 'win32',
  })

  const typesRoot = resolve(chartsDir, 'es/_types')
  const dtsFiles = await fg('**/*.d.ts', { cwd: typesRoot, absolute: true })
  const pkgTargets: Record<string, string> = {
    '@vebk/utils': resolve(typesRoot, 'utils/src/index'),
    '@vebk/locale': resolve(typesRoot, 'locale/src/index'),
    '@vebk/hooks': resolve(typesRoot, 'hooks/src/index'),
    '@vebk/charts': resolve(typesRoot, 'charts/src/index'),
  }

  for (const filePath of dtsFiles) {
    const content = await readFile(filePath, 'utf8')
    const fileDir = dirname(filePath)
    const rewritten = content.replace(
      /(from\s+['"])(@vebk\/[^'"]+)(['"])/g,
      (_, pre: string, spec: string, post: string) => {
        if (!pkgTargets[spec]) return `${pre}${spec}${post}`
        let rel = relative(fileDir, pkgTargets[spec]).replace(/\\/g, '/')
        if (!rel.startsWith('.')) rel = `./${rel}`
        return `${pre}${rel}${post}`
      },
    )
    if (rewritten !== content) {
      await writeFile(filePath, rewritten, 'utf8')
    }
  }

  await writeFile(
    resolve(chartsDir, 'es/index.d.ts'),
    `export * from './_types/charts/src/index'\nexport { default } from './_types/charts/src/index'\n`,
    'utf8',
  )
  await writeFile(
    resolve(chartsDir, 'global.d.ts'),
    `// Auto-generated Volar global component declarations for @vebk/charts
declare module 'vue' {
  export interface GlobalComponents {
    ProStatCard: typeof import('@vebk/charts')['ProStatCard']
    ProChart: typeof import('@vebk/charts')['ProChart']
  }
}

export {}
`,
    'utf8',
  )
}

const SCREEN_COMPONENT_NAMES = [
  'ScreenContainer',
  'ScreenHeader',
  'ScreenGrid',
  'ScreenPanel',
  'ScreenNumberFlip',
  'ScreenMetricCard',
  'ScreenScrollBoard',
  'ScreenRankBar',
  'ScreenChartCard',
  'ScreenMapStage',
  'ScreenVideoWall',
  'ScreenRenderer',
]

async function buildScreenPackage() {
  await Promise.all([
    mkdir(resolve(screenDir, 'es'), { recursive: true }),
    mkdir(resolve(screenDir, 'lib'), { recursive: true }),
    mkdir(resolve(screenDir, 'dist'), { recursive: true }),
  ])

  const screenExternalDeps = [...externalDeps, '@vebk/charts', /^@vebk\/charts\/.*/]

  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    plugins: [vue()],
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(screenDir, 'es'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: resolve(screenDir, 'src/index.ts'),
        formats: ['es'],
      },
      rollupOptions: {
        external: screenExternalDeps,
        output: {
          entryFileNames: 'index.mjs',
          exports: 'named',
        },
      },
    },
  })

  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    plugins: [vue()],
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(screenDir, 'lib'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: resolve(screenDir, 'src/index.ts'),
        formats: ['cjs'],
      },
      rollupOptions: {
        external: screenExternalDeps,
        output: {
          entryFileNames: 'index.cjs',
          exports: 'named',
        },
      },
    },
  })

  const compiledCss = sass.compile(resolve(screenDir, 'src/styles/index.scss'), {
    style: 'compressed',
  })
  await writeFile(resolve(screenDir, 'dist/index.css'), compiledCss.css, 'utf8')

  const tsconfigPath = resolve(__dirname, '../tsconfig.screen.json')
  const vueTscBin = resolve(
    rootDir,
    process.platform === 'win32' ? 'node_modules/.bin/vue-tsc.cmd' : 'node_modules/.bin/vue-tsc',
  )
  await execFileAsync(vueTscBin, ['-p', tsconfigPath], {
    cwd: rootDir,
    shell: process.platform === 'win32',
  })

  const typesRoot = resolve(screenDir, 'es/_types')
  const dtsFiles = await fg('**/*.d.ts', { cwd: typesRoot, absolute: true })
  const pkgTargets: Record<string, string> = {
    '@vebk/utils': resolve(typesRoot, 'utils/src/index'),
    '@vebk/locale': resolve(typesRoot, 'locale/src/index'),
    '@vebk/hooks': resolve(typesRoot, 'hooks/src/index'),
    '@vebk/charts': resolve(typesRoot, 'charts/src/index'),
    '@vebk/screen': resolve(typesRoot, 'screen/src/index'),
  }

  for (const filePath of dtsFiles) {
    const content = await readFile(filePath, 'utf8')
    const fileDir = dirname(filePath)
    const rewritten = content.replace(
      /(from\s+['"])(@vebk\/[^'"]+)(['"])/g,
      (_, pre: string, spec: string, post: string) => {
        if (!pkgTargets[spec]) return `${pre}${spec}${post}`
        let rel = relative(fileDir, pkgTargets[spec]).replace(/\\/g, '/')
        if (!rel.startsWith('.')) rel = `./${rel}`
        return `${pre}${rel}${post}`
      },
    )
    if (rewritten !== content) {
      await writeFile(filePath, rewritten, 'utf8')
    }
  }

  await writeFile(
    resolve(screenDir, 'es/index.d.ts'),
    `export * from './_types/screen/src/index'\nexport { default } from './_types/screen/src/index'\n`,
    'utf8',
  )

  const globalEntries = SCREEN_COMPONENT_NAMES.map(
    (name) => `    ${name}: typeof import('@vebk/screen')['${name}']`,
  ).join('\n')
  await writeFile(
    resolve(screenDir, 'global.d.ts'),
    `// Auto-generated Volar global component declarations for @vebk/screen
declare module 'vue' {
  export interface GlobalComponents {
${globalEntries}
  }
}

export {}
`,
    'utf8',
  )
}

async function checkBundleBudgets() {
  const violations: string[] = []
  console.log('[vebk/build] Bundle size & gzip budget report:')

  for (const rule of BUNDLE_BUDGETS) {
    const absPath = resolve(rule.baseDir, rule.relPath)
    const buf = await readFile(absPath)
    const rawKb = buf.byteLength / 1024
    const gzipKb = gzipSync(buf, { level: 9 }).byteLength / 1024
    const passed = gzipKb <= rule.maxGzipKb
    const status = passed ? 'OK' : 'EXCEEDED'
    const displayPath = `${rule.label}/${rule.relPath}`

    console.log(
      `  ${status.padEnd(8)} ${displayPath.padEnd(36)} raw: ${rawKb.toFixed(2).padStart(7)} kB | gzip: ${gzipKb.toFixed(2).padStart(6)} kB / ${rule.maxGzipKb} kB`,
    )
    if (!passed) {
      violations.push(
        `${displayPath} gzip size (${gzipKb.toFixed(2)} kB) exceeds budget (${rule.maxGzipKb} kB)`,
      )
    }
  }

  if (violations.length > 0) {
    throw new Error(`Bundle size budget exceeded:\n- ${violations.join('\n- ')}`)
  }
}

async function run() {
  const start = Date.now()
  console.log('[vebk/build] Cleaning previous outputs...')
  await cleanOutputs()

  console.log('[vebk/build] Building @vebk/ui ESM and CJS modules...')
  await buildModules()

  console.log('[vebk/build] Building @vebk/ui full ESM + UMD bundles...')
  await buildFullBundle()

  console.log('[vebk/build] Compiling theme SCSS & per-component CSS...')
  await buildTheme()

  console.log('[vebk/build] Generating @vebk/ui TypeScript declarations & Volar global.d.ts...')
  await buildTypes()

  console.log('[vebk/build] Building independent @vebk/charts package...')
  await buildChartsPackage()

  console.log('[vebk/build] Building independent @vebk/screen package...')
  await buildScreenPackage()

  console.log('[vebk/build] Generating AI-Native llms.txt & component-schema.json...')
  await generateAiArtifacts(rootDir)

  await checkBundleBudgets()

  const elapsed = ((Date.now() - start) / 1000).toFixed(2)
  console.log(
    `[vebk/build] Done in ${elapsed}s -> ${posix.normalize('packages/ui')}, ${posix.normalize('packages/charts')} & ${posix.normalize('packages/screen')}`,
  )
}

run().catch((err) => {
  console.error('[vebk/build] Build failed:', err)
  process.exit(1)
})
