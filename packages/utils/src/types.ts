export type MaybePromise<T> = T | Promise<T>

export type MaybeArray<T> = T | T[]

export type Recordable<T = any> = Record<string, T>

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends (...args: any[]) => any
    ? T[P]
    : T[P] extends Array<infer U>
      ? Array<DeepPartial<U>>
      : T[P] extends object
        ? DeepPartial<T[P]>
        : T[P]
}

export type ComponentSize = 'large' | 'default' | 'small'

export type DesensitizePreset = 'phone' | 'idCard' | 'email' | 'bankCard' | 'name'

export type DesensitizeRule = DesensitizePreset | ((value: string) => string)
