import type { Component } from 'vue'
import type { PermissionMode } from '@vebk/hooks'
import type { ComponentSize, MaybePromise } from '@vebk/utils'

export type ActionButtonType = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'

export interface ProActionConfirmConfig {
  title?: string
  message?: string
  type?: 'warning' | 'info' | 'success' | 'error'
  mode?: 'popconfirm' | 'messagebox'
  confirmButtonText?: string
  cancelButtonText?: string
}

export interface ProActionItem<TRow = any> {
  key?: string
  label: string | ((row: TRow, index?: number) => string)
  type?: ActionButtonType | ((row: TRow, index?: number) => ActionButtonType)
  icon?: Component
  disabled?: boolean | ((row: TRow, index?: number) => boolean)
  hidden?: boolean | ((row: TRow, index?: number) => boolean)
  loading?: boolean
  tooltip?: string
  permission?: string | string[]
  permissionMode?: PermissionMode
  confirm?: boolean | string | ProActionConfirmConfig
  divided?: boolean
  onClick?: (row: TRow, index?: number) => MaybePromise<unknown>
}

export interface ProActionBarProps<TRow = any> {
  actions: ProActionItem<TRow>[]
  row?: TRow
  index?: number
  maxVisible?: number
  mode?: 'link' | 'button'
  size?: ComponentSize
  divider?: boolean
  moreText?: string
}
