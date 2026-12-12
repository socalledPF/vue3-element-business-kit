export type PackageManager = 'pnpm' | 'npm' | 'yarn'

export type ThemePresetName =
  | 'default'
  | 'enterprise-indigo'
  | 'emerald'
  | 'amber'
  | 'crimson'

export interface ScaffoldFeatures {
  rbac: boolean
  charts: boolean
  screen: boolean
  i18n: boolean
}

export interface ScaffoldOptions {
  projectName: string
  targetDir: string
  packageName: string
  features: ScaffoldFeatures
  themePreset: ThemePresetName
  packageManager: PackageManager
  force?: boolean
}

export interface ParsedCliArgs {
  targetDir?: string
  yes: boolean
  force: boolean
  minimal: boolean
  help: boolean
  showVersion: boolean
  rbac?: boolean
  charts?: boolean
  screen?: boolean
  i18n?: boolean
  themePreset?: ThemePresetName
  packageManager?: PackageManager
}

export interface GeneratedFile {
  path: string
  content: string
}

export interface ScaffoldResult {
  targetDir: string
  packageName: string
  filesWritten: string[]
  options: ScaffoldOptions
}
