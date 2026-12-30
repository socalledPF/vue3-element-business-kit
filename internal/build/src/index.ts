import { execFile } from 'node:child_process'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import vue from '@vitejs/plugin-vue'
import fg from 'fast-glob'
import * as sass from 'sass'
import { build as viteBuild, transformWithEsbuild } from 'vite'
import { generateAiArtifacts } from './ai-gen'

const execFileAsync = promisify(execFile)

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '../../..')
const packagesDir = resolve(rootDir, 'packages')
const uiDir = resolve(packagesDir, 'ui')
const chartsDir = resolve(packagesDir, 'charts')
const screenDir = resolve(packagesDir, 'screen')
const screenGeoDir = resolve(packagesDir, 'screen-geo')
const screenVideoDir = resolve(packagesDir, 'screen-video')
const screen3dDir = resolve(packagesDir, 'screen-3d')
const screenDesignerDir = resolve(packagesDir, 'screen-designer')
const createVebkDir = resolve(packagesDir, 'create-vebk')
const mcpDir = resolve(packagesDir, 'mcp')
const themeSrcDir = resolve(packagesDir, 'theme/src')

const workspaceAliases = [
  { find: /^@vebk\/ui\/resolver$/, replacement: resolve(packagesDir, 'resolver/src/index.ts') },
  { find: /^@vebk\/ui\/utils$/, replacement: resolve(packagesDir, 'utils/src/kit.ts') },
  { find: /^@vebk\/ui$/, replacement: resolve(packagesDir, 'ui/src/index.ts') },
  { find: /^@vebk\/charts$/, replacement: resolve(packagesDir, 'charts/src/index.ts') },
  { find: /^@vebk\/charts\/(.+)$/, replacement: resolve(packagesDir, 'charts/src/$1') },
  { find: /^@vebk\/screen$/, replacement: resolve(packagesDir, 'screen/src/index.ts') },
  { find: /^@vebk\/screen\/(.+)$/, replacement: resolve(packagesDir, 'screen/src/$1') },
  { find: /^@vebk\/screen-geo$/, replacement: resolve(packagesDir, 'screen-geo/src/index.ts') },
  { find: /^@vebk\/screen-video$/, replacement: resolve(packagesDir, 'screen-video/src/index.ts') },
  { find: /^@vebk\/screen-3d$/, replacement: resolve(packagesDir, 'screen-3d/src/index.ts') },
  { find: /^@vebk\/screen-designer$/, replacement: resolve(packagesDir, 'screen-designer/src/index.ts') },
  { find: /^@vebk\/screen-designer\/(.+)$/, replacement: resolve(packagesDir, 'screen-designer/src/$1') },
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
  'utils/index': resolve(packagesDir, 'utils/src/kit.ts'),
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
  'ProTimeline',
  'ProDiff',
  'ProQueryBuilder',
]

async function cleanOutputs() {
  const uiTargets = ['es', 'lib', 'dist', 'theme', 'global.d.ts', 'llms.txt', 'component-schema.json']
  const chartTargets = ['es', 'lib', 'dist', 'global.d.ts']
  const screenTargets = ['es', 'lib', 'dist', 'global.d.ts']
  await Promise.all([
    ...uiTargets.map((target) => rm(resolve(uiDir, target), { recursive: true, force: true })),
    ...chartTargets.map((target) => rm(resolve(chartsDir, target), { recursive: true, force: true })),
    ...screenTargets.map((target) => rm(resolve(screenDir, target), { recursive: true, force: true })),
    rm(resolve(screenGeoDir, 'es'), { recursive: true, force: true }),
    rm(resolve(screenGeoDir, 'lib'), { recursive: true, force: true }),
    rm(resolve(screenVideoDir, 'es'), { recursive: true, force: true }),
    rm(resolve(screenVideoDir, 'lib'), { recursive: true, force: true }),
    rm(resolve(screen3dDir, 'es'), { recursive: true, force: true }),
    rm(resolve(screen3dDir, 'lib'), { recursive: true, force: true }),
    rm(resolve(screenDesignerDir, 'es'), { recursive: true, force: true }),
    rm(resolve(screenDesignerDir, 'lib'), { recursive: true, force: true }),
    rm(resolve(screenDesignerDir, 'dist'), { recursive: true, force: true }),
    rm(resolve(screenDesignerDir, 'global.d.ts'), { recursive: true, force: true }),
    rm(resolve(createVebkDir, 'dist'), { recursive: true, force: true }),
    rm(resolve(mcpDir, 'dist'), { recursive: true, force: true }),
    rm(resolve(mcpDir, 'data'), { recursive: true, force: true }),
  ])
}

