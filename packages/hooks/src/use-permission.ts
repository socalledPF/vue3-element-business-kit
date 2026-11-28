import { useGlobalConfig } from './context'

export type PermissionMode = 'some' | 'every'

export function usePermission() {
  const globalConfig = useGlobalConfig()

  const hasPermission = (
    code?: string | string[],
    mode: PermissionMode = 'some',
  ): boolean => {
    if (!code || (Array.isArray(code) && code.length === 0)) {
      return true
    }
    const checker = globalConfig.value.permission?.hasPermission
    if (!checker) {
      return true
    }
    return checker(code, mode)
  }

  const hasAnyPermission = (codes: string[]): boolean => hasPermission(codes, 'some')
  const hasAllPermissions = (codes: string[]): boolean => hasPermission(codes, 'every')

  return {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
  }
}
