export type VebkPackageName =
  | '@vebk/ui'
  | '@vebk/charts'
  | '@vebk/screen'
  | '@vebk/screen-geo'
  | '@vebk/screen-video'
  | '@vebk/screen-3d'
  | '@vebk/screen-designer'

export interface VebkComponentEntry {
  name: string
  package: VebkPackageName
  category: string
  summary: string
  keyProps: string[]
  keySlots?: string[]
  keyExpose?: string[]
}

export interface VebkHookEntry {
  package: '@vebk/ui' | '@vebk/screen' | '@vebk/screen-designer'
  name: string
  summary: string
}

export interface VebkUtilEntry {
  package:
    | '@vebk/ui'
    | '@vebk/ui/utils'
    | '@vebk/screen'
    | '@vebk/screen-geo'
    | '@vebk/screen-video'
    | '@vebk/screen-3d'
    | '@vebk/screen-designer'
  name: string
  summary: string
}

export interface VebkSchemaCatalog {
  name: string
  version: string
  generatedAt: string
  packages: VebkPackageName[]
  components: VebkComponentEntry[]
  hooks: VebkHookEntry[]
  utils: VebkUtilEntry[]
  antiPatterns: string[]
}

export type SearchItemKind = 'component' | 'hook' | 'util' | 'anti-pattern'

export interface CatalogSearchHit {
  kind: SearchItemKind
  name: string
  package: string
  category?: string
  summary: string
  score: number
}

export type ScaffoldPatternKey =
  | 'crud-table'
  | 'split-org-crud'
  | 'step-wizard'
  | 'tab-settings'
  | 'analytics-dashboard'
  | 'big-screen-command'
  | 'batch-import'

export interface AuditFinding {
  ruleId: string
  severity: 'error' | 'warning' | 'info'
  message: string
  recommendation: string
}

export interface CodeAuditReport {
  score: number
  passed: boolean
  summary: string
  findings: AuditFinding[]
}
