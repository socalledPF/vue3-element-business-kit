import type { VebkDictItem } from '@vebk/hooks'
import type { ComponentSize, Recordable } from '@vebk/utils'

export type ProQueryCombinator = 'and' | 'or'

export type ProQueryFieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'dict'
  | 'date'
  | 'datetime'
  | 'boolean'

export type ProQueryOperator =
  | 'eq'
  | 'ne'
  | 'contains'
  | 'notContains'
  | 'startsWith'
  | 'endsWith'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'between'
  | 'in'
  | 'notIn'
  | 'isEmpty'
  | 'isNotEmpty'

export interface ProQueryFieldOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
}

export interface ProQueryField {
  prop: string
  label: string
  type?: ProQueryFieldType
  operators?: ProQueryOperator[]
  defaultOperator?: ProQueryOperator
  defaultValue?: any
  options?: ProQueryFieldOption[]
  dictType?: string
  dictOptions?: VebkDictItem[]
  placeholder?: string
  multiple?: boolean
  fieldProps?: Recordable
}

export interface ProQueryRule {
  id: string
  field: string
  operator: ProQueryOperator
  value?: any
}

export interface ProQueryGroup {
  id: string
  combinator: ProQueryCombinator
  not?: boolean
  rules: Array<ProQueryRule | ProQueryGroup>
}

export interface FlattenQueryOptions {
  /** Key storing the serialized AST JSON object/string (default 'queryAst') */
  astKey?: string
  /** Whether to also hoist simple top-level AND `eq` rules into flat query keys (default true) */
  hoistSimpleEq?: boolean
  /** Serialize AST as JSON string instead of nested object (default false) */
  stringifyAst?: boolean
}

export interface ProQueryBuilderProps {
  modelValue?: ProQueryGroup
  fields: ProQueryField[]
  /** Maximum nesting depth for rule groups (default 3) */
  maxDepth?: number
  /** Allow toggling NOT negation on groups (default true) */
  allowNot?: boolean
  size?: ComponentSize
  card?: boolean
  readonly?: boolean
  disabled?: boolean
  showFooter?: boolean
  showApply?: boolean
  showReset?: boolean
  applyText?: string
  resetText?: string
}

export interface ProQueryBuilderExpose {
  getQuery: () => ProQueryGroup
  setQuery: (group: ProQueryGroup) => void
  reset: () => void
  toQueryParams: (options?: FlattenQueryOptions) => Recordable
  countRules: () => number
}
