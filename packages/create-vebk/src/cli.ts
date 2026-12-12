import path from 'node:path'
import { createInterface } from 'node:readline/promises'
import {
  detectPackageManager,
  formatHelpText,
  parseCliArgs,
  toValidPackageName,
  VALID_THEME_PRESETS,
} from './args'
import { scaffoldProject } from './generator'
import type { ScaffoldOptions, ThemePresetName } from './types'
import { version } from './version'

const COLOR = {
  cyan: (text: string) => `\x1b[36m${text}\x1b[0m`,
  green: (text: string) => `\x1b[32m${text}\x1b[0m`,
  dim: (text: string) => `\x1b[2m${text}\x1b[0m`,
  bold: (text: string) => `\x1b[1m${text}\x1b[0m`,
  red: (text: string) => `\x1b[31m${text}\x1b[0m`,
}

async function promptText(
  rl: ReturnType<typeof createInterface>,
  label: string,
  defaultValue: string,
): Promise<string> {
  const answer = (await rl.question(`${label} ${COLOR.dim(`(${defaultValue})`)}: `)).trim()
  return answer || defaultValue
}

async function promptConfirm(
  rl: ReturnType<typeof createInterface>,
  label: string,
  defaultValue: boolean,
): Promise<boolean> {
  const hint = defaultValue ? 'Y/n' : 'y/N'
  const answer = (await rl.question(`${label} ${COLOR.dim(`(${hint})`)}: `)).trim().toLowerCase()
  if (!answer) return defaultValue
  return answer === 'y' || answer === 'yes'
}

export async function runCli(
  argv: string[] = process.argv.slice(2),
  cwd: string = process.cwd(),
): Promise<number> {
  const parsed = parseCliArgs(argv)

  if (parsed.help) {
    console.log(formatHelpText())
    return 0
  }

  if (parsed.showVersion) {
    console.log(version)
    return 0
  }

  const defaultFeatureState = !parsed.minimal
  let targetDirInput = parsed.targetDir || 'vebk-admin-app'
  let rbac = parsed.rbac ?? defaultFeatureState
  let charts = parsed.charts ?? defaultFeatureState
  let screen = parsed.screen ?? defaultFeatureState
  let i18n = parsed.i18n ?? defaultFeatureState
  let themePreset: ThemePresetName = parsed.themePreset ?? 'enterprise-indigo'
  const packageManager = parsed.packageManager ?? detectPackageManager()

  const interactive = !parsed.yes && Boolean(process.stdin.isTTY && process.stdout.isTTY)

  if (interactive) {
    console.log('')
    console.log(COLOR.bold(COLOR.cyan(`@vebk/create v${version} — Enterprise Vue 3 + @vebk/ui Scaffolder`)))
    console.log('')

    const rl = createInterface({ input: process.stdin, output: process.stdout })
    try {
      if (!parsed.targetDir) {
        targetDirInput = await promptText(rl, 'Project directory', targetDirInput)
      }
      if (parsed.rbac === undefined && !parsed.minimal) {
        rbac = await promptConfirm(rl, 'Include RBAC permissions & role matrix?', rbac)
      }
      if (parsed.charts === undefined && !parsed.minimal) {
        charts = await promptConfirm(rl, 'Include @vebk/charts + ECharts analytics dashboard?', charts)
      }
      if (parsed.screen === undefined && !parsed.minimal) {
        screen = await promptConfirm(rl, 'Include @vebk/screen 1920x1080 big-screen cockpit?', screen)
      }
      if (parsed.i18n === undefined && !parsed.minimal) {
        i18n = await promptConfirm(rl, 'Include zh-CN / en-US runtime i18n switcher?', i18n)
      }
      if (!parsed.themePreset) {
        const picked = await promptText(
          rl,
          `Default theme preset [${VALID_THEME_PRESETS.join('/')}]`,
          themePreset,
        )
        if (VALID_THEME_PRESETS.includes(picked as ThemePresetName)) {
          themePreset = picked as ThemePresetName
        }
      }
    } finally {
      rl.close()
    }
  }

  const resolvedDir = path.resolve(cwd, targetDirInput)
  const baseName = path.basename(resolvedDir)
  const options: ScaffoldOptions = {
    projectName: baseName,
    targetDir: resolvedDir,
    packageName: toValidPackageName(baseName),
    features: { rbac, charts, screen, i18n },
    themePreset,
    packageManager,
    force: parsed.force,
  }

  const result = await scaffoldProject(options)
  const relativeDir = path.relative(cwd, result.targetDir) || '.'
  const installCmd = packageManager === 'npm' ? 'npm install' : `${packageManager} install`
  const devCmd = packageManager === 'npm' ? 'npm run dev' : `${packageManager} dev`

  console.log('')
  console.log(COLOR.green(`✓ Scaffolded "${result.packageName}" (${result.filesWritten.length} files)`))
  console.log(COLOR.dim(`  Location: ${result.targetDir}`))
  console.log('')
  console.log('Next steps:')
  if (relativeDir !== '.') {
    console.log(`  cd ${relativeDir}`)
  }
  console.log(`  ${installCmd}`)
  console.log(`  ${devCmd}`)
  console.log('')

  return 0
}

