import type { Component } from 'vue'
import type { MaybePromise, Recordable } from '@vebk/utils'
import type { ProFormProps, ProFormSchema } from '../form/types'

export interface ProStepFormStep<TModel extends Recordable = Recordable> {
  key: string
  title: string
  description?: string
  icon?: Component
  schemas: ProFormSchema<TModel>[]
  formProps?: Partial<Omit<ProFormProps<TModel>, 'schemas' | 'modelValue'>>
}

export interface ProStepFormProps<TModel extends Recordable = Recordable> {
  steps: ProStepFormStep<TModel>[]
  modelValue?: TModel
  initialValues?: Partial<TModel>
  current?: number
  clickable?: boolean
  alignCenter?: boolean
  simple?: boolean
  formProps?: Partial<Omit<ProFormProps<TModel>, 'schemas' | 'modelValue'>>
  prevText?: string
  nextText?: string
  submitText?: string
  onStepChange?: (
    nextStep: number,
    prevStep: number,
    values: Recordable,
  ) => MaybePromise<boolean | void>
  onFinish?: (values: Recordable) => MaybePromise<any | false>
}

export interface ProTabFormTab<TModel extends Recordable = Recordable> {
  name: string
  label: string
  disabled?: boolean
  schemas: ProFormSchema<TModel>[]
  formProps?: Partial<Omit<ProFormProps<TModel>, 'schemas' | 'modelValue'>>
}

export interface ProTabFormProps<TModel extends Recordable = Recordable> {
  tabs: ProTabFormTab<TModel>[]
  modelValue?: TModel
  initialValues?: Partial<TModel>
  activeTab?: string
  type?: '' | 'card' | 'border-card'
  formProps?: Partial<Omit<ProFormProps<TModel>, 'schemas' | 'modelValue'>>
  showFooter?: boolean
  submitText?: string
  resetText?: string
  submitLoading?: boolean
  onSubmit?: (values: Recordable) => MaybePromise<any>
}
