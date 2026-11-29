import type { VNodeChild } from 'vue'
import type { FormInstance, FormItemRule } from 'element-plus'
import type { PermissionMode } from '@vebk/hooks'
import type { ComponentSize, DesensitizeRule, MaybePromise, Recordable } from '@vebk/utils'

export type ProFormValueType =
  | 'input'
  | 'textarea'
  | 'number'
  | 'select'
  | 'pro-select'
  | 'radio'
  | 'checkbox'
  | 'switch'
  | 'date'
  | 'daterange'
  | 'datetime'
  | 'datetimerange'
  | 'time'
  | 'cascader'
  | 'tree-select'
  | 'slider'
  | 'rate'
  | 'upload'
  | 'list'
  | 'divider'
  | 'group'
  | 'custom'

export interface ProFormOption {
  label: string
  value: string | number | boolean
  disabled?: boolean
  children?: ProFormOption[]
  [key: string]: any
}

export type ColSpanConfig =
  | number
  | Partial<Record<'span' | 'xs' | 'sm' | 'md' | 'lg' | 'xl', number>>

export type ProFormLabelOverflow = 'wrap' | 'ellipsis'

export interface ProFormSchema<TModel extends Recordable = Recordable> {
  prop: string
  label?: string
  /**
   * Override form-level labelOverflow for this specific field
   */
  labelOverflow?: ProFormLabelOverflow
  valueType?: ProFormValueType
  colSpan?: ColSpanConfig
  defaultValue?: unknown
  placeholder?: string
  clearable?: boolean
  required?: boolean | ((model: TModel) => boolean)
  rules?: FormItemRule[]
  hidden?: boolean | ((model: TModel) => boolean)
  disabled?: boolean | ((model: TModel) => boolean)
  readonly?: boolean | ((model: TModel) => boolean)
  /**
   * Field-level permission control bound to ProConfigProvider.permission
   */
  permission?: string | string[]
  permissionMode?: PermissionMode
  /**
   * Mask sensitive value in readonly preview mode
   */
  desensitize?: DesensitizeRule
  desensitizeToggleable?: boolean
  /**
   * Child field schemas when `valueType === 'list'`
   */
  itemSchemas?: ProFormSchema[]
  tooltip?: string
  dictType?: string
  options?: ProFormOption[] | ((model: TModel) => MaybePromise<ProFormOption[]>)
  dependencies?: string[]
  onDependencyChange?: (model: TModel, changedProp: string) => void
  fieldProps?: Recordable | ((model: TModel) => Recordable)
  formItemProps?: Recordable
  transform?: (value: any, model: TModel) => any
  render?: (ctx: { model: TModel; value: any; schema: ProFormSchema<TModel> }) => VNodeChild
  slot?: string
}

export interface ProFormProps<TModel extends Recordable = Recordable> {
  modelValue?: TModel
  initialValues?: Partial<TModel>
  schemas: ProFormSchema<TModel>[]
  columns?: number
  gutter?: number
  labelWidth?: string | number
  labelPosition?: 'left' | 'right' | 'top'
  /**
   * Long label overflow handling strategy:
   * - 'wrap' (default): compact balanced wrapping up to 2 lines, clamping + tooltip if still overflowing
   * - 'ellipsis': single-line truncation with auto tooltip when actually truncated
   */
  labelOverflow?: ProFormLabelOverflow
  size?: ComponentSize
  disabled?: boolean
  readonly?: boolean
  showFooter?: boolean
  submitText?: string
  resetText?: string
  submitLoading?: boolean
  footerAlign?: 'left' | 'center' | 'right'
  scrollToError?: boolean
  /**
   * Persist unsaved form draft automatically under this key
   */
  draftKey?: string
  draftStorage?: 'local' | 'session'
}

export interface ProFormExpose<TModel extends Recordable = Recordable> {
  validate: () => Promise<boolean>
  validateField: (props?: string | string[]) => Promise<boolean>
  resetFields: () => void
  clearValidate: (props?: string | string[]) => void
  getFieldsValue: (applyTransform?: boolean) => Recordable
  setFieldsValue: (values: Partial<TModel>) => void
  scrollToField: (prop: string) => void
  saveDraft: () => void
  restoreDraft: () => Partial<TModel> | null
  clearDraft: () => void
  hasDraft: { value: boolean }
  formRef: FormInstance | undefined
  model: TModel
}