async function buildModules() {
  // Pre-create nested output directories to avoid concurrent Windows mkdir races in Rollup
  await Promise.all([
    mkdir(resolve(uiDir, 'es/locale/lang'), { recursive: true }),
    mkdir(resolve(uiDir, 'es/resolver'), { recursive: true }),
    mkdir(resolve(uiDir, 'es/utils'), { recursive: true }),
    mkdir(resolve(uiDir, 'es/chunks'), { recursive: true }),
    mkdir(resolve(uiDir, 'lib/locale/lang'), { recursive: true }),
    mkdir(resolve(uiDir, 'lib/resolver'), { recursive: true }),
    mkdir(resolve(uiDir, 'lib/utils'), { recursive: true }),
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

  // Vite 6 lib mode disables minifyWhitespace on ES outputs; minify full CDN ESM cleanly via esbuild
  const fullMjsPath = resolve(uiDir, 'dist/index.full.mjs')
  const fullMjsRaw = await readFile(fullMjsPath, 'utf8')
  const minified = await transformWithEsbuild(fullMjsRaw, 'index.full.mjs', {
    minify: true,
    format: 'esm',
  })
  await writeFile(fullMjsPath, minified.code, 'utf8')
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

async function runVueTsc(tsconfigPath: string) {
  const vueTscJs = resolve(rootDir, 'node_modules/vue-tsc/bin/vue-tsc.js')
  await execFileAsync(process.execPath, [vueTscJs, '-p', tsconfigPath], {
    cwd: rootDir,
  })
}

async function rewriteDtsSpecifiers(
  typesRoot: string,
  pkgTargets: Record<string, string>,
  subpathPattern: RegExp,
  disallowedPrivatePattern: RegExp,
) {
  const dtsFiles = await fg('**/*.d.ts', { cwd: typesRoot, absolute: true })

  const rewriteSpecifier = (filePath: string, specifier: string): string => {
    const fileDir = dirname(filePath)
    if (pkgTargets[specifier]) {
      let rel = relative(fileDir, pkgTargets[specifier]).replace(/\\/g, '/')
      if (!rel.startsWith('.')) rel = `./${rel}`
      return rel
    }
    const subMatch = specifier.match(subpathPattern)
    if (subMatch) {
      const [, pkg, subPath] = subMatch
      const absTarget = resolve(typesRoot, `${pkg}/src/${subPath}`)
      let rel = relative(fileDir, absTarget).replace(/\\/g, '/')
      if (!rel.startsWith('.')) rel = `./${rel}`
      return rel
    }
    return specifier
  }

  const leaked: string[] = []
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
    if (disallowedPrivatePattern.test(rewritten)) {
      leaked.push(relative(rootDir, filePath).replace(/\\/g, '/'))
    }
  }

  if (leaked.length > 0) {
    throw new Error(
      `[vebk/build] Private workspace .d.ts specifiers leaked in:\n${leaked.join('\n')}`,
    )
  }
}

async function buildTypes() {
  const tsconfigPath = resolve(__dirname, '../tsconfig.build.json')
  await runVueTsc(tsconfigPath)

  const typesRoot = resolve(uiDir, 'es/_types')
  const pkgTargets: Record<string, string> = {
    '@vebk/utils': resolve(typesRoot, 'utils/src/index'),
    '@vebk/locale': resolve(typesRoot, 'locale/src/index'),
    '@vebk/hooks': resolve(typesRoot, 'hooks/src/index'),
    '@vebk/components': resolve(typesRoot, 'components/src/index'),
    '@vebk/resolver': resolve(typesRoot, 'resolver/src/index'),
    '@vebk/ui': resolve(typesRoot, 'ui/src/index'),
  }

  await rewriteDtsSpecifiers(
    typesRoot,
    pkgTargets,
    /^@vebk\/(utils|locale|hooks|components|resolver|ui)\/(.+)$/,
    /['"]@vebk\/(utils|locale|hooks|components|resolver|theme)(\/[^'"]*)?['"]/,
  )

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
  await mkdir(resolve(uiDir, 'es/utils'), { recursive: true })
  await writeFile(
    resolve(uiDir, 'es/utils/index.d.ts'),
    `export * from '../_types/utils/src/kit'\n`,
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

  export interface GlobalDirectives {
    vPermission: typeof import('@vebk/ui')['vPermission']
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
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'es/index.mjs', maxGzipKb: 85 },
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'es/utils/index.mjs', maxGzipKb: 10 },
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'dist/index.full.mjs', maxGzipKb: 66 },
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'dist/index.full.umd.js', maxGzipKb: 66 },
  { baseDir: uiDir, label: '@vebk/ui', relPath: 'dist/index.css', maxGzipKb: 10 },
  { baseDir: chartsDir, label: '@vebk/charts', relPath: 'es/index.mjs', maxGzipKb: 15 },
  { baseDir: chartsDir, label: '@vebk/charts', relPath: 'dist/index.css', maxGzipKb: 4 },
  { baseDir: screenDir, label: '@vebk/screen', relPath: 'es/index.mjs', maxGzipKb: 48 },
  { baseDir: screenDir, label: '@vebk/screen', relPath: 'dist/index.css', maxGzipKb: 8 },
  { baseDir: screenGeoDir, label: '@vebk/screen-geo', relPath: 'es/index.mjs', maxGzipKb: 8 },
  { baseDir: screenVideoDir, label: '@vebk/screen-video', relPath: 'es/index.mjs', maxGzipKb: 8 },
  { baseDir: screen3dDir, label: '@vebk/screen-3d', relPath: 'es/index.mjs', maxGzipKb: 12 },
  { baseDir: screenDesignerDir, label: '@vebk/screen-designer', relPath: 'es/index.mjs', maxGzipKb: 45 },
  { baseDir: screenDesignerDir, label: '@vebk/screen-designer', relPath: 'dist/index.css', maxGzipKb: 6 },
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
  await runVueTsc(tsconfigPath)

  const typesRoot = resolve(chartsDir, 'es/_types')
  const pkgTargets: Record<string, string> = {
    '@vebk/utils': resolve(typesRoot, 'utils/src/index'),
    '@vebk/locale': resolve(typesRoot, 'locale/src/index'),
    '@vebk/hooks': resolve(typesRoot, 'hooks/src/index'),
    '@vebk/charts': resolve(typesRoot, 'charts/src/index'),
  }

  await rewriteDtsSpecifiers(
    typesRoot,
    pkgTargets,
    /^@vebk\/(utils|locale|hooks|charts)\/(.+)$/,
    /['"]@vebk\/(utils|locale|hooks|components|resolver|theme)(\/[^'"]*)?['"]/,
  )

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
  'ScreenDecoration',
  'ScreenRenderer',
  'ScreenCarousel',
  'ScreenTabStage',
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
  await runVueTsc(tsconfigPath)

  const typesRoot = resolve(screenDir, 'es/_types')
  const pkgTargets: Record<string, string> = {
    '@vebk/utils': resolve(typesRoot, 'utils/src/index'),
    '@vebk/locale': resolve(typesRoot, 'locale/src/index'),
    '@vebk/hooks': resolve(typesRoot, 'hooks/src/index'),
    '@vebk/screen': resolve(typesRoot, 'screen/src/index'),
  }

  await rewriteDtsSpecifiers(
    typesRoot,
    pkgTargets,
    /^@vebk\/(utils|locale|hooks|screen)\/(.+)$/,
    /['"]@vebk\/(utils|locale|hooks|components|resolver|theme)(\/[^'"]*)?['"]/,
  )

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

async function buildScreenAdapterPackage(
  pkgDir: string,
  tsconfigName: string,
  extraExternal: Array<string | RegExp>,
) {
  await Promise.all([
    mkdir(resolve(pkgDir, 'es'), { recursive: true }),
    mkdir(resolve(pkgDir, 'lib'), { recursive: true }),
  ])

  const ext = [...externalDeps, '@vebk/screen', ...extraExternal]

  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(pkgDir, 'es'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: resolve(pkgDir, 'src/index.ts'),
        formats: ['es'],
      },
      rollupOptions: {
        external: ext,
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
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(pkgDir, 'lib'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: resolve(pkgDir, 'src/index.ts'),
        formats: ['cjs'],
      },
      rollupOptions: {
        external: ext,
        output: {
          entryFileNames: 'index.cjs',
          exports: 'named',
        },
      },
    },
  })

  await runVueTsc(resolve(__dirname, `../${tsconfigName}`))
}

