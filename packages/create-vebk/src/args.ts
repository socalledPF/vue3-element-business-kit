import type { PackageManager, ParsedCliArgs, ThemePresetName } from './types'
import { version } from './version'

export const VALID_THEME_PRESETS: readonly ThemePresetName[] = [
  'enterprise-indigo',
  'default',
  'emerald',
  'amber',
  'crimson',
] as const

export const VALID_PACKAGE_MANAGERS: readonly PackageManager[] = ['pnpm', 'npm', 'yarn'] as const

export function detectPackageManager(userAgent = process.env.npm_config_user_agent): PackageManager {
  if (!userAgent) return 'pnpm'
  const lower = userAgent.toLowerCase()
  if (lower.startsWith('yarn/')) return 'yarn'
  if (lower.startsWith('npm/')) return 'npm'
  return 'pnpm'
}

export function toValidPackageName(input: string): string {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/^[._]+/, '')
    .replace(/[^a-z0-9-~]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
  return cleaned || 'vebk-admin-app'
}

export function isValidPackageName(name: string): boolean {
  return /^(?:@[a-z\d\-*~][a-z\d\-*._~]*\/)?[a-z\d\-~][a-z\d\-._~]*$/.test(name)
}

export function parseCliArgs(argv: string[]): ParsedCliArgs {
  const parsed: ParsedCliArgs = {
    yes: false,
    force: false,
    minimal: false,
    help: false,
    showVersion: false,
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (!arg) continue

    if (arg === '-h' || arg === '--help') {
      parsed.help = true
    } else if (arg === '-v' || arg === '--version') {
      parsed.showVersion = true
    } else if (arg === '-y' || arg === '--yes') {
      parsed.yes = true
    } else if (arg === '-f' || arg === '--force') {
      parsed.force = true
    } else if (arg === '--minimal') {
      parsed.minimal = true
    } else if (arg === '--rbac') {
      parsed.rbac = true
    } else if (arg === '--no-rbac') {
      parsed.rbac = false
    } else if (arg === '--charts') {
      parsed.charts = true
    } else if (arg === '--no-charts') {
      parsed.charts = false
    } else if (arg === '--screen') {
      parsed.screen = true
    } else if (arg === '--no-screen') {
      parsed.screen = false
    } else if (arg === '--i18n') {
      parsed.i18n = true
    } else if (arg === '--no-i18n') {
      parsed.i18n = false
    } else if (arg === '--theme' || arg.startsWith('--theme=')) {
      const value = arg.includes('=') ? arg.slice('--theme='.length) : argv[++i]
      if (!value || !VALID_THEME_PRESETS.includes(value as ThemePresetName)) {
        throw new Error(
          `Invalid --theme value "${value ?? ''}". Expected one of: ${VALID_THEME_PRESETS.join(', ')}`,
        )
      }
      parsed.themePreset = value as ThemePresetName
    } else if (arg === '--pm' || arg.startsWith('--pm=')) {
      const value = arg.includes('=') ? arg.slice('--pm='.length) : argv[++i]
      if (!value || !VALID_PACKAGE_MANAGERS.includes(value as PackageManager)) {
        throw new Error(
          `Invalid --pm value "${value ?? ''}". Expected one of: ${VALID_PACKAGE_MANAGERS.join(', ')}`,
        )
      }
      parsed.packageManager = value as PackageManager
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}. Run "npx @vebk/create --help" for usage.`)
    } else if (!parsed.targetDir) {
      parsed.targetDir = arg
    }
  }

  return parsed
}

export function formatHelpText(): string {
  return [
    `@vebk/create v${version} - Scaffold a Vue 3 + Element Plus + @vebk/ui enterprise admin app`,
    '',
    'Usage:',
    '  pnpm create @vebk [project-directory] [options]',
    '  npx @vebk/create [project-directory] [options]',
    '',
    'Options:',
    '  -y, --yes               Skip interactive prompts and use defaults',
    '  -f, --force             Overwrite non-empty target directory',
    '  --minimal               Minimal @vebk/ui CRUD template (disable RBAC/charts/screen/i18n)',
    '  --rbac / --no-rbac      Include RBAC permission store, v-permission & role matrix (default: on)',
    '  --charts / --no-charts  Include @vebk/charts + ECharts analytics dashboard (default: on)',
    '  --screen / --no-screen  Include @vebk/screen 1920x1080 big-screen command center (default: on)',
    '  --i18n / --no-i18n      Include zh-CN / en-US runtime locale switcher (default: on)',
    `  --theme <preset>        Theme preset: ${VALID_THEME_PRESETS.join(' | ')} (default: enterprise-indigo)`,
    '  --pm <manager>          Package manager hint: pnpm | npm | yarn',
    '  -v, --version           Display CLI version',
    '  -h, --help              Display this help message',
    '',
    'Examples:',
    '  pnpm create @vebk my-admin --yes',
    '  pnpm create @vebk my-crud --minimal --yes',
    '  pnpm create @vebk my-ops --charts --no-screen --theme emerald --yes',
  ].join('\n')
}
