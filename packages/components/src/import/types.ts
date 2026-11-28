import type { MaybePromise, Recordable } from '@vebk/utils'

export interface ProImportColumn<TRow extends Recordable = Recordable> {
  prop: string
  label: string
  required?: boolean
  type?: 'string' | 'number' | 'email' | 'phone'
  pattern?: RegExp
  patternMessage?: string
  example?: string | number
  width?: string | number
  transform?: (rawValue: string) => any
  validator?: (value: any, row: TRow, rowIndex: number) => string | boolean | void
}

export interface ProImportParsedRow<TRow extends Recordable = Recordable> {
  rowIndex: number
  data: TRow
  errors: Record<string, string>
  valid: boolean
}

export interface ProImportProps<TRow extends Recordable = Recordable> {
  columns: ProImportColumn<TRow>[]
  modelValue?: boolean
  mode?: 'inline' | 'dialog'
  title?: string
  width?: string | number
  templateFilename?: string
  accept?: string
  maxRows?: number
  allowPartialImport?: boolean
  parseFile?: (file: File) => Promise<Recordable[]>
  onDownloadTemplate?: () => MaybePromise<void>
  validateRows?: (rows: TRow[]) => MaybePromise<Record<number, Record<string, string>>>
  onImport?: (validRows: TRow[]) => MaybePromise<any>
}