async function buildScreenDesignerPackage() {
  await Promise.all([
    mkdir(resolve(screenDesignerDir, 'es'), { recursive: true }),
    mkdir(resolve(screenDesignerDir, 'lib'), { recursive: true }),
    mkdir(resolve(screenDesignerDir, 'dist'), { recursive: true }),
  ])

  const designerExternalDeps = [
    ...externalDeps,
    '@vebk/charts',
    /^@vebk\/charts\/.*/,
    '@vebk/screen',
    /^@vebk\/screen\/.*/,
  ]

  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    plugins: [vue()],
    resolve: { alias: workspaceAliases },
    build: {
      outDir: resolve(screenDesignerDir, 'es'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: resolve(screenDesignerDir, 'src/index.ts'),
        formats: ['es'],
      },
      rollupOptions: {
        external: designerExternalDeps,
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
      outDir: resolve(screenDesignerDir, 'lib'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      lib: {
        entry: resolve(screenDesignerDir, 'src/index.ts'),
        formats: ['cjs'],
      },
      rollupOptions: {
        external: designerExternalDeps,
        output: {
          entryFileNames: 'index.cjs',
          exports: 'named',
        },
      },
    },
  })

  const compiledCss = sass.compile(resolve(screenDesignerDir, 'src/styles/index.scss'), {
    style: 'compressed',
  })
  await writeFile(resolve(screenDesignerDir, 'dist/index.css'), compiledCss.css, 'utf8')

  await runVueTsc(resolve(__dirname, '../tsconfig.screen-designer.json'))

  await writeFile(
    resolve(screenDesignerDir, 'global.d.ts'),
    `// Auto-generated Volar global component declarations for @vebk/screen-designer
declare module 'vue' {
  export interface GlobalComponents {
    ScreenDesigner: typeof import('@vebk/screen-designer')['ScreenDesigner']
  }
}

export {}
`,
    'utf8',
  )
}

