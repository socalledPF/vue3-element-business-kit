import type { AppContext, Component, VNode } from 'vue'
import type { VebkMountTarget } from '@vebk/hooks'
import type { MaybePromise, Recordable } from '@vebk/utils'
import type { ProFormProps, ProFormSchema } from '../form/types'

export interface ProDialogProps {
  modelValue?: boolean
  title?: string
  subtitle?: string
  width?: string | number
  top?: string
  fullscreen?: boolean
  showFullscreen?: boolean
  draggable?: boolean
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

export interface OpenProDialogOptions<TResult = any>
  extends Omit<ProDialogProps, 'modelValue' | 'onConfirm'> {
  content?: string | VNode | Component
  contentProps?: Recordable
  appContext?: AppContext | null
  onConfirm?: (values?: Recordable) => MaybePromise<TResult | false>
}

export interface ProModalResult<T = any> {
  confirmed: boolean
  data?: T
  values?: Recordable
}
