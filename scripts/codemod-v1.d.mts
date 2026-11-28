export interface CodemodTransformResult {
  code: string
  changed: boolean
  changes: string[]
  warnings: string[]
}

export interface CodemodRunReport {
  scanned: number
  modified: number
  files: Array<{ file: string; changes: string[] }>
  warnings: string[]
}

export function transformSource(code: string, filename?: string): CodemodTransformResult
export function runCodemod(targetPath: string, options?: { write?: boolean }): CodemodRunReport