async function buildCreateVebkPackage() {
  await mkdir(resolve(createVebkDir, 'dist'), { recursive: true })

  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: resolve(createVebkDir, 'dist'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      ssr: true,
      target: 'node20',
      rollupOptions: {
        input: {
          index: resolve(createVebkDir, 'src/index.ts'),
          cli: resolve(createVebkDir, 'src/bin.ts'),
        },
        external: [/^node:.*/],
        output: {
          format: 'es',
          entryFileNames: '[name].mjs',
          chunkFileNames: 'chunks/[name]-[hash].mjs',
          banner: (chunk) => (chunk.name === 'cli' ? '#!/usr/bin/env node\n' : ''),
        },
      },
    },
  })

  await runVueTsc(resolve(__dirname, '../tsconfig.create-vebk.json'))
}

async function buildMcpPackage() {
  await mkdir(resolve(mcpDir, 'dist'), { recursive: true })

  await viteBuild({
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: resolve(mcpDir, 'dist'),
      emptyOutDir: false,
      minify: false,
      sourcemap: false,
      ssr: true,
      target: 'node20',
      rollupOptions: {
        input: {
          index: resolve(mcpDir, 'src/index.ts'),
          cli: resolve(mcpDir, 'src/bin.ts'),
        },
        external: [/^node:.*/, '@modelcontextprotocol/sdk', /^@modelcontextprotocol\/sdk\/.*/, 'zod'],
        output: {
          format: 'es',
          entryFileNames: '[name].mjs',
          chunkFileNames: 'chunks/[name]-[hash].mjs',
          banner: (chunk) => (chunk.name === 'cli' ? '#!/usr/bin/env node\n' : ''),
        },
      },
    },
  })

  await runVueTsc(resolve(__dirname, '../tsconfig.mcp.json'))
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

  console.log('[vebk/build] Building @vebk/screen-geo, @vebk/screen-video & @vebk/screen-3d adapter packages...')
  await buildScreenAdapterPackage(screenGeoDir, 'tsconfig.screen-geo.json', [
    'maplibre-gl',
    '@amap/amap-jsapi-loader',
  ])
  await buildScreenAdapterPackage(screenVideoDir, 'tsconfig.screen-video.json', [
    'hls.js',
    'flv.js',
  ])
  await buildScreenAdapterPackage(screen3dDir, 'tsconfig.screen-3d.json', [
    'three',
    '@tresjs/core',
  ])

  console.log('[vebk/build] Building independent @vebk/screen-designer studio package...')
  await buildScreenDesignerPackage()

  console.log('[vebk/build] Building @vebk/create CLI package...')
  await buildCreateVebkPackage()

  console.log('[vebk/build] Building @vebk/mcp server package...')
  await buildMcpPackage()

  console.log('[vebk/build] Generating AI-Native llms.txt & component-schema.json...')
  await generateAiArtifacts(rootDir)

  await checkBundleBudgets()

  const elapsed = ((Date.now() - start) / 1000).toFixed(2)
  console.log(
    `[vebk/build] Done in ${elapsed}s -> ${posix.normalize('packages/ui')}, ${posix.normalize('packages/charts')}, ${posix.normalize('packages/screen')}, ${posix.normalize('packages/create-vebk')} & ${posix.normalize('packages/mcp')}`,
  )
}

run().catch((err) => {
  console.error('[vebk/build] Build failed:', err)
  process.exit(1)
})
