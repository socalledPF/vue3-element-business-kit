import type { AppContext, Component, VNode } from 'vue'
import type { VebkMountTarget } from '@vebk/hooks'
import type { MaybePromise, Recordable } from '@vebk/utils'
import type { ProModalResult } from '../dialog/types'
import type { ProFormProps, ProFormSchema } from '../form/types'

export interface ProDrawerProps {
  modelValue?: boolean
  title?: string
  subtitle?: string
  size?: string | number
  direction?: 'rtl' | 'ltr' | 'ttb' | 'btt'
  destroyOnClose?: boolean
  closeOnClickModal?: boolean
  closeOnPressEscape?: boolean
  showClose?: boolean
  showFooter?: boolean
  confirmText?: string
  cancelText?: string
  confirmType?: 'primary' | 'success' | 'warning' | 'danger' | 'info'
  confirmLoading?: boolean
  confirmDisabled?: boolean
  appendToBody?: boolean
  appendTo?: VebkMountTarget
  formSchemas?: ProFormSchema[]
  formProps?: Partial<Omit<ProFormProps, 'schemas'>>
  initialValues?: Recordable
  resetFormOnClose?: boolean
  onConfirm?: (values?: Recordable) => MaybePromise<any | false>
}

export interface OpenProDrawerOptions<TResult = any>
  extends Omit<ProDrawerProps, 'modelValue' | 'onConfirm'> {
  content?: string | VNode | Component
  contentProps?: Recordable
  appContext?: AppContext | null
  onConfirm?: (values?: Recordable) => MaybePromise<TResult | false>
}

export type ProDrawerResult<T = any> = ProModalResult<T>
